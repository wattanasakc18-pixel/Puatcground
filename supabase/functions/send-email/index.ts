import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

const BREVO_API_KEY = Deno.env.get('BREVO_API_KEY')!;
const FROM_EMAIL = Deno.env.get('FROM_EMAIL') ?? 'puatc8508@gmail.com';
const FROM_NAME = 'Puatc Ground · วิทยาลัยเทคนิคปัว';
const COLLEGE_LOGO_URL = 'https://puatcground.vercel.app/logo.png';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
  });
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
      title: 'แจ้งเตือนระบบ 🔔',
      bodyHtml: `
        <p style="color:#1e293b;margin-top:0">สวัสดี <strong>${h('name')}</strong></p>
        <p style="color:#475569"><strong>${h('eventTitle')}</strong></p>
        <div style="background:white;border:1px solid #e2e8f0;border-radius:10px;padding:16px;margin:16px 0">
          <p style="margin:4px 0;color:#64748b;font-size:14px">📅 รายละเอียด: <strong style="color:#1e293b">${h('eventDate')}</strong></p>
          <p style="margin:4px 0;color:#64748b;font-size:14px">⏰ กำหนดการ/การดำเนินการ: <strong style="color:#1e293b">${h('closeDate')}</strong></p>
          <p style="margin:4px 0;color:#64748b;font-size:14px">🎓 ประเภท/ระดับ: <strong style="color:#1e293b">${h('level')}</strong></p>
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
        <p style="color:#475569">รหัสสำหรับตั้งค่า/เข้าสู่ระบบใหม่ของคุณคือ</p>
        <div style="background:white;border:1px solid #e2e8f0;border-radius:10px;padding:16px;margin:16px 0">
          <p style="margin:4px 0;color:#64748b;font-size:14px">รหัสใหม่: <strong style="color:#1e293b;font-size:18px;letter-spacing:2px">${h('newPassword')}</strong></p>
        </div>
        <p style="color:#b91c1c;font-size:13px">⚠️ กรุณาอย่าแชร์รหัสนี้ให้ผู้อื่น และเปลี่ยนรหัสผ่านทันทีหากมีการรีเซ็ตโดยผู้ดูแล</p>`,
    }),
  }),

  event_starting: (h, r) => ({
    subject: `⏰ กิจกรรม "${r('eventTitle')}" จะเริ่มในอีก 10 นาที`,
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
          <p style="margin:4px 0;color:#64748b;font-size:14px">📅 ปีการศึกษา: <strong style="color:#1e293b">${h('academicYear')}</strong></p>
        </div>
        <p style="color:#475569">เข้าสู่ระบบเพื่อดูรายละเอียดและลงชื่อเข้าร่วมได้เลย</p>`,
    }),
  }),
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  try {
    const { type, to, data } = await req.json();

    if (!type || !to) {
      return jsonResponse({ error: 'missing type or to' }, 400);
    }

    if (typeof type !== 'string' || !Object.hasOwn(TEMPLATES, type)) {
      return jsonResponse({ error: `unknown type: ${String(type)}` }, 400);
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
        to: [{ email: String(to).trim() }],
        subject,
        htmlContent: html,
      }),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Brevo error: ${err}`);
    }

    return jsonResponse({ ok: true });
  } catch (err) {
    console.error('send-email error:', err);
    return jsonResponse({ error: String(err) }, 500);
  }
});
