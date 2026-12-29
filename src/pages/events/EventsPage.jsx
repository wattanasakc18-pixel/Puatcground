import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useEvents, useMyRegistrations, useDeptCounts, useAllCounts } from '../../hooks/useQueries.js';
import { todayStr, startOfMonth, addMonths, monthGrid, fmtDate, fmtMonth, WEEKDAY_LABELS } from '../../lib/format.js';
import { registrationStatus, eventRunStatus, eventLifecycleStatus } from '../../lib/eventStatus.js';
import { LEVELS } from '../../lib/constants.js';
import Button from '../../components/ui/Button.jsx';
import { LoadingState, EmptyState, ErrorState } from '../../components/ui/States.jsx';
import EventCard, { EventCardRail } from '../../components/EventCard.jsx';
import { toThaiError } from '../../lib/errors.js';

const CHIP_STYLES = {
  open: 'border-l-emerald-500 bg-emerald-50/90 hover:bg-emerald-100/80',
  'not-open': 'border-l-amber-500 bg-amber-50/90 hover:bg-amber-100/80',
  full: 'border-l-orange-500 bg-orange-50/90 hover:bg-orange-100/80',
  closed: 'border-l-rose-400 bg-rose-50/75 hover:bg-rose-100/75',
  ongoing: 'border-l-sky-500 bg-sky-50/90 hover:bg-sky-100/80',
  completed: 'border-l-slate-400 bg-slate-100/85 hover:bg-slate-200/75',
};

