import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Info,
  LogIn,
  MapPin,
  Sparkles,
  User,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  todayStr,
  startOfMonth,
  addMonths,
  monthGrid,
  fmtMonth,
  fmtDate,
  fmtDateTime,
  WEEKDAY_LABELS,
} from '../lib/format.js';
import { LEVELS } from '../lib/constants.js';
import { registrationStatus, STATUS_META } from '../lib/eventStatus.js';
import { usePublicCalendarEvents } from '../hooks/useQueries.js';
import Crest from '../components/Crest.jsx';
import Modal from '../components/ui/Modal.jsx';
import Button from '../components/ui/Button.jsx';

// สีประจำวันแบบไทย (อา.=แดง, จ.=เหลือง, อ.=ชมพู, พ.=เขียว, พฤ.=ส้ม, ศ.=ฟ้า, ส.=ม่วง)
const WEEKDAY_THEMES = [
  'bg-red-500/90 border-red-300/60 text-white',
  'bg-amber-300/95 border-yellow-100/80 text-amber-950',
  'bg-pink-500/90 border-pink-300/60 text-white',
  'bg-emerald-500/90 border-emerald-300/60 text-white',
  'bg-orange-500/90 border-orange-300/60 text-white',
  'bg-sky-500/90 border-sky-200/65 text-white',
  'bg-purple-600/90 border-purple-300/65 text-white',
];

const LEVEL_OPTIONS = [['all', 'ทั้งหมด'], ...LEVELS.map((l) => [l, l])];

function fmtTimeRange(startTime, endTime) {
  const s = startTime ? String(startTime).slice(0, 5) : '';
  const e = endTime ? String(endTime).slice(0, 5) : '';
  if (s && e) return `${s} – ${e} น.`;
  if (s) return `เริ่ม ${s} น.`;
  if (e) return `ถึง ${e} น.`;
  return '';
}

function overallRegStatus(levels = []) {
  const statuses = levels.map((l) => registrationStatus(l)).filter(Boolean);
  if (statuses.includes('open')) return 'open';
  if (statuses.includes('not-open')) return 'not-open';
  if (statuses.includes('closed')) return 'closed';
  return null;
}

