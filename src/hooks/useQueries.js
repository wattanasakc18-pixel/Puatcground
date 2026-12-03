import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase.js';
import { useAuth } from '../context/AuthContext.jsx';
import { departmentsApi, categoriesApi } from '../api/taxonomy.js';
import { listEvents, getEvent, listFormFields, listOrganizerLevels } from '../api/events.js';
import { myRegistrations, countsForDept, countsForEvent, allCounts } from '../api/registrations.js';
import { getRoster } from '../api/roster.js';
import { listFeedbacks } from '../api/feedbacks.js';
import { listUsers } from '../api/profiles.js';

const THIRTY_MIN = 30 * 60_000;
const TWO_MIN = 2 * 60_000;
const FORTY_FIVE_SEC = 45_000;

export function useDepartments() {
  return useQuery({ queryKey: ['departments'], queryFn: departmentsApi.list, staleTime: THIRTY_MIN });
}

export function useCategories() {
  return useQuery({ queryKey: ['categories'], queryFn: categoriesApi.list, staleTime: THIRTY_MIN });
}

export function useEvents(filters = {}) {
  return useQuery({ queryKey: ['events', filters], queryFn: () => listEvents(filters), staleTime: TWO_MIN });
}

export function useEvent(id) {
  return useQuery({ queryKey: ['event', id], queryFn: () => getEvent(id), enabled: Boolean(id), staleTime: TWO_MIN });
}

export function useFormFields(eventId, { includeInactive = false } = {}) {
  return useQuery({
    queryKey: ['form-fields', eventId, includeInactive],
    queryFn: () => listFormFields(eventId, { includeInactive }),
    enabled: Boolean(eventId),
    staleTime: TWO_MIN,
  });
}

export function useMyRegistrations(activeOnly = false) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['my-registrations', user?.id, activeOnly],
    queryFn: () => myRegistrations(user.id, { activeOnly }),
    enabled: Boolean(user),
    staleTime: FORTY_FIVE_SEC,
  });
}

export function useDeptCounts() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ['dept-counts', profile?.department_id],
    queryFn: () => countsForDept(profile.department_id),
    enabled: Boolean(profile?.department_id),
    staleTime: TWO_MIN,
  });
}

export function useEventCounts(eventId) {
  return useQuery({
    queryKey: ['event-counts', eventId],
    queryFn: () => countsForEvent(eventId),
    enabled: Boolean(eventId),
    staleTime: FORTY_FIVE_SEC,
  });
}

export function useAllCounts() {
  return useQuery({ queryKey: ['all-counts'], queryFn: allCounts, staleTime: TWO_MIN });
}

export function useRoster(eventId) {
  return useQuery({
    queryKey: ['roster', eventId],
    queryFn: () => getRoster(eventId),
    enabled: Boolean(eventId),
    staleTime: FORTY_FIVE_SEC,
  });
}

export function useFeedbacks(unreadOnly = false) {
  return useQuery({ queryKey: ['feedbacks', unreadOnly], queryFn: () => listFeedbacks({ unreadOnly }), staleTime: FORTY_FIVE_SEC });
}

export function useUsers(filters = {}) {
  return useQuery({
    queryKey: ['users', filters],
    queryFn: () => listUsers(filters),
    placeholderData: keepPreviousData,
    staleTime: FORTY_FIVE_SEC,
  });
}

export function useOrganizerLevels(userId) {
  return useQuery({
    queryKey: ['organizer-levels', userId],
    queryFn: () => listOrganizerLevels(userId),
    enabled: Boolean(userId),
  });
}

// สำหรับ Admin เท่านั้น: นับคำขอจัดกิจกรรมที่รออนุมัติ + คำติชมที่ยังไม่อ่าน (ไม่ยิง query สำหรับนักศึกษา)
export function useAdminPendingCounts() {
  const { profile } = useAuth();
  const isAdmin = profile?.role === 'admin';
  return useQuery({
    queryKey: ['admin-pending-counts'],
    enabled: isAdmin,
    staleTime: FORTY_FIVE_SEC,
    queryFn: async () => {
      const [pendingRes, unreadRes] = await Promise.all([
        supabase.from('events').select('id', { count: 'exact', head: true }).eq('approval_status', 'pending'),
        supabase.from('feedbacks').select('id', { count: 'exact', head: true }).eq('is_read', false),
      ]);
      const pendingEvents = pendingRes.count ?? 0;
      const unreadFeedbacks = unreadRes.count ?? 0;
      return {
        pendingEvents,
        unreadFeedbacks,
        total: pendingEvents + unreadFeedbacks,
      };
    },
  });
}