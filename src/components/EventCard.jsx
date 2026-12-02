import { Link } from 'react-router-dom';
import { Clock, ArrowRight, Sparkles } from 'lucide-react';
import { StatusBadge, LevelBadge, RegisteredBadge } from './Badges.jsx';
import { fmtDate } from '../lib/format.js';

const GRADIENT_THEMES = [
  'from-cyan-500 via-blue-600 to-indigo-700',
  'from-amber-400 via-orange-500 to-rose-600',
  'from-emerald-400 via-teal-500 to-cyan-700',
  'from-violet-500 via-purple-600 to-pink-600',
  'from-blue-500 via-indigo-600 to-fuchsia-600',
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
  const delayMs = Math.min(index, 11) * 55;

  return (
    <Link
      to={`/events/${event.id}`}
      style={{ animationDelay: `${delayMs}ms` }}
      className="shine-hover group block bg-white border border-line/85 rounded-2xl overflow-hidden shadow-sm hover:border-cobalt/40 card-hover animate-fade-up"
    >
      {/* ── Poster / Header ── */}
      <div className="relative h-36 overflow-hidden">
        {hasPoster ? (
          <>
            <img
              src={event.poster_url}
              alt=""
              className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-110"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
          </>
        ) : (
          <div className={`w-full h-full bg-gradient-to-br ${gradient} relative overflow-hidden`}>
            {/* decorative circles */}
            <div className="absolute -top-8 -right-8 w-32 h-32 rounded-full bg-white/20 blur-xl transition-transform duration-500 group-hover:scale-125" />
            <div className="absolute -bottom-10 -left-6 w-28 h-28 rounded-full bg-black/15 blur-xl" />
            <Sparkles className="absolute top-3 left-3 w-4 h-4 text-white/40 group-hover:text-white/80 transition-colors" aria-hidden />
            {/* dot pattern */}
            <div
              className="absolute inset-0 opacity-20"
              style={{
                backgroundImage: 'radial-gradient(circle at 20% 50%, white 1.2px, transparent 1.2px), radial-gradient(circle at 80% 20%, white 1.2px, transparent 1.2px)',
                backgroundSize: '26px 26px',
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/45 to-transparent" />
          </div>
        )}

        {/* ชื่อกิจกรรม overlay */}
        <div className="absolute inset-x-0 bottom-0 px-4 pb-3">
          <p className="font-bold text-white text-[15px] leading-snug line-clamp-2 drop-shadow-sm">
            {event.title}
          </p>
          {event.event_categories?.name && (
            <span className="inline-block text-[10px] text-white/95 bg-white/20 backdrop-blur-xs rounded-full px-2 py-0.5 font-medium mt-1">
              {event.event_categories.name}
            </span>
          )}
        </div>

        {/* วันที่ — มุมขวาบน */}
        {d && (
          <div className="absolute top-3 right-3 bg-white/95 backdrop-blur-sm rounded-xl px-2.5 py-1.5 text-center shadow-md transition-transform duration-300 group-hover:scale-108 group-hover:-rotate-2">
            <span className="block font-bold text-lg leading-none text-cobalt">{day}</span>
            <span className="block text-[10px] font-semibold text-ink/60 mt-0.5 whitespace-nowrap">{month} '{year}</span>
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
      <div className="px-4 py-3.5 space-y-2.5 bg-white">
        {openAt && (
          <div className="flex items-center gap-1.5 text-xs text-ink/55">
            <Clock className="w-3.5 h-3.5 shrink-0 text-cobalt" />
            <span>เปิดรับ {fmtDate(openAt)}</span>
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {levels.map((l) => <LevelBadge key={l.id} level={l.level} />)}
            <StatusBadge status={status} />
          </div>
          <span className="inline-flex items-center gap-0.5 text-xs font-bold text-cobalt opacity-70 group-hover:opacity-100 group-hover:translate-x-1 transition-all duration-200 shrink-0">
            ดู <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}
