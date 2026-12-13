import { createClient } from 'jsr:@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const CRON_SECRET = Deno.env.get('CRON_SECRET') ?? '';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BATCH_SIZE = 10;

const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

function safeEqual(a: string, b: string): boolean {
  if (!a || !b) return false;
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i += 1) {
    diff |= ab[i] ^ bb[i];
  }
  return diff === 0;
}

async function sendEmail(type: string, to: string, data: Record<string, string>): Promise<boolean> {
  if (!to || !EMAIL_RE.test(to)) return false;
  try {
    const { error } = await admin.functions.invoke('send-email', { body: { type, to, data } });
    if (error) {
      console.error(`sendEmail failed for ${to}:`, error);
      return false;
    }
    return true;
  } catch (e) {
    console.error(`sendEmail failed for ${to}:`, e);
    return false;
  }
}

function fullName(p: { first_name?: string; last_name?: string } | null) {
  if (!p) return 'นักศึกษา';
  return `${p.first_name ?? ''} ${p.last_name ?? ''}`.trim() || 'นักศึกษา';
}

function fmtThaiDate(dateStr: string) {
  return new Date(`${dateStr}T00:00:00+07:00`).toLocaleDateString('th-TH', {
    timeZone: 'Asia/Bangkok', day: 'numeric', month: 'long', year: 'numeric',
  });
}

function fmtThaiTime(timeStr: string) {
  return timeStr.slice(0, 5) + ' น.';
}

function bkkDateOffset(baseBkk: Date, deltaDays: number) {
  return new Date(baseBkk.getTime() + deltaDays * 24 * 3600 * 1000).toISOString().slice(0, 10);
}

function normalizeTime(t: string, fallback: string) {
  const parts = String(t || fallback).trim().split(':');
  const hh = (parts[0] ?? '00').padStart(2, '0');
  const mm = (parts[1] ?? '00').padStart(2, '0');
  const ss = (parts[2] ?? '00').slice(0, 2).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

function toBkkMs(dateStr: string, timeStr: string) {
  return new Date(`${dateStr}T${normalizeTime(timeStr, '00:00:00')}+07:00`).getTime();
}

type Recipient = {
  userId: string;
  email: string;
  name: string;
};

async function fetchActiveRegistrations(eventLevelId: string): Promise<Recipient[]> {
  const result: Recipient[] = [];
  for (let from = 0; ; from += 1000) {
    const { data: chunk, error } = await admin
      .from('registrations')
      .select('user_id, profiles!user_id(first_name, last_name, email)')
      .eq('event_level_id', eventLevelId)
      .is('cancelled_at', null)
      .order('id', { ascending: true })
      .range(from, from + 999);
    if (error) {
      console.error('fetchActiveRegistrations error:', error);
      break;
    }
    if (!chunk || chunk.length === 0) break;
    for (const reg of chunk) {
      const p = reg.profiles as { first_name?: string; last_name?: string; email?: string } | null;
      const email = p?.email?.trim() ?? '';
      if (!email || !EMAIL_RE.test(email)) continue;
      result.push({ userId: String(reg.user_id), email, name: fullName(p) });
    }
    if (chunk.length < 1000) break;
  }
  return result;
}

async function fetchUnregisteredStudents(eventLevelId: string, levelName: string): Promise<Recipient[]> {
  // ดึงรหัสผู้ใช้ที่ลงชื่อแล้วในระดับนี้เพื่อคัดออก (เฉพาะคนที่ยังไม่ลงชื่อเท่านั้นที่จะได้เมลเตือนใกล้ปิดรับสมัคร)
  const registeredIds = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const { data: regs, error } = await admin
      .from('registrations')
      .select('user_id')
      .eq('event_level_id', eventLevelId)
      .is('cancelled_at', null)
      .order('id', { ascending: true })
      .range(from, from + 999);
    if (error) {
      console.error('fetchRegisteredIds error:', error);
      break;
    }
    if (!regs || regs.length === 0) break;
    for (const r of regs) registeredIds.add(String(r.user_id));
    if (regs.length < 1000) break;
  }

  const targets: Recipient[] = [];
  for (let from = 0; ; from += 1000) {
    let query = admin
      .from('profiles')
      .select('id, first_name, last_name, email')
      .eq('role', 'student')
      .neq('email', '')
      .order('id', { ascending: true })
      .range(from, from + 999);
    if (levelName) {
      query = query.eq('level', levelName);
    }
    const { data: chunk, error } = await query;
    if (error) {
      console.error('fetchUnregisteredStudents error:', error);
      break;
    }
    if (!chunk || chunk.length === 0) break;
    for (const s of chunk) {
      const uid = String(s.id);
      if (registeredIds.has(uid)) continue;
      const email = String(s.email ?? '').trim();
      if (!email || !EMAIL_RE.test(email)) continue;
      targets.push({ userId: uid, email, name: fullName(s) });
    }
    if (chunk.length < 1000) break;
  }
  return targets;
}

async function sendWithDedupLog(
  eventLevelId: string,
  kind: 'closing_soon' | 'starting' | 'ended',
  recipients: Recipient[],
  templateType: string,
  buildData: (r: Recipient) => Record<string, string>,
): Promise<number> {
  let sentCount = 0;

  for (let i = 0; i < recipients.length; i += BATCH_SIZE) {
    const batch = recipients.slice(i, i + BATCH_SIZE);
    const results = await Promise.allSettled(
      batch.map(async (r) => {
        const { error: logErr } = await admin
          .from('event_notification_logs')
          .insert({ event_level_id: eventLevelId, user_id: r.userId, kind });
        if (logErr) return false; // เคยส่งไปแล้ว (unique conflict)

        const ok = await sendEmail(templateType, r.email, buildData(r));
        if (!ok) {
          // ส่งไม่สำเร็จจริง ให้ลบ log ออกเพื่อให้รอบถัดไปลองส่งใหม่ได้
          await admin
            .from('event_notification_logs')
            .delete()
            .eq('event_level_id', eventLevelId)
            .eq('user_id', r.userId)
            .eq('kind', kind);
          return false;
        }
        return true;
      }),
    );

    for (const res of results) {
      if (res.status === 'fulfilled' && res.value) sentCount += 1;
    }
  }

  return sentCount;
}

