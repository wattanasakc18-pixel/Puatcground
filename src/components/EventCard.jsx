import { Children, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, ArrowRight, Sparkles, MapPin, Building2, Users, Timer, ChevronLeft, ChevronRight } from 'lucide-react';
import { StatusBadge, LevelBadge, RegisteredBadge } from './Badges.jsx';
import { eventRunStatus, RUN_STATUS_META } from '../lib/eventStatus.js';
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

function fmtShortTime(t) {
  return t ? `${t.slice(0, 5)} น.` : '';
}

export default function EventCard({
  event,
  levels = [],
  status,
  registered,
  deptCount = null,
  totalRegistered = null,
  index = 0,
}) {
  const date = levels.map((l) => l.event_date).filter(Boolean).sort()[0];
  const d = date ? new Date(`${date}T00:00:00+07:00`) : null;
  const day = d ? d.toLocaleDateString('th-TH', { timeZone: 'Asia/Bangkok', day: 'numeric' }) : '';
  const month = d ? d.toLocaleDateString('th-TH', { timeZone: 'Asia/Bangkok', month: 'short' }) : '';
  const year = date ? String((Number(date.slice(0, 4)) + 543) % 100).padStart(2, '0') : '';

  const openAt = levels.map((l) => l.reg_open_at).filter(Boolean).sort()[0];
  const closeAt = levels.map((l) => l.reg_close_at).filter(Boolean).sort().at(-1);
  const timeLevel = levels.find((l) => l.event_start_time || l.event_end_time);
  const timeRange = timeLevel
    ? timeLevel.event_start_time && timeLevel.event_end_time
      ? `${timeLevel.event_start_time.slice(0, 5)} – ${timeLevel.event_end_time.slice(0, 5)} น.`
      : timeLevel.event_start_time
        ? `เริ่ม ${fmtShortTime(timeLevel.event_start_time)}`
        : `ถึง ${fmtShortTime(timeLevel.event_end_time)}`
    : null;

  const organizerDept = event.profiles?.departments?.name;
  const matchedLevel = deptCount?.event_level_id
    ? levels.find((l) => l.id === deptCount.event_level_id)
    : null;
  const quotaLevel = deptCount
    ? (matchedLevel ?? { max_per_dept: deptCount.max_per_dept ?? null, min_per_dept: deptCount.min_per_dept ?? null })
    : levels.find((l) => l.max_per_dept != null || l.min_per_dept != null);
  const hasQuotaLabel = quotaLevel && (quotaLevel.max_per_dept != null || quotaLevel.min_per_dept != null);
  // ถ้ารู้ deptCount ของระดับผู้ใช้แล้ว ให้ยึดโควตาของระดับนั้นตรงๆ (null = ไม่จำกัด ไม่ใช่ไปหยิบของอีกระดับมาแสดง)
  const maxQuota = deptCount ? (deptCount.max_per_dept ?? null) : (quotaLevel?.max_per_dept ?? null);
  const deptReg = deptCount?.registered ?? null;
  const quotaPct = maxQuota && deptReg != null ? Math.min(100, Math.round((deptReg / maxQuota) * 100)) : null;

  const runStatus = eventRunStatus(levels);
  const runMeta = runStatus ? RUN_STATUS_META[runStatus] : null;
  const hasPoster = Boolean(event.poster_url);
  const gradient = pickGradient(event.event_categories?.name || event.title || event.id);
  const delayMs = Math.min(index, 7) * 40;

  return (
    <Link
      to={`/events/${event.id}`}
      style={{ animationDelay: `${delayMs}ms` }}
      className="shine-hover group flex flex-col bg-white border border-line/85 rounded-2xl overflow-hidden shadow-sm hover:border-cobalt/40 card-hover animate-fade-up"
    >
      {/* ── Poster / Header ── */}
      <div className="relative h-38 overflow-hidden shrink-0">
        {hasPoster ? (
          <>
            <img
              src={event.poster_url}
              alt=""
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/10" />
          </>
        ) : (
          <div className={`w-full h-full bg-gradient-to-br ${gradient} relative overflow-hidden`}>
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                backgroundImage:
                  'radial-gradient(120px circle at 90% 10%, rgba(255,255,255,0.24), transparent 70%), radial-gradient(110px circle at 12% 95%, rgba(0,0,0,0.18), transparent 70%)',
              }}
              aria-hidden
            />
            <Sparkles className="absolute top-3 left-3 w-4 h-4 text-white/40 group-hover:text-white/80 transition-colors" aria-hidden />
            <div
              className="absolute inset-0 opacity-20"
              style={{
                backgroundImage: 'radial-gradient(circle at 20% 50%, white 1.2px, transparent 1.2px), radial-gradient(circle at 80% 20%, white 1.2px, transparent 1.2px)',
                backgroundSize: '26px 26px',
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
          </div>
        )}

        {/* มุมซ้ายบน: ป้ายสถานะลงชื่อ / กำลังดำเนินการ */}
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5 max-w-[70%]">
          {registered && <RegisteredBadge />}
          {runMeta && (
            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold bg-white/95 shadow-xs ${
              runStatus === 'ongoing' ? 'text-sky-700' : 'text-slate-600'
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${runMeta.dot}`} />
              {runMeta.label}
            </span>
          )}
        </div>

        {/* วันที่ — มุมขวาบน */}
        {d && (
          <div className="absolute top-3 right-3 bg-white/95 rounded-xl px-2.5 py-1.5 text-center shadow-md transition-transform duration-300 group-hover:scale-108 group-hover:-rotate-2">
            <span className="block font-bold text-lg leading-none text-cobalt">{day}</span>
            <span className="block text-[10px] font-semibold text-ink/60 mt-0.5 whitespace-nowrap">{month} '{year}</span>
          </div>
        )}

        {/* ชื่อกิจกรรม + หมวดหมู่ overlay */}
        <div className="absolute inset-x-0 bottom-0 px-4 pb-3">
          <p className="font-bold text-white text-[15px] sm:text-base leading-snug line-clamp-2 drop-shadow-sm">
            {event.title}
          </p>
          <div className="flex flex-wrap items-center gap-1.5 mt-1">
            {event.event_categories?.name && (
              <span className="inline-block text-[10px] text-white bg-black/35 border border-white/25 rounded-full px-2 py-0.5 font-medium">
                {event.event_categories.name}
              </span>
            )}
            {event.academic_year && (
              <span className="text-[10px] text-white/80 font-medium">
                ปี {event.academic_year}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* ── Body ── */}
      <div className="p-4 flex-1 flex flex-col justify-between gap-3 bg-white">
        <div className="space-y-2.5">
          {/* คำอธิบายย่อ */}
          {event.description && (
            <p className="text-xs text-ink/70 line-clamp-2 leading-relaxed">
              {event.description}
            </p>
          )}

          {/* รายละเอียดสำคัญ */}
          <div className="space-y-1.5 text-xs text-ink/70">
            {organizerDept && (
              <div className="flex items-center gap-2 min-w-0">
                <Building2 className="w-3.5 h-3.5 shrink-0 text-indigo-500" aria-hidden />
                <span className="truncate">จัดโดย <strong className="font-medium text-ink/85">{organizerDept}</strong></span>
              </div>
            )}
            {event.location && (
              <div className="flex items-center gap-2 min-w-0">
                <MapPin className="w-3.5 h-3.5 shrink-0 text-coral" aria-hidden />
                <span className="truncate">{event.location}</span>
              </div>
            )}
            {timeRange && (
              <div className="flex items-center gap-2 min-w-0">
                <Timer className="w-3.5 h-3.5 shrink-0 text-violet-500" aria-hidden />
                <span className="truncate">เวลาจัด {timeRange}</span>
              </div>
            )}
            {openAt && (
              <div className="flex items-center gap-2 min-w-0">
                <Clock className="w-3.5 h-3.5 shrink-0 text-sun" aria-hidden />
                <span className="truncate">
                  รับสมัคร {fmtDate(openAt, { year: undefined })}
                  {closeAt ? ` – ${fmtDate(closeAt)}` : ''}
                </span>
              </div>
            )}
            {(totalRegistered != null || hasQuotaLabel) && (
              <div className="flex items-center gap-2 min-w-0">
                <Users className="w-3.5 h-3.5 shrink-0 text-leaf" aria-hidden />
                <span className="truncate">
                  {totalRegistered != null ? `ลงชื่อแล้ว ${totalRegistered.toLocaleString()} คน` : ''}
                  {totalRegistered != null && hasQuotaLabel ? ' · ' : ''}
                  {hasQuotaLabel
                    ? quotaLevel.max_per_dept != null
                      ? `รับสูงสุด ${quotaLevel.max_per_dept} คน/แผนก`
                      : `ขั้นต่ำ ${quotaLevel.min_per_dept} คน/แผนก`
                    : ''}
                </span>
              </div>
            )}
          </div>

          {/* แถบโควตาแผนกของคุณ */}
          {quotaPct != null && (
            <div className="pt-0.5">
              <div className="flex items-center justify-between text-[11px] mb-1">
                <span className="text-ink/55">โควตาแผนกของคุณ</span>
                <span className={`font-semibold ${quotaPct >= 100 ? 'text-coral' : 'text-cobalt'}`}>
                  {deptReg}/{maxQuota} คน
                </span>
              </div>
              <div className="h-1.5 bg-bg rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    quotaPct >= 100
                      ? 'bg-coral'
                      : 'bg-gradient-to-r from-sky-400 to-cobalt'
                  }`}
                  style={{ width: `${quotaPct}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* ── Footer ── */}
        <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-line/60">
          <div className="flex flex-wrap gap-1.5">
            {levels.map((l) => <LevelBadge key={l.id} level={l.level} />)}
            {(!runStatus || (runStatus === 'ongoing' && status === 'open')) && (
              <StatusBadge status={status} />
            )}
          </div>
          <span className="inline-flex items-center gap-0.5 text-xs font-bold text-cobalt opacity-80 group-hover:opacity-100 group-hover:translate-x-1 transition-all duration-200 shrink-0">
            ดูเพิ่มเติม <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}

/**
 * บนจอมือถือ: ถ้ามี 2 กิจกรรมขึ้นไป จะแสดงเป็นแถบปัดซ้าย–ขวา (Carousel) พร้อมจุดบอกตำแหน่ง
 * บนแท็บเล็ต/คอมพิวเตอร์ (sm ขึ้นไป) หรือมีแค่ 1 กิจกรรม: แสดงเป็นตาราง Grid ปกติ
 */
export function EventCardRail({ children, colsClass = 'sm:grid-cols-2 xl:grid-cols-3' }) {
  const items = Children.toArray(children).filter(Boolean);
  const railRef = useRef(null);
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    setActiveIdx((prev) => Math.max(0, Math.min(prev, Math.max(0, items.length - 1))));
  }, [items.length]);

  if (items.length <= 1) {
    return <div className={`grid ${colsClass} gap-5`}>{items}</div>;
  }

  const safeIdx = Math.min(activeIdx, items.length - 1);

  const handleScroll = () => {
    const el = railRef.current;
    if (!el) return;
    const firstCard = el.firstElementChild;
    const step = firstCard ? firstCard.clientWidth + 14 : el.clientWidth * 0.85;
    if (step > 0) {
      const idx = Math.round(el.scrollLeft / step);
      setActiveIdx(Math.max(0, Math.min(items.length - 1, idx)));
    }
  };

  const scrollToIndex = (idx) => {
    const el = railRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(items.length - 1, idx));
    const targetChild = el.children[clamped];
    if (targetChild) {
      el.scrollTo({ left: Math.max(0, targetChild.offsetLeft - 16), behavior: 'smooth' });
    }
  };

  return (
    <div>
      <div
        ref={railRef}
        onScroll={handleScroll}
        className={`relative -mx-4 px-4 pb-2 flex gap-3.5 overflow-x-auto overscroll-x-contain [-webkit-overflow-scrolling:touch] snap-x snap-mandatory no-scrollbar sm:mx-0 sm:px-0 sm:pb-0 sm:grid ${colsClass} sm:gap-5 sm:overflow-visible`}
      >
        {items.map((child, idx) => (
          <div
            key={child.key ?? idx}
            className="w-[82vw] max-w-[320px] shrink-0 snap-center sm:w-auto sm:max-w-none sm:shrink flex [&>*]:w-full"
          >
            {child}
          </div>
        ))}
      </div>

      {/* แถบปัดและจุดบอกตำแหน่งบนมือถือ */}
      <div className="sm:hidden flex items-center justify-between gap-2 pt-2 px-1">
        <div className="flex items-center gap-1.5">
          {items.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => scrollToIndex(idx)}
              aria-label={`ดูกิจกรรมที่ ${idx + 1}`}
              className={`h-2 rounded-full transition-all duration-300 ${
                idx === safeIdx ? 'w-6 bg-cobalt' : 'w-2 bg-ink/20'
              }`}
            />
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-medium text-ink/50 mr-1">
            {safeIdx + 1} / {items.length}
          </span>
          <button
            type="button"
            onClick={() => scrollToIndex(safeIdx - 1)}
            disabled={safeIdx <= 0}
            aria-label="ก่อนหน้า"
            className="w-7 h-7 rounded-lg bg-white border border-line flex items-center justify-center text-ink/70 disabled:opacity-35 btn-press"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollToIndex(safeIdx + 1)}
            disabled={safeIdx >= items.length - 1}
            aria-label="ถัดไป"
            className="w-7 h-7 rounded-lg bg-white border border-line flex items-center justify-center text-ink/70 disabled:opacity-35 btn-press"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
