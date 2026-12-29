// แปล error จาก Supabase/ฐานข้อมูล/เบราว์เซอร์ (Android & iOS Safari) เป็นข้อความไทยที่ผู้ใช้เข้าใจได้
const THAI_RE = /[฀-๿]/;

const MAP = [
  [/Invalid login credentials/i, 'รหัสนักศึกษาหรือรหัสผ่านไม่ถูกต้อง'],
  [/already (?:been )?registered|User already exists/i, 'รหัสนักศึกษานี้สมัครไว้แล้ว'],
  [/Password should be at least (\d+)/i, 'รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร'],
  [/Email not confirmed/i, 'กรุณาติดต่อผู้ดูแลระบบเพื่อตรวจสอบการยืนยันอีเมล'],
  [/rate limit|too many requests|429/i, 'มีผู้ใช้งานพร้อมกันจำนวนมาก กรุณารอสัก 5–10 วินาทีแล้วลองใหม่อีกครั้ง'],
  [/Failed to fetch|Load failed|NetworkError|network|offline|The Internet connection/i, 'เชื่อมต่ออินเทอร์เน็ตไม่ได้ กรุณาตรวจสอบสัญญาณ Wi-Fi หรือเน็ตมือถือแล้วลองใหม่'],
  [/AbortError|Request timeout|timed?\s*out/i, 'การเชื่อมต่อใช้เวลานานเกินไป (เน็ตอาจช้าหรือกำลังสลับสัญญาณ) กรุณาลองใหม่อีกครั้ง'],
  [/Payload too large|Entity Too Large|413/i, 'ไฟล์มีขนาดใหญ่เกินไป กรุณาลดขนาดไฟล์แล้วลองใหม่'],
  [/JWT|session.*expired|refresh_token/i, 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่'],
  [/row-level security|42501/i, 'คุณไม่มีสิทธิ์ทำรายการนี้'],
];

export function toThaiError(error, fallback = 'เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง') {
  if (!error) return fallback;
  const msg = typeof error === 'string'
    ? error
    : String(error.message ?? error.error_description ?? '');
  if (error.status === 429) return 'มีผู้ใช้งานพร้อมกันจำนวนมาก กรุณารอสัก 5–10 วินาทีแล้วลองใหม่อีกครั้ง';
  if (error.status === 413) return 'ไฟล์มีขนาดใหญ่เกินไป กรุณาลดขนาดไฟล์แล้วลองใหม่';
  if (error.code === '42501') return 'คุณไม่มีสิทธิ์ทำรายการนี้';
  if (error.code === '23505') return 'มีข้อมูลนี้อยู่ในระบบแล้ว (ข้อมูลซ้ำ)';
  if (error.code === '23503') return 'ลบไม่ได้ เนื่องจากยังมีการใช้งานข้อมูลนี้อยู่';
  if (error.code === 'PGRST116' || error.code === '22P02') return 'ไม่พบข้อมูลที่ต้องการ หรือรายการนี้ถูกลบไปแล้ว';
  for (const [re, thai] of MAP) {
    if (re.test(msg)) return thai;
  }
  // ข้อความจาก trigger/RPC ฝั่งฐานข้อมูล (P0001) หรือ Error ที่เราสร้างเองเป็นภาษาไทยอยู่แล้ว
  if (THAI_RE.test(msg)) return msg;
  return fallback;
}
