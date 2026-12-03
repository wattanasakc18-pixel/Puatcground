import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase.js';
import { useAuth } from '../context/AuthContext.jsx';

/**
 * เชื่อมต่อ Supabase Realtime (postgres_changes) สำหรับ Admin และ Organizer
 * - จำกัดการเปิด WebSocket เฉพาะกลุ่มผู้ดูแล/ผู้จัด เพื่อไม่ให้เกินโควตา connection เมื่อมีนักศึกษาใช้งานพร้อมกัน 1,500–2,500 คน
 * - ใช้ debounce 350ms ต่อกลุ่มข้อมูล กันการยิง query ซ้ำซ้อนเมื่อมีการลงชื่อพร้อมกันหลายคน
 * - ถ้าย้งไม่ได้เปิด Realtime publication ในฐานข้อมูล จะไม่เกิด error และ fallback ไปใช้ React Query auto-sync อัตโนมัติ
 */
export function useRealtimeSync() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const timersRef = useRef({});

  const role = profile?.role;
  const userId = profile?.id;

  useEffect(() => {
    if (!supabase || !userId || (role !== 'admin' && role !== 'organizer')) {
      return undefined;
    }

    const scheduleInvalidate = (group, keys) => {
      if (timersRef.current[group]) clearTimeout(timersRef.current[group]);
      timersRef.current[group] = setTimeout(() => {
        delete timersRef.current[group];
        for (const queryKey of keys) {
          queryClient.invalidateQueries({ queryKey });
        }
      }, 350);
    };

    const channel = supabase
      .channel(`puatc-live-${role}-${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'events' },
        (payload) => {
          const changedId = payload?.new?.id ?? payload?.old?.id;
          const keys = [['events'], ['admin-pending-counts'], ['all-counts']];
          if (changedId) keys.push(['event', changedId]);
          scheduleInvalidate('events', keys);
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'event_levels' },
        (payload) => {
          const changedEventId = payload?.new?.event_id ?? payload?.old?.event_id;
          const keys = [['events'], ['dept-counts'], ['event-counts'], ['all-counts']];
          if (changedEventId) keys.push(['event', changedEventId]);
          scheduleInvalidate('event_levels', keys);
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'registrations' },
        () => {
          scheduleInvalidate('registrations', [
            ['roster'],
            ['event-counts'],
            ['dept-counts'],
            ['all-counts'],
            ['my-registrations'],
          ]);
        },
      );

    if (role === 'admin') {
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'feedbacks' },
        () => {
          scheduleInvalidate('feedbacks', [
            ['feedbacks'],
            ['admin-pending-counts'],
          ]);
        },
      );
    }

    channel.subscribe();

    return () => {
      Object.values(timersRef.current).forEach(clearTimeout);
      timersRef.current = {};
      supabase.removeChannel(channel);
    };
  }, [role, userId, queryClient]);
}
