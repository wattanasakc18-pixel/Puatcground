import { useMemo, useState } from 'react';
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
import { ErrorState, LoadingState } from '../components/ui/States.jsx';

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

  const calendarQuery = usePublicCalendarEvents();
  const events = calendarQuery.data ?? [];

  const days = useMemo(() => monthGrid(month), [month]);
  const monthPrefix = month.slice(0, 7);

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

  const modalItems = useMemo(() => {
    if (selectedSingleEvent) return [selectedSingleEvent];
    if (selectedDate) return eventsByDate.get(selectedDate) ?? [];
    return [];
  }, [selectedSingleEvent, selectedDate, eventsByDate]);

  const modalOpen = Boolean(selectedDate || selectedSingleEvent);
  const modalTitle = selectedSingleEvent
    ? `รายละเอียดกิจกรรม · ${fmtDate(selectedSingleEvent.date, { month: 'long' })}`
    : selectedDate
      ? `กิจกรรมวันที่ ${fmtDate(selectedDate, { month: 'long' })}`
      : 'รายละเอียดกิจกรรม';

  const closeModal = () => {
    setSelectedDate(null);
    setSelectedSingleEvent(null);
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
    <div className="min-h-dvh flex flex-col bg-bg">
      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-line/80">
        <div className="h-0.5 w-full bg-gradient-to-r from-sky-400 via-indigo-500 to-fuchsia-500" aria-hidden />
        <div className="max-w-6xl mx-auto px-3 sm:px-4 h-15 sm:h-16 flex items-center justify-between gap-2 sm:gap-3">
          <Link to="/" className="flex items-center gap-2 sm:gap-2.5 min-w-0 group">
            <Crest className="w-8 h-8 sm:w-9 sm:h-9 shrink-0 transition-transform duration-300 group-hover:scale-105" />
            <div className="leading-tight min-w-0">
              <span className="font-bold text-[15px] sm:text-lg tracking-tight bg-gradient-to-r from-blue-600 via-indigo-600 to-fuchsia-600 bg-clip-text text-transparent block truncate">
                Puatc Ground
              </span>
              <span className="text-[10px] sm:text-[11px] text-ink/60 font-medium block truncate">วิทยาลัยเทคนิคปัว</span>
            </div>
          </Link>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Link
              to="/about"
              className="hidden sm:inline-flex items-center gap-1.5 text-sm font-medium text-ink/70 hover:text-cobalt px-3 py-2 rounded-xl hover:bg-bg transition-colors whitespace-nowrap"
            >
              <Info className="w-4 h-4" aria-hidden />
              <span>เกี่ยวกับ</span>
            </Link>
            <Link to="/login">
              <Button variant="secondary" className="min-h-9 sm:min-h-10 px-2.5 sm:px-4 rounded-xl text-xs sm:text-sm whitespace-nowrap flex items-center gap-1 sm:gap-1.5">
                <LogIn className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 hidden sm:inline-block" aria-hidden />
                <span>เข้าสู่ระบบ</span>
              </Button>
            </Link>
            <Link to="/register">
              <Button className="min-h-9 sm:min-h-10 px-2.5 sm:px-4 rounded-xl text-xs sm:text-sm whitespace-nowrap flex items-center gap-1 sm:gap-1.5">
                <UserPlus className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 hidden sm:inline-block" aria-hidden />
                <span>สมัครสมาชิก</span>
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-4 py-4 sm:py-8 space-y-5 sm:space-y-6">
        {/* Hero Banner */}
        <section className="relative rounded-2xl sm:rounded-3xl overflow-hidden bg-gradient-to-br from-blue-600 via-indigo-700 to-violet-800 animate-gradient p-5 sm:p-8 shadow-xl shadow-indigo-600/20 text-white animate-fade-up">
          <img
            src="/college-aerial.jpg"
            alt=""
            aria-hidden
            decoding="async"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-28 mix-blend-luminosity scale-[1.02] pointer-events-none select-none"
          />
          <div
            className="absolute inset-0 bg-gradient-to-br from-blue-700/55 via-indigo-800/45 to-violet-950/75 pointer-events-none"
            aria-hidden
          />
          <div className="absolute -top-24 -left-16 w-72 h-72 rounded-full bg-sky-400/25 blur-3xl animate-float pointer-events-none" aria-hidden />
          <div className="absolute -bottom-24 -right-16 w-80 h-80 rounded-full bg-fuchsia-400/20 blur-3xl animate-float-slow pointer-events-none" aria-hidden />

          <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-2.5 max-w-2xl">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-white/18 backdrop-blur-md border border-white/30 rounded-full px-3.5 py-1">
                <CalendarDays className="w-3.5 h-3.5" aria-hidden />
                <span>ปฏิทินกิจกรรม · วิทยาลัยเทคนิคปัว</span>
              </span>
              <h1 className="font-bold text-2xl sm:text-4xl leading-tight tracking-tight text-white drop-shadow-xs">
                เช็กกิจกรรมที่จัดขึ้นในวิทยาลัยได้ทันที
              </h1>
              <p className="text-sky-100/90 text-sm sm:text-base leading-relaxed">
                วันที่มี{' '}
                <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-rose-500 text-white font-black text-xs align-text-bottom mx-0.5 shadow-sm">
                  !
                </span>{' '}
                สีแดงบนปฏิทินคือวันที่มีการจัดกิจกรรม — กดเข้าไปดูรายละเอียด แล้วสนใจค่อยกดสมัครใช้งานเพื่อลงชื่อเข้าร่วมได้เลย
              </p>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 w-full lg:w-auto shrink-0">
              <div className="rounded-2xl bg-white/16 backdrop-blur-md border border-white/25 px-3.5 sm:px-4 py-2.5 text-center sm:min-w-[120px]">
                <p className="text-xl sm:text-2xl font-bold leading-none">{openCount}</p>
                <p className="text-[11px] text-sky-100/90 mt-1">กำลังเปิดรับสมัคร</p>
              </div>
              <div className="rounded-2xl bg-white/16 backdrop-blur-md border border-white/25 px-3.5 sm:px-4 py-2.5 text-center sm:min-w-[120px]">
                <p className="text-xl sm:text-2xl font-bold leading-none">{monthEventsList.length}</p>
                <p className="text-[11px] text-sky-100/90 mt-1">กิจกรรมเดือนนี้</p>
              </div>
            </div>
          </div>
        </section>

        {/* Full Monthly Calendar Card */}
        <section className="bg-white rounded-2xl sm:rounded-3xl border border-line/85 p-3 sm:p-6 shadow-sm animate-fade-up stagger-2" aria-label="ปฏิทินกิจกรรมรายเดือน">
          {/* Calendar Toolbar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-3.5 sm:mb-4">
            <div className="flex items-center justify-between sm:justify-start gap-2">
              <h2 className="font-bold text-base sm:text-xl text-ink whitespace-nowrap sm:order-2 sm:ml-1">{fmtMonth(month)}</h2>
              <div className="flex items-center gap-1 sm:gap-1.5 sm:order-1">
                <Button variant="ghost" className="min-h-9 px-2 sm:px-2.5" onClick={() => setMonth((m) => addMonths(m, -1))} aria-label="เดือนก่อนหน้า">
                  <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
                </Button>
                <Button variant="secondary" className="min-h-9 px-2.5 sm:px-3 text-xs sm:text-sm whitespace-nowrap" onClick={() => setMonth(startOfMonth(today))}>เดือนนี้</Button>
                <Button variant="ghost" className="min-h-9 px-2 sm:px-2.5" onClick={() => setMonth((m) => addMonths(m, 1))} aria-label="เดือนถัดไป">
                  <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
                </Button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-end gap-2.5 sm:gap-3">
              <div className="inline-flex items-center justify-center sm:justify-start gap-1.5 text-[11px] sm:text-xs font-medium text-ink/70 bg-rose-50 border border-rose-200/80 px-3 py-1.5 rounded-full">
                <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-rose-500 text-white font-black text-[10px] leading-none shrink-0">
                  !
                </span>
                <span>มีกิจกรรม — กดวันที่เพื่อดูรายละเอียด</span>
              </div>

              <div className="grid grid-cols-3 sm:flex gap-1 bg-bg border border-line/85 rounded-xl p-1 w-full sm:w-auto" role="group" aria-label="กรองตามระดับ">
                {[['all', 'ทั้งหมด'], ...LEVELS.map((l) => [l, l])].map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setLevelFilter(value)}
                    aria-pressed={levelFilter === value}
                    className={`px-3 min-h-8 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap transition-all btn-press ${
                      levelFilter === value
                        ? 'bg-gradient-to-r from-cobalt to-indigo-600 text-white shadow-xs'
                        : 'text-ink/60 hover:text-ink hover:bg-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {calendarQuery.isLoading ? (
            <div className="py-12">
              <LoadingState text="กำลังโหลดปฏิทินกิจกรรม..." />
            </div>
          ) : calendarQuery.isError ? (
            <ErrorState message="โหลดปฏิทินกิจกรรมไม่สำเร็จ" onRetry={() => calendarQuery.refetch()} />
          ) : (
            <>
              {/* Weekday Header */}
              <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-1.5 sm:mb-2">
                {WEEKDAY_LABELS.map((label, i) => (
                  <div
                    key={label}
                    className={`text-center text-[11px] sm:text-sm font-bold py-1 sm:py-1.5 rounded-lg ${
                      i === 0 || i === 6 ? 'text-rose-500/85 bg-rose-50/50' : 'text-ink/70 bg-bg/70'
                    }`}
                  >
                    {label}
                  </div>
                ))}
              </div>

              {/* Day Cells Grid */}
              <div className="grid grid-cols-7 gap-1 sm:gap-2">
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
                            ? 'bg-cobalt/8 border-cobalt ring-2 ring-cobalt/30 shadow-sm'
                            : inCurrentMonth
                              ? 'bg-rose-50/55 hover:bg-rose-50 border-rose-200 hover:border-rose-300 shadow-2xs hover:shadow-md'
                              : 'bg-slate-50/70 border-line/70 opacity-65 hover:opacity-100'
                        }`}
                      >
                        {/* เครื่องหมายตกใจสีแดง (!) มุมขวาบน */}
                        <span className="absolute -top-1 -right-1 sm:-top-1.5 sm:-right-1.5 flex h-[18px] w-[18px] sm:h-6 sm:w-6 items-center justify-center">
                          {hasOpenOrUpcoming && (
                            <span className="absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-60 animate-ping" />
                          )}
                          <span className="relative inline-flex h-[18px] w-[18px] sm:h-6 sm:w-6 items-center justify-center rounded-full bg-rose-500 text-white font-black text-[10px] sm:text-xs leading-none shadow-md shadow-rose-500/35 ring-2 ring-white group-hover:scale-110 transition-transform">
                            !
                          </span>
                        </span>

                        <div className="flex items-center gap-1">
                          <span className={`font-bold text-sm sm:text-base leading-none ${isToday ? 'text-cobalt' : 'text-ink'}`}>
                            {dayNum}
                          </span>
                          {isToday && (
                            <span className="hidden sm:inline text-[10px] font-bold text-cobalt bg-cobalt/10 px-1.5 py-0.5 rounded-md leading-none">
                              วันนี้
                            </span>
                          )}
                        </div>

                        {/* Mobile compact indicator */}
                        <span className="sm:hidden text-[9px] font-bold text-rose-600 leading-none mt-1 whitespace-nowrap">
                          {dayItems.length > 1 ? `${dayItems.length} งาน` : 'มีงาน'}
                        </span>

                        {/* Desktop event title preview */}
                        <div className="hidden sm:flex flex-col gap-1 mt-1.5 w-full overflow-hidden">
                          {dayItems.slice(0, 2).map(({ event }) => (
                            <span
                              key={event.id}
                              className="block truncate rounded-md bg-white/95 border border-rose-200/80 px-1.5 py-0.5 text-[11px] font-semibold text-ink shadow-2xs"
                            >
                              {event.title}
                            </span>
                          ))}
                          {dayItems.length > 2 && (
                            <span className="text-[10px] font-semibold text-rose-600 pl-0.5">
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
                          ? 'bg-cobalt/6 border-cobalt/60 ring-2 ring-cobalt/20'
                          : inCurrentMonth
                            ? 'bg-white border-line/70 text-ink/85'
                            : 'bg-bg/50 border-line/40 text-ink/30'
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
                <div className="mt-4 flex items-center justify-between gap-3 flex-wrap rounded-2xl bg-indigo-50/70 border border-indigo-200/80 px-4 py-3 text-sm">
                  <span className="text-ink/75">เดือน {fmtMonth(month)} ยังไม่มีกิจกรรมที่จัดขึ้น</span>
                  <button
                    type="button"
                    onClick={() => setMonth(nearestEventMonth)}
                    className="inline-flex items-center gap-1.5 font-bold text-cobalt hover:underline"
                  >
                    <Sparkles className="w-4 h-4" aria-hidden />
                    <span>ไปดูกิจกรรมในเดือน {fmtMonth(nearestEventMonth)}</span>
                  </button>
                </div>
              )}
            </>
          )}
        </section>

        {/* Monthly Event List Cards (สำหรับกดดูได้สะดวกอีกช่องทาง) */}
        {monthEventsList.length > 0 && (
          <section className="space-y-3 animate-fade-up stagger-3" aria-label="รายการกิจกรรมเดือนนี้">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-ink flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500" aria-hidden />
                <span>กิจกรรมในเดือน {fmtMonth(month)}</span>
                <span className="text-xs font-semibold bg-white border border-line text-ink/70 px-2.5 py-0.5 rounded-full">
                  {monthEventsList.length} รายการ
                </span>
              </h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
                    className="group text-left bg-white rounded-2xl border border-line/85 overflow-hidden shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col cursor-pointer"
                  >
                    {event.poster_url ? (
                      <img
                        src={event.poster_url}
                        alt={event.title}
                        className="w-full h-36 object-cover border-b border-line/70 group-hover:scale-[1.02] transition-transform duration-300"
                      />
                    ) : (
                      <div className="h-2 bg-gradient-to-r from-cobalt via-indigo-500 to-fuchsia-500" aria-hidden />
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
          </section>
        )}
      </main>

      {/* Clean Public Footer */}
      <footer className="mt-8 bg-white/85 border-t border-line/80 pb-[env(safe-area-inset-bottom)]">
        <div className="max-w-6xl mx-auto px-4 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-ink/60 text-center sm:text-left">
          <p>© {thaiYear} Puatc Ground · ระบบลงชื่อตัวแทนกิจกรรม วิทยาลัยเทคนิคปัว</p>
          <div className="flex items-center gap-4">
            <Link to="/about" className="hover:text-cobalt font-medium">เกี่ยวกับเรา</Link>
            <Link to="/login" className="hover:text-cobalt font-medium">เข้าสู่ระบบ</Link>
            <Link to="/register" className="hover:text-cobalt font-semibold text-cobalt">สมัครสมาชิก</Link>
          </div>
        </div>
      </footer>

      {/* Modal รายละเอียดกิจกรรมของวันที่เลือก */}
      <Modal open={modalOpen} onClose={closeModal} title={modalTitle}>
        <div className="space-y-4">
          {modalItems.map(({ event, levels }) => {
            const st = overallRegStatus(levels);
            const stMeta = st ? STATUS_META[st] : null;
            const isClosed = st === 'closed';
            const isTeam = event.registration_type === 'booth';

            return (
              <article
                key={event.id}
                className="rounded-2xl border border-line/90 bg-slate-50/70 overflow-hidden shadow-xs"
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

                  <div className="rounded-xl bg-white border border-line/80 p-3 space-y-2 text-xs text-ink/75">
                    {levels.map((el) => {
                      const timeText = fmtTimeRange(el.event_start_time, el.event_end_time);
                      const elStatus = registrationStatus(el);
                      return (
                        <div key={el.id} className="flex flex-col gap-0.5 border-b last:border-b-0 border-line/60 pb-2 last:pb-0">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="font-bold text-ink">ระดับ {el.level}</span>
                            {timeText && (
                              <span className="inline-flex items-center gap-1 text-ink/65">
                                <Clock className="w-3.5 h-3.5 text-cobalt" aria-hidden />
                                {timeText}
                              </span>
                            )}
                          </div>
                          {el.reg_close_at && (
                            <p className="text-[11px] text-ink/60">
                              {elStatus === 'not-open'
                                ? `เปิดรับสมัคร: ${fmtDateTime(el.reg_open_at)}`
                                : `ปิดรับสมัคร: ${fmtDateTime(el.reg_close_at)}`}
                            </p>
                          )}
                        </div>
                      );
                    })}

                    {event.location && (
                      <div className="flex items-center gap-1.5 pt-1 text-ink/75">
                        <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" aria-hidden />
                        <span>{event.location}</span>
                      </div>
                    )}
                  </div>

                  <div className="pt-1 flex flex-col sm:flex-row gap-2">
                    <Button
                      type="button"
                      onClick={() => goToAuthForEvent('register', event)}
                      className="w-full sm:w-auto sm:flex-[1.45] min-h-11 sm:min-h-10 px-3.5 rounded-xl text-sm whitespace-nowrap flex items-center justify-center gap-1.5"
                    >
                      <UserPlus className="w-4 h-4 shrink-0" aria-hidden />
                      <span>{isClosed ? 'สมัครสมาชิก' : 'สมัครใช้งานเพื่อลงชื่อ'}</span>
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => goToAuthForEvent('login', event)}
                      className="w-full sm:w-auto sm:flex-1 min-h-11 sm:min-h-10 px-3.5 rounded-xl text-sm whitespace-nowrap flex items-center justify-center gap-1.5"
                    >
                      <LogIn className="w-4 h-4 shrink-0" aria-hidden />
                      <span>เข้าสู่ระบบ</span>
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </Modal>
    </div>
  );
}
