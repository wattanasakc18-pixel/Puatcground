-- =============================================================================
-- Migration: Public Calendar RPC สำหรับหน้าเข้าสู่ระบบ (ให้ผู้เยี่ยมชมเห็นปฏิทินกิจกรรมก่อนสมัคร)
-- วิธีใช้: คัดลอกไฟล์นี้ไปวางและกด Run ใน Supabase Dashboard → SQL Editor (รันซ้ำได้ปลอดภัย)
-- ความปลอดภัย:
--   - เปิดเฉพาะกิจกรรมที่อนุมัติแล้ว (approval_status = 'approved')
--   - ส่งเฉพาะข้อมูลสาธารณะ (ชื่อกิจกรรม, หมวด, วันที่/เวลา, สถานที่, โปสเตอร์, ช่วงเปิดรับสมัคร)
--   - ไม่เปิดเผยข้อมูลส่วนบุคคล (profiles, เบอร์โทรติดต่อ, รายชื่อผู้ลงชื่อ หรือกิจกรรมที่ยังรออนุมัติ)
-- =============================================================================

create or replace function public.get_public_calendar_events()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', e.id,
        'title', e.title,
        'description', coalesce(e.description, ''),
        'academic_year', e.academic_year,
        'registration_type', e.registration_type,
        'location', coalesce(e.location, ''),
        'poster_url', coalesce(e.poster_url, ''),
        'category_name', coalesce(c.name, ''),
        'event_levels', coalesce(
          (
            select jsonb_agg(
              jsonb_build_object(
                'id', el.id,
                'level', el.level,
                'event_date', el.event_date,
                'event_start_time', el.event_start_time,
                'event_end_time', el.event_end_time,
                'reg_open_at', el.reg_open_at,
                'reg_close_at', el.reg_close_at
              )
              order by el.event_date asc, el.level asc
            )
            from public.event_levels el
            where el.event_id = e.id
          ),
          '[]'::jsonb
        )
      )
      order by e.created_at desc
    ),
    '[]'::jsonb
  )
  from public.events e
  left join public.event_categories c on c.id = e.category_id
  where e.approval_status = 'approved'
    and exists (
      select 1
      from public.event_levels el
      where el.event_id = e.id
    );
$$;

revoke all on function public.get_public_calendar_events() from public;
grant execute on function public.get_public_calendar_events() to anon, authenticated;
