import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Clock, Flame, CalendarCheck2, ListChecks, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useEvents, useMyRegistrations, useDeptCounts, useAllCounts } from '../hooks/useQueries.js';
import { todayStr, startOfWeek, addDays, fullName } from '../lib/format.js';
import { registrationStatus, eventRunStatus } from '../lib/eventStatus.js';
import { toThaiError } from '../lib/errors.js';
import { LoadingState, EmptyState, ErrorState } from '../components/ui/States.jsx';
import Button from '../components/ui/Button.jsx';
import EventCard, { EventCardRail } from '../components/EventCard.jsx';
import Avatar from '../components/Avatar.jsx';

const ACCENTS = {
  cobalt: 'bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-sm shadow-blue-500/25',
  amber: 'bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-sm shadow-amber-500/25',
  leaf: 'bg-gradient-to-br from-emerald-400 to-teal-600 text-white shadow-sm shadow-emerald-500/25',
};

function Board({ title, subtitle, count, icon: Icon, accent = 'cobalt', delay = 0, children }) {
  return (
    <section className="animate-fade-up" style={{ animationDelay: `${delay}ms` }}>
      <div className="flex items-center justify-between gap-2.5 mb-4">
        <div className="flex items-center gap-2.5 min-w-0">
          {Icon && (
            <span className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center shrink-0 ${ACCENTS[accent] ?? ACCENTS.cobalt}`}>
              <Icon className="w-4 h-4" aria-hidden />
            </span>
          )}
          <div className="min-w-0">
            <h2 className="font-bold text-[15px] sm:text-lg leading-snug text-ink truncate">
              {title}
              {subtitle && <span className="hidden sm:inline font-semibold text-ink/65"> · {subtitle}</span>}
            </h2>
            {subtitle && <p className="sm:hidden text-[11px] text-ink/55 leading-tight">{subtitle}</p>}
          </div>
        </div>
        {count != null && (
          <span className="text-xs font-semibold bg-white border border-line text-ink/75 px-2.5 sm:px-3 py-1 rounded-full shadow-2xs whitespace-nowrap shrink-0">
            {count} รายการ
          </span>
        )}
      </div>
      {children}
    </section>
  );
}

export default function HomePage() {
  const { profile } = useAuth();
  const [now, setNow] = useState(() => new Date());
  const eventsQuery = useEvents();
  const regsQuery = useMyRegistrations(true);
  const countsQuery = useDeptCounts();
  const allCountsQuery = useAllCounts();

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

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

  const isAdmin = profile?.role === 'admin';
  const levelOfUser = (event) => {
    const lvls = event.event_levels ?? [];
    const own = lvls.find((l) => l.level === profile?.level);
    if (own || !isAdmin) return own;
    return lvls.find((l) => registrationStatus(l, countMap.get(l.id), now) === 'open')
      ?? lvls.find((l) => registrationStatus(l, countMap.get(l.id), now) === 'not-open')
      ?? lvls[0];
  };
  const statusOf = (event) => {
    const el = levelOfUser(event);
    return registrationStatus(el, countMap.get(el?.id), now);
  };
  const isLevelCompleted = (event) => {
    const el = levelOfUser(event);
    return eventRunStatus(el ? [el] : event.event_levels, now) === 'completed';
  };
  const registeredIn = (event) => (event.event_levels ?? []).some((l) => registeredLevelIds.has(l.id));

  const events = eventsQuery.data ?? [];
  const openNow = events.filter(
    (e) => !isLevelCompleted(e) && statusOf(e) === 'open' && !registeredIn(e),
  );
  // กิจกรรมใหม่ที่ประกาศแล้วและกำลังจะเปิดรับสมัคร (เรียงจากวันเปิดรับที่ใกล้ที่สุด)
  const comingSoon = events
    .filter((e) => !isLevelCompleted(e) && statusOf(e) === 'not-open')
    .sort((a, b) => {
      const aOpen = levelOfUser(a)?.reg_open_at ?? '';
      const bOpen = levelOfUser(b)?.reg_open_at ?? '';
      return aOpen.localeCompare(bOpen);
    });
  const weekStart = startOfWeek(todayStr());
  const weekEnd = addDays(weekStart, 6);
  const thisWeek = events.filter((e) => (e.event_levels ?? []).some((l) => l.event_date >= weekStart && l.event_date <= weekEnd));
  const myUpcoming = (regsQuery.data ?? []).filter(
    (r) => Boolean(r.event_levels?.event_date) && eventRunStatus([r.event_levels], now) !== 'completed',
  );

  const card = (event, idx) => {
    const el = levelOfUser(event);
    return (
      <EventCard
        key={event.id}
        event={event}
        levels={event.event_levels}
        status={statusOf(event)}
        registered={registeredIn(event)}
        deptCount={el ? countMap.get(el.id) ?? { registered: 0, max_per_dept: el.max_per_dept } : null}
        totalRegistered={allCountsQuery.data ? (totalByEvent.get(event.id) ?? 0) : null}
        index={idx}
      />
    );
  };

  return (
    <div className="space-y-8">
      {/* ── Aurora Hero Banner ── */}
      <header className="relative isolate rounded-3xl overflow-hidden bg-gradient-to-br from-blue-600 via-indigo-600 to-fuchsia-600 p-6 sm:p-10 shadow-xl shadow-indigo-600/25">
        {/* ภาพมุมสูงอาคารและลานกิจกรรมวิทยาลัยเทคนิคปัวซ้อนเป็น overlay แบบเดียวกับหน้า Login */}
        <img
          src="/home-hero-bg.jpg"
          alt=""
          aria-hidden
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover object-[center_42%] opacity-25 grayscale scale-[1.02] pointer-events-none select-none"
        />
        <div
          className="absolute inset-0 bg-gradient-to-br from-blue-700/55 via-indigo-700/40 to-fuchsia-900/65 pointer-events-none"
          aria-hidden
        />
        {/* แสงออโรร่าแบบ radial-gradient คงที่ (ไม่ใช้ blur-3xl + animate-float + animate-gradient เพื่อกันกระพริบบน Chrome Windows) */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: [
              'radial-gradient(360px circle at 10% 8%, rgba(103, 232, 249, 0.34), transparent 68%)',
              'radial-gradient(420px circle at 92% 96%, rgba(252, 211, 77, 0.24), transparent 68%)',
              'radial-gradient(280px circle at 56% 45%, rgba(244, 114, 182, 0.24), transparent 68%)',
            ].join(', '),
          }}
          aria-hidden
        />
        {/* dot pattern overlay */}
        <div
          className="absolute inset-0 opacity-15 pointer-events-none"
          style={{
            backgroundImage: 'radial-gradient(circle at 25% 25%, white 1.5px, transparent 1.5px), radial-gradient(circle at 75% 75%, white 1.5px, transparent 1.5px)',
            backgroundSize: '34px 34px',
          }}
        />

        <div className="relative grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 xl:col-span-8 animate-fade-up">
            <span className="inline-flex items-center text-xs font-semibold text-white bg-white/22 border border-white/35 rounded-full px-3.5 py-1 mb-3 shadow-xs">
              ระบบลงชื่อตัวแทนกิจกรรม · วิทยาลัยเทคนิคปัว
            </span>
            <h1 className="font-bold text-3xl sm:text-4xl xl:text-5xl leading-tight text-white drop-shadow-xs">
              ยินดีต้อนรับ
              <span className="block mt-1 break-words bg-gradient-to-r from-white via-sky-100 to-amber-100 bg-clip-text text-transparent">
                {fullName(profile)}
              </span>
            </h1>
            <p className="text-white/90 mt-3.5 max-w-md text-sm sm:text-base leading-relaxed">
              {openNow.length > 0
                ? `มี ${openNow.length} กิจกรรมกำลังเปิดรับสมัคร — ไปลงชื่อเป็นตัวแทนแผนกกันเถอะ!`
                : 'ดูปฏิทินกิจกรรมและติดตามรายชื่อตัวแทนได้ง่ายๆ ที่นี่'}
            </p>
            <div className="flex flex-wrap items-center gap-3 mt-6">
              <Link to="/events">
                <button className="shine-hover group bg-white text-indigo-700 font-bold px-5 py-2.5 rounded-xl flex items-center gap-2 text-sm shadow-lg shadow-black/15 hover:bg-sky-50 hover:-translate-y-0.5 btn-press transition-all">
                  <CalendarDays className="w-4 h-4 text-cobalt" />
                  <span>ดูปฏิทินกิจกรรม</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </button>
              </Link>
              <Link to="/roster">
                <button className="bg-white/20 hover:bg-white/30 border border-white/35 text-white font-semibold px-4 py-2.5 rounded-xl flex items-center gap-2 text-sm hover:-translate-y-0.5 btn-press transition-all">
                  <ListChecks className="w-4 h-4" />
                  <span>รายชื่อตัวแทน</span>
                </button>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 xl:col-span-4 animate-fade-up stagger-2">
            <Link to="/profile" aria-label="ดูโปรไฟล์" className="group block max-w-sm mx-auto lg:max-w-none">
              <div className="shine-hover relative bg-white/18 border border-white/32 rounded-2xl p-5 shadow-xl hover:bg-white/26 hover:-translate-y-1.5 transition-all duration-300">
                <div className="flex items-center gap-3.5">
                  <div className="rounded-full ring-2 ring-amber-300/70 p-0.5 shrink-0 transition-transform duration-300 group-hover:scale-105">
                    <Avatar url={profile?.avatar_url} name={fullName(profile)} size="w-12 h-12 text-base" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold leading-snug truncate text-white">{fullName(profile)}</p>
                    <p className="text-xs text-sky-100/90 mt-0.5">{profile?.student_code || 'สมาชิกวิทยาลัยเทคนิคปัว'}</p>
                  </div>
                </div>
                <dl className="mt-4 pt-3 border-t border-white/20 space-y-2 text-sm">
                  <div className="flex justify-between gap-2">
                    <dt className="text-white/75">แผนก</dt>
                    <dd className="font-semibold text-right text-white">{profile?.department_name || 'ไม่ระบุ'}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-white/75">ระดับ/ห้อง</dt>
                    <dd className="font-semibold text-white">{profile?.level} {profile?.class_room}</dd>
                  </div>
                </dl>
              </div>
              <p className="text-white/75 group-hover:text-white text-xs text-center mt-2 transition-colors font-medium">
                แตะบัตรเพื่อดูโปรไฟล์ →
              </p>
            </Link>
          </div>
        </div>
      </header>

      {/* ── Colorful Quick Summary Tiles ── */}
      {!eventsQuery.isPending && !eventsQuery.isError && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
          <Link to="/events" className="shine-hover bg-white rounded-2xl border border-blue-100 p-3 sm:p-4 flex items-center gap-2.5 sm:gap-3.5 card-hover animate-fade-up stagger-1 shadow-sm">
            <span className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-gradient-to-br from-sky-400 to-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-500/25 shrink-0">
              <Flame className="w-4 h-4 sm:w-5 sm:h-5" />
            </span>
            <div className="min-w-0">
              <p className="text-xl sm:text-2xl font-bold text-cobalt leading-none">{openNow.length}</p>
              <p className="text-[11px] sm:text-xs text-ink/60 font-medium mt-1 whitespace-nowrap">เปิดรับตอนนี้</p>
            </div>
          </Link>

          <Link to="/events" className="shine-hover bg-white rounded-2xl border border-amber-100 p-3 sm:p-4 flex items-center gap-2.5 sm:gap-3.5 card-hover animate-fade-up stagger-2 shadow-sm">
            <span className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shadow-md shadow-amber-500/25 shrink-0">
              <CalendarDays className="w-4 h-4 sm:w-5 sm:h-5" />
            </span>
            <div className="min-w-0">
              <p className="text-xl sm:text-2xl font-bold text-amber-600 leading-none">{thisWeek.length}</p>
              <p className="text-[11px] sm:text-xs text-ink/60 font-medium mt-1 whitespace-nowrap">สัปดาห์นี้</p>
            </div>
          </Link>

          <Link to="/profile" className="shine-hover bg-white rounded-2xl border border-emerald-100 p-3 sm:p-4 flex items-center gap-2.5 sm:gap-3.5 card-hover animate-fade-up stagger-3 shadow-sm">
            <span className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 text-white flex items-center justify-center shadow-md shadow-emerald-500/25 shrink-0">
              <CalendarCheck2 className="w-4 h-4 sm:w-5 sm:h-5" />
            </span>
            <div className="min-w-0">
              <p className="text-xl sm:text-2xl font-bold text-emerald-600 leading-none">{myUpcoming.length}</p>
              <p className="text-[11px] sm:text-xs text-ink/60 font-medium mt-1 whitespace-nowrap">ลงชื่อไว้แล้ว</p>
            </div>
          </Link>

          <Link to="/roster" className="shine-hover bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white rounded-2xl p-3 sm:p-4 flex items-center gap-2.5 sm:gap-3.5 card-hover animate-fade-up stagger-4 shadow-md shadow-fuchsia-500/20">
            <span className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-white/20 text-white flex items-center justify-center shrink-0">
              <ListChecks className="w-4 h-4 sm:w-5 sm:h-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[13px] sm:text-sm font-bold leading-snug whitespace-nowrap">รายชื่อตัวแทน</p>
              <p className="text-[11px] sm:text-xs text-white/85 mt-0.5 whitespace-nowrap">ดูผู้ลงชื่อ →</p>
            </div>
          </Link>
        </div>
      )}

      {eventsQuery.isPending ? <LoadingState /> : eventsQuery.isError ? (
        <ErrorState message={toThaiError(eventsQuery.error)} onRetry={() => eventsQuery.refetch()} />
      ) : (
        <div className="space-y-10">

          {/* กำลังเปิดรับ */}
          <Board title="กำลังเปิดรับสมัคร" subtitle="ยังไม่ได้ลงชื่อ" count={openNow.length} icon={Flame} accent="cobalt" delay={120}>
            {openNow.length === 0 ? (
              <EmptyState title="ไม่มีกิจกรรมที่เปิดรับตอนนี้" hint="เมื่อมีกิจกรรมเปิดรับสมัครและคุณยังไม่ได้ลงชื่อ จะแสดงที่นี่" />
            ) : (
              <EventCardRail>{openNow.map(card)}</EventCardRail>
            )}
          </Board>

          {/* กำลังจะเปิดรับสมัคร (กิจกรรมใหม่ที่ยังไม่ถึงวันเปิดรับ) */}
          {comingSoon.length > 0 && (
            <Board title="กำลังจะเปิดรับสมัคร" subtitle="เร็วๆ นี้" count={comingSoon.length} icon={Clock} accent="amber" delay={150}>
              <EventCardRail>{comingSoon.map(card)}</EventCardRail>
            </Board>
          )}

          {/* กิจกรรมสัปดาห์นี้ */}
          <Board title="กิจกรรมในสัปดาห์นี้" count={thisWeek.length} icon={CalendarDays} accent="amber" delay={180}>
            {thisWeek.length === 0 ? (
              <EmptyState title="สัปดาห์นี้ไม่มีกิจกรรม" hint="ดูสัปดาห์อื่นๆ ได้ที่หน้ากิจกรรมและลงชื่อ" />
            ) : (
              <EventCardRail>{thisWeek.map(card)}</EventCardRail>
            )}
          </Board>

          {/* กิจกรรมที่ลงชื่อไว้ */}
          <Board title="กิจกรรมที่ลงชื่อไว้" count={myUpcoming.length} icon={CalendarCheck2} accent="leaf" delay={240}>
            {myUpcoming.length === 0 ? (
              <EmptyState
                title="ยังไม่มีกิจกรรมที่ลงชื่อไว้"
                hint="ไปลงชื่อเป็นตัวแทนกิจกรรมกันเถอะ"
                action={<Link to="/events"><Button variant="secondary">ดูกิจกรรมที่เปิดรับ</Button></Link>}
              />
            ) : (
              <EventCardRail>
                {myUpcoming.map((r, idx) => {
                  const ev = r.event_levels?.events;
                  const el = r.event_levels;
                  if (!ev || !el) return null;
                  const fakeEvent = { ...ev, event_categories: ev.event_categories };
                  const fakeLevels = [el];
                  const regStatus = registrationStatus(el, countMap.get(el?.id));
                  return (
                    <EventCard
                      key={r.id}
                      event={fakeEvent}
                      levels={fakeLevels}
                      status={regStatus}
                      registered={true}
                      deptCount={countMap.get(el?.id) ?? { registered: 0, max_per_dept: el.max_per_dept }}
                      totalRegistered={allCountsQuery.data ? (totalByEvent.get(ev.id) ?? 0) : null}
                      index={idx}
                    />
                  );
                })}
              </EventCardRail>
            )}
          </Board>

        </div>
      )}
    </div>
  );
}
