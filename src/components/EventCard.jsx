import { Link } from 'react-router-dom';
import { Clock, CalendarDays } from 'lucide-react';
import { StatusBadge, LevelBadge, RegisteredBadge } from './Badges.jsx';
import { fmtDate } from '../lib/format.js';

export default function EventCard({ event, levels = [], status, registered }) {
  const date = levels.map((l) => l.event_date).filter(Boolean).sort()[0];
  const d = date ? new Date(`${date}T00:00:00+07:00`) : null;
  const day = d ? d.toLocaleDateString('th-TH', { day: 'numeric' }) : '';
  const month = d ? d.toLocaleDateString('th-TH', { month: 'short' }) : '';
  const year = d ? String((d.getFullYear() + 543) % 100).padStart(2, '0') : '';
  const openAt = levels.map((l) => l.reg_open_at).filter(Boolean).sort()[0];
  const hasPoster = Boolean(event.poster_url);

  return (
    <Link
      to={`/events/${event.id}`}
      className="group block bg-white border border-line rounded-2xl overflow-hidden shadow-sm hover:border-cobalt/30 hover:shadow-lg card-hover"
    >
      {/* ── Poster / Header ── */}
      <div className="relative h-32 overflow-hidden">
        {hasPoster ? (
          <>
            <img
              src={event.poster_url}
              alt=""
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
          </>
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-cobalt via-cobalt/80 to-indigo-700 relative overflow-hidden">
            {/* pattern */}
            <div className="absolute inset-0 opacity-20"
              style={{
                backgroundImage: `radial-gradient(circle at 20% 50%, white 1px, transparent 1px), radial-gradient(circle at 80% 20%, white 1px, transparent 1px)`,
                backgroundSize: '32px 32px',
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent" />
          </div>
        )}

        {/* ชื่อกิจกรรม overlay */}
        <div className="absolute inset-x-0 bottom-0 px-4 pb-3">
          <p className="font-bold text-white text-sm leading-snug line-clamp-2 drop-shadow">
            {event.title}
          </p>
          {event.event_categories?.name && (
            <p className="text-[11px] text-white/70 mt-0.5">{event.event_categories.name}</p>
          )}
        </div>

        {/* วันที่ — มุมขวาบน */}
        {d && (
          <div className="absolute top-3 right-3 bg-white/95 backdrop-blur-sm rounded-xl px-2.5 py-1.5 text-center shadow-sm">
            <span className="block font-bold text-lg leading-none text-cobalt">{day}</span>
            <span className="block text-[10px] text-ink/50 mt-0.5 whitespace-nowrap">{month} '{year}</span>
          </div>
        )}

        {/* registered badge — มุมซ้ายบน */}
        {registered && (
          <div className="absolute top-3 left-3">
            <RegisteredBadge />
          </div>
        )}
      </div>

      {/* ── Body ── */}
      <div className="px-4 py-3 space-y-2">
        {openAt && (
          <div className="flex items-center gap-1.5 text-xs text-ink/50">
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>เปิดรับ {fmtDate(openAt)}</span>
          </div>
        )}
        <div className="flex flex-wrap gap-1.5">
          {levels.map((l) => <LevelBadge key={l.id} level={l.level} />)}
          <StatusBadge status={status} />
        </div>
      </div>
    </Link>
  );
}
