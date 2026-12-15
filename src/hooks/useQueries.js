import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase.js';
import { useAuth } from '../context/AuthContext.jsx';
import { departmentsApi, categoriesApi } from '../api/taxonomy.js';
import { listEvents, listPublicCalendarEvents, getEvent, listFormFields, listOrganizerLevels } from '../api/events.js';
import { myRegistrations, countsForDept, countsForEvent, allCounts } from '../api/registrations.js';
import { getRoster } from '../api/roster.js';
import { listFeedbacks } from '../api/feedbacks.js';
import { listUsers } from '../api/profiles.js';

const TEN_MIN = 10 * 60_000;
const THIRTY_SEC = 30_000;
const TWENTY_SEC = 20_000;
const FIFTEEN_SEC = 15_000;
const TEN_SEC = 10_000;

export function useDepartments() {
  return useQuery({ queryKey: ['departments'], queryFn: departmentsApi.list, staleTime: TEN_MIN });
}

export function useCategories() {
  return useQuery({ queryKey: ['categories'], queryFn: categoriesApi.list, staleTime: TEN_MIN });
}

export function usePublicCalendarEvents(options = {}) {
  return useQuery({
    queryKey: ['public-calendar-events'],
    queryFn: listPublicCalendarEvents,
    staleTime: THIRTY_SEC,
    retry: 1,
    ...options,
  });
}

export function useEvents(filters = {}, options = {}) {
  return useQuery({
    queryKey: ['events', filters],
    queryFn: () => listEvents(filters),
    staleTime: FIFTEEN_SEC,
    refetchInterval: TWENTY_SEC,
    ...options,
  });
}

export function useEvent(id, options = {}) {
  return useQuery({
    queryKey: ['event', id],
    queryFn: () => getEvent(id),
    enabled: Boolean(id),
    staleTime: FIFTEEN_SEC,
    ...options,
  });
}

export function useFormFields(eventId, { includeInactive = false } = {}) {
  return useQuery({
    queryKey: ['form-fields', eventId, includeInactive],
    queryFn: () => listFormFields(eventId, { includeInactive }),
    enabled: Boolean(eventId),
    staleTime: THIRTY_SEC,
  });
}

export function useMyRegistrations(activeOnly = false) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['my-registrations', user?.id, activeOnly],
    queryFn: () => myRegistrations(user.id, { activeOnly }),
    enabled: Boolean(user),
    staleTime: FIFTEEN_SEC,
  });
}

export function useDeptCounts() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ['dept-counts', profile?.department_id],
    queryFn: () => countsForDept(profile.department_id),
    enabled: Boolean(profile?.department_id),
    staleTime: FIFTEEN_SEC,
    refetchInterval: TWENTY_SEC,
  });
}

export function useEventCounts(eventId, options = {}) {
  return useQuery({
    queryKey: ['event-counts', eventId],
    queryFn: () => countsForEvent(eventId),
    enabled: Boolean(eventId),
    staleTime: FIFTEEN_SEC,
    ...options,
  });
}

export function useAllCounts() {
  return useQuery({
    queryKey: ['all-counts'],
    queryFn: allCounts,
    staleTime: TWENTY_SEC,
    refetchInterval: THIRTY_SEC,
  });
}

export function useRoster(eventId, options = {}) {
  return useQuery({
    queryKey: ['roster', eventId],
    queryFn: () => getRoster(eventId),
    enabled: Boolean(eventId),
    staleTime: FIFTEEN_SEC,
    ...options,
  });
}

export function useFeedbacks(unreadOnly = false) {
  return useQuery({
    queryKey: ['feedbacks', unreadOnly],
    queryFn: () => listFeedbacks({ unreadOnly }),
    staleTime: TEN_SEC,
    refetchInterval: FIFTEEN_SEC,
  });
}

export function useUsers(filters = {}) {
  return useQuery({
    queryKey: ['users', filters],
    queryFn: () => listUsers(filters),
    placeholderData: keepPreviousData,
    staleTime: TWENTY_SEC,
  });
}

export function useOrganizerLevels(userId) {
  return useQuery({
    queryKey: ['organizer-levels', userId],
    queryFn: () => listOrganizerLevels(userId),
    enabled: Boolean(userId),
    staleTime: THIRTY_SEC,
    // ป้องกันการรีเซ็ต checkbox ขณะเปิดหน้าต่างตั้งค่าผู้จัดกิจกรรมค้างไว้แล้วสลับแท็บ
    refetchOnWindowFocus: false,
  });
}

// สำหรับ Admin เท่านั้น: นับคำขอจัดกิจกรรมที่รออนุมัติ + คำติชมที่ยังไม่อ่าน (ไม่ยิง query สำหรับนักศึกษา)
export function useAdminPendingCounts() {
  const { profile } = useAuth();
  const isAdmin = profile?.role === 'admin';
  const query = useQuery({
    queryKey: ['admin-pending-counts', profile?.id ?? null],
    enabled: isAdmin,
    staleTime: 0,
    refetchInterval: TEN_SEC,
    queryFn: async () => {
      const [pendingRes, unreadRes] = await Promise.all([
        supabase.from('events').select('id', { count: 'exact', head: true }).eq('approval_status', 'pending'),
        supabase.from('feedbacks').select('id', { count: 'exact', head: true }).eq('is_read', false),
      ]);
      if (pendingRes.error) throw pendingRes.error;
      if (unreadRes.error) throw unreadRes.error;
      const pendingEvents = pendingRes.count ?? 0;
      const unreadFeedbacks = unreadRes.count ?? 0;
      return {
        pendingEvents,
        unreadFeedbacks,
        total: pendingEvents + unreadFeedbacks,
      };
    },
  });
  return { ...query, data: isAdmin ? query.data : undefined };
}