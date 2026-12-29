import { Children, isValidElement, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Clock, X } from 'lucide-react';
import { fmtDate, todayStr, startOfMonth, addMonths, monthGrid } from '../../lib/format.js';

const BASE_NO_PX = 'w-full min-h-11 rounded-xl border border-line bg-white text-ink transition-all hover:border-cobalt/40 focus:border-cobalt focus:ring-3 focus:ring-cobalt/12 focus:outline-none shadow-2xs disabled:opacity-55 disabled:hover:border-line';
const BASE = `${BASE_NO_PX} px-3.5`;

const THAI_MONTHS = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม',
];
const THAI_SHORT_MONTHS = [
  'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
  'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.',
];
const SHORT_WEEKDAYS = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];

function extractText(node) {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractText).join('');
  if (isValidElement(node)) return extractText(node.props?.children);
  return '';
}

function extractOptions(children) {
  const opts = [];
  const walk = (nodes) => {
    Children.forEach(nodes, (child) => {
      if (!isValidElement(child)) return;
      if (child.type === 'option') {
        const label = extractText(child.props.children);
        const value = child.props.value !== undefined ? String(child.props.value) : label;
        opts.push({
          value,
          label,
          disabled: Boolean(child.props.disabled),
        });
      } else if (child.props?.children) {
        walk(child.props.children);
      }
    });
  };
  walk(children);
  return opts;
}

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
  const hasCustomPx = /(?:^|\s)px-/.test(className);
  return <input className={`${hasCustomPx ? BASE_NO_PX : BASE} ${className}`} {...rest} />;
}

/**
 * Custom Dropdown Select ดีไซน์ทันสมัย รองรับ <option> แบบเดิมทุกหน้าโดยไม่ต้องใช้ native select
 */
