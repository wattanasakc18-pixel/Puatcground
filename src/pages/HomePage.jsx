import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useEvents, useMyRegistrations, useDeptCounts } from '../hooks/useQueries.js';
import { todayStr, startOfWeek, addDays, fullName } from '../lib/format.js';
import { registrationStatus } from '../lib/eventStatus.js';
import { toThaiError } from '../lib/errors.js';
import { LoadingState, EmptyState, ErrorState } from '../components/ui/States.jsx';
import EventCard from '../components/EventCard.jsx';
import Avatar from '../components/Avatar.jsx';

function Board({ title, count, children }) {
  return (
    <section style={{ animation: 'fade-up 0.4s cubic-bezier(0.16,1,0.3,1) both' }}>
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 className="font-bold text-lg flex items-center gap-2">
          {title}
        </h2>
        {count != null && (
          <span className="text-xs font-semibold bg-cobalt/10 text-cobalt px-2.5 py-1 rounded-full">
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

  const card = (event) => (
    <EventCard
      key={event.id}
      event={event}
      levels={event.event_levels}
      status={statusOf(event)}
      registered={registeredIn(event)}
    />
  );

  return (
    <div className="space-y-10">
      <header className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-cobalt via-cobalt/90 to-indigo-800 p-6 sm:p-10 shadow-lg"
        style={{
          backgroundImage: `radial-gradient(circle at 10% 20%, rgb(99 102 241 / 0.3) 0%, transparent 50%),
                            radial-gradient(circle at 90% 80%, rgb(37 99 235 / 0.4) 0%, transparent 50%)`,
        }}
      >
        {/* pattern overlay */}
        <div className="absolute inset-0 opacity-10 pointer-events-none"
          style={{
            backgroundImage: `radial-gradient(circle at 25% 25%, white 1px, transparent 1px),
                              radial-gradient(circle at 75% 75%, white 1px, transparent 1px)`,
            backgroundSize: '40px 40px',
          }}
        />

        <div className="relative grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 xl:col-span-8" style={{ animation: 'fade-up 0.5s cubic-bezier(0.16,1,0.3,1) both' }}>
            <p className="text-xs font-semibold text-white/60 uppercase tracking-widest mb-2">ระบบลงชื่อตัวแทนกิจกรรม</p>
            <h1 className="font-bold text-3xl sm:text-4xl xl:text-5xl leading-tight text-white">
              ยินดีต้อนรับ,
              <span className="block mt-1 break-words text-white/90">{fullName(profile)}</span>
            </h1>
            <p className="text-white/70 mt-4 max-w-md text-sm sm:text-base">
              {openNow.length > 0
                ? `มี ${openNow.length} กิจกรรมกำลังเปิดรับสมัคร — ไปลงชื่อเป็นตัวแทนกันเถอะ`
                : 'ยังไม่มีกิจกรรมเปิดรับตอนนี้ ลองดูปฏิทินหรือแวะมาใหม่ภายหลังนะ'}
            </p>
            <Link to="/events" className="inline-block mt-6">
              <button className="bg-white text-cobalt font-semibold px-5 py-2.5 rounded-xl flex items-center gap-2 text-sm shadow hover:bg-white/90 hover:-translate-y-0.5 transition-all">
                <CalendarDays className="w-4 h-4" /> ดูปฏิทินกิจกรรม
              </button>
            </Link>
          </div>
          <div className="lg:col-span-5 xl:col-span-4" style={{ animation: 'fade-up 0.5s 0.1s cubic-bezier(0.16,1,0.3,1) both' }}>
            <Link to="/profile" aria-label="ดูโปรไฟล์" className="group block max-w-sm mx-auto lg:max-w-none">
              <div className="bg-white/10 backdrop-blur-sm border border-white/20 rounded-2xl p-5 hover:bg-white/15 transition-colors">
                <div className="flex items-center gap-3">
                  <Avatar url={profile?.avatar_url} name={fullName(profile)} size="w-12 h-12 text-base" />
                  <div className="min-w-0">
                    <p className="font-semibold leading-snug truncate text-white">{fullName(profile)}</p>
                    <p className="text-xs text-white/50 mt-0.5">{profile?.student_code}</p>
                  </div>
                </div>
                <dl className="mt-4 space-y-2 text-sm">
                  <div className="flex justify-between gap-2">
                    <dt className="text-white/50">แผนก</dt>
                    <dd className="font-medium text-right text-white/90">{profile?.department_name}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-white/50">ระดับ/ห้อง</dt>
                    <dd className="font-medium text-white/90">{profile?.level} {profile?.class_room}</dd>
                  </div>
                </dl>
              </div>
              <p className="text-white/40 text-xs text-center mt-2">แตะบัตรเพื่อดูโปรไฟล์</p>
            </Link>
          </div>
        </div>
      </header>

      {eventsQuery.isPending ? <LoadingState /> : eventsQuery.isError ? (
        <ErrorState message={toThaiError(eventsQuery.error)} onRetry={() => eventsQuery.refetch()} />
      ) : (
        <div className="space-y-10">

          {/* กำลังเปิดรับ */}
          <Board title="กำลังเปิดรับสมัคร และยังไม่ได้ลงชื่อ" count={openNow.length}>
            {openNow.length === 0 ? (
              <EmptyState title="ไม่มีกิจกรรมที่เปิดรับตอนนี้" hint="เมื่อมีกิจกรรมเปิดรับสมัครและคุณยังไม่ได้ลงชื่อ จะแสดงที่นี่" />
            ) : (
              <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">{openNow.map(card)}</div>
            )}
          </Board>

          {/* กิจกรรมสัปดาห์นี้ */}
          <Board title="กิจกรรมในสัปดาห์นี้" count={thisWeek.length}>
            {thisWeek.length === 0 ? (
              <EmptyState title="สัปดาห์นี้ไม่มีกิจกรรม" hint="ดูสัปดาห์อื่นๆ ได้ที่หน้ากิจกรรมและลงชื่อ" />
            ) : (
              <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">{thisWeek.map(card)}</div>
            )}
          </Board>

          {/* สิ่งที่ฉันลงชื่อไว้ */}
          <Board title="สิ่งที่ฉันลงชื่อไว้" count={myUpcoming.length}>
            {myUpcoming.length === 0 ? (
              <EmptyState
                title="ยังไม่มีกิจกรรมที่ลงชื่อไว้"
                hint="ไปลงชื่อเป็นตัวแทนกิจกรรมกันเถอะ"
                action={<Link to="/events"><Button variant="secondary">ดูกิจกรรมที่เปิดรับ</Button></Link>}
              />
            ) : (
              <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
                {myUpcoming.map((r) => {
                  const ev = r.event_levels?.events;
                  const el = r.event_levels;
                  if (!ev || !el) return null;
                  // แปลง registration → event format ที่ EventCard รับได้
                  const fakeEvent = { ...ev, event_categories: ev.event_categories };
                  const fakeLevels = [el];
                  // คำนวณ status จาก event_level โดยตรง ไม่ผ่าน statusOf
                  const regStatus = registrationStatus(el, countMap.get(el?.id));
                  return (
                    <EventCard
                      key={r.id}
                      event={fakeEvent}
                      levels={fakeLevels}
                      status={regStatus}
                      registered={true}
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
