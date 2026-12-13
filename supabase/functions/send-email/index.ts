import { createClient } from 'jsr:@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const INTERNAL_EMAIL_SECRET = Deno.env.get('INTERNAL_EMAIL_SECRET') ?? '';
const CRON_SECRET = Deno.env.get('CRON_SECRET') ?? '';
const BREVO_API_KEY = Deno.env.get('BREVO_API_KEY') ?? '';
const FROM_EMAIL = Deno.env.get('FROM_EMAIL') ?? 'puatc8508@gmail.com';
const FROM_NAME = 'Puatc Ground · วิทยาลัยเทคนิคปัว';
const COLLEGE_LOGO_URL = 'https://puatcground.vercel.app/logo.png';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-internal-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const adminClient = SUPABASE_URL && SERVICE_ROLE_KEY
  ? createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
  : null;

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
  });
}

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

function cleanSubjectText(value: unknown): string {
  return String(value ?? '').replace(/[\r\n]+/g, ' ').trim();
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

type FieldReader = (key: string) => string;

function renderEmailLayout({
  fallbackBg,
  headerBg,
  title,
  bodyHtml,
}: {
  fallbackBg: string;
  headerBg: string;
  title: string;
  bodyHtml: string;
}): string {
  return `
    <div style="font-family:'Noto Sans Thai',Tahoma,sans-serif;max-width:560px;margin:0 auto;color:#1e293b">
      <div style="background-color:${fallbackBg};background:${headerBg};padding:22px 24px;border-radius:14px 14px 0 0">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
          <tr>
            <td width="56" valign="middle" style="padding-right:14px">
              <div style="width:52px;height:52px;border-radius:50%;background:#ffffff;padding:4px;box-sizing:border-box;text-align:center;box-shadow:0 2px 8px rgba(15,23,42,0.18)">
                <img src="${COLLEGE_LOGO_URL}" alt="ตราวิทยาลัยเทคนิคปัว" width="44" height="44" style="display:block;width:44px;height:44px;border-radius:50%;object-fit:contain;margin:0 auto" />
              </div>
            </td>
            <td valign="middle">
              <div style="color:rgba(255,255,255,0.88);font-size:12px;font-weight:600;letter-spacing:0.2px;margin-bottom:4px">
                Puatc Ground · วิทยาลัยเทคนิคปัว
              </div>
              <h1 style="color:#ffffff;margin:0;font-size:20px;line-height:1.3">${title}</h1>
            </td>
          </tr>
        </table>
      </div>
      <div style="background:#f8fafc;padding:24px;border-radius:0 0 14px 14px;border:1px solid #e2e8f0;border-top:0">
        ${bodyHtml}
        <p style="color:#94a3b8;font-size:12px;margin:24px 0 0;padding-top:16px;border-top:1px solid #e2e8f0">
          ระบบลงชื่อตัวแทนทำกิจกรรม · Puatc Ground (วิทยาลัยเทคนิคปัว)
        </p>
      </div>
    </div>`;
}

const TEMPLATES: Record<string, (h: FieldReader, r: FieldReader) => { subject: string; html: string }> = {
  registered: (h, r) => ({
    subject: `✅ ลงชื่อกิจกรรม "${r('eventTitle')}" สำเร็จแล้ว`,
    html: renderEmailLayout({
      fallbackBg: '#2563eb',
      headerBg: 'linear-gradient(135deg,#2563eb,#4f46e5)',
      title: 'ลงชื่อสำเร็จ ✅',
      bodyHtml: `
        <p style="color:#1e293b;margin-top:0">สวัสดี <strong>${h('name')}</strong></p>
        <p style="color:#475569">คุณได้ลงชื่อเข้าร่วมกิจกรรม <strong>${h('eventTitle')}</strong> เรียบร้อยแล้ว</p>
        <div style="background:white;border:1px solid #e2e8f0;border-radius:10px;padding:16px;margin:16px 0">
          <p style="margin:4px 0;color:#64748b;font-size:14px">📅 วันที่จัด: <strong style="color:#1e293b">${h('eventDate')}</strong></p>
          <p style="margin:4px 0;color:#64748b;font-size:14px">🎓 ระดับ: <strong style="color:#1e293b">${h('level')}</strong></p>
        </div>`,
    }),
  }),

  closing_soon: (h, r) => ({
    subject: `⏰ กิจกรรม "${r('eventTitle')}" ใกล้ปิดรับสมัครแล้ว`,
    html: renderEmailLayout({
      fallbackBg: '#b45309',
      headerBg: 'linear-gradient(135deg,#b45309,#d97706)',
      title: 'ใกล้ปิดรับสมัคร ⏰',
      bodyHtml: `
        <p style="color:#1e293b;margin-top:0">สวัสดี <strong>${h('name')}</strong></p>
        <p style="color:#475569">กิจกรรม <strong>${h('eventTitle')}</strong> จะปิดรับสมัครในวันที่ <strong>${h('closeDate')}</strong></p>
        <p style="color:#475569">ถ้ายังไม่ได้ลงชื่อ รีบไปลงชื่อก่อนหมดเวลานะครับ/ค่ะ</p>`,
    }),
  }),

  event_ended: (h, r) => ({
    subject: `🎉 กิจกรรม "${r('eventTitle')}" เสร็จสิ้นแล้ว`,
    html: renderEmailLayout({
      fallbackBg: '#15803d',
      headerBg: 'linear-gradient(135deg,#15803d,#059669)',
      title: 'กิจกรรมเสร็จสิ้น 🎉',
      bodyHtml: `
        <p style="color:#1e293b;margin-top:0">สวัสดี <strong>${h('name')}</strong></p>
        <p style="color:#475569">กิจกรรม <strong>${h('eventTitle')}</strong> ที่คุณเข้าร่วมเมื่อวันที่ <strong>${h('eventDate')}</strong> เสร็จสิ้นแล้ว</p>
        <p style="color:#475569">ขอบคุณที่เข้าร่วมกิจกรรมครับ/ค่ะ 🙏</p>`,
    }),
  }),

  event_open: (h, r) => ({
    subject: `🔔 กิจกรรม "${r('eventTitle')}" เปิดรับสมัครแล้ว`,
    html: renderEmailLayout({
      fallbackBg: '#2563eb',
      headerBg: 'linear-gradient(135deg,#2563eb,#4f46e5)',
      title: 'กิจกรรมเปิดรับสมัครแล้ว 🔔',
      bodyHtml: `
        <p style="color:#1e293b;margin-top:0">สวัสดี <strong>${h('name')}</strong></p>
        <p style="color:#475569">กิจกรรม <strong>${h('eventTitle')}</strong> เปิดรับสมัครแล้ว</p>
        <div style="background:white;border:1px solid #e2e8f0;border-radius:10px;padding:16px;margin:16px 0">
          <p style="margin:4px 0;color:#64748b;font-size:14px">📅 วันที่จัด: <strong style="color:#1e293b">${h('eventDate')}</strong></p>
          <p style="margin:4px 0;color:#64748b;font-size:14px">⏰ ปิดรับสมัคร: <strong style="color:#1e293b">${h('closeDate')}</strong></p>
          <p style="margin:4px 0;color:#64748b;font-size:14px">🎓 ระดับ: <strong style="color:#1e293b">${h('level')}</strong></p>
        </div>`,
    }),
  }),

  password_reset: (h) => ({
    subject: `🔑 รหัสผ่านของคุณถูกรีเซ็ตแล้ว`,
    html: renderEmailLayout({
      fallbackBg: '#1e293b',
      headerBg: 'linear-gradient(135deg,#1e293b,#334155)',
      title: 'รีเซ็ตรหัสผ่าน 🔑',
      bodyHtml: `
        <p style="color:#1e293b;margin-top:0">สวัสดี <strong>${h('name')}</strong></p>
        <p style="color:#475569">ผู้ดูแลระบบได้รีเซ็ตรหัสผ่านสำหรับเข้าสู่ระบบของคุณแล้ว</p>
        <div style="background:white;border:1px solid #e2e8f0;border-radius:10px;padding:16px;margin:16px 0">
          <p style="margin:4px 0;color:#64748b;font-size:14px">รหัสผ่านใหม่: <strong style="color:#1e293b;font-size:18px;letter-spacing:2px">${h('newPassword')}</strong></p>
        </div>
        <p style="color:#b91c1c;font-size:13px">⚠️ กรุณาอย่าแชร์รหัสนี้ให้ผู้อื่น และเปลี่ยนรหัสผ่านทันทีหลังเข้าสู่ระบบ</p>`,
    }),
  }),

  otp_reset: (h) => ({
    subject: `🔐 รหัส OTP สำหรับตั้งรหัสผ่านใหม่ · Puatc Ground`,
    html: renderEmailLayout({
      fallbackBg: '#1e293b',
      headerBg: 'linear-gradient(135deg,#1e293b,#334155)',
      title: 'รหัส OTP ตั้งรหัสผ่านใหม่ 🔐',
      bodyHtml: `
        <p style="color:#1e293b;margin-top:0">สวัสดี <strong>${h('name')}</strong></p>
        <p style="color:#475569">คุณได้ส่งคำขอตั้งรหัสผ่านใหม่ กรุณานำรหัส OTP 6 หลักด้านล่างไปกรอกในหน้าเว็บ (รหัสผ่านเดิมยังไม่ถูกเปลี่ยนแปลงจนกว่าจะยืนยันสำเร็จ)</p>
        <div style="background:white;border:1px solid #e2e8f0;border-radius:10px;padding:20px;margin:16px 0;text-align:center">
          <div style="color:#64748b;font-size:12px;margin-bottom:6px">รหัส OTP 6 หลัก (หมดอายุใน ${h('expiresIn') || '15'} นาที)</div>
          <div style="color:#0f172a;font-size:28px;font-weight:700;letter-spacing:6px;font-family:monospace">${h('otp')}</div>
        </div>
        <p style="color:#b91c1c;font-size:13px">⚠️ ห้ามแจ้งรหัสนี้ให้ผู้อื่น หากคุณไม่ได้เป็นผู้ร้องขอ สามารถเพิกเฉยอีเมลนี้ได้อย่างปลอดภัย</p>`,
    }),
  }),

  admin_pending_event: (h, r) => ({
    subject: `📋 คำขออนุมัติกิจกรรมใหม่: "${r('eventTitle')}"`,
    html: renderEmailLayout({
      fallbackBg: '#4f46e5',
      headerBg: 'linear-gradient(135deg,#4f46e5,#7c3aed)',
      title: 'คำขออนุมัติกิจกรรมใหม่ 📋',
      bodyHtml: `
        <p style="color:#1e293b;margin-top:0">สวัสดี <strong>${h('name')}</strong></p>
        <p style="color:#475569">มีผู้จัดกิจกรรมส่งคำขอสร้างกิจกรรมใหม่รอการตรวจสอบและอนุมัติ</p>
        <div style="background:white;border:1px solid #e2e8f0;border-radius:10px;padding:16px;margin:16px 0">
          <p style="margin:4px 0;color:#1e293b;font-size:15px;font-weight:bold">${h('eventTitle')}</p>
          <p style="margin:4px 0;color:#64748b;font-size:14px">👤 ส่งคำขอโดย: <strong style="color:#1e293b">${h('creatorName')}</strong></p>
          <p style="margin:4px 0;color:#64748b;font-size:14px">📅 ปีการศึกษา: <strong style="color:#1e293b">${h('academicYear')}</strong></p>
        </div>
        <p style="color:#475569">กรุณาเข้าเมนู <strong>จัดการกิจกรรม</strong> เพื่อตรวจสอบและอนุมัติ</p>`,
    }),
  }),

  admin_new_feedback: (h, r) => ({
    subject: `💬 คำติชมใหม่จาก ${r('senderName') || 'ผู้ใช้งาน'}`,
    html: renderEmailLayout({
      fallbackBg: '#0f766e',
      headerBg: 'linear-gradient(135deg,#0f766e,#0d9488)',
      title: 'มีคำติชมใหม่ 💬',
      bodyHtml: `
        <p style="color:#1e293b;margin-top:0">สวัสดี <strong>${h('name')}</strong></p>
        <p style="color:#475569">มีผู้ใช้งานส่งคำติชม/ข้อเสนอแนะใหม่เข้ามาในระบบ</p>
        <div style="background:white;border:1px solid #e2e8f0;border-radius:10px;padding:16px;margin:16px 0">
          <p style="margin:4px 0;color:#64748b;font-size:14px">👤 ผู้ส่ง: <strong style="color:#1e293b">${h('senderName')}</strong>${h('department') ? ` (${h('department')})` : ''}</p>
          <p style="margin:10px 0 0;color:#1e293b;font-size:14px;line-height:1.6;white-space:pre-line">${h('message')}</p>
        </div>
        <p style="color:#475569">เข้าอ่านทั้งหมดได้ที่เมนู <strong>จัดการ → คำติชม</strong></p>`,
    }),
  }),

  event_starting: (h, r) => ({
    subject: `⏰ กิจกรรม "${r('eventTitle')}" กำลังจะเริ่มเร็ว ๆ นี้`,
    html: renderEmailLayout({
      fallbackBg: '#d97706',
      headerBg: 'linear-gradient(135deg,#d97706,#ea580c)',
      title: 'กิจกรรมกำลังจะเริ่ม ⏰',
      bodyHtml: `
        <p style="color:#1e293b;margin-top:0">สวัสดี <strong>${h('name')}</strong></p>
        <p style="color:#475569">กิจกรรม <strong>${h('eventTitle')}</strong> กำลังจะเริ่มดำเนินการ!</p>
        <div style="background:white;border:1px solid #e2e8f0;border-radius:10px;padding:16px;margin:16px 0">
          <p style="margin:4px 0;color:#64748b;font-size:14px">📅 วันที่: <strong style="color:#1e293b">${h('eventDate')}</strong></p>
          <p style="margin:4px 0;color:#64748b;font-size:14px">⏰ เวลาเริ่ม: <strong style="color:#1e293b">${h('startTime')}</strong></p>
          <p style="margin:4px 0;color:#64748b;font-size:14px">🎓 ระดับ: <strong style="color:#1e293b">${h('level')}</strong></p>
        </div>
        <p style="color:#b45309;font-weight:bold">รีบไปเตรียมตัวได้เลยนะครับ/ค่ะ 🏃</p>`,
    }),
  }),

  event_started: (h, r) => ({
    subject: `🚀 กิจกรรม "${r('eventTitle')}" เริ่มดำเนินการแล้ว`,
    html: renderEmailLayout({
      fallbackBg: '#d97706',
      headerBg: 'linear-gradient(135deg,#d97706,#ea580c)',
      title: 'กิจกรรมเริ่มดำเนินการแล้ว 🚀',
      bodyHtml: `
        <p style="color:#1e293b;margin-top:0">สวัสดี <strong>${h('name')}</strong></p>
        <p style="color:#475569">กิจกรรม <strong>${h('eventTitle')}</strong> ที่คุณลงชื่อไว้ถึงเวลาเริ่มดำเนินการแล้ว</p>
        <div style="background:white;border:1px solid #e2e8f0;border-radius:10px;padding:16px;margin:16px 0">
          <p style="margin:4px 0;color:#64748b;font-size:14px">📅 วันที่: <strong style="color:#1e293b">${h('eventDate')}</strong></p>
          <p style="margin:4px 0;color:#64748b;font-size:14px">⏰ เวลาเริ่ม: <strong style="color:#1e293b">${h('startTime')}</strong></p>
          <p style="margin:4px 0;color:#64748b;font-size:14px">🎓 ระดับ: <strong style="color:#1e293b">${h('level')}</strong></p>
        </div>
        <p style="color:#b45309;font-weight:bold">ขอให้เข้าร่วมกิจกรรมอย่างราบรื่นนะครับ/ค่ะ</p>`,
    }),
  }),

  event_approved: (h, r) => ({
    subject: `✅ กิจกรรม "${r('eventTitle')}" ได้รับการอนุมัติแล้ว`,
    html: renderEmailLayout({
      fallbackBg: '#15803d',
      headerBg: 'linear-gradient(135deg,#15803d,#059669)',
      title: 'กิจกรรมได้รับการอนุมัติ ✅',
      bodyHtml: `
        <p style="color:#1e293b;margin-top:0">สวัสดี <strong>${h('name')}</strong></p>
        <p style="color:#475569">กิจกรรม <strong>${h('eventTitle')}</strong> ที่คุณส่งขออนุมัติได้รับการอนุมัติแล้ว!</p>
        <div style="background:white;border:1px solid #e2e8f0;border-radius:10px;padding:16px;margin:16px 0">
          <p style="margin:4px 0;color:#64748b;font-size:14px">📅 ปีการศึกษา: <strong style="color:#1e293b">${h('academicYear')}</strong></p>
          ${h('level') ? `<p style="margin:4px 0;color:#64748b;font-size:14px">🎓 ระดับ: <strong style="color:#1e293b">${h('level')}</strong></p>` : ''}
        </div>
        <p style="color:#475569">ขณะนี้นักศึกษาสามารถเห็นและลงชื่อเข้าร่วมกิจกรรมได้แล้ว</p>`,
    }),
  }),

  new_event_notify: (h, r) => ({
    subject: `🎉 กิจกรรมใหม่! "${r('eventTitle')}" เปิดรับสมัครแล้ว`,
    html: renderEmailLayout({
      fallbackBg: '#2563eb',
      headerBg: 'linear-gradient(135deg,#2563eb,#4f46e5,#c026d3)',
      title: 'กิจกรรมใหม่เปิดแล้ว 🎉',
      bodyHtml: `
        <p style="color:#1e293b;margin-top:0">สวัสดี <strong>${h('name')}</strong></p>
        <p style="color:#475569">มีกิจกรรมใหม่เปิดรับสมัครแล้ว!</p>
        <div style="background:white;border:1px solid #e2e8f0;border-radius:10px;padding:16px;margin:16px 0">
          <p style="margin:4px 0;color:#1e293b;font-size:16px;font-weight:bold">${h('eventTitle')}</p>
          ${h('eventDate') ? `<p style="margin:4px 0;color:#64748b;font-size:14px">📅 วันที่จัด: <strong style="color:#1e293b">${h('eventDate')}</strong></p>` : `<p style="margin:4px 0;color:#64748b;font-size:14px">📅 ปีการศึกษา: <strong style="color:#1e293b">${h('academicYear')}</strong></p>`}
          ${h('closeDate') ? `<p style="margin:4px 0;color:#64748b;font-size:14px">⏰ ปิดรับสมัคร: <strong style="color:#1e293b">${h('closeDate')}</strong></p>` : ''}
          ${h('level') ? `<p style="margin:4px 0;color:#64748b;font-size:14px">🎓 ระดับ: <strong style="color:#1e293b">${h('level')}</strong></p>` : ''}
        </div>
        <p style="color:#475569">เข้าสู่ระบบเพื่อดูรายละเอียดและลงชื่อเข้าร่วมได้เลย</p>`,
    }),
  }),
};

const ADMIN_ALLOWED_TYPES = new Set([
  'registered',
  'closing_soon',
  'event_ended',
  'event_open',
  'password_reset',
  'event_starting',
  'event_started',
  'event_approved',
  'new_event_notify',
]);

async function authorizeCaller(
  req: Request,
  type: string,
  recipientEmail: string,
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  // 1. การเรียกภายในจาก Edge Function อื่น (service_role) หรือ SQL pg_net (x-internal-secret)
  const internalSecretHeader = req.headers.get('x-internal-secret') ?? '';
  const validInternalSecrets = [INTERNAL_EMAIL_SECRET, CRON_SECRET].filter(Boolean);
  if (internalSecretHeader && validInternalSecrets.some((s) => safeEqual(internalSecretHeader, s))) {
    return { ok: true };
  }

  const authHeader = req.headers.get('Authorization') ?? '';
  if (SERVICE_ROLE_KEY && safeEqual(authHeader, `Bearer ${SERVICE_ROLE_KEY}`)) {
    return { ok: true };
  }

  // 2. การเรียกจากเบราว์เซอร์ — ต้องมี JWT ของผู้ใช้ที่เข้าสู่ระบบจริง
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { ok: false, status: 401, error: 'Unauthorized' };
  }

  if (!adminClient || !SUPABASE_URL || !ANON_KEY) {
    return { ok: false, status: 500, error: 'Server auth configuration missing' };
  }

  const callerClient = createClient(SUPABASE_URL, ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: authHeader } },
  });

  const { data: { user: caller }, error: authErr } = await callerClient.auth.getUser();
  if (authErr || !caller) {
    return { ok: false, status: 401, error: 'Unauthorized' };
  }

  const { data: callerProfile, error: profileErr } = await adminClient
    .from('profiles')
    .select('role, email')
    .eq('id', caller.id)
    .maybeSingle();

  if (profileErr || !callerProfile) {
    return { ok: false, status: 403, error: 'Forbidden' };
  }

  // Admin ส่ง template ที่อนุญาตได้ (ยกเว้น template ภายในอย่าง otp_reset)
  if (callerProfile.role === 'admin') {
    if (!ADMIN_ALLOWED_TYPES.has(type)) {
      return { ok: false, status: 403, error: 'Template not allowed for client call' };
    }
    return { ok: true };
  }

  // ผู้ใช้ทั่วไป (student / organizer) ส่งได้เฉพาะอีเมลยืนยันการลงชื่อถึงอีเมลของตัวเองเท่านั้น
  const ownEmail = String(callerProfile.email ?? '').trim().toLowerCase();
  if (type === 'registered' && ownEmail && recipientEmail.toLowerCase() === ownEmail) {
    return { ok: true };
  }

  return { ok: false, status: 403, error: 'Forbidden' };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const { type, to, data } = await req.json();

    if (!type || !to) {
      return jsonResponse({ error: 'missing type or to' }, 400);
    }

    if (typeof type !== 'string' || !Object.hasOwn(TEMPLATES, type)) {
      return jsonResponse({ error: `unknown type: ${String(type)}` }, 400);
    }

    const recipientEmail = String(to).trim();
    if (!EMAIL_RE.test(recipientEmail)) {
      return jsonResponse({ error: 'invalid recipient email' }, 400);
    }

    const authResult = await authorizeCaller(req, type, recipientEmail);
    if (!authResult.ok) {
      return jsonResponse({ error: authResult.error }, authResult.status);
    }

    if (!BREVO_API_KEY) {
      return jsonResponse({ error: 'BREVO_API_KEY is not configured' }, 500);
    }

    const template = TEMPLATES[type];
    const payload = (data && typeof data === 'object') ? (data as Record<string, unknown>) : {};
    const htmlField: FieldReader = (key) => escapeHtml(payload[key] ?? '');
    const rawField: FieldReader = (key) => cleanSubjectText(payload[key] ?? '');
    const { subject, html } = template(htmlField, rawField);

    // เรียก Brevo API
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-key': BREVO_API_KEY,
      },
      body: JSON.stringify({
        sender: { name: FROM_NAME, email: FROM_EMAIL },
        to: [{ email: recipientEmail }],
        subject,
        htmlContent: html,
      }),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Brevo error (${res.status}): ${err}`);
    }

    return jsonResponse({ ok: true });
  } catch (err) {
    console.error('send-email error:', err);
    return jsonResponse({ error: String(err) }, 500);
  }
});
