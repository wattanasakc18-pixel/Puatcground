-- =============================================================================
-- Migration: Security Hardening (ล็อกสิทธิ์ RPC, ป้องกัน Spam/Quota, แจ้งทีมฝั่ง Server)
-- วิธีใช้: คัดลอกไฟล์นี้ไปวางและกด Run ใน Supabase Dashboard → SQL Editor (รันซ้ำได้ปลอดภัย)
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_net with schema extensions;

-- -----------------------------------------------------------------------------
-- 1. ล็อกสิทธิ์ฟังก์ชัน Cron ไม่ให้ผู้ใช้ภายนอก (anon/authenticated) เรียกยิงตรงได้
-- -----------------------------------------------------------------------------
do $$
begin
  if exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'dispatch_event_time_notifications'
  ) then
    revoke all on function public.dispatch_event_time_notifications() from public, anon, authenticated;
  end if;
end $$;

-- -----------------------------------------------------------------------------
-- 2. ขยายชนิดบันทึกการแจ้งเตือนให้รองรับ 'team_added' (ป้องกันส่งซ้ำแบบ atomic)
-- -----------------------------------------------------------------------------
create table if not exists public.event_notification_logs (
  event_level_id uuid not null references public.event_levels(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,
  sent_at timestamptz not null default now(),
  primary key (event_level_id, user_id, kind)
);

alter table public.event_notification_logs enable row level security;

alter table public.event_notification_logs
  drop constraint if exists event_notification_logs_kind_check;

alter table public.event_notification_logs
  add constraint event_notification_logs_kind_check
  check (kind in ('started', 'ended', 'team_added'));

-- -----------------------------------------------------------------------------
-- 3. RPC ฝั่ง Server สำหรับแจ้งอีเมลเพื่อนเมื่อถูกเพิ่มเข้าทีม
--    - ทำงานได้แม้เป็นนักศึกษา (ไม่ติด RLS profiles_read_own และไม่เปิดเผยอีเมลเพื่อนให้เบราว์เซอร์)
--    - ตรวจสิทธิ์จริงว่าผู้เรียกเป็นคนลงชื่อให้สมาชิกเหล่านั้น (หรือเป็นแอดมิน)
--    - กันส่งซ้ำด้วย event_notification_logs และลบอักขระ HTML (<, >) กัน HTML Injection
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
      and coalesce(trim(p.email), '') <> ''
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
      headers := jsonb_build_object('Content-Type', 'application/json'),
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
-- 4. ยกระดับความปลอดภัยของระบบลืมรหัสผ่าน OTP:
--    - เพิ่มเพดานขอ OTP สูงสุด 5 ครั้ง/วัน ต่อบัญชี (กันยิงสแปมผลาญโควตาอีเมล Brevo)
--    - ล้างแถว OTP เก่าที่หมดอายุเกิน 24 ชั่วโมงอัตโนมัติ
--    - กรองอักขระ < > ก่อนส่งเข้า template อีเมล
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
    headers := jsonb_build_object('Content-Type', 'application/json'),
    body := jsonb_build_object(
      'type', 'password_reset',
      'to', trim(v_user.email),
      'data', jsonb_build_object(
        'name', v_full_name,
        'newPassword', v_otp || ' (รหัส OTP สำหรับตั้งรหัสผ่านใหม่ · หมดอายุใน 15 นาที)'
      )
    )
  );

  return jsonb_build_object('ok', true, 'expires_in_minutes', 15);
end;
$$;

revoke all on function public.request_password_reset_otp(text, text) from public;
grant execute on function public.request_password_reset_otp(text, text) to anon, authenticated;

revoke all on function public.reset_password_with_otp(text, text, text, text) from public;
grant execute on function public.reset_password_with_otp(text, text, text, text) to anon, authenticated;
