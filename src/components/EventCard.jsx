import { Link } from 'react-router-dom';
import { Clock, ArrowRight } from 'lucide-react';
import { StatusBadge, LevelBadge, RegisteredBadge } from './Badges.jsx';
import { fmtDate } from '../lib/format.js';

const GRADIENT_THEMES = [
  'from-blue-600 via-indigo-600 to-violet-700',
  'from-sky-500 via-blue-600 to-indigo-700',
  'from-emerald-500 via-teal-600 to-cyan-700',
  'from-violet-600 via-purple-600 to-fuchsia-700',
  'from-amber-500 via-orange-500 to-rose-600',
];

function pickGradient(seed = '') {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return GRADIENT_THEMES[hash % GRADIENT_THEMES.length];
}

export default function EventCard({ event, levels = [], status, registered, index = 0 }) {
  const date = levels.map((l) => l.event_date).filter(Boolean).sort()[0];
  const d = date ? new Date(`${date}T00:00:00+07:00`) : null;
  const day = d ? d.toLocaleDateString('th-TH', { day: 'numeric' }) : '';
  const month = d ? d.toLocaleDateString('th-TH', { month: 'short' }) : '';
  const year = d ? String((d.getFullYear() + 543) % 100).padStart(2, '0') : '';
  const openAt = levels.map((l) => l.reg_open_at).filter(Boolean).sort()[0];
  const hasPoster = Boolean(event.poster_url);
  const gradient = pickGradient(event.event_categories?.name || event.title || event.id);
  const delayMs = Math.min(index, 11) * 45;

  return (
    <Link
      to={`/events/${event.id}`}
      style={{ animationDelay: `${delayMs}ms` }}
      className="group block bg-white border border-line/85 rounded-2xl overflow-hidden shadow-sm hover:border-cobalt/40 card-hover animate-fade-up"
    >
      {/* ── Poster / Header ── */}
      <div className="relative h-34 overflow-hidden">
        {hasPoster ? (
          <>
            <img
              src={event.poster_url}
              alt=""
              className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-108"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
          </>
        ) : (
          <div className={`w-full h-full bg-gradient-to-br ${gradient} relative overflow-hidden`}>
            {/* decorative circles */}
            <div className="absolute -top-8 -right-8 w-28 h-28 rounded-full bg-white/15 blur-xl transition-transform duration-500 group-hover:scale-125" />
            <div className="absolute -bottom-8 -left-6 w-24 h-24 rounded-full bg-black/15 blur-xl" />
            {/* dot pattern */}
            <div
              className="absolute inset-0 opacity-20"
              style={{
                backgroundImage: 'radial-gradient(circle at 20% 50%, white 1px, transparent 1px), radial-gradient(circle at 80% 20%, white 1px, transparent 1px)',
                backgroundSize: '28px 28px',
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
          </div>
        )}

        {/* ชื่อกิจกรรม overlay */}
        <div className="absolute inset-x-0 bottom-0 px-4 pb-3">
          <p className="font-bold text-white text-sm sm:text-[15px] leading-snug line-clamp-2 drop-shadow-sm">
            {event.title}
          </p>
          {event.event_categories?.name && (
            <p className="text-[11px] text-white/80 font-medium mt-0.5">{event.event_categories.name}</p>
          )}
        </div>

        {/* วันที่ — มุมขวาบน */}
        {d && (
          <div className="absolute top-3 right-3 bg-white/95 backdrop-blur-sm rounded-xl px-2.5 py-1.5 text-center shadow-md transition-transform duration-300 group-hover:scale-105">
            <span className="block font-bold text-lg leading-none text-cobalt">{day}</span>
            <span className="block text-[10px] font-medium text-ink/55 mt-0.5 whitespace-nowrap">{month} '{year}</span>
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
      <div className="px-4 py-3.5 space-y-2.5">
        {openAt && (
          <div className="flex items-center gap-1.5 text-xs text-ink/55">
            <Clock className="w-3.5 h-3.5 shrink-0 text-cobalt/70" />
            <span>เปิดรับ {fmtDate(openAt)}</span>
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {levels.map((l) => <LevelBadge key={l.id} level={l.level} />)}
            <StatusBadge status={status} />
          </div>
          <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-cobalt opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-200 shrink-0">
            ดู <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}
