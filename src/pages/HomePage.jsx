import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Sparkles, Flame, CalendarCheck2, ListChecks, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useEvents, useMyRegistrations, useDeptCounts } from '../hooks/useQueries.js';
import { todayStr, startOfWeek, addDays, fullName } from '../lib/format.js';
import { registrationStatus } from '../lib/eventStatus.js';
import { toThaiError } from '../lib/errors.js';
import { LoadingState, EmptyState, ErrorState } from '../components/ui/States.jsx';
import Button from '../components/ui/Button.jsx';
import EventCard from '../components/EventCard.jsx';
import Avatar from '../components/Avatar.jsx';

const ACCENTS = {
  cobalt: 'bg-cobalt/12 text-cobalt border-cobalt/20',
  amber: 'bg-sun/12 text-sun border-sun/20',
  leaf: 'bg-leaf/12 text-leaf border-leaf/20',
};

function Board({ title, count, icon: Icon, accent = 'cobalt', delay = 0, children }) {
  return (
    <section className="animate-fade-up" style={{ animationDelay: `${delay}ms` }}>
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 className="font-bold text-lg flex items-center gap-2.5 text-ink">
          {Icon && (
            <span className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${ACCENTS[accent] ?? ACCENTS.cobalt}`}>
              <Icon className="w-4 h-4" aria-hidden />
            </span>
          )}
          <span>{title}</span>
        </h2>
        {count != null && (
          <span className="text-xs font-semibold bg-white border border-line text-ink/70 px-3 py-1 rounded-full shadow-2xs">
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
  const eventsQuery = useEvents();
  const regsQuery = useMyRegistrations(true);
  const countsQuery = useDeptCounts();

  const registeredLevelIds = useMemo(
    () => new Set((regsQuery.data ?? []).map((r) => r.event_level_id)),
    [regsQuery.data],
  );
  const countMap = useMemo(
    () => new Map((countsQuery.data ?? []).map((c) => [c.event_level_id, c])),
    [countsQuery.data],
  );

  const statusOf = (event) => {
    const el = (event.event_levels ?? []).find((l) => l.level === profile?.level);
    return registrationStatus(el, countMap.get(el?.id));
  };
  const registeredIn = (event) => (event.event_levels ?? []).some((l) => registeredLevelIds.has(l.id));

  const events = eventsQuery.data ?? [];
  const openNow = events.filter((e) => statusOf(e) === 'open' && !registeredIn(e));
  const weekStart = startOfWeek(todayStr());
  const weekEnd = addDays(weekStart, 6);
  const thisWeek = events.filter((e) => (e.event_levels ?? []).some((l) => l.event_date >= weekStart && l.event_date <= weekEnd));
  const myUpcoming = (regsQuery.data ?? []).filter((r) => r.event_levels?.event_date >= todayStr());

  const card = (event, idx) => (
    <EventCard
      key={event.id}
      event={event}
      levels={event.event_levels}
      status={statusOf(event)}
      registered={registeredIn(event)}
      index={idx}
    />
  );

  return (
    <div className="space-y-10">
      <header className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-700 animate-gradient p-6 sm:p-10 shadow-xl shadow-cobalt/20">
        {/* animated ambient orbs */}
        <div className="absolute -top-20 -left-16 w-72 h-72 rounded-full bg-sky-400/30 blur-3xl animate-float pointer-events-none" aria-hidden />
        <div className="absolute -bottom-24 -right-12 w-80 h-80 rounded-full bg-fuchsia-400/25 blur-3xl animate-float-slow pointer-events-none" aria-hidden />
        {/* dot pattern overlay */}
        <div
          className="absolute inset-0 opacity-15 pointer-events-none"
          style={{
            backgroundImage: 'radial-gradient(circle at 25% 25%, white 1px, transparent 1px), radial-gradient(circle at 75% 75%, white 1px, transparent 1px)',
            backgroundSize: '36px 36px',
          }}
        />

        <div className="relative grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 xl:col-span-8 animate-fade-up">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/95 bg-white/15 backdrop-blur-sm border border-white/20 rounded-full px-3 py-1 mb-3">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" aria-hidden />
              ระบบลงชื่อตัวแทนกิจกรรม · วิทยาลัย
            </span>
            <h1 className="font-bold text-3xl sm:text-4xl xl:text-5xl leading-tight text-white">
              ยินดีต้อนรับ,
              <span className="block mt-1 break-words text-sky-100">{fullName(profile)}</span>
            </h1>
            <p className="text-white/80 mt-3.5 max-w-md text-sm sm:text-base leading-relaxed">
              {openNow.length > 0
                ? `มี ${openNow.length} กิจกรรมกำลังเปิดรับสมัคร — ไปลงชื่อเป็นตัวแทนแผนกกันเถอะ`
                : 'ยังไม่มีกิจกรรมเปิดรับตอนนี้ ลองดูปฏิทินกิจกรรมหรือแวะมาใหม่ภายหลังนะ'}
            </p>
            <div className="flex flex-wrap items-center gap-3 mt-6">
              <Link to="/events">
                <button className="group bg-white text-cobalt font-semibold px-5 py-2.5 rounded-xl flex items-center gap-2 text-sm shadow-lg shadow-black/10 hover:bg-sky-50 hover:-translate-y-0.5 btn-press transition-all">
                  <CalendarDays className="w-4 h-4" />
                  <span>ดูปฏิทินกิจกรรม</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </button>
              </Link>
              <Link to="/roster">
                <button className="bg-white/15 hover:bg-white/25 backdrop-blur-sm border border-white/25 text-white font-semibold px-4 py-2.5 rounded-xl flex items-center gap-2 text-sm hover:-translate-y-0.5 btn-press transition-all">
                  <ListChecks className="w-4 h-4" />
                  <span>รายชื่อตัวแทน</span>
                </button>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 xl:col-span-4 animate-fade-up stagger-2">
            <Link to="/profile" aria-label="ดูโปรไฟล์" className="group block max-w-sm mx-auto lg:max-w-none">
              <div className="bg-white/14 backdrop-blur-md border border-white/25 rounded-2xl p-5 shadow-lg hover:bg-white/20 hover:-translate-y-1 transition-all duration-300">
                <div className="flex items-center gap-3.5">
                  <div className="rounded-full ring-2 ring-white/40 p-0.5 shrink-0 transition-transform duration-300 group-hover:scale-105">
                    <Avatar url={profile?.avatar_url} name={fullName(profile)} size="w-12 h-12 text-base" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold leading-snug truncate text-white">{fullName(profile)}</p>
                    <p className="text-xs text-white/70 mt-0.5">{profile?.student_code || 'นักศึกษา'}</p>
                  </div>
                </div>
                <dl className="mt-4 pt-3 border-t border-white/15 space-y-2 text-sm">
                  <div className="flex justify-between gap-2">
                    <dt className="text-white/65">แผนก</dt>
                    <dd className="font-medium text-right text-white">{profile?.department_name || 'ไม่ระบุ'}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-white/65">ระดับ/ห้อง</dt>
                    <dd className="font-medium text-white">{profile?.level} {profile?.class_room}</dd>
                  </div>
                </dl>
              </div>
              <p className="text-white/60 group-hover:text-white/90 text-xs text-center mt-2 transition-colors">
                แตะบัตรเพื่อดูโปรไฟล์ →
              </p>
            </Link>
          </div>
        </div>
      </header>

      {eventsQuery.isPending ? <LoadingState /> : eventsQuery.isError ? (
        <ErrorState message={toThaiError(eventsQuery.error)} onRetry={() => eventsQuery.refetch()} />
      ) : (
        <div className="space-y-10">

          {/* กำลังเปิดรับ */}
          <Board title="กำลังเปิดรับสมัคร และยังไม่ได้ลงชื่อ" count={openNow.length} icon={Flame} accent="cobalt" delay={60}>
            {openNow.length === 0 ? (
              <EmptyState title="ไม่มีกิจกรรมที่เปิดรับตอนนี้" hint="เมื่อมีกิจกรรมเปิดรับสมัครและคุณยังไม่ได้ลงชื่อ จะแสดงที่นี่" />
            ) : (
              <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">{openNow.map(card)}</div>
            )}
          </Board>

          {/* กิจกรรมสัปดาห์นี้ */}
          <Board title="กิจกรรมในสัปดาห์นี้" count={thisWeek.length} icon={CalendarDays} accent="amber" delay={120}>
            {thisWeek.length === 0 ? (
              <EmptyState title="สัปดาห์นี้ไม่มีกิจกรรม" hint="ดูสัปดาห์อื่นๆ ได้ที่หน้ากิจกรรมและลงชื่อ" />
            ) : (
              <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">{thisWeek.map(card)}</div>
            )}
          </Board>

          {/* สิ่งที่ฉันลงชื่อไว้ */}
          <Board title="สิ่งที่ฉันลงชื่อไว้" count={myUpcoming.length} icon={CalendarCheck2} accent="leaf" delay={180}>
            {myUpcoming.length === 0 ? (
              <EmptyState
                title="ยังไม่มีกิจกรรมที่ลงชื่อไว้"
                hint="ไปลงชื่อเป็นตัวแทนกิจกรรมกันเถอะ"
                action={<Link to="/events"><Button variant="secondary">ดูกิจกรรมที่เปิดรับ</Button></Link>}
              />
            ) : (
              <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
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
                      index={idx}
                    />
                  );
                })}
              </div>
            )}
          </Board>

        </div>
      )}
    </div>
  );
}
