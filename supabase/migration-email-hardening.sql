-- =============================================================================
-- Migration: Email Notification Hardening & Bug Fixes (รันซ้ำได้ปลอดภัย)
-- แก้ไขครบทุกจุด:
--   1) ผูก x-internal-secret ระหว่าง PostgreSQL (pg_net) กับ Edge Function send-email
--   2) เพิ่มตาราง event_broadcast_logs กันแอดมินส่งอีเมลแจ้งกิจกรรมใหม่ซ้ำข้ามเครื่อง
--   3) ขยาย event_notification_logs.kind รองรับ 'starting' และ 'closing_soon'
--   4) เพิ่ม Trigger ล้าง log 'team_added' เมื่อถูกยกเลิก เพื่อให้แจ้งเตือนได้หากถูกเพิ่มเข้าทีมใหม่
--   5) แก้ dispatch_event_time_notifications ไม่ส่งตอนเที่ยงคืนหากไม่ได้ระบุเวลา และใช้ template 'event_started'
--   6) แก้แจ้งเตือน Admin (คำขออนุมัติ/คำติชม) และ OTP ลืมรหัสผ่าน ให้ใช้ template แยกเฉพาะและหัวข้อถูกต้อง
--
-- ขั้นตอนหลังรันไฟล์นี้ใน Supabase Dashboard → SQL Editor:
--   ตั้งค่า secret ให้ตรงกันทั้ง 2 ฝั่ง (เปลี่ยนข้อความสุ่มของคุณเอง):
--   1) ใน SQL Editor:
--      insert into public.internal_email_config (key, value)
--      values ('internal_email_secret', 'เปลี่ยนเป็นรหัสสุ่มยาวๆของโปรเจกต์')
--      on conflict (key) do update set value = excluded.value, updated_at = now();
--   2) ในเครื่อง / Supabase CLI:
--      npx supabase secrets set INTERNAL_EMAIL_SECRET=เปลี่ยนเป็นรหัสสุ่มยาวๆของโปรเจกต์
--      npx supabase functions deploy send-email --no-verify-jwt
--      npx supabase functions deploy notify-event-approved
--      npx supabase functions deploy cron-event-notify --no-verify-jwt
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema extensions;