export function Select({
  value = '',
  onChange,
  disabled = false,
  id,
  className = '',
  children,
  'aria-label': ariaLabel,
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);
  const listRef = useRef(null);

  const options = useMemo(() => extractOptions(children), [children]);
  const strValue = value == null ? '' : String(value);
  const currentOpt = options.find((o) => o.value === strValue) ?? options[0] ?? null;

  const isOpen = open && !disabled && options.length > 0;
  const estHeight = Math.min(264, Math.max(80, options.length * 40 + 16));
  const pos = useFloatingPopover(isOpen, setOpen, triggerRef, popoverRef, 0, estHeight);

  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const rafId = requestAnimationFrame(() => {
      const container = listRef.current;
      const activeEl = container?.querySelector('[data-active="true"]');
      if (container && activeEl) {
        container.scrollTop = Math.max(0, activeEl.offsetTop - container.clientHeight / 2 + activeEl.clientHeight / 2);
      }
    });
    return () => cancelAnimationFrame(rafId);
  }, [isOpen]);

  const selectOption = (opt) => {
    if (disabled || opt.disabled) return;
    onChange?.({ target: { value: opt.value } });
    setOpen(false);
  };

  const onKeyDown = (e) => {
    if (disabled || options.length === 0) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) {
        setOpen(true);
        return;
      }
      const enabled = options.filter((o) => !o.disabled);
      if (!enabled.length) return;
      const idx = enabled.findIndex((o) => o.value === strValue);
      const nextIdx = e.key === 'ArrowDown'
        ? (idx === -1 ? 0 : (idx + 1) % enabled.length)
        : (idx === -1 ? enabled.length - 1 : (idx - 1 + enabled.length) % enabled.length);
      onChange?.({ target: { value: enabled[nextIdx].value } });
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setOpen((v) => !v);
    }
  };

  const hasCustomWidth = /(?:^|\s)w-(?!full\b)/.test(className);
  const hasCustomPx = /(?:^|\s)px-/.test(className);
  const isPlaceholder = strValue === '' && currentOpt && /^(เลือก|กำลังโหลด)/.test(currentOpt.label.trim());

  return (
    <div className={`relative ${hasCustomWidth ? 'inline-block' : 'w-full'}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => !disabled && options.length > 0 && setOpen((v) => !v)}
        onKeyDown={onKeyDown}
        className={`${hasCustomWidth ? '' : 'w-full'} min-h-11 ${hasCustomPx ? '' : 'px-3.5'} rounded-xl border bg-white text-left flex items-center justify-between gap-1.5 transition-all shadow-2xs disabled:opacity-55 disabled:hover:border-line ${
          isOpen
            ? 'border-cobalt ring-3 ring-cobalt/12'
            : 'border-line hover:border-cobalt/45'
        } ${className}`}
      >
        <span className={`text-sm truncate ${isPlaceholder ? 'text-ink/45' : 'font-medium text-ink'}`}>
          {currentOpt ? currentOpt.label : ''}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-ink/45 transition-transform duration-200 shrink-0 ${
            isOpen ? 'rotate-180 text-cobalt' : ''
          }`}
          aria-hidden
        />
      </button>

      {isOpen && createPortal(
        <div
          ref={popoverRef}
          style={{
            position: 'fixed',
            top: `${pos.top}px`,
            left: `${pos.left}px`,
            transform: pos.flipUp ? 'translateY(-100%)' : undefined,
            width: `${Math.max(pos.triggerWidth || 180, 160)}px`,
          }}
          className="z-[75]"
        >
          <div
            role="listbox"
            aria-label={ariaLabel}
            className={`bg-white rounded-2xl border border-line/85 shadow-2xl shadow-indigo-950/15 p-1.5 ${
              pos.flipUp ? 'animate-popover-up' : 'animate-popover-down'
            }`}
          >
            <div ref={listRef} className="max-h-60 overflow-y-auto space-y-0.5">
              {options.map((opt, idx) => {
                const active = opt.value === strValue;
                return (
                  <button
                    key={`${opt.value}-${idx}`}
                    type="button"
                    role="option"
                    aria-selected={active}
                    data-active={active}
                    disabled={opt.disabled}
                    onClick={() => selectOption(opt)}
                    className={`w-full px-3 py-2 rounded-xl text-sm text-left flex items-center justify-between gap-2 transition-colors ${
                      active
                        ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-semibold shadow-xs'
                        : 'text-ink/85 hover:bg-cobalt/8 hover:text-cobalt'
                    } disabled:opacity-40`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {active && <Check className="w-4 h-4 shrink-0" aria-hidden />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}

export function Textarea({ className = '', ...rest }) {
  return <textarea className={`${BASE} py-2.5 min-h-24 ${className}`} {...rest} />;
}

function useFloatingPopover(open, setOpen, triggerRef, popoverRef, popWidth, popHeight) {
  const [pos, setPos] = useState({ top: 0, left: 0, flipUp: false, triggerWidth: 0 });

  useLayoutEffect(() => {
    if (!open) return undefined;
    const updatePosition = () => {
      const el = triggerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      // ใช้ visualViewport เพื่อคำนวณพื้นที่จริงตอนคีย์บอร์ดมือถือ (Android/iOS) เปิดขึ้นมา
      const vv = window.visualViewport;
      const viewW = vv?.width ?? window.innerWidth;
      const viewH = vv?.height ?? window.innerHeight;
      const effectiveW = popWidth > 0 ? Math.min(popWidth, viewW - 24) : Math.max(rect.width, 160);
      const spaceBelow = viewH - rect.bottom;
      const spaceAbove = rect.top;
      const flipUp = spaceBelow < popHeight && spaceAbove > spaceBelow;
      const left = Math.max(12, Math.min(rect.left, viewW - effectiveW - 12));
      const rawTop = flipUp ? rect.top - 8 : rect.bottom + 6;
      const top = Math.max(12, Math.min(rawTop, viewH - 12));
      setPos({ top, left, flipUp, triggerWidth: rect.width });
    };
    let rafId = 0;
    const scheduleUpdate = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        updatePosition();
      });
    };
    updatePosition();
    const vv = window.visualViewport;
    window.addEventListener('scroll', scheduleUpdate, true);
    window.addEventListener('resize', scheduleUpdate);
    vv?.addEventListener('resize', scheduleUpdate);
    vv?.addEventListener('scroll', scheduleUpdate);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', scheduleUpdate, true);
      window.removeEventListener('resize', scheduleUpdate);
      vv?.removeEventListener('resize', scheduleUpdate);
      vv?.removeEventListener('scroll', scheduleUpdate);
    };
  }, [open, popWidth, popHeight, triggerRef]);

  useEffect(() => {
    if (!open) return undefined;
    // ใช้ capture phase เพื่อปิด popover ก่อน Modal และกัน Escape ทะลุไปปิด Modal ด้านหลัง
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
      }
    };
    const onDown = (e) => {
      const outsidePopover = !popoverRef.current || !popoverRef.current.contains(e.target);
      const outsideTrigger = !triggerRef.current || !triggerRef.current.contains(e.target);
      if (outsidePopover && outsideTrigger) {
        setOpen(false);
      }
    };
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('pointerdown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [open, setOpen, triggerRef, popoverRef]);

  return pos;
}

/**
 * ปฏิทินเลือกวันที่ดีไซน์สวยงาม แสดงปี พ.ศ. ไทย ไม่มี native select ของเบราว์เซอร์
 */
export function DateInput({ value = '', onChange, id, disabled = false, placeholder = 'เลือกวันที่ (วว/ดด/พ.ศ.)' }) {
  const today = todayStr();
  const safeIsoValue = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : '';
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState('days'); // 'days' | 'months'
  const [viewMonth, setViewMonth] = useState(() => startOfMonth(safeIsoValue || today));
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);
  const isOpen = open && !disabled;
  const pos = useFloatingPopover(isOpen, setOpen, triggerRef, popoverRef, 308, 355);

  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);

  useEffect(() => {
    if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      setViewMonth(startOfMonth(value));
    }
  }, [value]);

  const viewYearCE = Number(viewMonth.slice(0, 4));
  const viewMonthIdx = Number(viewMonth.slice(5, 7)) - 1;
  const days = monthGrid(viewMonth);

  const pickDate = (dayStr) => {
    if (disabled) return;
    onChange(dayStr);
    setOpen(false);
    setMode('days');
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
          aria-expanded={isOpen}
          onClick={() => {
            if (disabled) return;
            setMode('days');
            setOpen((v) => !v);
          }}
          className={`flex-1 min-h-11 px-3.5 rounded-xl border bg-white text-left flex items-center gap-2.5 transition-all shadow-2xs disabled:opacity-55 ${
            isOpen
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
          <ChevronDown className={`w-4 h-4 text-ink/40 transition-transform duration-200 shrink-0 ${isOpen ? 'rotate-180 text-cobalt' : ''}`} />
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

      {isOpen && createPortal(
        <div
          ref={popoverRef}
          style={{
            position: 'fixed',
            top: `${pos.top}px`,
            left: `${pos.left}px`,
            transform: pos.flipUp ? 'translateY(-100%)' : undefined,
            width: '308px',
          }}
          className="z-[70]"
        >
          <div
            role="dialog"
            aria-label="เลือกวันที่"
            className={`bg-white rounded-2xl border border-line/85 shadow-2xl shadow-indigo-950/15 overflow-hidden ${
              pos.flipUp ? 'animate-popover-up' : 'animate-popover-down'
            }`}
          >
          {/* Header เดือน + ปี พ.ศ. */}
          <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 px-3 py-2.5 flex items-center justify-between gap-1 text-white">
            <button
              type="button"
              onClick={() => {
                if (mode === 'months') {
                  const mm = String(viewMonthIdx + 1).padStart(2, '0');
                  setViewMonth(`${viewYearCE - 1}-${mm}-01`);
                } else {
                  setViewMonth((m) => addMonths(m, -1));
                }
              }}
              aria-label="ย้อนกลับ"
              className="p-1.5 rounded-lg hover:bg-white/20 text-white transition-colors btn-press shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setMode((m) => (m === 'days' ? 'months' : 'days'))}
              className="inline-flex items-center gap-1.5 bg-white/15 hover:bg-white/25 rounded-xl px-3 py-1 text-xs font-bold border border-white/20 transition-colors btn-press"
            >
              <span>
                {mode === 'days'
                  ? `${THAI_MONTHS[viewMonthIdx]} ${viewYearCE + 543}`
                  : `พ.ศ. ${viewYearCE + 543}`}
              </span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${mode === 'months' ? 'rotate-180' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => {
                if (mode === 'months') {
                  const mm = String(viewMonthIdx + 1).padStart(2, '0');
                  setViewMonth(`${viewYearCE + 1}-${mm}-01`);
                } else {
                  setViewMonth((m) => addMonths(m, 1));
                }
              }}
              aria-label="ถัดไป"
              className="p-1.5 rounded-lg hover:bg-white/20 text-white transition-colors btn-press shrink-0"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3">
            {mode === 'months' ? (
              <div className="grid grid-cols-3 gap-2 py-2 animate-fade-in">
                {THAI_SHORT_MONTHS.map((mLabel, idx) => {
                  const active = idx === viewMonthIdx;
                  return (
                    <button
                      key={mLabel}
                      type="button"
                      onClick={() => {
                        const mm = String(idx + 1).padStart(2, '0');
                        setViewMonth(`${viewYearCE}-${mm}-01`);
                        setMode('days');
                      }}
                      className={`h-11 rounded-xl text-xs font-semibold transition-all btn-press ${
                        active
                          ? 'bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-md shadow-cobalt/25'
                          : 'bg-bg/70 text-ink hover:bg-cobalt/10 hover:text-cobalt'
                      }`}
                    >
                      {mLabel}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="animate-fade-in">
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
              </div>
            )}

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
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}

/**
 * ตัวเลือกเวลาแบบไทย 24 ชั่วโมง (00:00 - 23:59 น.) ดีไซน์ป๊อปอัปสวยงาม ไม่มี native select
 */
export function TimeInput({ value = '', onChange, id, disabled = false, placeholder = 'เลือกเวลา (ชม. : นาที)' }) {
  const normalized = value ? value.slice(0, 5) : '';
  const [h, m] = normalized.includes(':') ? normalized.split(':') : ['', ''];

  const [open, setOpen] = useState(false);
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);
  const hourListRef = useRef(null);
  const minListRef = useRef(null);
  const isOpen = open && !disabled;
  const pos = useFloatingPopover(isOpen, setOpen, triggerRef, popoverRef, 272, 340);

  const hours = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
  const minutes = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));
  const quickMinutes = ['00', '15', '30', '45'];

  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);

  // เลื่อนเฉพาะกรอบชั่วโมง/นาทีไปยังค่าที่เลือกไว้ตอนเปิดป๊อปอัป (ไม่ดึงหน้าหลักให้เลื่อนตาม)
  useEffect(() => {
    if (!isOpen) return undefined;
    const rafId = requestAnimationFrame(() => {
      const hBox = hourListRef.current;
      const activeHourEl = hBox?.querySelector('[data-active="true"]');
      if (hBox && activeHourEl) {
        hBox.scrollTop = Math.max(0, activeHourEl.offsetTop - hBox.clientHeight / 2 + activeHourEl.clientHeight / 2);
      }
      const mBox = minListRef.current;
      const activeMinEl = mBox?.querySelector('[data-active="true"]');
      if (mBox && activeMinEl) {
        mBox.scrollTop = Math.max(0, activeMinEl.offsetTop - mBox.clientHeight / 2 + activeMinEl.clientHeight / 2);
      }
    });
    return () => cancelAnimationFrame(rafId);
  }, [isOpen]);

  const selectHour = (newH) => {
    if (disabled) return;
    const minute = m || '00';
    onChange(`${newH}:${minute}`);
  };

  const selectMinute = (newM, closeAfter = false) => {
    if (disabled) return;
    const hour = h || '08';
    onChange(`${hour}:${newM}`);
    if (closeAfter) setOpen(false);
  };

  return (
    <div className="relative">
      <div className="flex items-center gap-1.5">
        <button
          ref={triggerRef}
          id={id}
          type="button"
          disabled={disabled}
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          onClick={() => !disabled && setOpen((v) => !v)}
          className={`flex-1 min-h-11 px-3.5 rounded-xl border bg-white text-left flex items-center gap-2.5 transition-all shadow-2xs disabled:opacity-55 ${
            isOpen
              ? 'border-cobalt ring-3 ring-cobalt/12'
              : 'border-line hover:border-cobalt/45'
          }`}
        >
          <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-50 to-indigo-50 border border-cobalt/15 text-cobalt flex items-center justify-center shrink-0">
            <Clock className="w-4 h-4" aria-hidden />
          </span>
          {normalized ? (
            <span className="text-sm font-semibold text-ink flex-1 tracking-wide">
              {h} : {m} <span className="text-xs font-medium text-ink/55">น.</span>
            </span>
          ) : (
            <span className="text-sm text-ink/40 flex-1 truncate">{placeholder}</span>
          )}
          <ChevronDown className={`w-4 h-4 text-ink/40 transition-transform duration-200 shrink-0 ${isOpen ? 'rotate-180 text-cobalt' : ''}`} />
        </button>

        {normalized && !disabled && (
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

      {isOpen && createPortal(
        <div
          ref={popoverRef}
          style={{
            position: 'fixed',
            top: `${pos.top}px`,
            left: `${pos.left}px`,
            transform: pos.flipUp ? 'translateY(-100%)' : undefined,
            width: '272px',
          }}
          className="z-[70]"
        >
          <div
            role="dialog"
            aria-label="เลือกเวลา 24 ชั่วโมง"
            className={`bg-white rounded-2xl border border-line/85 shadow-2xl shadow-indigo-950/15 overflow-hidden ${
              pos.flipUp ? 'animate-popover-up' : 'animate-popover-down'
            }`}
          >
          {/* Header แสดงเวลาที่เลือก */}
          <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 px-4 py-2.5 flex items-center justify-between text-white">
            <span className="text-xs font-medium text-white/85">เวลาแบบไทย (24 ชม.)</span>
            <span className="text-sm font-bold bg-white/20 border border-white/25 rounded-lg px-2.5 py-0.5 tracking-wider">
              {normalized ? `${h}:${m} น.` : '--:-- น.'}
            </span>
          </div>

          <div className="p-3 space-y-2.5">
            {/* ปุ่มลัดนาทียอดนิยม */}
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-medium text-ink/45 shrink-0">นาทีด่วน:</span>
              <div className="grid grid-cols-4 gap-1 flex-1">
                {quickMinutes.map((qm) => (
                  <button
                    key={qm}
                    type="button"
                    onClick={() => selectMinute(qm, Boolean(h))}
                    className={`py-1 rounded-lg text-xs font-semibold transition-all btn-press ${
                      m === qm
                        ? 'bg-cobalt text-white shadow-xs'
                        : 'bg-bg text-ink/70 hover:bg-cobalt/10 hover:text-cobalt'
                    }`}
                  >
                    :{qm}
                  </button>
                ))}
              </div>
            </div>

            {/* 2 คอลัมน์ ชั่วโมง / นาที */}
            <div className="grid grid-cols-2 gap-2">
              <div className="border border-line/80 rounded-xl overflow-hidden bg-bg/35">
                <div className="text-center text-[11px] font-bold text-ink/50 py-1.5 border-b border-line/70 bg-white">
                  ชั่วโมง
                </div>
                <div ref={hourListRef} className="max-h-44 overflow-y-auto p-1.5 space-y-1">
                  {hours.map((hour) => {
                    const active = h === hour;
                    return (
                      <button
                        key={hour}
                        type="button"
                        data-active={active}
                        onClick={() => selectHour(hour)}
                        className={`w-full py-1.5 rounded-lg text-xs font-semibold transition-all btn-press ${
                          active
                            ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm shadow-cobalt/25'
                            : 'text-ink/80 hover:bg-cobalt/10 hover:text-cobalt'
                        }`}
                      >
                        {hour}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="border border-line/80 rounded-xl overflow-hidden bg-bg/35">
                <div className="text-center text-[11px] font-bold text-ink/50 py-1.5 border-b border-line/70 bg-white">
                  นาที
                </div>
                <div ref={minListRef} className="max-h-44 overflow-y-auto p-1.5 space-y-1">
                  {minutes.map((minute) => {
                    const active = m === minute;
                    return (
                      <button
                        key={minute}
                        type="button"
                        data-active={active}
                        onClick={() => selectMinute(minute, false)}
                        className={`w-full py-1.5 rounded-lg text-xs font-semibold transition-all btn-press ${
                          active
                            ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm shadow-cobalt/25'
                            : 'text-ink/80 hover:bg-cobalt/10 hover:text-cobalt'
                        }`}
                      >
                        {minute}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between pt-2 border-t border-line/70">
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setOpen(false);
                }}
                className="text-xs font-semibold text-coral hover:bg-coral/10 rounded-lg px-2.5 py-1.5 transition-colors"
              >
                ล้างค่า
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-xs font-bold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:brightness-105 rounded-lg px-4 py-1.5 shadow-xs btn-press"
              >
                ตกลง
              </button>
            </div>
          </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
