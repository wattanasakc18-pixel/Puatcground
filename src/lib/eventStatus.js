// สถานะรับสมัครคำนวณตามระดับและแผนกของผู้ใช้เอง
export function registrationStatus(eventLevel, countRow, now = new Date()) {
  if (!eventLevel || !eventLevel.reg_open_at || !eventLevel.reg_close_at) return null;
  const t = now.getTime();
  const openTime = new Date(eventLevel.reg_open_at).getTime();
  const closeTime = new Date(eventLevel.reg_close_at).getTime();
  if (Number.isNaN(openTime) || Number.isNaN(closeTime)) return null;
  if (t < openTime) return 'not-open';
  if (t > closeTime) return 'closed';
  if (countRow?.is_full) return 'full';
  return 'open';
}

export const STATUS_META = {
  'not-open': {
    label: 'กำลังจะเปิดเร็วๆ นี้',
    bannerLabel: 'กำลังจะเปิดรับสมัครเร็วๆ นี้',
    className: 'bg-amber-50 text-amber-700 border border-amber-200',
    dot: 'bg-amber-500',
  },
  open: {
    label: 'กำลังเปิดรับสมัคร',
    bannerLabel: 'กำลังเปิดรับสมัครอยู่',
    className: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    dot: 'bg-emerald-500 animate-pulse',
  },
  closed: {
    label: 'ปิดรับสมัครแล้ว',
    bannerLabel: 'ปิดรับสมัครแล้ว',
    className: 'bg-rose-50 text-rose-700 border border-rose-200',
    dot: 'bg-rose-500',
  },
  full: {
    label: 'เต็มแล้ว',
    bannerLabel: 'เต็มแล้ว',
    className: 'bg-orange-50 text-orange-700 border border-orange-200',
    dot: 'bg-orange-500',
  },
};

export const STATUS_REASONS = {
  'not-open': 'ยังไม่ถึงช่วงเปิดรับสมัคร',
  closed: 'ปิดรับสมัครแล้ว หากต้องการลงชื่อกรุณาติดต่อผู้จัดกิจกรรม',
  full: 'แผนกของคุณลงชื่อครบจำนวนสูงสุดแล้ว',
};

// ── สถานะการดำเนินกิจกรรม (อิงจากวันและเวลาจัดจริงในเวลาประเทศไทย +07:00) ────
function normalizeTime(t, fallback) {
  if (!t) return fallback;
  const parts = String(t).trim().split(':');
  const hh = (parts[0] ?? '00').padStart(2, '0');
  const mm = (parts[1] ?? '00').padStart(2, '0');
  const ss = (parts[2] ?? '00').slice(0, 2).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

/**
 * คำนวณจาก event_levels ทั้งหมด (รวมเวลาเริ่ม-สิ้นสุดถ้ามีการตั้งไว้)
 * - 'ongoing'  : เวลาปัจจุบันอยู่ในช่วงวันและเวลาจัดกิจกรรมของอย่างน้อย 1 ระดับ
 * - 'completed': ทุกระดับจัดผ่านพ้นเวลาสิ้นสุดไปแล้ว
 * - null       : ยังไม่ถึงวันและเวลาจัด
 */
export function eventRunStatus(eventLevels = [], now = new Date()) {
  if (!eventLevels?.length) return null;
  const nowMs = now.getTime();
  const ranges = eventLevels
    .filter((l) => Boolean(l?.event_date))
    .map((l) => {
      const startStr = normalizeTime(l.event_start_time, '00:00:00');
      const endStr = normalizeTime(l.event_end_time, '23:59:59');
      const startMs = new Date(`${l.event_date}T${startStr}+07:00`).getTime();
      let endMs = new Date(`${l.event_date}T${endStr}+07:00`).getTime();
      if (!Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs < startMs) {
        endMs = new Date(`${l.event_date}T23:59:59+07:00`).getTime();
      }
      return { startMs, endMs };
    })
    .filter((r) => !Number.isNaN(r.startMs) && !Number.isNaN(r.endMs));

  if (!ranges.length) return null;

  if (ranges.some((r) => nowMs >= r.startMs && nowMs <= r.endMs)) return 'ongoing';
  if (ranges.every((r) => nowMs > r.endMs)) return 'completed';

  return null; // ยังไม่ถึงวันและเวลาจัด
}

export const RUN_STATUS_META = {
  ongoing: {
    label: 'กำลังดำเนินการ',
    bannerLabel: 'กำลังดำเนินการ',
    className: 'bg-sky-50 text-sky-700 border border-sky-200',
    dot: 'bg-sky-500 animate-pulse',
  },
  completed: {
    label: 'กิจกรรมสิ้นสุดแล้ว',
    bannerLabel: 'กิจกรรมสิ้นสุดแล้ว',
    className: 'bg-slate-100 text-slate-600 border border-slate-200',
    dot: 'bg-slate-400',
  },
};

/**
 * สถานะภาพรวมของกิจกรรมตามลำดับเวลาจริง (ใช้แสดงบนปฏิทินและหน้าสาธารณะ)
 * 1. กิจกรรมสิ้นสุดแล้ว (completed)  — ผ่านวันและเวลาจัดจริงทั้งหมดแล้ว
 * 2. กำลังดำเนินการ (ongoing)        — อยู่ในช่วงวันและเวลาจัดกิจกรรม
 * 3. กำลังเปิดรับสมัคร (open)        — อยู่ในช่วงเวลาเปิดรับสมัคร
 * 4. กำลังจะเปิดเร็วๆ นี้ (not-open) — ยังไม่ถึงวันเปิดรับสมัคร
 * 5. ปิดรับสมัครแล้ว (closed)        — ปิดรับสมัครแล้วและรอถึงวันจัดกิจกรรม
 */
export function eventLifecycleStatus(eventLevels = [], now = new Date()) {
  if (!eventLevels?.length) return null;

  const run = eventRunStatus(eventLevels, now);
  if (run === 'completed') return 'completed';
  if (run === 'ongoing') return 'ongoing';

  const regStatuses = eventLevels.map((l) => registrationStatus(l, null, now)).filter(Boolean);
  if (regStatuses.includes('open')) return 'open';
  if (regStatuses.includes('not-open')) return 'not-open';
  if (regStatuses.includes('closed')) return 'closed';
  return null;
}

export const LIFECYCLE_STATUS_META = {
  ...STATUS_META,
  ...RUN_STATUS_META,
};
