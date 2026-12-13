import { supabase } from '../lib/supabase.js';
import { stripHtmlBrackets } from '../lib/sanitize.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * ส่งอีเมลผ่าน Edge Function send-email
 * type: 'registered' | 'closing_soon' | 'event_ended' | 'event_open' | 'password_reset'
 * to: อีเมลผู้รับ
 * data: ข้อมูลสำหรับ template (กรองอักขระ < > กัน HTML Injection ทุกฟิลด์)
 */
export async function sendEmail(type, to, data = {}) {
  const recipient = String(to ?? '').trim();
  if (!recipient || !EMAIL_RE.test(recipient)) return; // ไม่มีอีเมลหรือรูปแบบไม่ถูกต้อง ข้ามไป
  // อย่าตัด < > ออกจากรหัสผ่านจริง (ฝั่ง Edge Function ทำ escapeHtml ให้อยู่แล้ว)
  const safeData = Object.fromEntries(
    Object.entries(data ?? {}).map(([k, v]) => [k, k === 'newPassword' ? String(v ?? '') : stripHtmlBrackets(v)]),
  );
  const { error } = await supabase.functions.invoke('send-email', {
    body: { type, to: recipient, data: safeData },
  });
  if (error) throw error;
}

// ── Helpers สำหรับแต่ละ event ────────────────────────────────────────────────

export function emailRegistered({ email, name, eventTitle, eventDate, level }) {
  return sendEmail('registered', email, { name, eventTitle, eventDate, level });
}

export function emailClosingSoon({ email, name, eventTitle, closeDate }) {
  return sendEmail('closing_soon', email, { name, eventTitle, closeDate });
}

export function emailEventEnded({ email, name, eventTitle, eventDate }) {
  return sendEmail('event_ended', email, { name, eventTitle, eventDate });
}

export function emailEventOpen({ email, name, eventTitle, eventDate, closeDate, level }) {
  return sendEmail('event_open', email, { name, eventTitle, eventDate, closeDate, level });
}

export function emailPasswordReset({ email, name, newPassword }) {
  return sendEmail('password_reset', email, { name, newPassword });
}

/**
 * แจ้งเตือนทางอีเมลให้สมาชิกที่ถูกหัวหน้าทีมเพิ่มชื่อเข้าทีมผ่าน RPC ฝั่งเซิร์ฟเวอร์
 * (ไม่เปิดเผยอีเมลเพื่อนให้เบราว์เซอร์ และทำงานได้ทั้งนักศึกษาและผู้ดูแลระบบ)
 */
export async function notifyTeamMembersAdded({ eventLevelId, memberIds = [] }) {
  const uniqueIds = [...new Set(memberIds.filter(Boolean))];
  if (!eventLevelId || uniqueIds.length === 0) return;

  const { error } = await supabase.rpc('notify_team_members_added', {
    p_event_level_id: eventLevelId,
    p_member_ids: uniqueIds,
  });
  if (error) throw error;
}

/**
 * แจ้งเตือนผู้จัดกิจกรรม + นักศึกษาในระดับที่เปิดรับ ผ่าน Edge Function ฝั่งเซิร์ฟเวอร์
 * (ทำงานต่อได้แม้แอดมินปิดแท็บ, กรองเฉพาะระดับ ปวช./ปวส. ที่เปิดรับ, และกันส่งซ้ำระดับฐานข้อมูล)
 */
export async function notifyEventApproved(eventId) {
  if (!eventId) throw new Error('missing eventId');

  const { data, error } = await supabase.functions.invoke('notify-event-approved', {
    body: { event_id: eventId },
  });
  if (error) throw error;

  const sentStudents = Number(data?.sentStudents ?? 0);
  const creatorNotified = Boolean(data?.creatorNotified);
  const notified = Number(data?.notified ?? sentStudents + (creatorNotified ? 1 : 0));

  return {
    success: true,
    alreadySent: Boolean(data?.alreadySent),
    totalStudents: Number(data?.totalStudents ?? 0),
    sentStudents,
    sentCount: notified,
    creatorNotified,
  };
}