Deno.serve(async (req) => {
  // ป้องกันการเรียกจากภายนอกโดยไม่ได้รับอนุญาต
  const auth = req.headers.get('Authorization') ?? '';
  const validTokens = [SERVICE_ROLE_KEY, CRON_SECRET].filter(Boolean);
  const authorized = validTokens.some((tok) => safeEqual(auth, `Bearer ${tok}`));
  if (!authorized) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const nowMs = Date.now();
  const nowBKK = new Date(nowMs + 7 * 3600 * 1000);
  const yesterdayDate = bkkDateOffset(nowBKK, -1);
  const todayDate = bkkDateOffset(nowBKK, 0);
  const tomorrowDate = bkkDateOffset(nowBKK, 1);
  const currentHour = nowBKK.getUTCHours();

  let closingSent = 0;
  let startingSent = 0;
  let endedSent = 0;

  // ── 1. ใกล้ปิดรับสมัคร (ปิดพรุ่งนี้) — รันตอน 08:00-08:59 Bangkok ─────────
  // ส่งเฉพาะนักศึกษาระดับนั้นที่ "ยังไม่ได้ลงชื่อ" และกันส่งซ้ำด้วย event_notification_logs (kind = 'closing_soon')
  if (currentHour === 8) {
    const { data: closingLevels, error: closingErr } = await admin
      .from('event_levels')
      .select('id, level, reg_close_at, event_id, events!inner(title, approval_status)')
      .eq('events.approval_status', 'approved')
      .gte('reg_close_at', `${tomorrowDate}T00:00:00+07:00`)
      .lte('reg_close_at', `${tomorrowDate}T23:59:59.999+07:00`);

    if (closingErr) console.error('closing_soon query error:', closingErr);

    for (const level of closingLevels ?? []) {
      const event = level.events as { title: string } | null;
      const targets = await fetchUnregisteredStudents(level.id, String(level.level ?? ''));
      closingSent += await sendWithDedupLog(
        level.id,
        'closing_soon',
        targets,
        'closing_soon',
        (r) => ({
          name: r.name,
          eventTitle: event?.title ?? '',
          closeDate: fmtThaiDate(tomorrowDate),
        }),
      );
    }
    console.log(`closing_soon: checked ${closingLevels?.length ?? 0} levels, sent ${closingSent}`);
  }

  // ── 2. ดึงระดับกิจกรรมที่อนุมัติแล้วช่วงเมื่อวาน–พรุ่งนี้ (รองรับข้ามเที่ยงคืนได้แม่นยำ) ──
  const { data: nearbyLevels, error: nearbyErr } = await admin
    .from('event_levels')
    .select('id, level, event_date, event_start_time, event_end_time, event_id, events!inner(title, approval_status)')
    .eq('events.approval_status', 'approved')
    .in('event_date', [yesterdayDate, todayDate, tomorrowDate]);

  if (nearbyErr) console.error('nearbyLevels query error:', nearbyErr);

  // แจ้งเตือนก่อนกิจกรรมเริ่ม 10–25 นาที (kind = 'starting' ไม่ชนกับ pg_cron ที่ส่งหลังเริ่ม)
  const startingLevels = (nearbyLevels ?? []).filter((l) => {
    if (!l.event_start_time || !l.event_date) return false;
    const startMs = toBkkMs(l.event_date, l.event_start_time);
    return startMs >= nowMs + 10 * 60_000 && startMs <= nowMs + 25 * 60_000;
  });

  for (const level of startingLevels) {
    const event = level.events as { title: string } | null;
    const targets = await fetchActiveRegistrations(level.id);
    startingSent += await sendWithDedupLog(
      level.id,
      'starting',
      targets,
      'event_starting',
      (r) => ({
        name: r.name,
        eventTitle: event?.title ?? '',
        eventDate: fmtThaiDate(level.event_date),
        startTime: fmtThaiTime(level.event_start_time),
        level: level.level,
      }),
    );
  }

  // ── 3. แจ้งเตือนหลังกิจกรรมจบแล้ว (ภายใน 15 นาทีที่ผ่านมา ไม่ส่งก่อนจบ) ──
  const endedLevels = (nearbyLevels ?? []).filter((l) => {
    if (!l.event_end_time || !l.event_date) return false;
    const endMs = toBkkMs(l.event_date, l.event_end_time);
    return endMs <= nowMs && endMs >= nowMs - 15 * 60_000;
  });

  for (const level of endedLevels) {
    const event = level.events as { title: string } | null;
    const targets = await fetchActiveRegistrations(level.id);
    endedSent += await sendWithDedupLog(
      level.id,
      'ended',
      targets,
      'event_ended',
      (r) => ({
        name: r.name,
        eventTitle: event?.title ?? '',
        eventDate: fmtThaiDate(level.event_date),
      }),
    );
  }

  console.log(`cron done: closingSent=${closingSent}, startingSent=${startingSent}, endedSent=${endedSent}`);
  return new Response(
    JSON.stringify({
      ok: true,
      closingSent,
      starting: startingLevels.length,
      startingSent,
      ended: endedLevels.length,
      endedSent,
    }),
    { headers: { 'Content-Type': 'application/json' } },
  );
});
