import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarDays, ChevronLeft, ChevronRight, Clock, X } from 'lucide-react';
import { fmtDate, todayStr, startOfMonth, addMonths, monthGrid } from '../../lib/format.js';

const BASE = 'w-full min-h-11 px-3.5 rounded-xl border border-line bg-white text-ink transition-all hover:border-cobalt/40 focus:border-cobalt focus:ring-3 focus:ring-cobalt/12 focus:outline-none shadow-2xs disabled:opacity-55 disabled:hover:border-line';

const THAI_MONTHS = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม',
];
const SHORT_WEEKDAYS = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];

export function Field({ label, error, required, htmlFor, children }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="block text-sm font-medium text-ink/85 mb-1.5">
        {label} {required && <span className="text-coral">*</span>}
      </label>
      {children}
      {error && <p className="text-coral text-xs font-medium mt-1.5">{error}</p>}
    </div>
  );
}

export function Input({ className = '', ...rest }) {
  return <input className={`${BASE} ${className}`} {...rest} />;
}

export function Select({ className = '', children, ...rest }) {
  return <select className={`${BASE} ${className}`} {...rest}>{children}</select>;
}

export function Textarea({ className = '', ...rest }) {
  return <textarea className={`${BASE} py-2.5 min-h-24 ${className}`} {...rest} />;
}

/**
 * ปฏิทินเลือกวันที่ดีไซน์สวยงาม แสดงปี พ.ศ. ไทย (คืนค่า 'YYYY-MM-DD')
 */
