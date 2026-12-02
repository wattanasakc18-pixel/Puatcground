-- ============================================================
-- Migration: ระบบลงชื่อแบบทีม / เพิ่มเพื่อนที่สมัครสมาชิกแล้ว
-- รันใน Supabase SQL Editor (รันซ้ำได้อย่างปลอดภัย)
-- ============================================================

-- 1. เพิ่มคอลัมน์ team_id และ registered_by ใน registrations
alter table public.registrations
  add column if not exists team_id uuid,
  add column if not exists registered_by uuid references public.profiles(id) on delete set null;

create index if not exists registrations_team_idx
  on public.registrations (team_id)
  where cancelled_at is null and team_id is not null;

-- 2. อัปเดต View registration_roster ให้ส่ง team_id, registered_by, user_id ด้วย (ต่อท้ายคอลัมน์เดิม)
create or replace view public.registration_roster as
select
  r.id,
  r.event_level_id,
  el.event_id,
  el.level,
  r.department_id,
  d.name as department_name,
  p.title,
  p.first_name,
  p.last_name,
  p.student_code,
  p.avatar_url,
  p.class_room,
  r.answers,
  r.created_at,
  r.team_id,
  r.registered_by,
  r.user_id
from public.registrations r
join public.event_levels el on el.id = r.event_level_id
join public.departments d on d.id = r.department_id
join public.profiles p on p.id = r.user_id
where r.cancelled_at is null;

revoke all on public.registration_roster from public, anon, authenticated;
grant select on public.registration_roster to authenticated;

