import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase.js';
import { useAuth } from '../context/AuthContext.jsx';

/**
 * เชื่อมต่อ Supabase Realtime (postgres_changes) สำหรับ Admin และ Organizer
 * - จำกัดการเปิด WebSocket เฉพาะกลุ่มผู้ดูแล/ผู้จัด เพื่อไม่ให้เกินโควตา connection เมื่อมีนักศึกษาใช้งานพร้อมกัน 1,500–2,500 คน
 * - ใช้ debounce 350ms ต่อกลุ่มข้อมูลพร้อมรวม queryKey ที่เข้ามาระหว่างหน่วง (ไม่ทำ key ก่อนหน้าหาย)
 * - ตั้งชื่อ channel ไม่ซ้ำต่อการ mount เพื่อไม่ชนกับ removeChannel() ที่ทำงานแบบ async ตอนสลับไปหน้า /about หรือ StrictMode
 */
export function useRealtimeSync() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const timersRef = useRef({});
  const pendingKeysRef = useRef({});

  const role = profile?.role;
  const userId = profile?.id;

  useEffect(() => {
    if (!supabase || !userId || (role !== 'admin' && role !== 'organizer')) {
      return undefined;
    }

    const scheduleInvalidate = (group, keys) => {
      if (!pendingKeysRef.current[group]) {
        pendingKeysRef.current[group] = new Map();
      }
      for (const queryKey of keys) {
        pendingKeysRef.current[group].set(JSON.stringify(queryKey), queryKey);
      }
      if (timersRef.current[group]) clearTimeout(timersRef.current[group]);
      timersRef.current[group] = setTimeout(() => {
        delete timersRef.current[group];
        const batch = pendingKeysRef.current[group];
        delete pendingKeysRef.current[group];
        if (!batch) return;
        for (const queryKey of batch.values()) {
          queryClient.invalidateQueries({ queryKey });
        }
      }, 350);
    };

    const topic = `puatc-live-${role}-${userId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const channel = supabase
      .channel(topic)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'events' },
        (payload) => {
          const changedId = payload?.new?.id ?? payload?.old?.id;
          const keys = [['events'], ['public-calendar-events'], ['admin-pending-counts'], ['all-counts'], ['my-registrations']];
          keys.push(changedId ? ['event', changedId] : ['event']);
          scheduleInvalidate('events', keys);
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'event_levels' },
        (payload) => {
          const changedEventId = payload?.new?.event_id ?? payload?.old?.event_id;
          const keys = [['events'], ['public-calendar-events'], ['dept-counts'], ['event-counts'], ['all-counts'], ['my-registrations']];
          keys.push(changedEventId ? ['event', changedEventId] : ['event']);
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
      pendingKeysRef.current = {};
      supabase.removeChannel(channel);
    };
  }, [role, userId, queryClient]);
}
