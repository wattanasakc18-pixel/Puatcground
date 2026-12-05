// ส่งออก CSV แบบ UTF-8 มี BOM เพื่อให้ Excel เปิดภาษาไทยได้ถูกต้อง
// พร้อมป้องกัน CSV Formula Injection (เซลล์ที่ขึ้นต้นด้วย =, +, -, @, Tab, CR)

const EXCEL_SAFE_TAG = Symbol('excelText');
const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

function sanitizeFormula(str) {
  return FORMULA_PREFIX_RE.test(str) ? `'${str}` : str;
}

function escapeCell(value) {
  // ถ้าถูกห่อด้วย excelText() ให้คงสูตรข้อความปลอดภัยไว้ (เฉพาะข้อความสั้นไม่เกิน 255 ตัวอักษรและไม่มีขึ้นบรรทัดใหม่ตามขีดจำกัด Excel)
  if (value && typeof value === 'object' && value[EXCEL_SAFE_TAG]) {
    const raw = String(value.raw ?? '');
    if (raw.length <= 255 && !/[\r\n]/.test(raw)) {
      const inner = raw.replace(/"/g, '""');
      const expr = `="${inner}"`;
      return `"${expr.replace(/"/g, '""')}"`;
    }
    const safe = sanitizeFormula(raw);
    return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  }
  const s = sanitizeFormula(String(value ?? ''));
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// บังคับให้ Excel อ่านเป็นข้อความ (กัน "2/1" กลายเป็นวันที่ และกันเลขศูนย์นำหน้าหาย)
export function excelText(value) {
  return { [EXCEL_SAFE_TAG]: true, raw: String(value ?? '') };
}

export function exportCsv(filename, headers, rows) {
  const lines = [headers, ...rows].map((row) => row.map(escapeCell).join(','));
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.replace(/[\\/:*?"<>|]/g, '_');
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  // หน่วงเวลา revokeObjectURL 60 วินาที เพื่อให้ iOS Safari/Android แสดงหน้าต่างยืนยันดาวน์โหลดได้ทัน
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