-- 3. Helper เช็กว่าผู้ใช้ปัจจุบันอยู่ใน team_id นี้หรือไม่ (SECURITY DEFINER กัน RLS recursion)
create or replace function public.is_in_team(p_team_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_team_id is not null and exists (
    select 1 from public.registrations
    where team_id = p_team_id
      and user_id = auth.uid()
      and cancelled_at is null
  );
$$;

revoke all on function public.is_in_team(uuid) from public, anon;
grant execute on function public.is_in_team(uuid) to authenticated;

-- 4. อัปเดต Policy อ่าน registrations ให้หัวหน้าทีมและเพื่อนร่วมทีมอ่านแถวในทีมเดียวกันได้
drop policy if exists registrations_read_own on public.registrations;
create policy registrations_read_own on public.registrations
  for select to authenticated
  using (
    user_id = auth.uid()
    or registered_by = auth.uid()
    or public.is_in_team(team_id)
    or public.is_admin()
  );

-- 5. RPC ค้นหาสมาชิกที่สมัครแล้วเพื่อเพิ่มเข้าทีม (ไม่เปิดเผยอีเมล/เบอร์โทร)
create or replace function public.search_members(
  p_query text default '',
  p_event_level_id uuid default null
)
returns table (
  id uuid,
  student_code text,
  title text,
  first_name text,
  last_name text,
  department_id uuid,
  department_name text,
  level text,
  class_room text,
  avatar_url text,
  already_registered boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (
    select department_id, level
    from public.profiles
    where id = auth.uid()
  ),
  q as (
    select trim(coalesce(p_query, '')) as term
  )
  select
    p.id,
    p.student_code,
    p.title,
    p.first_name,
    p.last_name,
    p.department_id,
    coalesce(d.name, '') as department_name,
    p.level,
    p.class_room,
    p.avatar_url,
    (
      p_event_level_id is not null and exists (
        select 1 from public.registrations r
        where r.event_level_id = p_event_level_id
          and r.user_id = p.id
          and r.cancelled_at is null
      )
    ) as already_registered
  from public.profiles p
  left join public.departments d on d.id = p.department_id
  cross join q
  left join me on true
  where auth.uid() is not null
    and p.id <> auth.uid()
    and (
      q.term = ''
      or p.student_code ilike '%' || q.term || '%'
      or p.first_name ilike '%' || q.term || '%'
      or p.last_name ilike '%' || q.term || '%'
      or (p.first_name || ' ' || p.last_name) ilike '%' || q.term || '%'
    )
  order by
    (p.level is not distinct from me.level) desc,
    (p.department_id is not distinct from me.department_id) desc,
    p.student_code asc
  limit 20;
$$;

revoke all on function public.search_members(text, uuid) from public, anon;
grant execute on function public.search_members(text, uuid) to authenticated;

-- 6. RPC ลงชื่อแบบทีมพร้อมเพิ่มเพื่อน (atomic ทั้งทีม)
create or replace function public.register_team(
  p_event_level_id uuid,
  p_answers jsonb default '{}'::jsonb,
  p_member_ids uuid[] default '{}'::uuid[]
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_leader_id uuid := auth.uid();
  v_admin boolean := public.is_admin();
  el public.event_levels%rowtype;
  e  public.events%rowtype;
  p  public.profiles%rowtype;
  v_team_id uuid := gen_random_uuid();
  v_member_id uuid;
  v_ids uuid[];
  v_count integer := 0;
begin
  if v_leader_id is null then
    raise exception 'กรุณาเข้าสู่ระบบก่อนลงชื่อ';
  end if;

  select * into el from public.event_levels where id = p_event_level_id;
  if not found then
    raise exception 'ไม่พบกิจกรรมที่ต้องการลงชื่อ';
  end if;

  select * into e from public.events where id = el.event_id;
  if not found then
    raise exception 'ไม่พบกิจกรรมที่ต้องการลงชื่อ';
  end if;

  -- รวมหัวหน้าทีม + เพื่อน (ไม่ซ้ำ และไม่ null)
  select array_agg(uid order by ord)
  into v_ids
  from (
    select v_leader_id as uid, 0 as ord
    union all
    select distinct m as uid, 1 as ord
    from unnest(coalesce(p_member_ids, '{}'::uuid[])) as m
    where m is not null and m <> v_leader_id
  ) t;

  if coalesce(array_length(v_ids, 1), 0) > 1 and e.registration_type <> 'booth' then
    raise exception 'กิจกรรมนี้เปิดรับแบบรายบุคคล ไม่สามารถเพิ่มเพื่อนร่วมทีมได้';
  end if;

  foreach v_member_id in array v_ids loop
    select * into p from public.profiles where id = v_member_id;
    if not found then
      raise exception 'ไม่พบข้อมูลสมาชิกที่เลือก';
    end if;

    if p.department_id is null then
      raise exception '% % ยังไม่ได้ระบุแผนกวิชา', coalesce(p.first_name, ''), coalesce(p.last_name, '');
    end if;

    if not v_admin and p.level is distinct from el.level then
      raise exception 'ไม่สามารถเพิ่ม % % ได้ เนื่องจากอยู่ระดับ % (กิจกรรมนี้เปิดรับระดับ %)',
        coalesce(p.first_name, ''), coalesce(p.last_name, ''), coalesce(p.level, 'ไม่ระบุ'), el.level;
    end if;

    -- กันลงชื่อซ้ำสำหรับเพื่อนที่ถูกเพิ่มเข้ามา (หรือถ้าเป็นหัวหน้าทีมที่มีรายการอยู่แล้วในทีมเดียวกันไม่ได้อยู่แล้ว)
    if v_member_id <> v_leader_id and exists (
      select 1 from public.registrations r
      where r.event_level_id = p_event_level_id
        and r.user_id = v_member_id
        and r.cancelled_at is null
    ) then
      raise exception '% % ลงชื่อในกิจกรรมนี้ไปแล้ว', coalesce(p.first_name, ''), coalesce(p.last_name, '');
    end if;

    insert into public.registrations (
      event_level_id,
      user_id,
      department_id,
      registration_type,
      answers,
      team_id,
      registered_by
    ) values (
      p_event_level_id,
      v_member_id,
      p.department_id,
      e.registration_type,
      coalesce(p_answers, '{}'::jsonb),
      v_team_id,
      v_leader_id
    );

    v_count := v_count + 1;
  end loop;

  return jsonb_build_object('team_id', v_team_id, 'count', v_count);
end;
$$;

revoke all on function public.register_team(uuid, jsonb, uuid[]) from public, anon;
grant execute on function public.register_team(uuid, jsonb, uuid[]) to authenticated;

-- 7. RPC แก้ไขคำตอบและอัปเดตสมาชิกในทีม
create or replace function public.update_team_registration(
  p_registration_id uuid,
  p_answers jsonb default '{}'::jsonb,
  p_member_ids uuid[] default '{}'::uuid[]
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller uuid := auth.uid();
  v_admin boolean := public.is_admin();
  r  public.registrations%rowtype;
  el public.event_levels%rowtype;
  e  public.events%rowtype;
  p  public.profiles%rowtype;
  v_team_id uuid;
  v_leader_id uuid;
  v_keep_ids uuid[];
  v_member_id uuid;
begin
  if v_caller is null then
    raise exception 'กรุณาเข้าสู่ระบบ';
  end if;

  select * into r from public.registrations where id = p_registration_id;
  if not found or r.cancelled_at is not null then
    raise exception 'ไม่พบรายการลงชื่อนี้ หรือรายการถูกยกเลิกแล้ว';
  end if;

  v_leader_id := coalesce(r.registered_by, r.user_id);
  if not v_admin and v_caller <> v_leader_id and v_caller <> r.user_id then
    raise exception 'คุณไม่มีสิทธิ์แก้ไขรายการนี้';
  end if;

  select * into el from public.event_levels where id = r.event_level_id;
  select * into e from public.events where id = el.event_id;

  if not v_admin and now() > el.reg_close_at then
    raise exception 'ปิดรับสมัครแล้ว ไม่สามารถแก้ไขได้ กรุณาติดต่อผู้ดูแลกิจกรรม';
  end if;

  -- ผูก team_id ให้รายการเก่าที่ยังไม่มี team_id
  v_team_id := coalesce(r.team_id, gen_random_uuid());
  if r.team_id is null then
    update public.registrations
    set team_id = v_team_id,
        registered_by = coalesce(registered_by, user_id)
    where id = r.id;
  end if;

  -- ตรวจคำตอบช่องบังคับ (ใช้ระดับของผู้ลงชื่อ/กิจกรรม)
  select * into p from public.profiles where id = r.user_id;
  perform public.validate_answers(el.event_id, coalesce(el.level, p.level), coalesce(p_answers, '{}'::jsonb));

  -- ถ้าไม่ใช่หัวหน้าทีมและไม่ใช่ admin: แก้ได้เฉพาะคำตอบของตัวเอง
  if not v_admin and v_caller <> v_leader_id then
    update public.registrations
    set answers = coalesce(p_answers, '{}'::jsonb)
    where id = r.id;
    return jsonb_build_object('team_id', v_team_id);
  end if;

  -- รายชื่อสมาชิกที่ต้องการคงไว้/เพิ่ม (หัวหน้าทีมต้องอยู่เสมอ)
  select array_agg(uid)
  into v_keep_ids
  from (
    select v_leader_id as uid
    union
    select distinct m as uid
    from unnest(coalesce(p_member_ids, '{}'::uuid[])) as m
    where m is not null
  ) t;

  if coalesce(array_length(v_keep_ids, 1), 0) > 1 and e.registration_type <> 'booth' then
    raise exception 'กิจกรรมนี้เปิดรับแบบรายบุคคล ไม่สามารถเพิ่มเพื่อนร่วมทีมได้';
  end if;

  -- 1) ยกเลิกเพื่อนที่ถูกลบออกจากทีมก่อน เพื่อคืนโควตาแผนก
  update public.registrations
  set cancelled_at = now()
  where team_id = v_team_id
    and cancelled_at is null
    and not (user_id = any(v_keep_ids));

  -- 2) อัปเดตคำตอบให้สมาชิกที่ยังอยู่ในทีม
  update public.registrations
  set answers = coalesce(p_answers, '{}'::jsonb)
  where team_id = v_team_id
    and cancelled_at is null;

  -- 3) เพิ่มเพื่อนใหม่ที่ยังไม่อยู่ในทีมนี้
  foreach v_member_id in array v_keep_ids loop
    if not exists (
      select 1 from public.registrations
      where team_id = v_team_id
        and user_id = v_member_id
        and cancelled_at is null
    ) then
      select * into p from public.profiles where id = v_member_id;
      if not found then
        raise exception 'ไม่พบข้อมูลสมาชิกที่เลือก';
      end if;

      if p.department_id is null then
        raise exception '% % ยังไม่ได้ระบุแผนกวิชา', coalesce(p.first_name, ''), coalesce(p.last_name, '');
      end if;

      if not v_admin and p.level is distinct from el.level then
        raise exception 'ไม่สามารถเพิ่ม % % ได้ เนื่องจากอยู่ระดับ % (กิจกรรมนี้เปิดรับระดับ %)',
          coalesce(p.first_name, ''), coalesce(p.last_name, ''), coalesce(p.level, 'ไม่ระบุ'), el.level;
      end if;

      if exists (
        select 1 from public.registrations reg
        where reg.event_level_id = r.event_level_id
          and reg.user_id = v_member_id
          and reg.cancelled_at is null
      ) then
        raise exception '% % ลงชื่อในกิจกรรมนี้ไปแล้ว', coalesce(p.first_name, ''), coalesce(p.last_name, '');
      end if;

      insert into public.registrations (
        event_level_id,
        user_id,
        department_id,
        registration_type,
        answers,
        team_id,
        registered_by
      ) values (
        r.event_level_id,
        v_member_id,
        p.department_id,
        e.registration_type,
        coalesce(p_answers, '{}'::jsonb),
        v_team_id,
        v_leader_id
      );
    end if;
  end loop;

  return jsonb_build_object('team_id', v_team_id);
end;
$$;

revoke all on function public.update_team_registration(uuid, jsonb, uuid[]) from public, anon;
grant execute on function public.update_team_registration(uuid, jsonb, uuid[]) to authenticated;

-- 8. อัปเดต cancel_registration ให้หัวหน้าทีมยกเลิกสมาชิกในทีมได้ และเพิ่ม cancel_team_registration
create or replace function public.cancel_registration(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.registrations%rowtype;
  el public.event_levels%rowtype;
begin
  select * into r from public.registrations where id = p_id;
  if not found then
    raise exception 'ไม่พบรายการลงชื่อนี้';
  end if;
  if r.cancelled_at is not null then
    raise exception 'รายการนี้ถูกยกเลิกไปแล้ว';
  end if;
  if r.user_id is distinct from auth.uid()
     and r.registered_by is distinct from auth.uid()
     and not public.is_admin() then
    raise exception 'คุณไม่มีสิทธิ์ยกเลิกรายการนี้';
  end if;
  select * into el from public.event_levels where id = r.event_level_id;
  if not public.is_admin() and now() > el.reg_close_at then
    raise exception 'ปิดรับสมัครแล้ว ไม่สามารถยกเลิกได้ กรุณาติดต่อผู้ดูแลกิจกรรม';
  end if;
  update public.registrations set cancelled_at = now() where id = p_id;
end;
$$;

create or replace function public.cancel_team_registration(p_team_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.registrations%rowtype;
  el public.event_levels%rowtype;
begin
  select * into r
  from public.registrations
  where team_id = p_team_id and cancelled_at is null
  limit 1;

  if not found then
    raise exception 'ไม่พบรายการลงชื่อทีมนี้';
  end if;

  if not public.is_admin()
     and coalesce(r.registered_by, r.user_id) is distinct from auth.uid() then
    raise exception 'เฉพาะหัวหน้าทีมหรือผู้ดูแลระบบเท่านั้นที่ยกเลิกทั้งทีมได้';
  end if;

  select * into el from public.event_levels where id = r.event_level_id;
  if not public.is_admin() and now() > el.reg_close_at then
    raise exception 'ปิดรับสมัครแล้ว ไม่สามารถยกเลิกได้ กรุณาติดต่อผู้ดูแลกิจกรรม';
  end if;

  update public.registrations
  set cancelled_at = now()
  where team_id = p_team_id
    and cancelled_at is null;
end;
$$;

revoke all on function public.cancel_team_registration(uuid) from public, anon;
grant execute on function public.cancel_team_registration(uuid) to authenticated;
