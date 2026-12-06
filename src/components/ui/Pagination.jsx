import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Select } from './Field.jsx';

/**
 * สร้างรายการเลขหน้าพร้อมจุดไข่ปลา (...) สำหรับแสดงปุ่มเลือกหน้าแบบกระชับ
 * เช่น [1, '...', 4, 5, 6, '...', 11]
 */
function buildPageNumbers(current, total) {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(total - 1, current + 1);

  if (left > 2) pages.push('left-ellipsis');
  for (let p = left; p <= right; p++) pages.push(p);
  if (right < total - 1) pages.push('right-ellipsis');
  pages.push(total);
  return pages;
}

export default function Pagination({
  page,
  totalPages,
  totalItems,
  pageSize,
  unit = 'รายการ',
  disabled = false,
  onPageChange,
  className = '',
}) {
  if (totalPages <= 1) return null;

  const safePage = Math.max(1, Math.min(page, totalPages));
  const start = (safePage - 1) * pageSize + 1;
  const end = Math.min(safePage * pageSize, totalItems);
  const jumpStep = 5;
  const showJump = totalPages > jumpStep;
  const pageNumbers = buildPageNumbers(safePage, totalPages);

  const go = (target) => {
    const next = Math.max(1, Math.min(totalPages, target));
    if (next !== safePage && !disabled) {
      onPageChange(next);
    }
  };

  const navBtnClass =
    'inline-flex items-center justify-center gap-1 min-h-9 px-2.5 rounded-xl border border-line bg-white text-xs font-semibold text-ink/80 hover:border-cobalt/45 hover:text-cobalt hover:bg-cobalt/5 disabled:opacity-40 disabled:pointer-events-none transition-all btn-press tabular-nums';

  return (
    <div className={`flex flex-col lg:flex-row items-center justify-between gap-3 ${className}`}>
      {/* สรุปจำนวนรายการ */}
      <p className="text-xs text-ink/60 tabular-nums shrink-0">
        แสดง {start.toLocaleString()}–{end.toLocaleString()} จากทั้งหมด {totalItems.toLocaleString()} {unit}
      </p>

      {/* ชุดควบคุมการเปลี่ยนหน้า: -5, ก่อนหน้า, เลขหน้า, ถัดไป, +5 และเลือกหน้าตรงๆ */}
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {showJump && (
          <button
            type="button"
            disabled={safePage <= 1 || disabled}
            onClick={() => go(safePage - jumpStep)}
            title={`ย้อนกลับ ${jumpStep} หน้า`}
            aria-label={`ย้อนกลับ ${jumpStep} หน้า`}
            className={navBtnClass}
          >
            -{jumpStep}
          </button>
        )}

        <button
          type="button"
          disabled={safePage <= 1 || disabled}
          onClick={() => go(safePage - 1)}
          aria-label="หน้าก่อนหน้า"
          className={navBtnClass}
        >
          <ChevronLeft className="w-4 h-4" />
          <span className="hidden sm:inline">ก่อนหน้า</span>
        </button>

        {/* ปุ่มเลขหน้า */}
        <div className="flex items-center gap-1" role="navigation" aria-label="เลือกหน้า">
          {pageNumbers.map((item) => {
            if (typeof item === 'string') {
              return (
                <span key={item} className="px-1.5 text-xs text-ink/40 select-none" aria-hidden>
                  …
                </span>
              );
            }
            const active = item === safePage;
            return (
              <button
                key={item}
                type="button"
                disabled={disabled}
                onClick={() => go(item)}
                aria-current={active ? 'page' : undefined}
                aria-label={`หน้า ${item}`}
                className={`min-w-9 min-h-9 px-2 rounded-xl text-xs font-semibold transition-all btn-press tabular-nums ${
                  active
                    ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm shadow-cobalt/25'
                    : 'bg-white border border-line text-ink/75 hover:border-cobalt/45 hover:text-cobalt hover:bg-cobalt/5'
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={safePage >= totalPages || disabled}
          onClick={() => go(safePage + 1)}
          aria-label="หน้าถัดไป"
          className={navBtnClass}
        >
          <span className="hidden sm:inline">ถัดไป</span>
          <ChevronRight className="w-4 h-4" />
        </button>

        {showJump && (
          <button
            type="button"
            disabled={safePage >= totalPages || disabled}
            onClick={() => go(safePage + jumpStep)}
            title={`ข้ามไปข้างหน้า ${jumpStep} หน้า`}
            aria-label={`ข้ามไปข้างหน้า ${jumpStep} หน้า`}
            className={navBtnClass}
          >
            +{jumpStep}
          </button>
        )}

        {/* Dropdown เลือกหน้าตรงๆ */}
        <div className="flex items-center gap-1.5 pl-1 ml-0.5 border-l border-line/80">
          <span className="text-xs text-ink/55 whitespace-nowrap">ไปหน้า</span>
          <Select
            value={String(safePage)}
            onChange={(e) => go(Number(e.target.value))}
            disabled={disabled}
            aria-label="เลือกหน้าที่ต้องการไป"
            className="w-28 !min-h-9 !px-2.5 text-xs font-semibold tabular-nums"
          >
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
              <option key={p} value={String(p)}>
                {p} / {totalPages}
              </option>
            ))}
          </Select>
        </div>
      </div>
    </div>
  );
}
