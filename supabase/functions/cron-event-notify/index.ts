import { createClient } from 'jsr:@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const CRON_SECRET = Deno.env.get('CRON_SECRET') ?? '';

const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function sendEmail(type: string, to: string, data: Record<string, string>): Promise<boolean> {
  if (!to) return false;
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

Deno.serve(async (req) => {
  // ป้องกันการเรียกจากภายนอกโดยไม่ได้รับอนุญาต
  const auth = req.headers.get('Authorization') ?? '';
  const validTokens = [SERVICE_ROLE_KEY, CRON_SECRET].filter(Boolean);
  const authorized = validTokens.some((tok) => auth === `Bearer ${tok}`);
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

  // ── 1. ใกล้ปิดรับสมัคร (ปิดพรุ่งนี้) — รันตอน 08:00-08:59 Bangkok ─────────
  if (currentHour === 8) {
    const { data: closingLevels, error: closingErr } = await admin
      .from('event_levels')
      .select('id, level, reg_close_at, event_id, events!inner(title, approval_status)')
      .eq('events.approval_status', 'approved')
      .gte('reg_close_at', `${tomorrowDate}T00:00:00+07:00`)
      .lte('reg_close_at', `${tomorrowDate}T23:59:59.999+07:00`);

    if (closingErr) console.error('closing_soon query error:', closingErr);

    for (const level of closingLevels ?? []) {
      const { data: regs, error: regErr } = await admin
        .from('registrations')
        .select('user_id, profiles!user_id(first_name, last_name, email)')
        .eq('event_level_id', level.id)
        .is('cancelled_at', null);
      if (regErr) {
        console.error('closing_soon regs error:', regErr);
        continue;
      }

      const event = level.events as { title: string } | null;
      for (const reg of regs ?? []) {
        const p = reg.profiles as { first_name?: string; last_name?: string; email?: string } | null;
        const email = p?.email?.trim();
        if (!email) continue;
        await sendEmail('closing_soon', email, {
          name: fullName(p),
          eventTitle: event?.title ?? '',
          closeDate: fmtThaiDate(tomorrowDate),
        });
      }
    }
    console.log(`closing_soon: checked ${closingLevels?.length ?? 0} levels`);
  }

  // ── 2. ดึงระดับกิจกรรมที่อนุมัติแล้วช่วงเมื่อวาน–พรุ่งนี้ (รองรับข้ามเที่ยงคืนได้แม่นยำ) ──
  const { data: nearbyLevels, error: nearbyErr } = await admin
    .from('event_levels')
    .select('id, level, event_date, event_start_time, event_end_time, event_id, events!inner(title, approval_status)')
    .eq('events.approval_status', 'approved')
    .in('event_date', [yesterdayDate, todayDate, tomorrowDate]);

  if (nearbyErr) console.error('nearbyLevels query error:', nearbyErr);

  // แจ้งเตือนก่อนกิจกรรมเริ่ม 10–25 นาที (ใช้ตาราง event_notification_logs กันส่งซ้ำ)
  const startingLevels = (nearbyLevels ?? []).filter((l) => {
    if (!l.event_start_time || !l.event_date) return false;
    const startMs = toBkkMs(l.event_date, l.event_start_time);
    return startMs >= nowMs + 10 * 60_000 && startMs <= nowMs + 25 * 60_000;
  });

  for (const level of startingLevels) {
    const { data: regs, error: regErr } = await admin
      .from('registrations')
      .select('user_id, profiles!user_id(first_name, last_name, email)')
      .eq('event_level_id', level.id)
      .is('cancelled_at', null);
    if (regErr) {
      console.error('starting regs error:', regErr);
      continue;
    }

    const event = level.events as { title: string } | null;
    for (const reg of regs ?? []) {
      const p = reg.profiles as { first_name?: string; last_name?: string; email?: string } | null;
      const email = p?.email?.trim();
      if (!email) continue;

      const { error: logErr } = await admin
        .from('event_notification_logs')
        .insert({ event_level_id: level.id, user_id: reg.user_id, kind: 'started' });
      if (logErr) continue; // ส่งไปแล้วหรือ insert ซ้ำ

      await sendEmail('event_starting', email, {
        name: fullName(p),
        eventTitle: event?.title ?? '',
        eventDate: fmtThaiDate(level.event_date),
        startTime: fmtThaiTime(level.event_start_time),
        level: level.level,
      });
    }
  }

  // ── 3. แจ้งเตือนหลังกิจกรรมจบแล้ว (ภายใน 15 นาทีที่ผ่านมา ไม่ส่งก่อนจบ) ──
  const endedLevels = (nearbyLevels ?? []).filter((l) => {
    if (!l.event_end_time || !l.event_date) return false;
    const endMs = toBkkMs(l.event_date, l.event_end_time);
    return endMs <= nowMs && endMs >= nowMs - 15 * 60_000;
  });

  for (const level of endedLevels) {
    const { data: regs, error: regErr } = await admin
      .from('registrations')
      .select('user_id, profiles!user_id(first_name, last_name, email)')
      .eq('event_level_id', level.id)
      .is('cancelled_at', null);
    if (regErr) {
      console.error('ended regs error:', regErr);
      continue;
    }

    const event = level.events as { title: string } | null;
    for (const reg of regs ?? []) {
      const p = reg.profiles as { first_name?: string; last_name?: string; email?: string } | null;
      const email = p?.email?.trim();
      if (!email) continue;

      const { error: logErr } = await admin
        .from('event_notification_logs')
        .insert({ event_level_id: level.id, user_id: reg.user_id, kind: 'ended' });
      if (logErr) continue;

      await sendEmail('event_ended', email, {
        name: fullName(p),
        eventTitle: event?.title ?? '',
        eventDate: fmtThaiDate(level.event_date),
      });
    }
  }

  console.log(`cron done: starting=${startingLevels.length}, ended=${endedLevels.length}`);
  return new Response(JSON.stringify({ ok: true, starting: startingLevels.length, ended: endedLevels.length }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
