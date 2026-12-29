import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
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
import {
  registrationStatus,
  eventRunStatus,
  eventLifecycleStatus,
  LIFECYCLE_STATUS_META,
} from '../lib/eventStatus.js';
import { usePublicCalendarEvents } from '../hooks/useQueries.js';
import Crest from '../components/Crest.jsx';
import Modal from '../components/ui/Modal.jsx';
import Button from '../components/ui/Button.jsx';
import AuthDrawer, { useIsSplitViewport } from '../components/auth/AuthDrawer.jsx';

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

function cardActionHint(status) {
  if (status === 'open') return 'กดดูรายละเอียดและสมัครเข้าร่วม →';
  if (status === 'not-open') return 'กดดูรายละเอียดและวันเปิดรับสมัคร →';
  return 'กดดูรายละเอียดกิจกรรม →';
}

export default function PublicCalendarPage({ authMode = null }) {
  const navigate = useNavigate();
  const { search } = useLocation();
  const isSplitViewport = useIsSplitViewport();
  const splitOpen = isSplitViewport && Boolean(authMode);
  const today = todayStr();
  const [now, setNow] = useState(() => new Date());
  const [month, setMonth] = useState(() => startOfMonth(today));

  // อัปเดตเวลาทุก 1 นาที เพื่อให้สถานะกิจกรรมเปลี่ยนตามเวลาจริงอัตโนมัติ
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);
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
        return eventLifecycleStatus(lvls, now) === 'open';
      }).length,
    [events, levelFilter, now],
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
    const step = el.clientWidth + 12;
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

  const safeMonthIdx = Math.min(monthSlideIdx, Math.max(0, monthEventsList.length - 1));
  const safeModalIdx = Math.min(modalSlideIdx, Math.max(0, modalItems.length - 1));
  const thaiYear = new Date().getFullYear() + 543;

  return (
    <div className="relative min-h-dvh flex flex-col bg-bg text-ink">
      {/* ภาพมุมสูงวิทยาลัยเทคนิคปัวเบลอนุ่ม ๆ เต็มจอ (ใส่ filter blur ที่รูปตรง ๆ + scale-105 กันขอบลอยและไม่กระพริบบน Chrome) */}
      <div className="fixed inset-0 pointer-events-none select-none overflow-hidden" aria-hidden>
        <img
          src="/college-aerial.jpg"
          alt=""
          decoding="async"
          className="w-full h-full object-cover object-center blur-[3.5px] scale-105"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(15, 23, 42, 0.34) 0%, rgba(15, 23, 42, 0.12) 42%, rgba(15, 23, 42, 0.24) 100%)',
          }}
        />
      </div>

      {/* Top Light Navbar สอดคล้องกับ AppLayout ด้านในเว็บ (ไม่ใช้ backdrop-blur เพื่อกันกระพริบบน Chrome Windows) */}
      <header className="sticky top-0 z-30 shrink-0 bg-white/95 border-b border-slate-200/80 shadow-xs">
        <div className="h-1 w-full bg-gradient-to-r from-sky-400 via-indigo-500 to-fuchsia-500" aria-hidden />
        <div className="max-w-6xl mx-auto px-3 sm:px-5 h-14 sm:h-15 flex items-center justify-between gap-2 sm:gap-3">
          <Link to="/" className="flex items-center gap-2 sm:gap-2.5 min-w-0 group">
            <Crest className="w-8 h-8 sm:w-9 sm:h-9 shrink-0 transition-transform duration-300 group-hover:scale-105" />
            <div className="leading-tight min-w-0">
              <span className="font-display font-bold text-[15px] sm:text-lg tracking-tight text-ink block truncate">
                Puatc Ground
              </span>
              <span className="text-[10px] sm:text-[11px] text-ink/55 font-medium block truncate">วิทยาลัยเทคนิคปัว</span>
            </div>
          </Link>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Link
              to="/about"
              className="hidden md:inline-flex items-center gap-1.5 text-sm font-medium text-ink/75 hover:text-cobalt px-3 py-2 rounded-xl hover:bg-cobalt/8 transition-colors whitespace-nowrap"
            >
              <Info className="w-4 h-4" aria-hidden />
              <span>เกี่ยวกับ</span>
            </Link>
            <Link
              to={authMode === 'login' ? '/' : `/login${search}`}
              aria-current={authMode === 'login' ? 'page' : undefined}
              className={`inline-flex items-center justify-center gap-1 sm:gap-1.5 min-h-9 sm:min-h-10 px-2.5 sm:px-4 rounded-full text-xs sm:text-sm font-semibold border shadow-2xs whitespace-nowrap transition-all btn-press ${
                authMode === 'login'
                  ? 'text-cobalt bg-cobalt/10 border-cobalt/40 ring-2 ring-cobalt/15'
                  : 'text-ink bg-white/85 hover:bg-white hover:text-cobalt border-slate-200/90 hover:border-cobalt/35'
              }`}
            >
              <LogIn className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 hidden sm:inline-block text-cobalt" aria-hidden />
              <span>เข้าสู่ระบบ</span>
            </Link>
            <Link
              to={authMode === 'register' ? '/' : `/register${search}`}
              aria-current={authMode === 'register' ? 'page' : undefined}
              className={`liquid-glass-btn-primary shine-hover inline-flex items-center justify-center gap-1 sm:gap-1.5 min-h-9 sm:min-h-10 px-3 sm:px-4 rounded-full text-xs sm:text-sm font-bold text-white whitespace-nowrap transition-all btn-press ${
                authMode === 'register' ? 'ring-2 ring-indigo-300/80 ring-offset-1' : ''
              }`}
            >
              <UserPlus className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 hidden sm:inline-block" aria-hidden />
              <span>สมัครสมาชิก</span>
            </Link>
          </div>
        </div>
      </header>

      {/* โครงสร้างหลัก: Hero เต็มความกว้างด้านบน -> ปฏิทิน (ซ้าย) กับแผง Auth (ขวา) อยู่ระดับเดียวกันเป๊ะ -> Footer ด้านล่าง */}
      <div className="relative z-10 flex-1 flex flex-col w-full overflow-x-clip">
        <main
          className={`flex-1 w-full mx-auto py-5 sm:py-7 space-y-5 sm:space-y-6 transition-[max-width,padding] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
            splitOpen ? 'max-w-[1360px] px-3 lg:px-5' : 'max-w-6xl px-3 sm:px-5'
          }`}
        >
        {/* Hero Header — เต็มความกว้างเหนือแถวปฏิทิน+แผงเข้าสู่ระบบ ไม่บีบลงฝั่งซ้าย */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-4 sm:gap-6">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-cobalt bg-white/94 border border-white rounded-full px-3.5 py-1 shadow-xs">
              <CalendarDays className="w-3.5 h-3.5 shrink-0" aria-hidden />
              <span>ปฏิทินกิจกรรม · วิทยาลัยเทคนิคปัว</span>
            </span>
            <h1 className="font-display font-bold leading-tight tracking-tight text-white [text-shadow:0_2px_14px_rgba(15,23,42,0.65)] text-2xl sm:text-3xl lg:text-4xl">
              ตารางกิจกรรมทั้งหมด
            </h1>
            <p className="text-white/95 leading-relaxed font-medium text-balance [text-shadow:0_1px_10px_rgba(15,23,42,0.7)] text-sm sm:text-base">
              ติดตามกำหนดการและสมัครเข้าร่วมกิจกรรม<span className="inline-block">ของวิทยาลัยได้ในที่เดียว</span>
            </p>
          </div>

          <div className="grid grid-cols-2 md:flex items-center gap-2.5 w-full md:w-auto shrink-0">
            <div className="rounded-2xl bg-white/92 border border-indigo-200/80 px-3 sm:px-4 py-2 text-center md:min-w-[116px] shadow-sm">
              <p className="font-display text-xl sm:text-2xl font-bold leading-none bg-gradient-to-r from-cobalt to-indigo-600 bg-clip-text text-transparent">{openCount}</p>
              <p className="text-[11px] text-ink/70 font-medium mt-1 whitespace-nowrap">กำลังเปิดรับสมัคร</p>
            </div>
            <div className="rounded-2xl bg-white/92 border border-violet-200/80 px-3 sm:px-4 py-2 text-center md:min-w-[116px] shadow-sm">
              <p className="font-display text-xl sm:text-2xl font-bold leading-none bg-gradient-to-r from-indigo-600 to-fuchsia-600 bg-clip-text text-transparent">{monthEventsList.length}</p>
              <p className="text-[11px] text-ink/70 font-medium mt-1 whitespace-nowrap">กิจกรรมเดือนนี้</p>
            </div>
          </div>
        </section>

        {/* แถวแบ่งครึ่งจอ: หัวการ์ดปฏิทินฝั่งซ้ายกับหัวการ์ดเข้าสู่ระบบ/สมัครสมาชิกฝั่งขวาอยู่ระดับเดียวกันเป๊ะ */}
        <div
          className={`flex items-start w-full transition-[gap] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
            splitOpen ? 'gap-3 lg:gap-4 xl:gap-5' : 'gap-0'
          }`}
        >
        {/* ฝั่งซ้าย: ปฏิทินกิจกรรม + รายการกิจกรรมเดือนนี้ (ใช้ @container ปรับตามความกว้างคอลัมน์จริง) */}
        <div className="@container flex-1 min-w-0 space-y-5 sm:space-y-6">

        {/* Full Monthly Soft Light Liquid Glass Calendar */}
        <section
          className="liquid-glass-shell overflow-hidden"
          aria-label="ปฏิทินกิจกรรมรายเดือน"
        >
          {/* แถบหัวปฏิทินไล่เฉดสีม่วง-อินดิโก้ เชื่อมโทนสีเดียวกับหน้าหลักด้านใน */}
          <div className="relative z-10 bg-gradient-to-r from-blue-600/92 via-indigo-600/92 to-fuchsia-600/88 border-b border-white/30 px-3 py-3 @[560px]:px-5 @[560px]:py-4 @[900px]:px-6">
            <div className="flex flex-col @[840px]:flex-row @[840px]:items-center justify-between gap-2.5 @[840px]:gap-3">
              <div className="flex items-center justify-between @[520px]:justify-start gap-2">
                <h2 className="font-display font-bold text-white whitespace-nowrap text-base @[520px]:text-xl @[520px]:order-2 @[520px]:ml-1.5">
                  {fmtMonth(month)}
                </h2>
                <div className="flex items-center gap-1 @[520px]:gap-1.5 @[520px]:order-1">
                  <button
                    type="button"
                    onClick={() => setMonth((m) => addMonths(m, -1))}
                    aria-label="เดือนก่อนหน้า"
                    className="min-h-8 w-8 @[520px]:min-h-9 @[520px]:w-9 rounded-full bg-white/18 hover:bg-white/30 border border-white/35 flex items-center justify-center text-white transition-colors btn-press"
                  >
                    <ChevronLeft className="w-4 h-4 @[520px]:w-5 @[520px]:h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setMonth(startOfMonth(today))}
                    className="min-h-8 px-2.5 @[520px]:min-h-9 @[520px]:px-3 rounded-full bg-white/22 hover:bg-white/34 border border-white/40 text-xs @[520px]:text-sm font-semibold text-white whitespace-nowrap transition-colors btn-press"
                  >
                    เดือนนี้
                  </button>
                  <button
                    type="button"
                    onClick={() => setMonth((m) => addMonths(m, 1))}
                    aria-label="เดือนถัดไป"
                    className="min-h-8 w-8 @[520px]:min-h-9 @[520px]:w-9 rounded-full bg-white/18 hover:bg-white/30 border border-white/35 flex items-center justify-center text-white transition-colors btn-press"
                  >
                    <ChevronRight className="w-4 h-4 @[520px]:w-5 @[520px]:h-5" />
                  </button>
                </div>
              </div>

              <div className="flex flex-col @[560px]:flex-row @[560px]:items-center @[560px]:justify-between @[840px]:justify-end gap-2 @[560px]:gap-3">
                <div className="inline-flex items-center justify-center @[560px]:justify-start gap-1.5 text-[11px] @[520px]:text-xs font-medium text-white bg-white/18 border border-white/30 px-3 py-1.5 rounded-full whitespace-nowrap">
                  <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-rose-500 text-white font-black text-[10px] leading-none shrink-0 shadow-xs ring-1 ring-white/70">
                    !
                  </span>
                  <span>มีกิจกรรม (กดดูรายละเอียด)</span>
                </div>

                <div
                  className="relative grid grid-cols-3 bg-indigo-950/28 border border-white/30 rounded-full p-1 shrink-0 w-full @[560px]:w-auto @[560px]:min-w-[220px]"
                  role="group"
                  aria-label="กรองตามระดับ"
                >
                  <span
                    aria-hidden
                    className="absolute top-1 bottom-1 left-1 rounded-full bg-white shadow-sm pointer-events-none transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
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
                      className={`relative z-10 px-2 @[520px]:px-3 min-h-8 rounded-full text-xs @[520px]:text-sm font-semibold whitespace-nowrap transition-colors duration-200 ${
                        levelFilter === value
                          ? 'text-indigo-700'
                          : 'text-white/90 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="relative z-10 p-2.5 @[560px]:p-4 @[760px]:p-5 @[960px]:p-6">

          {calendarQuery.isLoading ? (
            <div className="py-12 text-center text-sm text-ink/65">กำลังโหลดปฏิทินกิจกรรม...</div>
          ) : calendarQuery.isError ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm text-coral font-medium">โหลดปฏิทินกิจกรรมไม่สำเร็จ</p>
              <button
                type="button"
                onClick={() => calendarQuery.refetch()}
                className="px-4 py-2 rounded-xl bg-white hover:bg-slate-50 border border-line text-sm font-semibold text-ink shadow-2xs transition-colors"
              >
                ลองใหม่อีกครั้ง
              </button>
            </div>
          ) : (
            <>
              {/* Weekday Header (สีประจำวัน อา.–ส.) */}
              <div className="grid grid-cols-7 gap-1 @[560px]:gap-1.5 @[760px]:gap-2 mb-1.5 @[560px]:mb-2">
                {WEEKDAY_LABELS.map((label, i) => (
                  <div
                    key={label}
                    className={`text-center font-bold py-1 @[560px]:py-1.5 rounded-lg border shadow-xs text-[11px] @[560px]:text-xs @[760px]:text-sm ${WEEKDAY_THEMES[i] ?? WEEKDAY_THEMES[0]}`}
                  >
                    {label}
                  </div>
                ))}
              </div>

              {/* Day Cells Grid (สลับเดือนแบบ fade-in ลื่น ไม่กระพริบ) */}
              <div key={month} className="grid grid-cols-7 gap-1 @[560px]:gap-1.5 @[760px]:gap-2 animate-fade-in">
                {days.map((d) => {
                  const inCurrentMonth = d.slice(0, 7) === monthPrefix;
                  const isToday = d === today;
                  const dayItems = eventsByDate.get(d) ?? [];
                  const hasEvents = dayItems.length > 0;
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
                        className={`group relative border flex flex-col transition-colors duration-200 cursor-pointer rounded-xl @[620px]:rounded-2xl min-h-12 @[440px]:min-h-14 @[620px]:min-h-20 @[760px]:min-h-24 p-1 @[620px]:p-2 @[760px]:p-2.5 items-center @[620px]:items-stretch justify-center @[620px]:justify-between text-center @[620px]:text-left ${
                          isToday
                            ? 'bg-white border-cobalt/65 text-ink ring-2 ring-cobalt/15 shadow-md shadow-cobalt/12'
                            : inCurrentMonth
                              ? 'bg-white/88 hover:bg-white border-cobalt/35 hover:border-cobalt/65 text-ink shadow-sm hover:shadow-md'
                              : 'bg-white/46 hover:bg-white/70 border-white/75 text-ink/55'
                        }`}
                      >
                        {/* เครื่องหมายตกใจสีแดง (!) มุมขวาบน (คงที่ ไม่ใช้ animate-ping เพื่อกัน Chrome กระพริบสี่เหลี่ยม) */}
                        <span className="absolute -top-1 -right-1 @[760px]:-top-1.5 @[760px]:-right-1.5 flex items-center justify-center h-[18px] w-[18px] @[620px]:h-5 @[620px]:w-5 @[760px]:h-6 @[760px]:w-6">
                          <span className="relative inline-flex items-center justify-center rounded-full bg-rose-500 text-white font-black leading-none shadow-md shadow-rose-500/35 ring-2 ring-white h-[18px] w-[18px] text-[10px] @[620px]:h-5 @[620px]:w-5 @[620px]:text-[11px] @[760px]:h-6 @[760px]:w-6 @[760px]:text-xs">
                            !
                          </span>
                        </span>

                        <div className="flex flex-col @[620px]:flex-row items-center gap-0.5 @[620px]:gap-1">
                          <span className={`font-bold text-sm @[620px]:text-base leading-none ${isToday ? 'text-cobalt' : 'text-ink'}`}>
                            {dayNum}
                          </span>
                          {isToday && (
                            <span className="text-[9px] @[620px]:text-[10px] @[620px]:bg-cobalt/10 @[620px]:px-1.5 @[620px]:py-0.5 @[620px]:rounded-md font-bold text-cobalt leading-none">
                              วันนี้
                            </span>
                          )}
                        </div>

                        {/* Event title preview เมื่อคอลัมน์ปฏิทินกว้างพอ (>= 620px) */}
                        <div className="hidden @[620px]:flex flex-col gap-1 mt-1.5 w-full overflow-hidden">
                          {dayItems.slice(0, 2).map(({ event }) => (
                            <span
                              key={event.id}
                              className="block truncate rounded-md px-1.5 py-0.5 text-[11px] font-semibold bg-cobalt/10 text-cobalt border border-cobalt/15"
                            >
                              {event.title}
                            </span>
                          ))}
                          {dayItems.length > 2 && (
                            <span className="text-[10px] font-bold pl-0.5 text-rose-600">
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
                      className={`border flex flex-col select-none rounded-xl @[620px]:rounded-2xl min-h-12 @[440px]:min-h-14 @[620px]:min-h-20 @[760px]:min-h-24 p-1 @[620px]:p-2 @[760px]:p-2.5 items-center @[620px]:items-start justify-center @[620px]:justify-between ${
                        isToday
                          ? 'bg-white border-cobalt/65 text-cobalt ring-2 ring-cobalt/15 shadow-md shadow-cobalt/10'
                          : inCurrentMonth
                            ? 'bg-white/62 border-white/85 text-ink'
                            : 'bg-white/24 border-white/45 text-ink/35'
                      }`}
                    >
                      <div className="flex flex-col @[620px]:flex-row items-center gap-0.5 @[620px]:gap-1">
                        <span className={`text-sm @[620px]:text-base leading-none ${isToday ? 'font-bold text-cobalt' : 'font-semibold'}`}>
                          {dayNum}
                        </span>
                        {isToday && (
                          <span className="text-[9px] @[620px]:text-[10px] @[620px]:bg-cobalt/10 @[620px]:px-1.5 @[620px]:py-0.5 @[620px]:rounded-md font-bold text-cobalt leading-none">
                            วันนี้
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {nearestEventMonth && (
                <div className="mt-4 flex items-center justify-between gap-3 flex-wrap rounded-2xl bg-white/75 border border-white/95 px-4 py-3 text-sm shadow-2xs">
                  <span className="text-ink/80">เดือน {fmtMonth(month)} ยังไม่มีกิจกรรมที่จัดขึ้น</span>
                  <button
                    type="button"
                    onClick={() => setMonth(nearestEventMonth)}
                    className="inline-flex items-center gap-1.5 font-bold text-cobalt hover:text-indigo-700 underline underline-offset-2"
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
          <section className="space-y-3" aria-label="รายการกิจกรรมเดือนนี้">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm @[520px]:text-lg font-bold text-ink inline-flex items-center gap-2 bg-white/94 border border-white px-3 @[520px]:px-3.5 py-1.5 rounded-2xl shadow-xs">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-rose-500/25 shrink-0" aria-hidden />
                <span className="truncate">กิจกรรมในเดือน {fmtMonth(month)}</span>
                <span className="text-xs font-semibold bg-cobalt/10 text-cobalt px-2 @[520px]:px-2.5 py-0.5 rounded-full whitespace-nowrap shrink-0">
                  {monthEventsList.length} รายการ
                </span>
              </h2>
            </div>

            <div
              ref={monthRailRef}
              onScroll={handleMonthRailScroll}
              className={
                monthEventsList.length >= 2
                  ? 'relative -mx-3 px-3 pb-1 flex gap-3 overflow-x-auto overscroll-x-contain [-webkit-overflow-scrolling:touch] snap-x snap-mandatory no-scrollbar @[560px]:mx-0 @[560px]:px-0 @[560px]:pb-0 @[560px]:grid @[560px]:grid-cols-2 @[920px]:grid-cols-3 @[560px]:gap-4 @[560px]:overflow-visible'
                  : 'grid gap-3.5 @[560px]:gap-4 @[560px]:grid-cols-2 @[920px]:grid-cols-3'
              }
            >
              {monthEventsList.map((item) => {
                const { event, levels, date } = item;
                const st = eventLifecycleStatus(levels, now);
                const stMeta = st ? LIFECYCLE_STATUS_META[st] : null;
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
                        ? 'w-[84%] max-w-[310px] shrink-0 snap-center @[560px]:w-auto @[560px]:max-w-none @[560px]:shrink'
                        : 'w-full'
                    } group text-left bg-white/88 rounded-2xl border border-white/95 overflow-hidden shadow-[0_12px_32px_-12px_rgba(37,99,235,0.16)] hover:bg-white hover:border-cobalt/35 hover:-translate-y-0.5 transition-all flex flex-col cursor-pointer`}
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
                              <span className={`w-1.5 h-1.5 rounded-full ${stMeta.dot.replace('animate-pulse', '').trim()}`} aria-hidden />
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
                        {cardActionHint(st)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* แถบเลื่อนซ้าย-ขวาเมื่อพื้นที่แคบ (มือถือหรือ iPad แบ่งครึ่งจอ) และเดือนนี้มี 2 กิจกรรมขึ้นไป */}
            {monthEventsList.length >= 2 && (
              <div className="@[560px]:hidden flex items-center justify-between gap-2 pt-1 px-0.5">
                <div className="flex items-center gap-1.5">
                  {monthEventsList.map((item, idx) => (
                    <button
                      key={`${item.event.id}-${item.date}-dot`}
                      type="button"
                      onClick={() => scrollMonthRailTo(idx)}
                      aria-label={`ดูกิจกรรมที่ ${idx + 1}`}
                      className={`h-2 rounded-full transition-all duration-300 ${
                        idx === safeMonthIdx ? 'w-6 bg-cobalt shadow-xs' : 'w-2 bg-slate-900/20'
                      }`}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-ink/75 mr-1 tabular-nums">
                    {safeMonthIdx + 1} / {monthEventsList.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => scrollMonthRailTo(safeMonthIdx - 1)}
                    disabled={safeMonthIdx <= 0}
                    aria-label="กิจกรรมก่อนหน้า"
                    className="w-8 h-8 rounded-full bg-white/85 hover:bg-white border border-slate-200/90 text-ink flex items-center justify-center disabled:opacity-35 shadow-2xs transition-colors btn-press"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollMonthRailTo(safeMonthIdx + 1)}
                    disabled={safeMonthIdx >= monthEventsList.length - 1}
                    aria-label="กิจกรรมถัดไป"
                    className="w-8 h-8 rounded-full bg-white/85 hover:bg-white border border-slate-200/90 text-ink flex items-center justify-center disabled:opacity-35 shadow-2xs transition-colors btn-press"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </section>
        )}
        </div>

        {/* ฝั่งขวา: แผงเข้าสู่ระบบ/สมัครสมาชิก สไลด์เข้ามาข้างปฏิทินที่ระดับบนเดียวกันเป๊ะ (iPad 768px+ & Desktop) */}
        {isSplitViewport && <AuthDrawer mode={authMode} variant="split" />}
        </div>
        </main>

      {/* Floating Light Footer เต็มความกว้างตรงแนวเดียวกับ Hero และกรอบปฏิทิน+แผงเข้าสู่ระบบ */}
      <div
        className={`w-full mx-auto pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))] transition-[max-width,padding] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          splitOpen ? 'max-w-[1360px] px-3 lg:px-5' : 'max-w-6xl px-3 sm:px-5'
        }`}
      >
        <footer className="rounded-2xl bg-white/92 border border-white px-4 sm:px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-2.5 sm:gap-3 text-xs text-ink/70 text-center sm:text-left shadow-sm">
          <p className="whitespace-nowrap">
            © {thaiYear} Puatc Ground
            <span className="hidden md:inline"> · ระบบลงชื่อตัวแทนกิจกรรม</span>
            {' · '}วิทยาลัยเทคนิคปัว
          </p>
          <div className="flex items-center gap-4 whitespace-nowrap shrink-0">
            <Link to="/about" className="hover:text-cobalt font-medium transition-colors">เกี่ยวกับเรา</Link>
            <Link to={`/login${search}`} className="hover:text-cobalt font-medium transition-colors">เข้าสู่ระบบ</Link>
            <Link to={`/register${search}`} className="text-cobalt hover:text-indigo-700 font-semibold transition-colors">สมัครสมาชิก</Link>
          </div>
        </footer>
      </div>
      </div>

      {/* บนมือถือ (< 768px): สไลด์เต็มจอเข้ามาจากด้านขวา */}
      {!isSplitViewport && <AuthDrawer mode={authMode} variant="mobile" />}

      {/* Modal รายละเอียดกิจกรรมของวันที่เลือก (ถ้ามี 2 กิจกรรมขึ้นไป เลื่อนซ้าย-ขวาได้) */}
      <Modal open={modalOpen} onClose={closeModal} title={modalTitle}>
        <div className="space-y-3">
          {modalItems.length >= 2 && (
            <div className="flex items-center justify-between gap-2 bg-bg/90 border border-line/80 rounded-xl px-3 py-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-bold text-cobalt tabular-nums whitespace-nowrap">
                  กิจกรรมที่ {safeModalIdx + 1} / {modalItems.length}
                </span>
                <div className="flex items-center gap-1">
                  {modalItems.map(({ event }, idx) => (
                    <button
                      key={`${event.id}-mdot`}
                      type="button"
                      onClick={() => scrollModalRailTo(idx)}
                      aria-label={`ไปกิจกรรมที่ ${idx + 1}`}
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        idx === safeModalIdx ? 'w-5 bg-cobalt' : 'w-1.5 bg-ink/20'
                      }`}
                    />
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => scrollModalRailTo(safeModalIdx - 1)}
                  disabled={safeModalIdx <= 0}
                  aria-label="กิจกรรมก่อนหน้า"
                  className="w-7 h-7 rounded-lg bg-white border border-line text-ink hover:border-cobalt hover:text-cobalt flex items-center justify-center disabled:opacity-35 transition-colors btn-press"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollModalRailTo(safeModalIdx + 1)}
                  disabled={safeModalIdx >= modalItems.length - 1}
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
                ? 'relative flex overflow-x-auto snap-x snap-mandatory no-scrollbar overscroll-x-contain [-webkit-overflow-scrolling:touch] gap-3'
                : 'space-y-4'
            }
          >
            {modalItems.map(({ event, levels }) => {
              const st = eventLifecycleStatus(levels, now);
              const stMeta = st ? LIFECYCLE_STATUS_META[st] : null;
              const canRegisterLaterOrNow = st === 'open' || st === 'not-open';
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
                        <span className={`w-1.5 h-1.5 rounded-full ${stMeta.dot.replace('animate-pulse', '').trim()}`} aria-hidden />
                        {stMeta.bannerLabel ?? stMeta.label}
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
                      const elRun = eventRunStatus([el], now);
                      const elStatus = registrationStatus(el, null, now);
                      const subText = elRun === 'completed'
                        ? 'กิจกรรมสิ้นสุดแล้ว'
                        : elRun === 'ongoing'
                          ? 'กิจกรรมกำลังดำเนินการอยู่ตอนนี้'
                          : elStatus === 'not-open' && el.reg_open_at
                            ? `เปิดรับสมัคร: ${fmtDateTime(el.reg_open_at)}`
                            : el.reg_close_at
                              ? `ปิดรับสมัคร: ${fmtDateTime(el.reg_close_at)}`
                              : null;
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
                          {subText && (
                            <p className="text-[11px] text-ink/60 leading-4">
                              {subText}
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
                    {!canRegisterLaterOrNow ? (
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
