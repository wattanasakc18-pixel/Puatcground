import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  LogIn,
  MapPin,
  Sparkles,
  UserPlus,
  Users,
  User,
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
} from '../../lib/format.js';
import { registrationStatus, STATUS_META } from '../../lib/eventStatus.js';
import { usePublicCalendarEvents } from '../../hooks/useQueries.js';
import Crest from '../Crest.jsx';
import Modal from '../ui/Modal.jsx';
import Button from '../ui/Button.jsx';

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

export default function AuthPanel({ note, animate = true }) {
  const navigate = useNavigate();
  const today = todayStr();
  const [month, setMonth] = useState(() => startOfMonth(today));
  const [selectedDate, setSelectedDate] = useState(null);

  const calendarQuery = usePublicCalendarEvents();
  const events = calendarQuery.data ?? [];

  const days = useMemo(() => monthGrid(month), [month]);
  const monthPrefix = month.slice(0, 7);

  // จัดกลุ่มกิจกรรมตามวันจัด (event_date) — ถ้าวันเดียวกันจัดทั้ง ปวช. และ ปวส. รวมเป็นการ์ดเดียว
  const eventsByDate = useMemo(() => {
    const map = new Map();
    for (const event of events) {
      const byDate = new Map();
      for (const lvl of event.event_levels ?? []) {
        if (!lvl?.event_date) continue;
        if (!byDate.has(lvl.event_date)) byDate.set(lvl.event_date, []);
        byDate.get(lvl.event_date).push(lvl);
      }
      for (const [dateStr, levelsOnDate] of byDate.entries()) {
        if (!map.has(dateStr)) map.set(dateStr, []);
        map.get(dateStr).push({ event, levels: levelsOnDate });
      }
    }
    return map;
  }, [events]);

  // จำนวนวันที่มีกิจกรรมในเดือนที่กำลังเปิดดู
  const monthEventCount = useMemo(() => {
    const uniqueEventIds = new Set();
    for (const [dateStr, items] of eventsByDate.entries()) {
      if (dateStr.startsWith(monthPrefix)) {
        for (const item of items) uniqueEventIds.add(item.event.id);
      }
    }
    return uniqueEventIds.size;
  }, [eventsByDate, monthPrefix]);

  // หากเดือนปัจจุบันยังไม่มีกิจกรรม หาเดือนใกล้ที่สุดที่มีกิจกรรมเพื่อให้กดข้ามไปดูได้ทันที
  const nearestEventMonth = useMemo(() => {
    if (monthEventCount > 0 || eventsByDate.size === 0) return null;
    const allDates = [...eventsByDate.keys()].sort();
    const nextUpcoming = allDates.find((d) => d >= today);
    const picked = nextUpcoming ?? allDates[allDates.length - 1];
    if (!picked) return null;
    const targetMonth = startOfMonth(picked);
    return targetMonth === month ? null : targetMonth;
  }, [monthEventCount, eventsByDate, today, month]);

  const selectedItems = selectedDate ? (eventsByDate.get(selectedDate) ?? []) : [];

  const goToAuthForEvent = (mode, event) => {
    setSelectedDate(null);
    const params = new URLSearchParams({
      next: `/events/${event.id}`,
      event: event.title || '',
    });
    navigate(`/${mode}?${params.toString()}`);
    // บนมือถือ/แท็บเล็ต เลื่อนลงไปที่ฟอร์มสมัคร/เข้าสู่ระบบให้อัตโนมัติ
    setTimeout(() => {
      document.getElementById('auth-form-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  return (
    <aside className="relative overflow-hidden bg-gradient-to-br from-blue-600 via-indigo-700 to-violet-800 animate-gradient text-white flex flex-col justify-between gap-6 p-6 sm:p-8 lg:p-10 lg:min-h-dvh">
      {/* ภาพมุมสูงวิทยาลัยเทคนิคปัวซ้อนเป็น overlay บนพื้นหลังสีม่วง-น้ำเงิน */}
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
      {/* floating glowing orbs */}
      <div className="absolute -top-24 -left-16 w-80 h-80 rounded-full bg-sky-400/25 blur-3xl animate-float pointer-events-none" aria-hidden />
      <div className="absolute -bottom-24 -right-20 w-96 h-96 rounded-full bg-fuchsia-400/20 blur-3xl animate-float-slow pointer-events-none" aria-hidden />
      <div
        className="absolute inset-0 opacity-15 pointer-events-none"
        style={{
          backgroundImage: 'radial-gradient(circle at 20% 20%, white 1px, transparent 1px), radial-gradient(circle at 80% 80%, white 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />

      {/* Brand Header */}
      <div className={`relative flex items-center gap-3 ${animate ? 'animate-fade-up' : ''}`}>
        <div className="p-1.5 rounded-xl bg-white/95 shadow-md">
          <Crest className="w-8 h-8 shrink-0" />
        </div>
        <span className="text-sm font-medium text-white/90">ระบบตัวแทนกิจกรรมของวิทยาลัยเทคนิคปัว</span>
      </div>

      {/* Hero Title */}
      <div className={`relative ${animate ? 'animate-fade-up stagger-2' : ''}`}>
        <h1 className="font-bold tracking-tight text-3xl sm:text-4xl lg:text-5xl text-white drop-shadow-sm">
          Puatc Ground
        </h1>
        <p className="mt-2.5 text-sky-100/90 text-sm sm:text-[15px] leading-relaxed max-w-lg">
          เช็กปฏิทินกิจกรรมของวิทยาลัยเทคนิคปัวได้ทันที เจอกิจกรรมที่สนใจค่อยกดสมัครใช้งานเพื่อลงชื่อเข้าร่วม
        </p>
      </div>

      {/* Interactive Monthly Activity Calendar */}
      <div className={`relative ${animate ? 'animate-fade-up stagger-4' : ''}`}>
        <div className="rounded-2xl bg-white/12 backdrop-blur-md border border-white/22 p-3.5 sm:p-4 shadow-xl shadow-indigo-950/20">
          {/* Calendar Header */}
          <div className="flex items-center justify-between gap-2 mb-2.5 flex-wrap">
            <div className="flex items-center gap-2 min-w-0">
              <CalendarDays className="w-4 h-4 text-sky-200 shrink-0" aria-hidden />
              <span className="text-sm sm:text-[15px] font-bold text-white truncate">{fmtMonth(month)}</span>
              {monthEventCount > 0 && (
                <span className="text-[11px] font-semibold bg-rose-500/90 text-white px-2 py-0.5 rounded-full shadow-xs whitespace-nowrap">
                  {monthEventCount} กิจกรรม
                </span>
              )}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setMonth((m) => addMonths(m, -1))}
                aria-label="เดือนก่อนหน้า"
                className="w-7 h-7 rounded-lg bg-white/12 hover:bg-white/25 border border-white/20 flex items-center justify-center text-white transition-colors btn-press"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setMonth(startOfMonth(today))}
                className="px-2.5 h-7 rounded-lg bg-white/15 hover:bg-white/28 border border-white/25 text-[11px] font-semibold text-white transition-colors btn-press"
              >
                วันนี้
              </button>
              <button
                type="button"
                onClick={() => setMonth((m) => addMonths(m, 1))}
                aria-label="เดือนถัดไป"
                className="w-7 h-7 rounded-lg bg-white/12 hover:bg-white/25 border border-white/20 flex items-center justify-center text-white transition-colors btn-press"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Legend */}
          <div className="flex items-center justify-between gap-2 mb-2.5 text-[11px] text-sky-100/85 flex-wrap">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-rose-500 text-white font-black text-[10px] leading-none shadow-xs"
                aria-hidden
              >
                !
              </span>
              <span>มีกิจกรรมจัดขึ้น — กดวันที่เพื่อดูรายละเอียด</span>
            </span>
            {note && <span className="text-white/70">{note}</span>}
          </div>

          {/* Weekday Labels */}
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5 mb-1">
            {WEEKDAY_LABELS.map((label, i) => (
              <div
                key={label}
                className={`text-center text-[11px] font-semibold py-0.5 ${
                  i === 0 || i === 6 ? 'text-sky-200/65' : 'text-white/80'
                }`}
              >
                {label}
              </div>
            ))}
          </div>

          {/* Monthly Day Cells */}
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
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
                    onClick={() => setSelectedDate(d)}
                    title={`วันที่ ${dayNum} มี ${dayItems.length} กิจกรรม — กดเพื่อดูรายละเอียด`}
                    aria-label={`วันที่ ${fmtDate(d)} มี ${dayItems.length} กิจกรรม กดเพื่อดูรายละเอียด`}
                    className={`group relative rounded-xl border min-h-10 sm:min-h-11 p-1 flex flex-col items-center justify-center transition-all duration-200 hover:-translate-y-0.5 cursor-pointer btn-press ${
                      isToday
                        ? 'bg-white border-white text-cobalt shadow-lg shadow-black/20'
                        : inCurrentMonth
                          ? 'bg-white/22 hover:bg-white/34 border-white/45 text-white shadow-sm shadow-indigo-950/20'
                          : 'bg-white/10 hover:bg-white/20 border-white/20 text-white/65'
                    }`}
                  >
                    {/* เครื่องหมายตกใจสีแดง (!) แจ้งว่าวันนี้มีกิจกรรม */}
                    <span className="absolute -top-1 -right-1 flex h-[18px] w-[18px] items-center justify-center">
                      {hasOpenOrUpcoming && (
                        <span className="absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-65 animate-ping" />
                      )}
                      <span className="relative inline-flex h-[18px] w-[18px] items-center justify-center rounded-full bg-rose-500 text-white font-black text-[11px] leading-none shadow-md shadow-rose-950/40 ring-2 ring-indigo-700/80 group-hover:scale-110 transition-transform">
                        !
                      </span>
                    </span>

                    <span className={`font-bold text-sm sm:text-[15px] leading-none ${isToday ? 'text-cobalt' : ''}`}>
                      {dayNum}
                    </span>
                    <span
                      className={`text-[9px] font-semibold leading-none mt-1 truncate max-w-full ${
                        isToday ? 'text-rose-600' : 'text-amber-200'
                      }`}
                    >
                      {dayItems.length > 1 ? `${dayItems.length} งาน` : 'มีงาน'}
                    </span>
                  </button>
                );
              }

              return (
                <div
                  key={d}
                  className={`rounded-xl border min-h-10 sm:min-h-11 p-1 flex flex-col items-center justify-center select-none ${
                    isToday
                      ? 'bg-white border-white text-cobalt shadow-md shadow-black/15'
                      : inCurrentMonth
                        ? 'bg-white/8 border-white/14 text-white/85'
                        : 'bg-white/4 border-white/8 text-white/32'
                  }`}
                >
                  <span className={`font-semibold text-sm leading-none ${isToday ? 'font-bold text-cobalt' : ''}`}>
                    {dayNum}
                  </span>
                  {isToday && <span className="text-[9px] font-bold leading-none mt-1 text-cobalt">วันนี้</span>}
                </div>
              );
            })}
          </div>

          {/* Footer status / Jump to nearest month with events */}
          {calendarQuery.isLoading ? (
            <p className="mt-2.5 text-center text-[11px] text-sky-100/75">กำลังโหลดข้อมูลกิจกรรม...</p>
          ) : nearestEventMonth ? (
            <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-white/12 border border-white/20 px-3 py-2 text-xs">
              <span className="text-sky-100/90">เดือนนี้ยังไม่มีกิจกรรม</span>
              <button
                type="button"
                onClick={() => setMonth(nearestEventMonth)}
                className="inline-flex items-center gap-1 font-bold text-amber-200 hover:text-white underline underline-offset-2 shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden />
                <span>ไปดูเดือน {fmtMonth(nearestEventMonth)}</span>
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {/* Modal แสดงรายละเอียดกิจกรรมของวันที่คลิก */}
      <Modal
        open={Boolean(selectedDate)}
        onClose={() => setSelectedDate(null)}
        title={selectedDate ? `กิจกรรมวันที่ ${fmtDate(selectedDate, { month: 'long' })}` : 'รายละเอียดกิจกรรม'}
      >
        <div className="space-y-4">
          {selectedItems.map(({ event, levels }) => {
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
                    className="w-full max-h-44 object-cover border-b border-line/70"
                  />
                )}
                <div className="p-4 space-y-3">
                  {/* Badges */}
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

                  {/* Title & Description */}
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-ink leading-snug">{event.title}</h3>
                    {event.description && (
                      <p className="text-sm text-ink/70 mt-1.5 leading-relaxed whitespace-pre-line line-clamp-4">
                        {event.description}
                      </p>
                    )}
                  </div>

                  {/* Levels, Time & Registration window */}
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

                  {/* CTA Buttons */}
                  <div className="pt-1 flex flex-col sm:flex-row gap-2">
                    <Button
                      type="button"
                      onClick={() => goToAuthForEvent('register', event)}
                      className="flex-1 min-h-10 rounded-xl text-sm flex items-center justify-center gap-1.5"
                    >
                      <UserPlus className="w-4 h-4 shrink-0" aria-hidden />
                      <span>{isClosed ? 'สมัครสมาชิก' : 'สมัครใช้งานเพื่อลงชื่อ'}</span>
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => goToAuthForEvent('login', event)}
                      className="flex-1 min-h-10 rounded-xl text-sm flex items-center justify-center gap-1.5"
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
    </aside>
  );
}