-- -----------------------------------------------------------------------------
-- 1. ตารางเก็บความลับภายในสำหรับ pg_net เรียก send-email (ล็อกสิทธิ์เต็มที่)
-- -----------------------------------------------------------------------------
create table if not exists public.internal_email_config (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

alter table public.internal_email_config enable row level security;
revoke all on table public.internal_email_config from public, anon, authenticated;

create or replace function public.get_internal_email_headers()
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_secret text;
begin
  select value
  into v_secret
  from public.internal_email_config
  where key = 'internal_email_secret';

  if coalesce(trim(v_secret), '') <> '' then
    return jsonb_build_object(
      'Content-Type', 'application/json',
      'x-internal-secret', trim(v_secret)
    );
  end if;

  return jsonb_build_object('Content-Type', 'application/json');
end;
$$;

revoke all on function public.get_internal_email_headers() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 2. ตารางกันส่งอีเมลประกาศกิจกรรมใหม่ซ้ำ (ระดับฐานข้อมูล แทน localStorage)
-- -----------------------------------------------------------------------------
create table if not exists public.event_broadcast_logs (
  event_id uuid primary key references public.events(id) on delete cascade,
  sent_by uuid references public.profiles(id) on delete set null,
  notified_count integer not null default 0,
  total_targets integer not null default 0,
  sent_at timestamptz not null default now()
);

alter table public.event_broadcast_logs enable row level security;
revoke all on table public.event_broadcast_logs from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3. ขยายชนิดใน event_notification_logs และเพิ่ม Trigger ล้าง log 'team_added' เมื่อยกเลิก
-- -----------------------------------------------------------------------------
create table if not exists public.event_notification_logs (
  event_level_id uuid not null references public.event_levels(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,
  sent_at timestamptz not null default now(),
  primary key (event_level_id, user_id, kind)
);

alter table public.event_notification_logs enable row level security;
revoke all on table public.event_notification_logs from public, anon, authenticated;

alter table public.event_notification_logs
  drop constraint if exists event_notification_logs_kind_check;

alter table public.event_notification_logs
  add constraint event_notification_logs_kind_check
  check (kind in ('started', 'starting', 'ended', 'team_added', 'closing_soon'));

create or replace function public.clear_team_added_log_on_cancel()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.cancelled_at is null and new.cancelled_at is not null then
    delete from public.event_notification_logs
    where event_level_id = new.event_level_id
      and user_id = new.user_id
      and kind = 'team_added';
  end if;
  return new;
end;
$$;

revoke all on function public.clear_team_added_log_on_cancel() from public, anon, authenticated;

drop trigger if exists trg_clear_team_added_log_on_cancel on public.registrations;
create trigger trg_clear_team_added_log_on_cancel
  after update of cancelled_at on public.registrations
  for each row
  execute function public.clear_team_added_log_on_cancel();

-- -----------------------------------------------------------------------------
-- 4. อัปเดต Trigger แจ้งเตือน Admin (ใช้ template แยกเฉพาะ หัวข้อถูกต้อง)
-- -----------------------------------------------------------------------------
create or replace function public.notify_admins_on_pending_event()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_admin record;
  v_creator_name text := 'ผู้จัดกิจกรรม';
  v_title_clean text;
  v_headers jsonb;
begin
  if new.approval_status <> 'pending' then
    return new;
  end if;

  if new.created_by is not null then
    select regexp_replace(
      trim(concat_ws(' ', coalesce(title, ''), coalesce(first_name, ''), coalesce(last_name, ''))),
      '[<>]', '', 'g'
    )
    into v_creator_name
    from public.profiles
    where id = new.created_by;

    if coalesce(v_creator_name, '') = '' then
      v_creator_name := 'ผู้จัดกิจกรรม';
    end if;
  end if;

  v_title_clean := regexp_replace(coalesce(new.title, 'กิจกรรมใหม่'), '[<>]', '', 'g');
  v_headers := public.get_internal_email_headers();

  for v_admin in
    select title, first_name, last_name, email
    from public.profiles
    where role = 'admin'
      and trim(coalesce(email, '')) ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$'
  loop
    perform net.http_post(
      url := 'https://lgthzlkmwaoavibwrpkj.supabase.co/functions/v1/send-email',
      headers := v_headers,
      body := jsonb_build_object(
        'type', 'admin_pending_event',
        'to', trim(v_admin.email),
        'data', jsonb_build_object(
          'name', coalesce(nullif(regexp_replace(trim(concat_ws(' ', coalesce(v_admin.title, ''), coalesce(v_admin.first_name, ''), coalesce(v_admin.last_name, ''))), '[<>]', '', 'g'), ''), 'ผู้ดูแลระบบ'),
          'eventTitle', v_title_clean,
          'creatorName', v_creator_name,
          'academicYear', coalesce(new.academic_year, '-')
        )
      )
    );
  end loop;

  return new;
exception
  when others then
    return new;
end;
$$;

revoke all on function public.notify_admins_on_pending_event() from public, anon, authenticated;

drop trigger if exists trg_notify_admins_on_pending_event on public.events;
create trigger trg_notify_admins_on_pending_event
  after insert on public.events
  for each row
  execute function public.notify_admins_on_pending_event();

create or replace function public.notify_admins_on_new_feedback()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_admin record;
  v_sender_name text := 'ผู้ใช้งาน';
  v_dept_name text := '';
  v_preview text;
  v_headers jsonb;
begin
  if new.user_id is not null then
    select
      regexp_replace(
        trim(concat_ws(' ', coalesce(p.title, ''), coalesce(p.first_name, ''), coalesce(p.last_name, ''))),
        '[<>]', '', 'g'
      ),
      coalesce(d.name, '')
    into v_sender_name, v_dept_name
    from public.profiles p
    left join public.departments d on d.id = p.department_id
    where p.id = new.user_id;

    if coalesce(v_sender_name, '') = '' then
      v_sender_name := 'ผู้ใช้งาน';
    end if;
  end if;

  v_preview := left(regexp_replace(coalesce(new.message, ''), '[<>]', '', 'g'), 300);
  if char_length(coalesce(new.message, '')) > 300 then
    v_preview := v_preview || '...';
  end if;

  v_headers := public.get_internal_email_headers();

  for v_admin in
    select title, first_name, last_name, email
    from public.profiles
    where role = 'admin'
      and trim(coalesce(email, '')) ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$'
  loop
    perform net.http_post(
      url := 'https://lgthzlkmwaoavibwrpkj.supabase.co/functions/v1/send-email',
      headers := v_headers,
      body := jsonb_build_object(
        'type', 'admin_new_feedback',
        'to', trim(v_admin.email),
        'data', jsonb_build_object(
          'name', coalesce(nullif(regexp_replace(trim(concat_ws(' ', coalesce(v_admin.title, ''), coalesce(v_admin.first_name, ''), coalesce(v_admin.last_name, ''))), '[<>]', '', 'g'), ''), 'ผู้ดูแลระบบ'),
          'senderName', v_sender_name,
          'department', v_dept_name,
          'message', v_preview
        )
      )
    );
  end loop;

  return new;
exception
  when others then
    return new;
end;
$$;

revoke all on function public.notify_admins_on_new_feedback() from public, anon, authenticated;

drop trigger if exists trg_notify_admins_on_new_feedback on public.feedbacks;
create trigger trg_notify_admins_on_new_feedback
  after insert on public.feedbacks
  for each row
  execute function public.notify_admins_on_new_feedback();

-- -----------------------------------------------------------------------------
-- 5. อัปเดตฟังก์ชัน Cron แจ้งเตือนเวลาเริ่ม/จบกิจกรรม
--    - ไม่ส่งตอนเที่ยงคืนหากไม่ได้ระบุ event_start_time / event_end_time
--    - ใช้ template 'event_started' ให้หัวข้อตรงกับเวลาที่ส่งจริง
-- -----------------------------------------------------------------------------
create or replace function public.dispatch_event_time_notifications()
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_now timestamptz := now();
  v_rec record;
  v_started_count integer := 0;
  v_ended_count integer := 0;
  v_full_name text;
  v_inserted integer;
  v_headers jsonb := public.get_internal_email_headers();
begin
  -- 1. กิจกรรมที่เพิ่งเริ่มดำเนินการ (ภายใน 15 นาทีหลังถึงเวลาเริ่ม และต้องระบุ event_start_time ไว้ชัดเจน)
  for v_rec in
    select
      el.id as event_level_id,
      el.level,
      el.event_date,
      el.event_start_time as start_time,
      ev.title as event_title,
      r.user_id,
      p.title as user_title,
      p.first_name,
      p.last_name,
      p.email
    from public.event_levels el
    join public.events ev on ev.id = el.event_id
    join public.registrations r on r.event_level_id = el.id and r.cancelled_at is null
    join public.profiles p on p.id = r.user_id
    where ev.approval_status = 'approved'
      and trim(coalesce(p.email, '')) ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$'
      and el.event_date is not null
      and el.event_start_time is not null
      and v_now >= ((el.event_date::text || ' ' || el.event_start_time::text)::timestamp at time zone 'Asia/Bangkok')
      and v_now <= ((el.event_date::text || ' ' || el.event_start_time::text)::timestamp at time zone 'Asia/Bangkok') + interval '15 minutes'
      and not exists (
        select 1 from public.event_notification_logs l
        where l.event_level_id = el.id and l.user_id = r.user_id and l.kind = 'started'
      )
  loop
    v_inserted := null;
    insert into public.event_notification_logs (event_level_id, user_id, kind)
    values (v_rec.event_level_id, v_rec.user_id, 'started')
    on conflict do nothing
    returning 1 into v_inserted;

    if v_inserted is null then
      continue;
    end if;

    v_full_name := regexp_replace(
      trim(concat_ws(' ', coalesce(v_rec.user_title, ''), coalesce(v_rec.first_name, ''), coalesce(v_rec.last_name, ''))),
      '[<>]', '', 'g'
    );
    if v_full_name = '' then v_full_name := 'นักศึกษา'; end if;

    perform net.http_post(
      url := 'https://lgthzlkmwaoavibwrpkj.supabase.co/functions/v1/send-email',
      headers := v_headers,
      body := jsonb_build_object(
        'type', 'event_started',
        'to', trim(v_rec.email),
        'data', jsonb_build_object(
          'name', v_full_name,
          'eventTitle', regexp_replace(coalesce(v_rec.event_title, 'กิจกรรม'), '[<>]', '', 'g'),
          'eventDate', to_char(v_rec.event_date, 'DD/MM/') || (extract(year from v_rec.event_date)::int + 543)::text,
          'startTime', to_char(v_rec.start_time, 'HH24:MI') || ' น.',
          'level', coalesce(v_rec.level, '')
        )
      )
    );
    v_started_count := v_started_count + 1;
  end loop;

  -- 2. กิจกรรมที่เพิ่งสิ้นสุดลง (ภายใน 15 นาทีหลังถึงเวลาสิ้นสุด และต้องระบุ event_end_time ไว้ชัดเจน)
  for v_rec in
    select
      el.id as event_level_id,
      el.level,
      el.event_date,
      el.event_end_time as end_time,
      ev.title as event_title,
      r.user_id,
      p.title as user_title,
      p.first_name,
      p.last_name,
      p.email
    from public.event_levels el
    join public.events ev on ev.id = el.event_id
    join public.registrations r on r.event_level_id = el.id and r.cancelled_at is null
    join public.profiles p on p.id = r.user_id
    where ev.approval_status = 'approved'
      and trim(coalesce(p.email, '')) ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$'
      and el.event_date is not null
      and el.event_end_time is not null
      and v_now >= ((el.event_date::text || ' ' || el.event_end_time::text)::timestamp at time zone 'Asia/Bangkok')
      and v_now <= ((el.event_date::text || ' ' || el.event_end_time::text)::timestamp at time zone 'Asia/Bangkok') + interval '15 minutes'
      and not exists (
        select 1 from public.event_notification_logs l
        where l.event_level_id = el.id and l.user_id = r.user_id and l.kind = 'ended'
      )
  loop
    v_inserted := null;
    insert into public.event_notification_logs (event_level_id, user_id, kind)
    values (v_rec.event_level_id, v_rec.user_id, 'ended')
    on conflict do nothing
    returning 1 into v_inserted;

    if v_inserted is null then
      continue;
    end if;

    v_full_name := regexp_replace(
      trim(concat_ws(' ', coalesce(v_rec.user_title, ''), coalesce(v_rec.first_name, ''), coalesce(v_rec.last_name, ''))),
      '[<>]', '', 'g'
    );
    if v_full_name = '' then v_full_name := 'นักศึกษา'; end if;

    perform net.http_post(
      url := 'https://lgthzlkmwaoavibwrpkj.supabase.co/functions/v1/send-email',
      headers := v_headers,
      body := jsonb_build_object(
        'type', 'event_ended',
        'to', trim(v_rec.email),
        'data', jsonb_build_object(
          'name', v_full_name,
          'eventTitle', regexp_replace(coalesce(v_rec.event_title, 'กิจกรรม'), '[<>]', '', 'g'),
          'eventDate', to_char(v_rec.event_date, 'DD/MM/') || (extract(year from v_rec.event_date)::int + 543)::text
        )
      )
    );
    v_ended_count := v_ended_count + 1;
  end loop;

  return jsonb_build_object('started_sent', v_started_count, 'ended_sent', v_ended_count);
end;
$$;

revoke all on function public.dispatch_event_time_notifications() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 6. อัปเดต notify_team_members_added ให้แนบ x-internal-secret และตรวจรูปแบบอีเมล
-- -----------------------------------------------------------------------------
create or replace function public.notify_team_members_added(
  p_event_level_id uuid,
  p_member_ids uuid[]
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_caller uuid := auth.uid();
  v_is_admin boolean := public.is_admin();
  v_leader_name text;
  v_event record;
  v_rec record;
  v_member_name text;
  v_title_clean text;
  v_inserted integer;
  v_sent integer := 0;
  v_headers jsonb := public.get_internal_email_headers();
begin
  if v_caller is null then
    return jsonb_build_object('ok', false, 'error', 'กรุณาเข้าสู่ระบบ');
  end if;

  if p_event_level_id is null or p_member_ids is null or array_length(p_member_ids, 1) is null then
    return jsonb_build_object('ok', true, 'sent', 0);
  end if;

  select
    el.id,
    el.level,
    el.event_date,
    ev.title as event_title
  into v_event
  from public.event_levels el
  join public.events ev on ev.id = el.event_id
  where el.id = p_event_level_id;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'ไม่พบกิจกรรม');
  end if;

  select regexp_replace(
    trim(concat_ws(' ', coalesce(title, ''), coalesce(first_name, ''), coalesce(last_name, ''))),
    '[<>]', '', 'g'
  )
  into v_leader_name
  from public.profiles
  where id = v_caller;

  v_title_clean := regexp_replace(coalesce(v_event.event_title, 'กิจกรรม'), '[<>]', '', 'g');

  for v_rec in
    select distinct
      r.user_id,
      p.title,
      p.first_name,
      p.last_name,
      p.email
    from public.registrations r
    join public.profiles p on p.id = r.user_id
    where r.event_level_id = p_event_level_id
      and r.cancelled_at is null
      and r.user_id = any(p_member_ids)
      and r.user_id <> v_caller
      and (r.registered_by = v_caller or v_is_admin)
      and trim(coalesce(p.email, '')) ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$'
  loop
    v_inserted := null;
    insert into public.event_notification_logs (event_level_id, user_id, kind)
    values (p_event_level_id, v_rec.user_id, 'team_added')
    on conflict do nothing
    returning 1 into v_inserted;

    if v_inserted is null then
      continue;
    end if;

    v_member_name := regexp_replace(
      trim(concat_ws(' ', coalesce(v_rec.title, ''), coalesce(v_rec.first_name, ''), coalesce(v_rec.last_name, ''))),
      '[<>]', '', 'g'
    );
    if v_member_name = '' then v_member_name := 'นักศึกษา'; end if;

    perform net.http_post(
      url := 'https://lgthzlkmwaoavibwrpkj.supabase.co/functions/v1/send-email',
      headers := v_headers,
      body := jsonb_build_object(
        'type', 'registered',
        'to', trim(v_rec.email),
        'data', jsonb_build_object(
          'name', v_member_name,
          'eventTitle', case
            when coalesce(v_leader_name, '') <> '' then v_title_clean || ' (ถูกเพิ่มเข้าทีมโดย ' || v_leader_name || ')'
            else v_title_clean || ' (ถูกเพิ่มเข้าทีม)'
          end,
          'eventDate', to_char(v_event.event_date, 'DD/MM/') || (extract(year from v_event.event_date)::int + 543)::text,
          'level', coalesce(v_event.level, '') || ' · รายทีม'
        )
      )
    );

    v_sent := v_sent + 1;
  end loop;

  return jsonb_build_object('ok', true, 'sent', v_sent);
end;
$$;

revoke all on function public.notify_team_members_added(uuid, uuid[]) from public, anon;
grant execute on function public.notify_team_members_added(uuid, uuid[]) to authenticated;

-- -----------------------------------------------------------------------------
-- 7. อัปเดต request_password_reset_otp ให้ใช้ template 'otp_reset' แยกเฉพาะ + x-internal-secret
-- -----------------------------------------------------------------------------
create or replace function public.request_password_reset_otp(
  p_student_code text,
  p_email text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user record;
  v_recent_count integer;
  v_daily_count integer;
  v_bytes bytea;
  v_rand bigint;
  v_otp text;
  v_full_name text;
begin
  if coalesce(trim(p_student_code), '') = '' or coalesce(trim(p_email), '') = '' then
    return jsonb_build_object('ok', false, 'error', 'กรุณากรอกรหัสนักศึกษาและอีเมลให้ครบถ้วน');
  end if;

  if trim(p_email) !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then
    return jsonb_build_object('ok', false, 'error', 'รูปแบบอีเมลไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง');
  end if;

  -- ล้างข้อมูล OTP เก่าเกิน 24 ชั่วโมงอัตโนมัติ
  delete from public.password_reset_otps
  where created_at < now() - interval '24 hours';

  select id, title, first_name, last_name, email
  into v_user
  from public.profiles
  where lower(trim(student_code)) = lower(trim(p_student_code))
    and lower(trim(coalesce(email, ''))) = lower(trim(p_email))
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'ไม่พบบัญชีที่ตรงกับรหัสนักศึกษาและอีเมลนี้ กรุณาตรวจสอบข้อมูลอีกครั้ง');
  end if;

  -- จำกัดความถี่ 1 ครั้งต่อ 60 วินาที
  select count(*)
  into v_recent_count
  from public.password_reset_otps
  where user_id = v_user.id
    and created_at > now() - interval '60 seconds';

  if v_recent_count > 0 then
    return jsonb_build_object('ok', false, 'error', 'กรุณารอสักครู่ (60 วินาที) ก่อนขอรหัส OTP ใหม่อีกครั้ง');
  end if;

  -- จำกัดสูงสุด 5 ครั้งภายใน 24 ชั่วโมง (ป้องกันการยิงสแปมโควตาอีเมล)
  select count(*)
  into v_daily_count
  from public.password_reset_otps
  where user_id = v_user.id
    and created_at > now() - interval '24 hours';

  if v_daily_count >= 5 then
    return jsonb_build_object('ok', false, 'error', 'คุณขอรหัส OTP ครบจำนวนสูงสุดของวันนี้แล้ว กรุณาลองใหม่พรุ่งนี้หรือติดต่อผู้ดูแลระบบ');
  end if;

  -- ยกเลิกรหัส OTP เก่าที่ยังไม่ถูกใช้งาน
  update public.password_reset_otps
  set used_at = now()
  where user_id = v_user.id
    and used_at is null;

  -- สร้างรหัส OTP 6 หลักแบบสุ่มปลอดภัย
  v_bytes := extensions.gen_random_bytes(4);
  v_rand := (get_byte(v_bytes, 0)::bigint << 24)
          | (get_byte(v_bytes, 1)::bigint << 16)
          | (get_byte(v_bytes, 2)::bigint << 8)
          | get_byte(v_bytes, 3)::bigint;
  v_otp := lpad(((v_rand % 900000) + 100000)::text, 6, '0');

  insert into public.password_reset_otps (user_id, otp_hash, expires_at)
  values (
    v_user.id,
    encode(extensions.digest(v_otp, 'sha256'), 'hex'),
    now() + interval '15 minutes'
  );

  v_full_name := regexp_replace(
    trim(concat_ws(' ', coalesce(v_user.title, ''), coalesce(v_user.first_name, ''), coalesce(v_user.last_name, ''))),
    '[<>]', '', 'g'
  );
  if v_full_name = '' then
    v_full_name := 'ผู้ใช้งาน';
  end if;

  perform net.http_post(
    url := 'https://lgthzlkmwaoavibwrpkj.supabase.co/functions/v1/send-email',
    headers := public.get_internal_email_headers(),
    body := jsonb_build_object(
      'type', 'otp_reset',
      'to', trim(v_user.email),
      'data', jsonb_build_object(
        'name', v_full_name,
        'otp', v_otp,
        'expiresIn', '15'
      )
    )
  );

  return jsonb_build_object('ok', true, 'expires_in_minutes', 15);
end;
$$;

revoke all on function public.request_password_reset_otp(text, text) from public;
grant execute on function public.request_password_reset_otp(text, text) to anon, authenticated;