export default function PublicCalendarPage() {
  const navigate = useNavigate();
  const today = todayStr();
  const [month, setMonth] = useState(() => startOfMonth(today));
  const [levelFilter, setLevelFilter] = useState('all');
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedSingleEvent, setSelectedSingleEvent] = useState(null);
  const [monthSlideIdx, setMonthSlideIdx] = useState(0);
  const [modalSlideIdx, setModalSlideIdx] = useState(0);
  const monthRailRef = useRef(null);
  const modalRailRef = useRef(null);

  const calendarQuery = usePublicCalendarEvents();
  const events = calendarQuery.data ?? [];

  const days = useMemo(() => monthGrid(month), [month]);
  const monthPrefix = month.slice(0, 7);
  const activeLevelIdx = Math.max(0, LEVEL_OPTIONS.findIndex(([v]) => v === levelFilter));

  // จัดกลุ่มกิจกรรมตามวันจัด (กรองตามระดับ ปวช./ปวส. ถ้าเลือกไว้)
  const eventsByDate = useMemo(() => {
    const map = new Map();
    for (const event of events) {
      const byDate = new Map();
      for (const lvl of event.event_levels ?? []) {
        if (!lvl?.event_date) continue;
        if (levelFilter !== 'all' && lvl.level !== levelFilter) continue;
        if (!byDate.has(lvl.event_date)) byDate.set(lvl.event_date, []);
        byDate.get(lvl.event_date).push(lvl);
      }
      for (const [dateStr, levelsOnDate] of byDate.entries()) {
        if (!map.has(dateStr)) map.set(dateStr, []);
        map.get(dateStr).push({ event, levels: levelsOnDate });
      }
    }
    return map;
  }, [events, levelFilter]);

  const monthEventsList = useMemo(() => {
    const list = [];
    const seen = new Set();
    const sortedDates = [...eventsByDate.keys()].filter((d) => d.startsWith(monthPrefix)).sort();
    for (const d of sortedDates) {
      for (const item of eventsByDate.get(d) ?? []) {
        const key = `${item.event.id}-${d}`;
        if (seen.has(key)) continue;
        seen.add(key);
        list.push({ date: d, ...item });
      }
    }
    return list;
  }, [eventsByDate, monthPrefix]);

  const openCount = useMemo(
    () =>
      events.filter((e) => {
        const lvls = (e.event_levels ?? []).filter((l) => levelFilter === 'all' || l.level === levelFilter);
        return overallRegStatus(lvls) === 'open';
      }).length,
    [events, levelFilter],
  );

  const nearestEventMonth = useMemo(() => {
    if (monthEventsList.length > 0 || eventsByDate.size === 0) return null;
    const allDates = [...eventsByDate.keys()].sort();
    const nextUpcoming = allDates.find((d) => d >= today);
    const picked = nextUpcoming ?? allDates[allDates.length - 1];
    if (!picked) return null;
    const targetMonth = startOfMonth(picked);
    return targetMonth === month ? null : targetMonth;
  }, [monthEventsList.length, eventsByDate, today, month]);

  const liveModalItems = useMemo(() => {
    if (selectedSingleEvent) return [selectedSingleEvent];
    if (selectedDate) return eventsByDate.get(selectedDate) ?? [];
    return [];
  }, [selectedSingleEvent, selectedDate, eventsByDate]);

  const modalOpen = Boolean(selectedDate || selectedSingleEvent);
  const liveModalTitle = selectedSingleEvent
    ? `รายละเอียด · ${fmtDate(selectedSingleEvent.date)}`
    : selectedDate
      ? `กิจกรรม · ${fmtDate(selectedDate)}`
      : 'รายละเอียดกิจกรรม';

  // คงเนื้อหาเดิมไว้ช่วงที่ Modal กำลังสไลด์ปิดลงล่าง เพื่อไม่ให้การ์ดหายวับก่อนสไลด์จบ
  const modalSnapshotRef = useRef({ items: [], title: 'รายละเอียดกิจกรรม' });
  if (modalOpen && liveModalItems.length > 0) {
    modalSnapshotRef.current = { items: liveModalItems, title: liveModalTitle };
  }
  const modalItems = modalOpen ? liveModalItems : modalSnapshotRef.current.items;
  const modalTitle = modalOpen ? liveModalTitle : modalSnapshotRef.current.title;

  const closeModal = () => {
    setSelectedDate(null);
    setSelectedSingleEvent(null);
    setModalSlideIdx(0);
  };

  useEffect(() => {
    const root = document.documentElement;
    const nextCount = Number(root.dataset.liquidGlassCount || 0) + 1;
    root.dataset.liquidGlassCount = String(nextCount);
    root.classList.add('liquid-glass-page');
    return () => {
      const rem = Math.max(0, Number(root.dataset.liquidGlassCount || 1) - 1);
      root.dataset.liquidGlassCount = String(rem);
      if (rem === 0) root.classList.remove('liquid-glass-page');
    };
  }, []);

  useEffect(() => {
    setMonthSlideIdx(0);
    if (monthRailRef.current) monthRailRef.current.scrollLeft = 0;
  }, [month, levelFilter]);

  useEffect(() => {
    setModalSlideIdx(0);
    if (modalRailRef.current) modalRailRef.current.scrollLeft = 0;
  }, [selectedDate, selectedSingleEvent]);

  const handleMonthRailScroll = () => {
    const el = monthRailRef.current;
    if (!el || monthEventsList.length <= 1) return;
    const firstCard = el.firstElementChild;
    const step = firstCard ? firstCard.clientWidth + 12 : el.clientWidth * 0.85;
    if (step > 0) {
      const idx = Math.round(el.scrollLeft / step);
      setMonthSlideIdx(Math.max(0, Math.min(monthEventsList.length - 1, idx)));
    }
  };

  const scrollMonthRailTo = (idx) => {
    const el = monthRailRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(monthEventsList.length - 1, idx));
    const child = el.children[clamped];
    if (child) {
      el.scrollTo({ left: Math.max(0, child.offsetLeft - 12), behavior: 'smooth' });
      setMonthSlideIdx(clamped);
    }
  };

  const handleModalRailScroll = () => {
    const el = modalRailRef.current;
    if (!el || modalItems.length <= 1) return;
    const step = el.clientWidth;
    if (step > 0) {
      const idx = Math.round(el.scrollLeft / step);
      setModalSlideIdx(Math.max(0, Math.min(modalItems.length - 1, idx)));
    }
  };

  const scrollModalRailTo = (idx) => {
    const el = modalRailRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(modalItems.length - 1, idx));
    const child = el.children[clamped];
    if (child) {
      el.scrollTo({ left: child.offsetLeft, behavior: 'smooth' });
      setModalSlideIdx(clamped);
    }
  };

  const goToAuthForEvent = (mode, event) => {
    closeModal();
    const params = new URLSearchParams({
      next: `/events/${event.id}`,
      event: event.title || '',
    });
    navigate(`/${mode}?${params.toString()}`);
  };

  const thaiYear = new Date().getFullYear() + 543;

  return (
    <div className="relative h-dvh flex flex-col overflow-hidden bg-slate-900 text-white">
      {/* ภาพมุมสูงวิทยาลัยเทคนิคปัวคมชัดเต็มจอ ไม่มีฟิล์มสีม่วงทับ */}
      <div className="absolute inset-0 pointer-events-none select-none overflow-hidden transform-gpu" aria-hidden>
        <img
          src="/college-aerial.jpg"
          alt=""
          decoding="async"
          className="w-full h-full object-cover object-center scale-[1.03]"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(15, 23, 42, 0.42) 0%, rgba(15, 23, 42, 0.24) 42%, rgba(15, 23, 42, 0.46) 100%)',
          }}
        />
      </div>

      {/* Top Smoked Glass Navbar (อยู่นอกชั้น scroll เพื่อให้เต็มขอบขวาไม่แหว่ง) */}
      <header className="relative z-30 shrink-0 bg-slate-950/28 backdrop-blur-xl border-b border-white/22">
        <div className="max-w-6xl mx-auto px-3 sm:px-5 h-15 sm:h-16 flex items-center justify-between gap-2 sm:gap-3">
          <Link to="/" className="flex items-center gap-2 sm:gap-2.5 min-w-0 group">
            <div className="p-1 rounded-xl bg-white/92 shadow-md shrink-0 transition-transform duration-300 group-hover:scale-105">
              <Crest className="w-7 h-7 sm:w-8 sm:h-8" />
            </div>
            <div className="leading-tight min-w-0">
              <span className="font-display font-bold text-[15px] sm:text-lg tracking-tight text-white drop-shadow-xs block truncate">
                Puatc Ground
              </span>
              <span className="text-[10px] sm:text-[11px] text-white/80 font-medium block truncate">วิทยาลัยเทคนิคปัว</span>
            </div>
          </Link>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Link
              to="/about"
              className="hidden md:inline-flex items-center gap-1.5 text-sm font-medium text-white/85 hover:text-white px-3 py-2 rounded-xl hover:bg-white/15 transition-colors whitespace-nowrap"
            >
              <Info className="w-4 h-4" aria-hidden />
              <span>เกี่ยวกับ</span>
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center justify-center gap-1 sm:gap-1.5 min-h-9 sm:min-h-10 px-2.5 sm:px-4 rounded-full text-xs sm:text-sm font-semibold text-white bg-white/18 hover:bg-white/28 border border-white/35 backdrop-blur-md whitespace-nowrap transition-all btn-press"
            >
              <LogIn className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 hidden sm:inline-block" aria-hidden />
              <span>เข้าสู่ระบบ</span>
            </Link>
            <Link
              to="/register"
              className="shine-hover inline-flex items-center justify-center gap-1 sm:gap-1.5 min-h-9 sm:min-h-10 px-3 sm:px-4 rounded-full text-xs sm:text-sm font-bold text-slate-900 bg-white/92 hover:bg-white shadow-md shadow-slate-950/25 whitespace-nowrap transition-all btn-press"
            >
              <UserPlus className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 hidden sm:inline-block" aria-hidden />
              <span>สมัครสมาชิก</span>
            </Link>
          </div>
        </div>
      </header>

      {/* ชั้นเลื่อนหน้าจอพร้อม Liquid Glass Scrollbar โปร่งใสเห็นภาพหลังจริง */}
      <div className="relative z-10 flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-none flex flex-col liquid-glass-scroll">
      <main className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-3 sm:px-5 py-5 sm:py-8 space-y-5 sm:space-y-6">
        {/* Hero Header */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-4 sm:gap-6 animate-fade-up">
          <div className="space-y-2.5 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-white/18 backdrop-blur-md border border-white/32 rounded-full px-3.5 py-1 shadow-xs">
              <CalendarDays className="w-3.5 h-3.5" aria-hidden />
              <span>ปฏิทินกิจกรรม · วิทยาลัยเทคนิคปัว</span>
            </span>
            <h1 className="font-display font-bold text-2xl sm:text-3xl lg:text-4xl leading-tight tracking-tight text-white drop-shadow-md">
              ตารางกิจกรรมทั้งหมด
            </h1>
            <p className="text-white/90 text-sm sm:text-base leading-relaxed drop-shadow-xs">
              ติดตามกำหนดการและสมัครเข้าร่วมกิจกรรมของวิทยาลัยได้ในที่เดียว
            </p>
          </div>

          <div className="grid grid-cols-2 md:flex items-center gap-2.5 w-full md:w-auto shrink-0">
            <div className="liquid-glass-tile rounded-2xl px-3.5 sm:px-5 py-2.5 text-center md:min-w-[125px]">
              <p className="font-display text-xl sm:text-2xl font-bold leading-none text-white drop-shadow-sm">{openCount}</p>
              <p className="text-[11px] text-white/92 font-medium mt-1 whitespace-nowrap">กำลังเปิดรับสมัคร</p>
            </div>
            <div className="liquid-glass-tile rounded-2xl px-3.5 sm:px-5 py-2.5 text-center md:min-w-[125px]">
              <p className="font-display text-xl sm:text-2xl font-bold leading-none text-white drop-shadow-sm">{monthEventsList.length}</p>
              <p className="text-[11px] text-white/92 font-medium mt-1 whitespace-nowrap">กิจกรรมเดือนนี้</p>
            </div>
          </div>
        </section>

        {/* Full Monthly Liquid Glass Calendar */}
        <section
          className="liquid-glass-shell overflow-hidden animate-fade-up stagger-2"
          aria-label="ปฏิทินกิจกรรมรายเดือน"
        >
          <div className="relative z-10 bg-slate-950/24 p-3 sm:p-5 lg:p-6">
          {/* Calendar Toolbar */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-3.5 sm:mb-4">
            <div className="flex items-center justify-between sm:justify-start gap-2">
              <h2 className="font-display font-bold text-base sm:text-xl text-white whitespace-nowrap sm:order-2 sm:ml-1.5 drop-shadow-xs">
                {fmtMonth(month)}
              </h2>
              <div className="flex items-center gap-1 sm:gap-1.5 sm:order-1">
                <button
                  type="button"
                  onClick={() => setMonth((m) => addMonths(m, -1))}
                  aria-label="เดือนก่อนหน้า"
                  className="min-h-9 w-9 rounded-full bg-white/16 hover:bg-white/28 border border-white/30 flex items-center justify-center text-white transition-colors btn-press"
                >
                  <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setMonth(startOfMonth(today))}
                  className="min-h-9 px-3.5 rounded-full bg-white/20 hover:bg-white/32 border border-white/35 text-xs sm:text-sm font-semibold text-white whitespace-nowrap transition-colors btn-press"
                >
                  เดือนนี้
                </button>
                <button
                  type="button"
                  onClick={() => setMonth((m) => addMonths(m, 1))}
                  aria-label="เดือนถัดไป"
                  className="min-h-9 w-9 rounded-full bg-white/16 hover:bg-white/28 border border-white/30 flex items-center justify-center text-white transition-colors btn-press"
                >
                  <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between lg:justify-end gap-2.5 sm:gap-3">
              <div className="inline-flex items-center justify-center sm:justify-start gap-1.5 text-[11px] sm:text-xs font-medium text-white/95 bg-white/16 border border-white/28 px-3 py-1.5 rounded-full whitespace-nowrap">
                <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-rose-500 text-white font-black text-[10px] leading-none shrink-0 shadow-xs">
                  !
                </span>
                <span>มีกิจกรรม (กดดูรายละเอียด)</span>
              </div>

              <div
                className="relative grid grid-cols-3 bg-slate-950/32 border border-white/28 rounded-full p-1 w-full sm:w-auto sm:min-w-[234px] shrink-0"
                role="group"
                aria-label="กรองตามระดับ"
              >
                <span
                  aria-hidden
                  className="absolute top-1 bottom-1 left-1 rounded-full bg-white/95 shadow-sm pointer-events-none will-change-transform transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{
                    width: `calc((100% - 0.5rem) / ${LEVEL_OPTIONS.length})`,
                    transform: `translate3d(${activeLevelIdx * 100}%, 0, 0)`,
                  }}
                />
                {LEVEL_OPTIONS.map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setLevelFilter(value)}
                    aria-pressed={levelFilter === value}
                    className={`relative z-10 px-3 min-h-8 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors duration-200 ${
                      levelFilter === value
                        ? 'text-slate-900'
                        : 'text-white/85 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {calendarQuery.isLoading ? (
            <div className="py-12 text-center text-sm text-sky-100/90">กำลังโหลดปฏิทินกิจกรรม...</div>
          ) : calendarQuery.isError ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm text-rose-200 font-medium">โหลดปฏิทินกิจกรรมไม่สำเร็จ</p>
              <button
                type="button"
                onClick={() => calendarQuery.refetch()}
                className="px-4 py-2 rounded-xl bg-white/20 hover:bg-white/30 border border-white/30 text-sm font-semibold text-white transition-colors"
              >
                ลองใหม่อีกครั้ง
              </button>
            </div>
          ) : (
            <>
              {/* Weekday Header (สีประจำวัน อา.–ส.) */}
              <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-1.5 sm:mb-2">
                {WEEKDAY_LABELS.map((label, i) => (
                  <div
                    key={label}
                    className={`text-center text-[11px] sm:text-sm font-bold py-1.5 rounded-lg border shadow-xs ${WEEKDAY_THEMES[i] ?? WEEKDAY_THEMES[0]}`}
                  >
                    {label}
                  </div>
                ))}
              </div>

              {/* Day Cells Grid (สลับเดือนอย่างนุ่มนวล) */}
              <div key={month} className="grid grid-cols-7 gap-1 sm:gap-2 animate-calendar-swap">
                {days.map((d) => {
                  const inCurrentMonth = d.slice(0, 7) === monthPrefix;
                  const isToday = d === today;
                  const dayItems = eventsByDate.get(d) ?? [];
                  const hasEvents = dayItems.length > 0;
                  const hasOpenOrUpcoming = hasEvents && dayItems.some(({ levels }) => {
                    const st = overallRegStatus(levels);
                    return st === 'open' || st === 'not-open';
                  });
                  const dayNum = Number(d.slice(8, 10));

                  if (hasEvents) {
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => {
                          setSelectedSingleEvent(null);
                          setSelectedDate(d);
                        }}
                        aria-label={`วันที่ ${fmtDate(d)} มี ${dayItems.length} กิจกรรม กดเพื่อดูรายละเอียด`}
                        className={`group relative rounded-xl sm:rounded-2xl border min-h-13 sm:min-h-24 p-1 sm:p-2.5 flex flex-col items-center sm:items-stretch justify-center sm:justify-between text-center sm:text-left transition-all duration-200 hover:-translate-y-0.5 cursor-pointer btn-press ${
                          isToday
                            ? 'bg-white/95 border-white text-slate-900 shadow-lg shadow-slate-950/25'
                            : inCurrentMonth
                              ? 'bg-white/26 hover:bg-white/38 border-white/50 text-white shadow-md shadow-slate-950/20'
                              : 'bg-white/12 hover:bg-white/22 border-white/24 text-white/70'
                        }`}
                      >
                        {/* เครื่องหมายตกใจสีแดง (!) มุมขวาบน */}
                        <span className="absolute -top-1 -right-1 sm:-top-1.5 sm:-right-1.5 flex h-[18px] w-[18px] sm:h-6 sm:w-6 items-center justify-center">
                          {hasOpenOrUpcoming && (
                            <span className="absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-70 animate-ping" />
                          )}
                          <span className="relative inline-flex h-[18px] w-[18px] sm:h-6 sm:w-6 items-center justify-center rounded-full bg-rose-500 text-white font-black text-[10px] sm:text-xs leading-none shadow-md shadow-rose-950/40 ring-2 ring-white/85 group-hover:scale-110 transition-transform">
                            !
                          </span>
                        </span>

                        <div className="flex flex-col sm:flex-row items-center gap-0.5 sm:gap-1">
                          <span className={`font-bold text-sm sm:text-base leading-none ${isToday ? 'text-cobalt' : 'text-white'}`}>
                            {dayNum}
                          </span>
                          {isToday && (
                            <span className="text-[9px] sm:text-[10px] font-bold text-cobalt sm:bg-cobalt/10 sm:px-1.5 sm:py-0.5 sm:rounded-md leading-none">
                              วันนี้
                            </span>
                          )}
                        </div>

                        {/* Desktop event title preview */}
                        <div className="hidden sm:flex flex-col gap-1 mt-1.5 w-full overflow-hidden">
                          {dayItems.slice(0, 2).map(({ event }) => (
                            <span
                              key={event.id}
                              className={`block truncate rounded-md px-1.5 py-0.5 text-[11px] font-semibold shadow-2xs ${
                                isToday
                                  ? 'bg-cobalt/10 text-cobalt border border-cobalt/20'
                                  : 'bg-white/95 text-ink'
                              }`}
                            >
                              {event.title}
                            </span>
                          ))}
                          {dayItems.length > 2 && (
                            <span className={`text-[10px] font-bold pl-0.5 ${isToday ? 'text-rose-600' : 'text-amber-200'}`}>
                              +{dayItems.length - 2} กิจกรรม
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  }

                  return (
                    <div
                      key={d}
                      className={`rounded-xl sm:rounded-2xl border min-h-13 sm:min-h-24 p-1 sm:p-2.5 flex flex-col items-center sm:items-start justify-center sm:justify-between select-none ${
                        isToday
                          ? 'bg-white/95 border-white text-cobalt shadow-lg shadow-slate-950/20'
                          : inCurrentMonth
                            ? 'bg-white/12 border-white/20 text-white/92'
                            : 'bg-white/5 border-white/10 text-white/38'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row items-center gap-0.5 sm:gap-1">
                        <span className={`text-sm sm:text-base leading-none ${isToday ? 'font-bold text-cobalt' : 'font-semibold'}`}>
                          {dayNum}
                        </span>
                        {isToday && (
                          <span className="text-[9px] sm:text-[10px] font-bold text-cobalt sm:bg-cobalt/10 sm:px-1.5 sm:py-0.5 sm:rounded-md leading-none">
                            วันนี้
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {nearestEventMonth && (
                <div className="mt-4 flex items-center justify-between gap-3 flex-wrap rounded-2xl bg-white/18 border border-white/28 px-4 py-3 text-sm">
                  <span className="text-white/90">เดือน {fmtMonth(month)} ยังไม่มีกิจกรรมที่จัดขึ้น</span>
                  <button
                    type="button"
                    onClick={() => setMonth(nearestEventMonth)}
                    className="inline-flex items-center gap-1.5 font-bold text-amber-200 hover:text-white underline underline-offset-2"
                  >
                    <Sparkles className="w-4 h-4" aria-hidden />
                    <span>ไปดูกิจกรรมในเดือน {fmtMonth(nearestEventMonth)}</span>
                  </button>
                </div>
              )}
            </>
          )}
          </div>
        </section>

        {/* Monthly Event List Cards */}
        {monthEventsList.length > 0 && (
          <section className="space-y-3 animate-fade-up stagger-3" aria-label="รายการกิจกรรมเดือนนี้">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2 drop-shadow-xs">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-400 ring-2 ring-white/40" aria-hidden />
                <span>กิจกรรมในเดือน {fmtMonth(month)}</span>
                <span className="text-xs font-semibold bg-white/16 border border-white/25 text-white px-2.5 py-0.5 rounded-full">
                  {monthEventsList.length} รายการ
                </span>
              </h2>
            </div>

            <div
              ref={monthRailRef}
              onScroll={handleMonthRailScroll}
              className={
                monthEventsList.length >= 2
                  ? '-mx-3 px-3 pb-1 flex gap-3 overflow-x-auto overscroll-x-contain [-webkit-overflow-scrolling:touch] snap-x snap-mandatory no-scrollbar sm:mx-0 sm:px-0 sm:pb-0 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-4 sm:overflow-visible'
                  : 'grid gap-3.5 sm:gap-4 sm:grid-cols-2 lg:grid-cols-3'
              }
            >
              {monthEventsList.map((item) => {
                const { event, levels, date } = item;
                const st = overallRegStatus(levels);
                const stMeta = st ? STATUS_META[st] : null;
                return (
                  <button
                    key={`${event.id}-${date}`}
                    type="button"
                    onClick={() => {
                      setSelectedDate(null);
                      setSelectedSingleEvent(item);
                    }}
                    className={`${
                      monthEventsList.length >= 2
                        ? 'w-[82vw] max-w-[320px] shrink-0 snap-center sm:w-auto sm:max-w-none sm:shrink'
                        : 'w-full'
                    } group text-left bg-white/92 rounded-2xl border border-white/80 overflow-hidden shadow-[0_16px_40px_-14px_rgba(15,23,42,0.35),inset_0_1px_0_rgba(255,255,255,0.95)] hover:bg-white hover:-translate-y-0.5 transition-all flex flex-col cursor-pointer`}
                  >
                    {event.poster_url ? (
                      <img
                        src={event.poster_url}
                        alt={event.title}
                        className="w-full h-36 object-cover border-b border-line/70 group-hover:scale-[1.02] transition-transform duration-300"
                      />
                    ) : (
                      <div className="h-2 bg-gradient-to-r from-sky-400 via-indigo-500 to-fuchsia-500" aria-hidden />
                    )}
                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {stMeta && (
                            <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${stMeta.className}`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${stMeta.dot}`} aria-hidden />
                              {stMeta.label}
                            </span>
                          )}
                          {event.category_name && (
                            <span className="text-[11px] font-semibold bg-cobalt/10 text-cobalt px-2 py-0.5 rounded-full">
                              {event.category_name}
                            </span>
                          )}
                        </div>
                        <h3 className="font-bold text-base text-ink group-hover:text-cobalt transition-colors line-clamp-2">
                          {event.title}
                        </h3>
                        <p className="text-xs text-ink/65 flex items-center gap-1.5">
                          <CalendarDays className="w-3.5 h-3.5 text-rose-500 shrink-0" aria-hidden />
                          <span>{fmtDate(date, { month: 'long' })}</span>
                          <span>·</span>
                          <span>{levels.map((l) => l.level).join(' / ')}</span>
                        </p>
                      </div>
                      <span className="text-xs font-bold text-cobalt group-hover:underline">
                        กดดูรายละเอียดและสมัครเข้าร่วม →
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* แถบเลื่อนซ้าย-ขวาบนมือถือเมื่อเดือนนี้มี 2 กิจกรรมขึ้นไป */}
            {monthEventsList.length >= 2 && (
              <div className="sm:hidden flex items-center justify-between gap-2 pt-1 px-0.5">
                <div className="flex items-center gap-1.5">
                  {monthEventsList.map((item, idx) => (
                    <button
                      key={`${item.event.id}-${item.date}-dot`}
                      type="button"
                      onClick={() => scrollMonthRailTo(idx)}
                      aria-label={`ดูกิจกรรมที่ ${idx + 1}`}
                      className={`h-2 rounded-full transition-all duration-300 ${
                        idx === monthSlideIdx ? 'w-6 bg-white shadow-xs' : 'w-2 bg-white/35'
                      }`}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-white/85 mr-1 tabular-nums">
                    {monthSlideIdx + 1} / {monthEventsList.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => scrollMonthRailTo(monthSlideIdx - 1)}
                    disabled={monthSlideIdx <= 0}
                    aria-label="กิจกรรมก่อนหน้า"
                    className="w-8 h-8 rounded-full bg-white/18 hover:bg-white/30 border border-white/30 text-white flex items-center justify-center disabled:opacity-35 transition-colors btn-press"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollMonthRailTo(monthSlideIdx + 1)}
                    disabled={monthSlideIdx >= monthEventsList.length - 1}
                    aria-label="กิจกรรมถัดไป"
                    className="w-8 h-8 rounded-full bg-white/18 hover:bg-white/30 border border-white/30 text-white flex items-center justify-center disabled:opacity-35 transition-colors btn-press"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </section>
        )}
      </main>

      {/* Floating Smoked Glass Footer */}
      <div className="relative z-10 max-w-6xl w-full mx-auto px-3 sm:px-5 pt-6 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <footer className="rounded-2xl bg-slate-950/58 border border-white/22 px-4 sm:px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-white/90 text-center sm:text-left shadow-lg shadow-slate-950/25">
          <p>© {thaiYear} Puatc Ground · ระบบลงชื่อตัวแทนกิจกรรม วิทยาลัยเทคนิคปัว</p>
          <div className="flex items-center gap-4">
            <Link to="/about" className="hover:text-white font-medium">เกี่ยวกับเรา</Link>
            <Link to="/login" className="hover:text-white font-medium">เข้าสู่ระบบ</Link>
            <Link to="/register" className="text-amber-200 hover:text-white font-semibold">สมัครสมาชิก</Link>
          </div>
        </footer>
      </div>
      </div>

      {/* Modal รายละเอียดกิจกรรมของวันที่เลือก (ถ้ามี 2 กิจกรรมขึ้นไป เลื่อนซ้าย-ขวาได้) */}
      <Modal open={modalOpen} onClose={closeModal} title={modalTitle}>
        <div className="space-y-3">
          {modalItems.length >= 2 && (
            <div className="flex items-center justify-between gap-2 bg-bg/90 border border-line/80 rounded-xl px-3 py-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-bold text-cobalt tabular-nums whitespace-nowrap">
                  กิจกรรมที่ {modalSlideIdx + 1} / {modalItems.length}
                </span>
                <div className="flex items-center gap-1">
                  {modalItems.map(({ event }, idx) => (
                    <button
                      key={`${event.id}-mdot`}
                      type="button"
                      onClick={() => scrollModalRailTo(idx)}
                      aria-label={`ไปกิจกรรมที่ ${idx + 1}`}
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        idx === modalSlideIdx ? 'w-5 bg-cobalt' : 'w-1.5 bg-ink/20'
                      }`}
                    />
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => scrollModalRailTo(modalSlideIdx - 1)}
                  disabled={modalSlideIdx <= 0}
                  aria-label="กิจกรรมก่อนหน้า"
                  className="w-7 h-7 rounded-lg bg-white border border-line text-ink hover:border-cobalt hover:text-cobalt flex items-center justify-center disabled:opacity-35 transition-colors btn-press"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollModalRailTo(modalSlideIdx + 1)}
                  disabled={modalSlideIdx >= modalItems.length - 1}
                  aria-label="กิจกรรมถัดไป"
                  className="w-7 h-7 rounded-lg bg-white border border-line text-ink hover:border-cobalt hover:text-cobalt flex items-center justify-center disabled:opacity-35 transition-colors btn-press"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          <div
            ref={modalRailRef}
            onScroll={handleModalRailScroll}
            className={
              modalItems.length >= 2
                ? 'flex overflow-x-auto snap-x snap-mandatory no-scrollbar overscroll-x-contain [-webkit-overflow-scrolling:touch] gap-3'
                : 'space-y-4'
            }
          >
            {modalItems.map(({ event, levels }) => {
              const st = overallRegStatus(levels);
              const stMeta = st ? STATUS_META[st] : null;
              const isClosed = st === 'closed';
              const isTeam = event.registration_type === 'booth';

              return (
                <article
                  key={event.id}
                  className={`${
                    modalItems.length >= 2 ? 'w-full shrink-0 snap-center' : ''
                  } rounded-2xl border border-line/90 bg-slate-50/70 overflow-hidden shadow-xs`}
                >
                {event.poster_url && (
                  <img
                    src={event.poster_url}
                    alt={event.title}
                    className="w-full max-h-48 object-cover border-b border-line/70"
                  />
                )}
                <div className="p-4 space-y-3">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {stMeta && (
                      <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${stMeta.className}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${stMeta.dot}`} aria-hidden />
                        {stMeta.bannerLabel}
                      </span>
                    )}
                    {event.category_name && (
                      <span className="text-[11px] font-semibold bg-cobalt/10 text-cobalt px-2.5 py-0.5 rounded-full">
                        {event.category_name}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-white border border-line text-ink/70 px-2.5 py-0.5 rounded-full">
                      {isTeam ? <Users className="w-3 h-3" aria-hidden /> : <User className="w-3 h-3" aria-hidden />}
                      {isTeam ? 'รายทีม / บูธ' : 'รายบุคคล'}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-ink leading-snug">{event.title}</h3>
                    {event.description && (
                      <p className="text-sm text-ink/70 mt-1.5 leading-relaxed whitespace-pre-line line-clamp-4">
                        {event.description}
                      </p>
                    )}
                  </div>

                  <div className="rounded-xl bg-white border border-line/80 p-3 space-y-2.5 text-xs text-ink/75">
                    {levels.map((el) => {
                      const timeText = fmtTimeRange(el.event_start_time, el.event_end_time);
                      const elStatus = registrationStatus(el);
                      return (
                        <div key={el.id} className="flex flex-col gap-1 border-b last:border-b-0 border-line/60 pb-2.5 last:pb-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-ink leading-5">ระดับ {el.level}</span>
                            {timeText && (
                              <span className="inline-flex items-center gap-1.5 text-ink/75 font-medium leading-5 tabular-nums shrink-0">
                                <Clock className="w-3.5 h-3.5 text-cobalt shrink-0 -mt-px" aria-hidden />
                                <span className="leading-5">{timeText}</span>
                              </span>
                            )}
                          </div>
                          {el.reg_close_at && (
                            <p className="text-[11px] text-ink/60 leading-4">
                              {elStatus === 'not-open'
                                ? `เปิดรับสมัคร: ${fmtDateTime(el.reg_open_at)}`
                                : `ปิดรับสมัคร: ${fmtDateTime(el.reg_close_at)}`}
                            </p>
                          )}
                        </div>
                      );
                    })}

                    {event.location && (
                      <div className="flex items-center gap-1.5 pt-1 text-ink/75 leading-5">
                        <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0 -mt-px" aria-hidden />
                        <span className="leading-5">{event.location}</span>
                      </div>
                    )}
                  </div>

                  <div className="pt-1 flex flex-col gap-2">
                    {isClosed ? (
                      <>
                        <Button
                          type="button"
                          onClick={() => goToAuthForEvent('login', event)}
                          className="w-full min-h-11 px-4 rounded-xl text-sm whitespace-nowrap flex items-center justify-center gap-2"
                        >
                          <LogIn className="w-4 h-4 shrink-0" aria-hidden />
                          <span>เข้าสู่ระบบเพื่อดูรายละเอียด</span>
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => goToAuthForEvent('register', event)}
                          className="w-full min-h-10 px-4 rounded-xl text-sm whitespace-nowrap flex items-center justify-center gap-2"
                        >
                          <UserPlus className="w-4 h-4 shrink-0" aria-hidden />
                          <span>ยังไม่มีบัญชี? สมัครสมาชิก</span>
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button
                          type="button"
                          onClick={() => goToAuthForEvent('register', event)}
                          className="shine-hover w-full min-h-11 px-4 rounded-xl text-sm whitespace-nowrap flex items-center justify-center gap-2"
                        >
                          <UserPlus className="w-4 h-4 shrink-0" aria-hidden />
                          <span>สมัครสมาชิกเพื่อลงชื่อกิจกรรม</span>
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => goToAuthForEvent('login', event)}
                          className="w-full min-h-10 px-4 rounded-xl text-sm whitespace-nowrap flex items-center justify-center gap-2"
                        >
                          <LogIn className="w-4 h-4 shrink-0" aria-hidden />
                          <span>มีบัญชีอยู่แล้ว · เข้าสู่ระบบ</span>
                        </Button>
                      </>
                    )}
                  </div>
                </div>
                </article>
              );
            })}
          </div>
        </div>
      </Modal>
    </div>
  );
}
