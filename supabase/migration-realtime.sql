-- ============================================================
-- Puatc Ground — migration-realtime.sql
-- เปิด Supabase Realtime (postgres_changes) สำหรับตารางหลัก
-- เพื่อให้ Admin และผู้จัดกิจกรรมได้รับอัปเดตแบบเรียลไทม์ทันที (< 1 วินาที)
-- รันซ้ำได้อย่างปลอดภัย (idempotent)
-- ============================================================

do $$
declare
  tbl text;
begin
  foreach tbl in array array['events', 'event_levels', 'registrations', 'feedbacks']
  loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    end if;
  end loop;
end $$;
