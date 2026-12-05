-- =============================================================================
-- Migration: ตั้งเวลาล้าง Log เก่าอัตโนมัติทุกสัปดาห์ (กันฐานข้อมูลบวมเกินโควต้า 500 MB)
-- ล้างข้อมูลที่เก่ากว่า 7 วัน:
--   1) cron.job_run_details (ประวัติการรัน pg_cron ทุก 5 นาที)
--   2) public.password_reset_otps (รหัส OTP เก่าที่หมดอายุแล้ว)
--   3) net._http_response (log การยิง HTTP ของ pg_net ถ้ามีสิทธิ์เข้าถึง)
-- วิธีใช้: คัดลอกไฟล์นี้ไปวางและกด Run ใน Supabase Dashboard → SQL Editor (รันซ้ำได้ปลอดภัย)
-- =============================================================================

create extension if not exists pg_cron with schema extensions;

create or replace function public.cleanup_old_system_logs()
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  -- 1. ล้างประวัติการรัน pg_cron ที่เก่ากว่า 7 วัน
  delete from cron.job_run_details
  where end_time < now() - interval '7 days';

  -- 2. ล้าง OTP ลืมรหัสผ่านที่หมดอายุเกิน 7 วัน
  if to_regclass('public.password_reset_otps') is not null then
    delete from public.password_reset_otps
    where expires_at < now() - interval '7 days';
  end if;

  -- 3. ล้าง log การยิง HTTP ของ pg_net ที่เก่ากว่า 7 วัน (ข้ามอย่างปลอดภัยถ้าไม่มีตาราง/สิทธิ์)
  if to_regclass('net._http_response') is not null then
    begin
      delete from net._http_response
      where created < now() - interval '7 days';
    exception when others then
      null;
    end;
  end if;
end;
$$;

revoke all on function public.cleanup_old_system_logs() from public, anon, authenticated;

-- ลบงานตั้งเวลาชื่อเดิมก่อน (รันซ้ำได้ไม่ error)
do $$
begin
  if exists (select 1 from cron.job where jobname = 'puatc_weekly_log_cleanup') then
    perform cron.unschedule('puatc_weekly_log_cleanup');
  end if;
end $$;

-- ตั้งเวลาทำงานอัตโนมัติทุกวันอาทิตย์ เวลา 10:00 น. (03:00 UTC)
select cron.schedule(
  'puatc_weekly_log_cleanup',
  '0 3 * * 0',
  $$select public.cleanup_old_system_logs();$$
);

-- รันล้างทันที 1 ครั้งตอนนี้เลย
select public.cleanup_old_system_logs();
