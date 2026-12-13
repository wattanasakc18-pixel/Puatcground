import { createClient } from 'jsr:@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const adminClient = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function sendEmail(type: string, to: string, data: Record<string, string>): Promise<boolean> {
  if (!to || !EMAIL_RE.test(to)) return false;
  const { error } = await adminClient.functions.invoke('send-email', { body: { type, to, data } });
  if (error) {
    console.warn(`send-email failed (${type} -> ${to}):`, error);
    return false;
  }
  return true;
}

function fmtThaiDate(input: string | null | undefined): string {
  if (!input) return '';
  const d = input.length === 10 ? new Date(`${input}T00:00:00+07:00`) : new Date(input);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('th-TH', {
    timeZone: 'Asia/Bangkok',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return json({ error: 'Method not allowed' }, 405);
  }

  try {
    // ตรวจสิทธิ์ — ต้องเป็น admin
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return json({ error: 'Unauthorized' }, 401);

    const callerClient = createClient(SUPABASE_URL, ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user: caller } } = await callerClient.auth.getUser();
    if (!caller) return json({ error: 'Unauthorized' }, 401);

    const { data: callerProfile } = await adminClient.from('profiles').select('role').eq('id', caller.id).single();
    if (callerProfile?.role !== 'admin') return json({ error: 'Forbidden' }, 403);

    const { event_id } = await req.json();
    if (!event_id) return json({ error: 'missing event_id' }, 400);

    // ดึงข้อมูลกิจกรรมพร้อมระดับที่เปิดรับ และตรวจว่าได้รับอนุมัติแล้วจริง
    const { data: event } = await adminClient
      .from('events')
      .select('*, profiles(first_name, last_name, email), event_levels(level, event_date, reg_close_at)')
      .eq('id', event_id)
      .single();

    if (!event) return json({ error: 'event not found' }, 404);
    if (event.approval_status !== 'approved') {
      return json({ error: 'event is not approved yet' }, 400);
    }

    // กันการส่งแจ้งเตือนซ้ำระดับฐานข้อมูล (ปลอดภัยแม้มีแอดมินหลายคนหรือเปิดคนละเครื่อง)
    let hasBroadcastLogTable = true;
    const { error: lockErr } = await adminClient
      .from('event_broadcast_logs')
      .insert({ event_id, sent_by: caller.id });

    if (lockErr) {
      if (lockErr.code === '23505') {
        return json({
          ok: true,
          alreadySent: true,
          notified: 0,
          sentStudents: 0,
          totalStudents: 0,
          creatorNotified: false,
        });
      }
      // กรณียังไม่ได้รัน migration สร้างตาราง event_broadcast_logs ให้ทำงานต่อได้
      if (lockErr.code === '42P01' || lockErr.code === 'PGRST205') {
        hasBroadcastLogTable = false;
        console.warn('event_broadcast_logs table not found; proceeding without DB lock');
      } else {
        throw lockErr;
      }
    }

    const eventTitle = String(event.title ?? 'กิจกรรมใหม่');
    const academicYear = String(event.academic_year ?? '');
    const levels = (event.event_levels ?? []) as Array<{
      level?: string;
      event_date?: string;
      reg_close_at?: string;
    }>;
    const openLevels = [...new Set(levels.map((l) => l.level).filter(Boolean) as string[])];
    const levelStr = openLevels.length > 0 ? openLevels.join(' / ') : 'ทุกระดับ';
    const firstLevel = levels[0];
    const eventDateStr = fmtThaiDate(firstLevel?.event_date) || (academicYear ? `ปีการศึกษา ${academicYear}` : '');
    const closeDateStr = fmtThaiDate(firstLevel?.reg_close_at) || 'ตามประกาศ';

    let creatorNotified = false;
    let sentStudents = 0;

    try {
      // 1. แจ้ง organizer ที่สร้างกิจกรรม
      const creatorEmailRaw = String(event.profiles?.email ?? '').trim();
      const creatorEmailKey = creatorEmailRaw.toLowerCase();
      const creatorName = `${event.profiles?.first_name ?? ''} ${event.profiles?.last_name ?? ''}`.trim() || 'ผู้จัดกิจกรรม';
      if (creatorEmailRaw && EMAIL_RE.test(creatorEmailRaw)) {
        creatorNotified = await sendEmail('event_approved', creatorEmailRaw, {
          name: creatorName,
          eventTitle,
          academicYear,
          level: levelStr,
        });
      }

      // 2. ดึงรายชื่อนักศึกษาเฉพาะระดับที่เปิดรับ (แบ่งหน้าทีละ 1,000 แถว รองรับ 2,500+ คน)
      const students: Array<{ first_name?: string; last_name?: string; email?: string }> = [];
      for (let from = 0; ; from += 1000) {
        let query = adminClient
          .from('profiles')
          .select('first_name, last_name, email')
          .eq('role', 'student')
          .neq('email', '')
          .order('id', { ascending: true })
          .range(from, from + 999);

        if (openLevels.length > 0) {
          query = query.in('level', openLevels);
        }

        const { data: chunk, error: chunkErr } = await query;
        if (chunkErr) throw chunkErr;
        if (!chunk || chunk.length === 0) break;
        students.push(...chunk);
        if (chunk.length < 1000) break;
      }

      // กรองอีเมลว่าง อีเมลผิดรูปแบบ และอีเมลซ้ำ
      const seen = new Set<string>();
      const notifyList: Array<{ email: string; name: string }> = [];
      for (const s of students) {
        const raw = String(s.email ?? '').trim();
        const key = raw.toLowerCase();
        if (!raw || !EMAIL_RE.test(raw) || key === creatorEmailKey || seen.has(key)) continue;
        seen.add(key);
        notifyList.push({
          email: raw,
          name: `${s.first_name ?? ''} ${s.last_name ?? ''}`.trim() || 'นักศึกษา',
        });
      }

      // ส่งเป็นชุด (batch 10) เพื่อไม่ให้ timeout
      const BATCH_SIZE = 10;
      for (let i = 0; i < notifyList.length; i += BATCH_SIZE) {
        const batch = notifyList.slice(i, i + BATCH_SIZE);
        const results = await Promise.allSettled(
          batch.map((s) =>
            sendEmail('new_event_notify', s.email, {
              name: s.name,
              eventTitle,
              academicYear,
              eventDate: eventDateStr,
              closeDate: closeDateStr,
              level: levelStr,
            })
          ),
        );
        for (const r of results) {
          if (r.status === 'fulfilled' && r.value) sentStudents += 1;
        }
      }

      const notified = sentStudents + (creatorNotified ? 1 : 0);

      if (hasBroadcastLogTable) {
        if (notified === 0 && (notifyList.length > 0 || creatorEmailRaw)) {
          // ส่งไม่สำเร็จเลยแม้แต่ฉบับเดียว ให้ปลดล็อกเผื่อแอดมินลองส่งใหม่ภายหลัง
          await adminClient.from('event_broadcast_logs').delete().eq('event_id', event_id);
        } else {
          await adminClient
            .from('event_broadcast_logs')
            .update({ notified_count: notified, total_targets: notifyList.length })
            .eq('event_id', event_id);
        }
      }

      return json({
        ok: true,
        alreadySent: false,
        notified,
        sentStudents,
        totalStudents: notifyList.length,
        creatorNotified,
      });
    } catch (sendErr) {
      if (hasBroadcastLogTable && sentStudents === 0 && !creatorNotified) {
        await adminClient.from('event_broadcast_logs').delete().eq('event_id', event_id);
      }
      throw sendErr;
    }
  } catch (err) {
    console.error('notify-event-approved error:', err);
    return json({ error: String(err) }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
  });
}
