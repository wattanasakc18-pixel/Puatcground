-- ============================================================
-- Migration: บังคับช่วงเปิด-ปิดรับสมัครในฐานข้อมูลสำหรับทุกคน (รวม Admin)
-- วิธีใช้: คัดลอกไปวางและกด Run ใน Supabase Dashboard → SQL Editor (รันซ้ำได้ปลอดภัย)
-- สิ่งที่แก้:
--   - check_registration(): ห้ามลงชื่อ (ทั้งรายบุคคลและรายทีมผ่าน register_team/update_team_registration)
--     ก่อนถึงเวลาเปิดรับ (reg_open_at), หลังปิดรับ (reg_close_at) หรือกิจกรรมที่ยังรออนุมัติ แม้จะเป็น Admin
--     (Admin ยังเลือกระดับ ปวช./ปวส. ได้เมื่อเปิดรับอยู่ และยังยกเลิกรายการที่ลงไปแล้วได้ตลอด)
-- ============================================================

create or replace function public.check_registration()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  el public.event_levels%rowtype;
  e  public.events%rowtype;
  p  public.profiles%rowtype;
  v_count integer;
  v_admin boolean;
begin
  select * into el from public.event_levels where id = new.event_level_id;
  if not found then
    raise exception 'ไม่พบกิจกรรมที่ต้องการลงชื่อ';
  end if;
  select * into e from public.events where id = el.event_id;
  select * into p from public.profiles where id = new.user_id;
  v_admin := public.is_admin();

  -- บังคับช่วงรับสมัครและการอนุมัติกับทุกคน (รวม Admin เพื่อกันการลงชื่อก่อนเปิดรับหรือหลังปิดรับ)
  if e.approval_status <> 'approved' then
    raise exception 'กิจกรรมนี้ยังไม่ได้รับอนุมัติจากผู้ดูแลระบบ จึงยังลงชื่อไม่ได้';
  end if;
  if now() < el.reg_open_at then
    raise exception 'ยังไม่เปิดรับสมัคร กรุณากลับมาใหม่ในช่วงเปิดรับสมัคร';
  end if;
  if now() > el.reg_close_at then
    raise exception 'ปิดรับสมัครแล้ว ไม่สามารถลงชื่อได้ กรุณาติดต่อผู้จัดกิจกรรม';
  end if;
  -- เฉพาะ Admin เท่านั้นที่เลือกลงชื่อข้ามระดับชั้นได้
  if not v_admin and p.level is distinct from el.level then
    raise exception 'กิจกรรมนี้ไม่ได้เปิดสำหรับระดับ % ของคุณ', coalesce(p.level, '-');
  end if;

  -- advisory lock กันกดพร้อมกันจนเกินโควตา (ล็อกต่อ event_level + แผนก)
  perform pg_advisory_xact_lock(hashtext(new.event_level_id::text || ':' || p.department_id::text));

  if el.max_per_dept is not null then
    select count(*) into v_count
    from public.registrations
    where event_level_id = new.event_level_id
      and department_id = p.department_id
      and cancelled_at is null;
    if v_count >= el.max_per_dept then
      raise exception 'แผนกของคุณลงชื่อครบจำนวนสูงสุดแล้ว (% คน)', el.max_per_dept;
    end if;
  end if;

  perform public.validate_answers(el.event_id, coalesce(el.level, p.level), new.answers);

  new.department_id := p.department_id;
  new.registration_type := e.registration_type;
  return new;
end;
$$;