export default function EventsPage() {
  const { profile } = useAuth();
  const [month, setMonth] = useState(() => startOfMonth(todayStr()));
  const [filter, setFilter] = useState('all');

  const eventsQuery = useEvents();
  const regsQuery = useMyRegistrations(true);
  const countsQuery = useDeptCounts();
  const allCountsQuery = useAllCounts();

  const registeredLevelIds = useMemo(
    () => new Set((regsQuery.data ?? []).map((r) => r.event_level_id)),
    [regsQuery.data],
  );
  const countMap = useMemo(
    () => new Map((countsQuery.data ?? []).map((c) => [c.event_level_id, c])),
    [countsQuery.data],
  );
  const totalByEvent = useMemo(() => {
    const map = new Map();
    for (const c of allCountsQuery.data ?? []) {
      map.set(c.event_id, (map.get(c.event_id) ?? 0) + (c.registered ?? 0));
    }
    return map;
  }, [allCountsQuery.data]);

  // สถานะของกิจกรรม คำนวณจากระดับของผู้ใช้เอง (ผู้ดูแล fallback ไปดูระดับที่เปิดรับของกิจกรรมได้ถ้าคนละระดับ)
  const isAdmin = profile?.role === 'admin';
  const levelOfUser = (event) => {
    const lvls = event.event_levels ?? [];
    const own = lvls.find((l) => l.level === profile?.level);
    if (own || !isAdmin) return own;
    return lvls.find((l) => registrationStatus(l, countMap.get(l.id)) === 'open')
      ?? lvls.find((l) => registrationStatus(l, countMap.get(l.id)) === 'not-open')
      ?? lvls[0];
  };
  const statusOf = (event) => {
    const el = levelOfUser(event);
    return registrationStatus(el, countMap.get(el?.id));
  };
  const registeredIn = (event) =>
    (event.event_levels ?? []).some((l) => registeredLevelIds.has(l.id));

  const days = useMemo(() => monthGrid(month), [month]);
  const today = todayStr();
  const inMonth = (d) => d.slice(0, 7) === month.slice(0, 7);
  const monthDayList = days.filter(inMonth);

  // จัดกลุ่มการ์ดตามวัน: กิจกรรมทำรวม (2 ระดับวันเดียวกัน) เป็นการ์ดเดียวป้าย "รวม"
  const cardsByDay = useMemo(() => {
    const map = new Map(days.filter((d) => d.slice(0, 7) === month.slice(0, 7)).map((d) => [d, []]));
    for (const event of eventsQuery.data ?? []) {
      const matchDates = new Set(
        (event.event_levels ?? [])
          .filter((l) => filter === 'all' || l.level === filter)
          .map((l) => l.event_date),
      );
      for (const date of matchDates) {
        if (!map.has(date)) continue;
        const levelsOnDate = (event.event_levels ?? []).filter((l) => l.event_date === date);
        map.get(date).push({ event, levels: levelsOnDate });
      }
    }
    return map;
  }, [eventsQuery.data, filter, month, days]);

  const chipStatusOf = (event, safeLevels) => {
    const run = eventRunStatus(safeLevels);
    if (run === 'completed' || run === 'ongoing') return run;
    return statusOf(event) ?? eventLifecycleStatus(safeLevels);
  };

  const openNow = (eventsQuery.data ?? []).filter((e) => {
    const el = levelOfUser(e);
    return eventRunStatus(el ? [el] : e.event_levels) !== 'completed' && statusOf(e) === 'open' && !registeredIn(e);
  });
  const totalCards = monthDayList.reduce((sum, d) => sum + (cardsByDay.get(d)?.length ?? 0), 0);
  const daysWithCards = monthDayList.filter((d) => (cardsByDay.get(d)?.length ?? 0) > 0);

  const renderCard = ({ event, levels = [] }, idx = 0) => {
    const safeLevels = levels ?? [];
    const el = levelOfUser(event);
    return (
      <EventCard
        key={`${event.id}-${safeLevels[0]?.event_date ?? idx}`}
        event={event}
        levels={safeLevels}
        status={statusOf(event)}
        registered={registeredIn(event)}
        deptCount={el ? countMap.get(el.id) ?? { registered: 0, max_per_dept: el.max_per_dept } : null}
        totalRegistered={allCountsQuery.data ? (totalByEvent.get(event.id) ?? 0) : null}
        index={idx}
      />
    );
  };

  // ป้ายกิจกรรมย่อในช่องปฏิทินเดือน กดแล้วไปหน้ารายละเอียดกิจกรรม
  const renderChip = ({ event, levels = [] }) => {
    const safeLevels = levels ?? [];
    const status = chipStatusOf(event, safeLevels);
    return (
      <Link
        key={`${event.id}-${safeLevels[0]?.event_date ?? ''}`}
        to={`/events/${event.id}`}
        title={event.title}
        className={`block border-l-3 ${CHIP_STYLES[status] ?? 'border-l-slate-300 bg-slate-50/85 hover:bg-slate-100/85'} rounded-r-lg px-2 py-1 transition-all hover:translate-x-0.5 shadow-2xs`}
      >
        <span className="block truncate text-[11px] font-semibold leading-tight text-ink">{event.title}</span>
        <span className="flex items-center gap-1 text-[10px] leading-tight text-ink/55 mt-0.5">
          {safeLevels.map((l) => l.level).join(' · ')}
          {registeredIn(event) && <span className="w-1.5 h-1.5 rounded-full bg-leaf" title="ลงชื่อแล้ว" aria-label="ลงชื่อแล้ว" />}
        </span>
      </Link>
    );
  };

  const dayNumber = (day) => Number(day.slice(8, 10));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-cobalt to-indigo-600 text-white flex items-center justify-center shadow-sm shadow-cobalt/25">
            <CalendarDays className="w-5 h-5" aria-hidden />
          </span>
          <span>กิจกรรมและลงชื่อ</span>
        </h1>
        <div
          className="relative grid grid-cols-3 bg-white border border-line/85 rounded-xl p-1 shadow-2xs min-w-[234px]"
          role="group"
          aria-label="กรองตามระดับ"
        >
          {(() => {
            const opts = [['all', 'ทั้งหมด'], ...LEVELS.map((l) => [l, l])];
            const activeIdx = Math.max(0, opts.findIndex(([v]) => v === filter));
            return (
              <>
                <span
                  aria-hidden
                  className="absolute top-1 bottom-1 left-1 rounded-lg bg-gradient-to-r from-cobalt to-indigo-600 shadow-xs pointer-events-none will-change-transform transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{
                    width: `calc((100% - 0.5rem) / ${opts.length})`,
                    transform: `translate3d(${activeIdx * 100}%, 0, 0)`,
                  }}
                />
                {opts.map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setFilter(value)}
                    aria-pressed={filter === value}
                    className={`relative z-10 px-3 min-h-9 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors duration-200 ${
                      filter === value ? 'text-white' : 'text-ink/60 hover:text-ink'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </>
            );
          })()}
        </div>
      </div>

      {openNow.length > 0 && (
        <section aria-label="กำลังเปิดรับสมัคร" className="animate-fade-up">
          <h2 className="font-semibold mb-3 flex items-center gap-2 text-ink">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" aria-hidden />
            <span>กำลังเปิดรับสมัคร</span>
            <span className="text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 rounded-full">{openNow.length}</span>
          </h2>
          <EventCardRail colsClass="sm:grid-cols-2 lg:grid-cols-3">
            {openNow.map((event, idx) => renderCard({ event, levels: event.event_levels ?? [] }, idx))}
          </EventCardRail>
        </section>
      )}

      <section className="bg-white rounded-2xl border border-line/85 p-4 sm:p-5 shadow-sm" aria-label="ปฏิทินรายเดือน">
        <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
          <div className="flex items-center gap-1.5">
            <Button variant="ghost" onClick={() => setMonth((m) => addMonths(m, -1))} aria-label="เดือนก่อนหน้า">
              <ChevronLeft className="w-5 h-5" />
            </Button>
            <Button variant="secondary" onClick={() => setMonth(startOfMonth(todayStr()))}>เดือนนี้</Button>
            <Button variant="ghost" onClick={() => setMonth((m) => addMonths(m, 1))} aria-label="เดือนถัดไป">
              <ChevronRight className="w-5 h-5" />
            </Button>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <div className="hidden sm:flex items-center gap-2.5 text-[11px] font-medium text-ink/65 bg-bg px-3 py-1.5 rounded-full border border-line/80">
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" />เปิดรับ</span>
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500" />กำลังจะเปิด</span>
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-sky-500" />กำลังดำเนินการ</span>
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-slate-400" />สิ้นสุดแล้ว</span>
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-leaf" />ลงชื่อแล้ว</span>
            </div>
            <p className="font-display font-bold text-lg text-ink">{fmtMonth(month)}</p>
          </div>
        </div>

        {eventsQuery.isPending ? <LoadingState /> : eventsQuery.isError ? (
          <ErrorState message={toThaiError(eventsQuery.error)} onRetry={() => eventsQuery.refetch()} />
        ) : (
          <div key={month} className="animate-fade-in">
            {/* เดสก์ท็อป: ตารางเดือน 7 คอลัมน์ */}
            <div className="hidden md:block border border-line rounded-xl overflow-hidden shadow-2xs">
              <div className="grid grid-cols-7 gap-px bg-line">
                {WEEKDAY_LABELS.map((label, i) => (
                  <div key={label} className={`bg-bg text-center text-xs font-semibold py-2.5 ${i === 0 || i === 6 ? 'text-ink/40' : 'text-ink/70'}`}>
                    {label}
                  </div>
                ))}
                {days.map((day) => {
                  const outside = !inMonth(day);
                  const cards = cardsByDay.get(day) ?? [];
                  const isToday = day === today;
                  return (
                    <div
                      key={day}
                      className={`min-h-28 p-1.5 transition-colors ${outside ? 'bg-bg/70' : isToday ? 'bg-cobalt/[0.03]' : 'bg-white hover:bg-bg/40'
                        }`}
                    >
                      <span
                        className={`inline-flex items-center justify-center w-6 h-6 text-xs rounded-full ${isToday
                            ? 'bg-gradient-to-br from-cobalt to-indigo-600 text-white font-bold shadow-xs shadow-cobalt/30'
                            : outside
                              ? 'text-ink/30'
                              : 'text-ink/75 font-medium'
                          }`}
                      >
                        {dayNumber(day)}
                      </span>
                      <div className="space-y-1 mt-1">{cards.map(renderChip)}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* มือถือ: ภาพรวมเดือนแบบจุด + รายการเฉพาะวันที่มีกิจกรรม */}
            <div className="md:hidden">
              <div className="grid grid-cols-7 gap-1 mb-4" aria-hidden="true">
                {WEEKDAY_LABELS.map((label, i) => (
                  <div key={label} className={`text-center text-[10px] font-semibold py-1 ${i === 0 || i === 6 ? 'text-ink/40' : 'text-ink/50'}`}>
                    {label}
                  </div>
                ))}
                {days.map((day) => {
                  const cards = cardsByDay.get(day) ?? [];
                  return (
                    <div
                      key={day}
                      className={`flex flex-col items-center rounded-lg py-1.5 ${day === today ? 'bg-cobalt/12 text-cobalt' : ''} ${!inMonth(day) ? 'opacity-30' : ''}`}
                    >
                      <span className={`text-xs leading-none ${day === today ? 'font-bold' : 'text-ink/70'}`}>{dayNumber(day)}</span>
                      <span className="flex gap-0.5 mt-1 h-1.5">
                        {cards.slice(0, 3).map(({ event, levels = [] }, idx) => {
                          const cs = chipStatusOf(event, levels);
                          return (
                            <span
                              key={`${event.id}-${levels?.[0]?.event_date ?? idx}`}
                              className={`w-1.5 h-1.5 rounded-full ${
                                cs === 'open'
                                  ? 'bg-emerald-500'
                                  : cs === 'ongoing'
                                    ? 'bg-sky-500'
                                    : cs === 'full'
                                      ? 'bg-orange-500'
                                      : cs === 'not-open'
                                        ? 'bg-amber-500'
                                        : cs === 'closed'
                                          ? 'bg-rose-400'
                                          : 'bg-slate-400'
                              }`}
                            />
                          );
                        })}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="space-y-4">
                {daysWithCards.map((day) => (
                  <div key={day}>
                    <p className={`text-sm font-semibold mb-2 ${day === today ? 'text-cobalt' : 'text-ink/60'}`}>
                      {fmtDate(day, { weekday: 'long' })} {day === today && '· วันนี้'}
                    </p>
                    <EventCardRail>
                      {cardsByDay.get(day).map((item, idx) => renderCard(item, idx))}
                    </EventCardRail>
                  </div>
                ))}
              </div>
            </div>

            {totalCards === 0 && (
              <div className="mt-4">
                <EmptyState
                  icon={CalendarDays}
                  title="ไม่มีกิจกรรมในเดือนนี้"
                  hint="ลองเลื่อนไปดูเดือนก่อนหน้า/ถัดไป หรือเปลี่ยนตัวกรองระดับ"
                />
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
