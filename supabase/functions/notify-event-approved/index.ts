import { createClient } from 'jsr:@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const adminClient = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function sendEmail(type: string, to: string, data: Record<string, string>): Promise<boolean> {
  if (!to) return false;
  const { error } = await adminClient.functions.invoke('send-email', { body: { type, to, data } });
  if (error) {
    console.warn(`send-email failed (${type} -> ${to}):`, error);
    return false;
  }
  return true;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: CORS_HEADERS });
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

    // ดึงข้อมูลกิจกรรมและตรวจว่าได้รับอนุมัติแล้วจริง
    const { data: event } = await adminClient
      .from('events')
      .select('*, profiles(first_name, last_name, email)')
      .eq('id', event_id)
      .single();

    if (!event) return json({ error: 'event not found' }, 404);
    if (event.approval_status !== 'approved') {
      return json({ error: 'event is not approved yet' }, 400);
    }

    const eventTitle = String(event.title ?? '');
    const academicYear = String(event.academic_year ?? '');

    // 1. แจ้ง organizer ที่สร้างกิจกรรม
    let notified = 0;
    const creatorEmailRaw = String(event.profiles?.email ?? '').trim();
    const creatorEmailKey = creatorEmailRaw.toLowerCase();
    const creatorName = `${event.profiles?.first_name ?? ''} ${event.profiles?.last_name ?? ''}`.trim() || 'ผู้จัดกิจกรรม';
    if (creatorEmailRaw) {
      if (await sendEmail('event_approved', creatorEmailRaw, { name: creatorName, eventTitle, academicYear })) {
        notified += 1;
      }
    }

    // 2. ดึงรายชื่อนักศึกษาแบบแบ่งหน้าทีละ 1,000 แถว (รองรับ 1,500–2,500+ คน ไม่ติดลิมิต 1,000 แถว)
    const students: Array<{ first_name?: string; last_name?: string; email?: string }> = [];
    for (let from = 0; ; from += 1000) {
      const { data: chunk, error: chunkErr } = await adminClient
        .from('profiles')
        .select('first_name, last_name, email')
        .eq('role', 'student')
        .neq('email', '')
        .order('id', { ascending: true })
        .range(from, from + 999);
      if (chunkErr) throw chunkErr;
      if (!chunk || chunk.length === 0) break;
      students.push(...chunk);
      if (chunk.length < 1000) break;
    }

    // กรองอีเมลว่างและอีเมลซ้ำ
    const seen = new Set<string>();
    const notifyList: Array<{ email: string; name: string }> = [];
    for (const s of students) {
      const raw = String(s.email ?? '').trim();
      const key = raw.toLowerCase();
      if (!raw || key === creatorEmailKey || seen.has(key)) continue;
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
        batch.map((s) => sendEmail('new_event_notify', s.email, { name: s.name, eventTitle, academicYear })),
      );
      for (const r of results) {
        if (r.status === 'fulfilled' && r.value) notified += 1;
      }
    }

    return json({ ok: true, notified, totalStudents: notifyList.length });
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
