-- =============================================================================
-- Migration: ระบบลืมรหัสผ่านด้วยรหัส OTP ทางอีเมล (Self-Service Password Reset)
-- วิธีใช้: คัดลอกไฟล์นี้ไปวางและกด Run ใน Supabase Dashboard → SQL Editor
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_net with schema extensions;

-- ตารางเก็บรหัส OTP แบบเข้ารหัส SHA-256 (ไม่เก็บรหัสจริงแบบ plaintext)
create table if not exists public.password_reset_otps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  otp_hash text not null,
  attempts integer not null default 0,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_password_reset_otps_user_created
  on public.password_reset_otps (user_id, created_at desc);

-- ปิดการเข้าถึงโดยตรงจาก client ทุกกรณี (ให้เข้าถึงผ่าน SECURITY DEFINER RPC เท่านั้น)
alter table public.password_reset_otps enable row level security;

-- -----------------------------------------------------------------------------
-- 1. ขอรหัส OTP 6 หลักส่งไปยังอีเมลที่ลงทะเบียนไว้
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
  v_bytes bytea;
  v_rand bigint;
  v_otp text;
  v_full_name text;
begin
  if coalesce(trim(p_student_code), '') = '' or coalesce(trim(p_email), '') = '' then
    return jsonb_build_object('ok', false, 'error', 'กรุณากรอกรหัสนักศึกษาและอีเมลให้ครบถ้วน');
  end if;

  -- ค้นหาผู้ใช้ที่ตรงทั้งรหัสนักศึกษาและอีเมลที่ลงทะเบียนไว้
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

  -- บันทึกเฉพาะค่า hash ของ OTP (หมดอายุใน 15 นาที)
  insert into public.password_reset_otps (user_id, otp_hash, expires_at)
  values (
    v_user.id,
    encode(extensions.digest(v_otp, 'sha256'), 'hex'),
    now() + interval '15 minutes'
  );

  v_full_name := trim(concat_ws(' ', coalesce(v_user.title, ''), coalesce(v_user.first_name, ''), coalesce(v_user.last_name, '')));
  if v_full_name = '' then
    v_full_name := 'ผู้ใช้งาน';
  end if;

  -- ส่งอีเมลรหัส OTP ผ่าน Edge Function send-email (ฝั่งเซิร์ฟเวอร์ ไม่ส่งรหัสกลับไปที่เบราว์เซอร์)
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

-- -----------------------------------------------------------------------------
-- 2. ยืนยันรหัส OTP และตั้งรหัสผ่านใหม่
-- -----------------------------------------------------------------------------
create or replace function public.reset_password_with_otp(
  p_student_code text,
  p_email text,
  p_otp text,
  p_new_password text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user_id uuid;
  v_row record;
  v_otp_clean text;
begin
  v_otp_clean := trim(coalesce(p_otp, ''));

  if length(coalesce(p_new_password, '')) < 8 then
    return jsonb_build_object('ok', false, 'error', 'รหัสผ่านใหม่ต้องยาวอย่างน้อย 8 ตัวอักษร');
  end if;

  if v_otp_clean !~ '^\d{6}$' then
    return jsonb_build_object('ok', false, 'error', 'รหัส OTP ต้องเป็นตัวเลข 6 หลัก');
  end if;

  select id
  into v_user_id
  from public.profiles
  where lower(trim(student_code)) = lower(trim(coalesce(p_student_code, '')))
    and lower(trim(coalesce(email, ''))) = lower(trim(coalesce(p_email, '')))
  limit 1;

  if v_user_id is null then
    return jsonb_build_object('ok', false, 'error', 'ไม่พบบัญชีผู้ใช้ กรุณาตรวจสอบข้อมูลอีกครั้ง');
  end if;

  -- ดึง OTP ล่าสุดที่ยังไม่ถูกใช้และยังไม่หมดอายุ
  select *
  into v_row
  from public.password_reset_otps
  where user_id = v_user_id
    and used_at is null
    and expires_at > now()
  order by created_at desc
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'รหัส OTP หมดอายุหรือไม่พบคำขอ กรุณาขอรหัส OTP ใหม่');
  end if;

  if v_row.attempts >= 5 then
    update public.password_reset_otps set used_at = now() where id = v_row.id;
    return jsonb_build_object('ok', false, 'error', 'กรอกรหัส OTP ผิดเกิน 5 ครั้ง กรุณาขอรหัส OTP ใหม่');
  end if;

  -- ตรวจสอบ hash ของรหัส OTP
  if v_row.otp_hash <> encode(extensions.digest(v_otp_clean, 'sha256'), 'hex') then
    update public.password_reset_otps
    set attempts = attempts + 1,
        used_at = case when attempts + 1 >= 5 then now() else used_at end
    where id = v_row.id;

    if v_row.attempts + 1 >= 5 then
      return jsonb_build_object('ok', false, 'error', 'รหัส OTP ไม่ถูกต้องและครบ 5 ครั้งแล้ว กรุณาขอรหัส OTP ใหม่');
    end if;

    return jsonb_build_object(
      'ok', false,
      'error', 'รหัส OTP ไม่ถูกต้อง (เหลือโอกาสอีก ' || (4 - v_row.attempts)::text || ' ครั้ง)'
    );
  end if;

  -- เปลี่ยนรหัสผ่านใน auth.users
  update auth.users
  set encrypted_password = extensions.crypt(p_new_password, extensions.gen_salt('bf')),
      updated_at = now()
  where id = v_user_id;

  -- ทำเครื่องหมายว่า OTP นี้ถูกใช้งานแล้ว
  update public.password_reset_otps
  set used_at = now()
  where id = v_row.id;

  return jsonb_build_object('ok', true);
end;
$$;

grant execute on function public.request_password_reset_otp(text, text) to anon, authenticated;
grant execute on function public.reset_password_with_otp(text, text, text, text) to anon, authenticated;
