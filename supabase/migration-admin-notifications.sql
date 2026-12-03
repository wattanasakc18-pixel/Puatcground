-- =============================================================================
-- Migration: แจ้งเตือนทางอีเมลถึงผู้ดูแลระบบ (Admin) อัตโนมัติ
-- 1) เมื่อผู้จัดกิจกรรมส่งคำขอสร้างกิจกรรมใหม่ (approval_status = 'pending')
-- 2) เมื่อมีผู้ใช้ส่งคำติชมใหม่เข้ามาในตาราง feedbacks
-- วิธีใช้: คัดลอกไฟล์นี้ไปวางและกด Run ใน Supabase Dashboard → SQL Editor (รันซ้ำได้ปลอดภัย)
-- =============================================================================

create extension if not exists pg_net with schema extensions;

-- -----------------------------------------------------------------------------
-- 1. Trigger แจ้ง Admin เมื่อมีผู้จัดกิจกรรมขออนุมัติจัดกิจกรรมใหม่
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

  for v_admin in
    select title, first_name, last_name, email
    from public.profiles
    where role = 'admin'
      and coalesce(trim(email), '') <> ''
  loop
    perform net.http_post(
      url := 'https://lgthzlkmwaoavibwrpkj.supabase.co/functions/v1/send-email',
      headers := jsonb_build_object('Content-Type', 'application/json'),
      body := jsonb_build_object(
        'type', 'event_open',
        'to', trim(v_admin.email),
        'data', jsonb_build_object(
          'name', coalesce(nullif(regexp_replace(trim(concat_ws(' ', coalesce(v_admin.title, ''), coalesce(v_admin.first_name, ''), coalesce(v_admin.last_name, ''))), '[<>]', '', 'g'), ''), 'ผู้ดูแลระบบ'),
          'eventTitle', '[คำขออนุมัติกิจกรรมใหม่] ' || v_title_clean,
          'eventDate', 'ส่งคำขอโดย ' || v_creator_name || ' · ปีการศึกษา ' || coalesce(new.academic_year, '-'),
          'closeDate', 'กรุณาเข้าเมนู จัดการกิจกรรม เพื่อตรวจสอบและอนุมัติ',
          'level', 'รออนุมัติ'
        )
      )
    );
  end loop;

  return new;
exception
  when others then
    -- ไม่ให้ปัญหาส่งอีเมลขัดขวางการสร้างกิจกรรม
    return new;
end;
$$;

drop trigger if exists trg_notify_admins_on_pending_event on public.events;
create trigger trg_notify_admins_on_pending_event
  after insert on public.events
  for each row
  execute function public.notify_admins_on_pending_event();

-- -----------------------------------------------------------------------------
-- 2. Trigger แจ้ง Admin เมื่อมีผู้ใช้ส่งคำติชมใหม่
-- -----------------------------------------------------------------------------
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

  v_preview := left(regexp_replace(coalesce(new.message, ''), '[<>]', '', 'g'), 200);
  if char_length(coalesce(new.message, '')) > 200 then
    v_preview := v_preview || '...';
  end if;

  for v_admin in
    select title, first_name, last_name, email
    from public.profiles
    where role = 'admin'
      and coalesce(trim(email), '') <> ''
  loop
    perform net.http_post(
      url := 'https://lgthzlkmwaoavibwrpkj.supabase.co/functions/v1/send-email',
      headers := jsonb_build_object('Content-Type', 'application/json'),
      body := jsonb_build_object(
        'type', 'event_open',
        'to', trim(v_admin.email),
        'data', jsonb_build_object(
          'name', coalesce(nullif(regexp_replace(trim(concat_ws(' ', coalesce(v_admin.title, ''), coalesce(v_admin.first_name, ''), coalesce(v_admin.last_name, ''))), '[<>]', '', 'g'), ''), 'ผู้ดูแลระบบ'),
          'eventTitle', '[คำติชมใหม่] จาก ' || v_sender_name || case when v_dept_name <> '' then ' (' || v_dept_name || ')' else '' end,
          'eventDate', v_preview,
          'closeDate', 'เข้าอ่านทั้งหมดได้ที่เมนู จัดการ → คำติชม',
          'level', 'คำติชมใหม่'
        )
      )
    );
  end loop;

  return new;
exception
  when others then
    -- ไม่ให้ปัญหาส่งอีเมลขัดขวางการส่งคำติชม
    return new;
end;
$$;

drop trigger if exists trg_notify_admins_on_new_feedback on public.feedbacks;
create trigger trg_notify_admins_on_new_feedback
  after insert on public.feedbacks
  for each row
  execute function public.notify_admins_on_new_feedback();

revoke all on function public.notify_admins_on_pending_event() from public, anon, authenticated;
revoke all on function public.notify_admins_on_new_feedback() from public, anon, authenticated;
