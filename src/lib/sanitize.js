// ตรวจสอบว่า URL เป็น http:// หรือ https:// ที่ปลอดภัยเท่านั้น (ป้องกัน javascript: / data: XSS)
export function isSafeHttpUrl(raw) {
  if (!raw || typeof raw !== 'string') return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

// ลบอักขระ < > ออกจากข้อความที่จะส่งเข้า HTML Email Template (ป้องกัน HTML Injection)
export function stripHtmlBrackets(value) {
  return String(value ?? '').replace(/[<>]/g, '');
}
