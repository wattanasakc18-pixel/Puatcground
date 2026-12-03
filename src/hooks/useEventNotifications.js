import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useMyRegistrations } from './useQueries.js';
import { useToast } from '../components/ui/Toast.jsx';
import { fmtDate } from '../lib/format.js';

function normalizeTime(t, fallback) {
  if (!t) return fallback;
  const parts = String(t).trim().split(':');
  const hh = (parts[0] ?? '00').padStart(2, '0');
  const mm = (parts[1] ?? '00').padStart(2, '0');
  const ss = (parts[2] ?? '00').slice(0, 2).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

function readIdSet(key) {
  try {
    const raw = localStorage.getItem(key);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}

function writeIdSet(key, set) {
  try {
    localStorage.setItem(key, JSON.stringify([...set].slice(-200)));
  } catch {
    // ignore storage quota errors
  }
}

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

/**
 * แจ้งเตือนแบบเรียลไทม์เมื่อกิจกรรมที่ผู้ใช้ลงชื่อไว้
 * 1) เริ่มดำเนินการแล้ว (ถึงวันและเวลาเริ่ม)
 * 2) สิ้นสุดลงแล้ว (เลยวันและเวลาสิ้นสุด)
 */
export function useEventNotifications() {
  const { user } = useAuth();
  const toast = useToast();
  const regsQuery = useMyRegistrations(true);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [readVersion, setReadVersion] = useState(0);

  const readKey = user?.id ? `puatc_read_notifs_${user.id}` : null;
  const toastedKey = user?.id ? `puatc_toasted_notifs_${user.id}` : null;

  // อัปเดตเวลาทุก 30 วินาที เพื่อจับจังหวะเริ่ม/สิ้นสุดกิจกรรมอัตโนมัติ
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const readIds = useMemo(() => {
    void readVersion;
    return readKey ? readIdSet(readKey) : new Set();
  }, [readKey, readVersion]);

  const notifications = useMemo(() => {
    const regs = regsQuery.data ?? [];
    const items = [];
    const seen = new Set();

    for (const reg of regs) {
      if (reg.cancelled_at) continue;
      const el = reg.event_levels;
      const ev = el?.events;
      if (!el?.event_date || !ev?.id) continue;

      const startStr = normalizeTime(el.event_start_time, '00:00:00');
      const endStr = normalizeTime(el.event_end_time, '23:59:59');
      const startMs = new Date(`${el.event_date}T${startStr}+07:00`).getTime();
      const endMs = new Date(`${el.event_date}T${endStr}+07:00`).getTime();
      if (Number.isNaN(startMs) || Number.isNaN(endMs)) continue;

      const startLabel = el.event_start_time ? `${el.event_start_time.slice(0, 5)} น.` : fmtDate(el.event_date);
      const endLabel = el.event_end_time ? `${el.event_end_time.slice(0, 5)} น.` : fmtDate(el.event_date);

      // 0. ถูกหัวหน้าทีมเพิ่มชื่อเข้าทีม (แสดงย้อนหลังไม่เกิน 7 วัน)
      if (reg.team_id && reg.registered_by && reg.registered_by !== user?.id && reg.created_at) {
        const createdMs = new Date(reg.created_at).getTime();
        if (!Number.isNaN(createdMs) && nowMs - createdMs <= SEVEN_DAYS_MS) {
          const id = `team:${reg.id}`;
          if (!seen.has(id)) {
            seen.add(id);
            items.push({
              id,
              type: 'team_added',
              eventId: ev.id,
              eventTitle: ev.title,
              level: el.level,
              title: 'คุณถูกเพิ่มเข้าทีม',
              message: `คุณถูกเพิ่มเป็นสมาชิกทีมในกิจกรรม ${ev.title} (${el.level})`,
              timestamp: createdMs,
              isRecent: nowMs - createdMs <= TWENTY_FOUR_HOURS_MS,
              read: readIds.has(id),
            });
          }
        }
      }

      // กิจกรรมเริ่มดำเนินการแล้ว (แสดงย้อนหลังไม่เกิน 7 วัน)
      if (nowMs >= startMs && nowMs - startMs <= SEVEN_DAYS_MS) {
        const id = `start:${el.id}`;
        if (!seen.has(id)) {
          seen.add(id);
          items.push({
            id,
            type: 'started',
            eventId: ev.id,
            eventTitle: ev.title,
            level: el.level,
            title: 'กิจกรรมเริ่มดำเนินการแล้ว',
            message: `${ev.title} (${el.level}) เริ่มตั้งแต่เวลา ${startLabel}`,
            timestamp: startMs,
            isRecent: nowMs <= endMs,
            read: readIds.has(id),
          });
        }
      }

      // กิจกรรมสิ้นสุดลงแล้ว (แสดงย้อนหลังไม่เกิน 7 วัน)
      if (nowMs > endMs && nowMs - endMs <= SEVEN_DAYS_MS) {
        const id = `end:${el.id}`;
        if (!seen.has(id)) {
          seen.add(id);
          items.push({
            id,
            type: 'ended',
            eventId: ev.id,
            eventTitle: ev.title,
            level: el.level,
            title: 'กิจกรรมสิ้นสุดลงแล้ว',
            message: `${ev.title} (${el.level}) สิ้นสุดเมื่อเวลา ${endLabel}`,
            timestamp: endMs,
            isRecent: nowMs - endMs <= TWENTY_FOUR_HOURS_MS,
            read: readIds.has(id),
          });
        }
      }
    }

    items.sort((a, b) => b.timestamp - a.timestamp);
    return items;
  }, [regsQuery.data, nowMs, readIds, user?.id]);

  // เด้ง Toast แจ้งเตือนทันทีสำหรับเหตุการณ์ใหม่ที่เพิ่งเริ่มหรือเพิ่งจบ (ไม่เด้งซ้ำ)
  useEffect(() => {
    if (!toastedKey || !toast || notifications.length === 0) return;
    const toasted = readIdSet(toastedKey);
    let changed = false;

    for (const n of notifications) {
      if (n.isRecent && !toasted.has(n.id)) {
        toasted.add(n.id);
        changed = true;
        toast(
          n.type === 'team_added'
            ? `คุณถูกเพิ่มเข้าทีมในกิจกรรม "${n.eventTitle}"`
            : n.type === 'started'
              ? `กิจกรรม "${n.eventTitle}" เริ่มดำเนินการแล้ว`
              : `กิจกรรม "${n.eventTitle}" สิ้นสุดลงแล้ว`,
        );
      }
    }

    if (changed) writeIdSet(toastedKey, toasted);
  }, [notifications, toastedKey, toast]);

  const markRead = useCallback((id) => {
    if (!readKey) return;
    const set = readIdSet(readKey);
    set.add(id);
    writeIdSet(readKey, set);
    setReadVersion((v) => v + 1);
  }, [readKey]);

  const markAllRead = useCallback(() => {
    if (!readKey) return;
    const set = readIdSet(readKey);
    notifications.forEach((n) => set.add(n.id));
    writeIdSet(readKey, set);
    setReadVersion((v) => v + 1);
  }, [readKey, notifications]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  return { notifications, unreadCount, markRead, markAllRead };
}
