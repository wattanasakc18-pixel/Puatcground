-- =============================================================================
-- Migration: แจ้งเตือนทางอีเมลอัตโนมัติเมื่อกิจกรรมที่ลงชื่อไว้ "เริ่มดำเนินการ" และ "สิ้นสุดลง"
-- วิธีใช้: คัดลอกไฟล์นี้ไปวางและกด Run ใน Supabase Dashboard → SQL Editor
-- =============================================================================

create extension if not exists pg_cron with schema extensions;
create extension if not exists pg_net with schema extensions;

-- ตารางบันทึกการส่งแจ้งเตือนเพื่อป้องกันการส่งซ้ำ
create table if not exists public.event_notification_logs (
  event_level_id uuid not null references public.event_levels(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('started', 'ended')),
  sent_at timestamptz not null default now(),
  primary key (event_level_id, user_id, kind)
);

alter table public.event_notification_logs enable row level security;

-- ฟังก์ชันตรวจจับกิจกรรมที่ถึงเวลาเริ่ม / สิ้นสุด (เวลาประเทศไทย UTC+7) แล้วส่งอีเมลทันที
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
begin
  -- 1. กิจกรรมที่เพิ่งเริ่มดำเนินการ (ภายใน 15 นาทีหลังถึงเวลาเริ่ม)
  for v_rec in
    select
      el.id as event_level_id,
      el.level,
      el.event_date,
      coalesce(el.event_start_time, '00:00:00'::time) as start_time,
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
      and coalesce(trim(p.email), '') <> ''
      and el.event_date is not null
      and v_now >= ((el.event_date::text || ' ' || coalesce(el.event_start_time, '00:00:00'::time)::text)::timestamp at time zone 'Asia/Bangkok')
      and v_now <= ((el.event_date::text || ' ' || coalesce(el.event_start_time, '00:00:00'::time)::text)::timestamp at time zone 'Asia/Bangkok') + interval '15 minutes'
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

    v_full_name := trim(concat_ws(' ', coalesce(v_rec.user_title, ''), coalesce(v_rec.first_name, ''), coalesce(v_rec.last_name, '')));
    if v_full_name = '' then v_full_name := 'นักศึกษา'; end if;

    perform net.http_post(
      url := 'https://lgthzlkmwaoavibwrpkj.supabase.co/functions/v1/send-email',
      headers := jsonb_build_object('Content-Type', 'application/json'),
      body := jsonb_build_object(
        'type', 'event_starting',
        'to', trim(v_rec.email),
        'data', jsonb_build_object(
          'name', v_full_name,
          'eventTitle', coalesce(v_rec.event_title, 'กิจกรรม'),
          'eventDate', to_char(v_rec.event_date, 'DD/MM/') || (extract(year from v_rec.event_date)::int + 543)::text,
          'startTime', to_char(v_rec.start_time, 'HH24:MI') || ' น. (เริ่มดำเนินการแล้ว)',
          'level', coalesce(v_rec.level, '')
        )
      )
    );
    v_started_count := v_started_count + 1;
  end loop;

  -- 2. กิจกรรมที่เพิ่งสิ้นสุดลง (ภายใน 15 นาทีหลังถึงเวลาสิ้นสุด)
  for v_rec in
    select
      el.id as event_level_id,
      el.level,
      el.event_date,
      coalesce(el.event_end_time, '23:59:59'::time) as end_time,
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
      and coalesce(trim(p.email), '') <> ''
      and el.event_date is not null
      and v_now >= ((el.event_date::text || ' ' || coalesce(el.event_end_time, '23:59:59'::time)::text)::timestamp at time zone 'Asia/Bangkok')
      and v_now <= ((el.event_date::text || ' ' || coalesce(el.event_end_time, '23:59:59'::time)::text)::timestamp at time zone 'Asia/Bangkok') + interval '15 minutes'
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

    v_full_name := trim(concat_ws(' ', coalesce(v_rec.user_title, ''), coalesce(v_rec.first_name, ''), coalesce(v_rec.last_name, '')));
    if v_full_name = '' then v_full_name := 'นักศึกษา'; end if;

    perform net.http_post(
      url := 'https://lgthzlkmwaoavibwrpkj.supabase.co/functions/v1/send-email',
      headers := jsonb_build_object('Content-Type', 'application/json'),
      body := jsonb_build_object(
        'type', 'event_ended',
        'to', trim(v_rec.email),
        'data', jsonb_build_object(
          'name', v_full_name,
          'eventTitle', coalesce(v_rec.event_title, 'กิจกรรม'),
          'eventDate', to_char(v_rec.event_date, 'DD/MM/') || (extract(year from v_rec.event_date)::int + 543)::text
        )
      )
    );
    v_ended_count := v_ended_count + 1;
  end loop;

  return jsonb_build_object('started_sent', v_started_count, 'ended_sent', v_ended_count);
end;
$$;

-- ตั้งเวลาให้ทำงานอัตโนมัติทุก 5 นาที (ลบ job เก่าก่อนถ้ามีชื่อเดียวกัน)
do $$
begin
  if exists (select 1 from cron.job where jobname = 'puatc_event_time_notifications') then
    perform cron.unschedule('puatc_event_time_notifications');
  end if;
end $$;

select cron.schedule(
  'puatc_event_time_notifications',
  '*/5 * * * *',
  $$select public.dispatch_event_time_notifications();$$
);