export function DateInput({ value = '', onChange, id, disabled = false, placeholder = 'เลือกวันที่ (วว/ดด/พ.ศ.)' }) {
  const today = todayStr();
  const [open, setOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState(() => startOfMonth(value || today));
  const [pos, setPos] = useState({ top: 0, left: 0, flipUp: false });
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);

  useEffect(() => {
    if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      setViewMonth(startOfMonth(value));
    }
  }, [value]);

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const popWidth = 308;
    const popHeight = 350;
    const flipUp = rect.bottom + popHeight > window.innerHeight && rect.top > popHeight;
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - popWidth - 12));
    const top = flipUp ? rect.top - 8 : rect.bottom + 6;
    setPos({ top, left, flipUp });
  };

  useLayoutEffect(() => {
    if (!open) return undefined;
    updatePosition();
    const onScrollOrResize = () => updatePosition();
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    const onDown = (e) => {
      if (
        popoverRef.current && !popoverRef.current.contains(e.target) &&
        triggerRef.current && !triggerRef.current.contains(e.target)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
    };
  }, [open]);

  const viewYearCE = Number(viewMonth.slice(0, 4));
  const viewMonthIdx = Number(viewMonth.slice(5, 7)) - 1;
  const currentYearCE = Number(today.slice(0, 4));
  const yearOptions = Array.from({ length: 11 }, (_, i) => currentYearCE - 3 + i);
  const days = monthGrid(viewMonth);

  const pickDate = (dayStr) => {
    onChange(dayStr);
    setOpen(false);
  };

  const displayLabel = value
    ? fmtDate(value, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })
    : '';

  return (
    <div className="relative">
      <div className="flex items-center gap-1.5">
        <button
          ref={triggerRef}
          id={id}
          type="button"
          disabled={disabled}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => !disabled && setOpen((v) => !v)}
          className={`flex-1 min-h-11 px-3.5 rounded-xl border bg-white text-left flex items-center gap-2.5 transition-all shadow-2xs disabled:opacity-55 ${
            open
              ? 'border-cobalt ring-3 ring-cobalt/12'
              : 'border-line hover:border-cobalt/45'
          }`}
        >
          <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-50 to-indigo-50 border border-cobalt/15 text-cobalt flex items-center justify-center shrink-0">
            <CalendarDays className="w-4 h-4" aria-hidden />
          </span>
          <span className={`text-sm flex-1 truncate ${displayLabel ? 'font-medium text-ink' : 'text-ink/40'}`}>
            {displayLabel || placeholder}
          </span>
        </button>
        {value && !disabled && (
          <button
            type="button"
            onClick={() => onChange('')}
            title="ล้างวันที่"
            aria-label="ล้างวันที่"
            className="p-2.5 text-ink/40 hover:text-coral hover:bg-coral/10 rounded-xl transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {open && createPortal(
        <div
          ref={popoverRef}
          role="dialog"
          aria-label="เลือกวันที่"
          style={{
            position: 'fixed',
            top: `${pos.top}px`,
            left: `${pos.left}px`,
            transform: pos.flipUp ? 'translateY(-100%)' : undefined,
            width: '308px',
          }}
          className="z-[70] bg-white rounded-2xl border border-line/85 shadow-2xl shadow-indigo-950/15 overflow-hidden animate-scale-in"
        >
          {/* Header เดือน + ปี พ.ศ. */}
          <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 px-3 py-2.5 flex items-center justify-between gap-1 text-white">
            <button
              type="button"
              onClick={() => setViewMonth((m) => addMonths(m, -1))}
              aria-label="เดือนก่อนหน้า"
              className="p-1.5 rounded-lg hover:bg-white/20 text-white transition-colors btn-press shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-1.5">
              <select
                value={viewMonthIdx}
                onChange={(e) => {
                  const mm = String(Number(e.target.value) + 1).padStart(2, '0');
                  setViewMonth(`${viewYearCE}-${mm}-01`);
                }}
                aria-label="เลือกเดือน"
                className="bg-white/15 hover:bg-white/25 text-white font-semibold text-xs rounded-lg px-2 py-1 border border-white/20 focus:outline-none cursor-pointer"
              >
                {THAI_MONTHS.map((mName, idx) => (
                  <option key={mName} value={idx} className="text-ink bg-white">{mName}</option>
                ))}
              </select>
              <select
                value={viewYearCE}
                onChange={(e) => {
                  const mm = String(viewMonthIdx + 1).padStart(2, '0');
                  setViewMonth(`${e.target.value}-${mm}-01`);
                }}
                aria-label="เลือกปี พ.ศ."
                className="bg-white/15 hover:bg-white/25 text-white font-semibold text-xs rounded-lg px-2 py-1 border border-white/20 focus:outline-none cursor-pointer"
              >
                {yearOptions.map((yr) => (
                  <option key={yr} value={yr} className="text-ink bg-white">{yr + 543}</option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setViewMonth((m) => addMonths(m, 1))}
              aria-label="เดือนถัดไป"
              className="p-1.5 rounded-lg hover:bg-white/20 text-white transition-colors btn-press shrink-0"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* ตารางวัน */}
          <div className="p-3">
            <div className="grid grid-cols-7 gap-1 mb-1.5">
              {SHORT_WEEKDAYS.map((wd, idx) => (
                <div
                  key={wd}
                  className={`text-center text-[11px] font-bold py-1 ${
                    idx === 0 ? 'text-coral/80' : idx === 6 ? 'text-indigo-500/80' : 'text-ink/45'
                  }`}
                >
                  {wd}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {days.map((dayStr) => {
                const inMonth = dayStr.slice(0, 7) === viewMonth.slice(0, 7);
                const isSelected = dayStr === value;
                const isToday = dayStr === today;
                const dayNum = Number(dayStr.slice(8, 10));

                return (
                  <button
                    key={dayStr}
                    type="button"
                    onClick={() => pickDate(dayStr)}
                    className={`h-9 rounded-xl text-xs font-semibold transition-all btn-press flex items-center justify-center ${
                      isSelected
                        ? 'bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-md shadow-cobalt/30 scale-105'
                        : isToday
                          ? 'bg-cobalt/12 text-cobalt ring-1 ring-cobalt/35 font-bold'
                          : inMonth
                            ? 'text-ink hover:bg-cobalt/10 hover:text-cobalt'
                            : 'text-ink/25 hover:bg-bg hover:text-ink/55'
                    }`}
                  >
                    {dayNum}
                  </button>
                );
              })}
            </div>

            {/* Footer ล้างค่า / วันนี้ */}
            <div className="flex items-center justify-between pt-2.5 mt-2.5 border-t border-line/70">
              <button
                type="button"
                onClick={() => pickDate('')}
                className="text-xs font-semibold text-coral hover:bg-coral/10 rounded-lg px-2.5 py-1.5 transition-colors"
              >
                ล้างค่า
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewMonth(startOfMonth(today));
                  pickDate(today);
                }}
                className="text-xs font-semibold text-cobalt bg-cobalt/10 hover:bg-cobalt/18 rounded-lg px-3 py-1.5 transition-colors"
              >
                วันนี้
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}

/**
 * ตัวเลือกเวลาแบบไทย 24 ชั่วโมง (00:00 - 23:59 น.)
 */
export function TimeInput({ value = '', onChange, id }) {
  const normalized = value ? value.slice(0, 5) : '';
  const [h, m] = normalized.includes(':') ? normalized.split(':') : ['', ''];

  const hours = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
  const minutes = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

  const handleHour = (newH) => {
    if (!newH) {
      onChange('');
      return;
    }
    const minute = m || '00';
    onChange(`${newH}:${minute}`);
  };

  const handleMinute = (newM) => {
    const hour = h || '08';
    onChange(`${hour}:${newM || '00'}`);
  };

  return (
    <div className="flex items-center gap-1.5">
      <div className="inline-flex items-center gap-1.5 bg-white border border-line hover:border-cobalt/45 focus-within:border-cobalt focus-within:ring-3 focus-within:ring-cobalt/12 rounded-xl px-2.5 min-h-11 shadow-2xs transition-all">
        <span className="w-6 h-6 rounded-lg bg-gradient-to-br from-blue-50 to-indigo-50 border border-cobalt/15 text-cobalt flex items-center justify-center shrink-0">
          <Clock className="w-3.5 h-3.5" aria-hidden />
        </span>
        <select
          id={id}
          value={h}
          onChange={(e) => handleHour(e.target.value)}
          aria-label="ชั่วโมง (24 ชม.)"
          className="w-16 min-h-9 bg-transparent text-sm text-center font-semibold text-ink focus:outline-none cursor-pointer"
        >
          <option value="">ชม.</option>
          {hours.map((hour) => (
            <option key={hour} value={hour}>{hour}</option>
          ))}
        </select>
        <span className="text-ink/35 font-bold">:</span>
        <select
          value={m}
          onChange={(e) => handleMinute(e.target.value)}
          disabled={!h}
          aria-label="นาที"
          className="w-16 min-h-9 bg-transparent text-sm text-center font-semibold text-ink focus:outline-none disabled:opacity-40 cursor-pointer"
        >
          <option value="">นาที</option>
          {minutes.map((minute) => (
            <option key={minute} value={minute}>{minute}</option>
          ))}
        </select>
        <span className="text-xs font-semibold text-ink/55 pr-1 shrink-0">น.</span>
      </div>
      {normalized && (
        <button
          type="button"
          onClick={() => onChange('')}
          title="ล้างเวลา"
          aria-label="ล้างเวลา"
          className="p-2.5 text-ink/40 hover:text-coral hover:bg-coral/10 rounded-xl transition-colors shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
