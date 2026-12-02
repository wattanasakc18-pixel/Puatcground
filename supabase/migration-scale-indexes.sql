-- =============================================================================
-- Migration: ดัชนีฐานข้อมูลสำหรับรองรับผู้ใช้ 1,500–2,500+ คนพร้อมกัน
-- วิธีใช้: คัดลอกไฟล์นี้ไปวางและกด Run ใน Supabase Dashboard → SQL Editor
-- =============================================================================

create extension if not exists pg_trgm with schema extensions;

-- 1. ค้นหาผู้ใช้ด้วยรหัสนักศึกษา / ชื่อ / นามสกุล (UsersPage & TeamMemberPicker)
create index if not exists idx_profiles_student_code_trgm
  on public.profiles using gin (student_code extensions.gin_trgm_ops);

create index if not exists idx_profiles_first_name_trgm
  on public.profiles using gin (first_name extensions.gin_trgm_ops);

create index if not exists idx_profiles_last_name_trgm
  on public.profiles using gin (last_name extensions.gin_trgm_ops);

-- กรองผู้ใช้ตามแผนก / ระดับชั้น / บทบาท และค้นหาอีเมลตอนลืมรหัสผ่าน
create index if not exists idx_profiles_dept_level_role
  on public.profiles (department_id, level, role);

create index if not exists idx_profiles_email_lower
  on public.profiles (lower(email));

create index if not exists idx_profiles_created_at_desc
  on public.profiles (created_at desc);

-- 2. การลงชื่อกิจกรรม (Hot path ที่มีคนกดพร้อมกันเยอะที่สุดตอนเปิดรับสมัคร)
create index if not exists idx_registrations_user_created
  on public.registrations (user_id, created_at desc);

create index if not exists idx_registrations_active_level_dept
  on public.registrations (event_level_id, department_id)
  where cancelled_at is null;

create index if not exists idx_registrations_team_id
  on public.registrations (team_id)
  where team_id is not null;

-- 3. กิจกรรมและระดับกิจกรรม
create index if not exists idx_event_levels_event_level
  on public.event_levels (event_id, level);

create index if not exists idx_events_approval_year_created
  on public.events (approval_status, academic_year, created_at desc);

-- 4. คำติชมสำหรับผู้ดูแลระบบ
create index if not exists idx_feedbacks_read_created
  on public.feedbacks (is_read, created_at desc);

-- อัปเดตสถิติ Query Planner ทันทีหลังสร้าง index
analyze public.profiles;
analyze public.registrations;
analyze public.event_levels;
analyze public.events;
analyze public.feedbacks;
