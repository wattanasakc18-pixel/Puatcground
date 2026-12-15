import { Link } from 'react-router-dom';
import { ArrowLeft, CalendarDays } from 'lucide-react';
import { todayStr, startOfWeek, weekDays, WEEKDAY_LABELS } from '../../lib/format.js';
import Crest from '../Crest.jsx';

export default function AuthPanel({ note, animate = true }) {
  const today = todayStr();
  const days = weekDays(startOfWeek(today));

  return (
    <aside className="relative overflow-hidden bg-gradient-to-br from-blue-600 via-indigo-700 to-violet-800 animate-gradient text-white flex flex-col justify-between gap-10 p-7 sm:p-10 lg:p-12 lg:min-h-screen">
      {/* ภาพมุมสูงวิทยาลัยเทคนิคปัวซ้อนเป็น overlay บนพื้นหลังสีม่วง-น้ำเงิน */}
      <img
        src="/college-aerial.jpg"
        alt=""
        aria-hidden
        decoding="async"
        className="absolute inset-0 w-full h-full object-cover object-center opacity-28 mix-blend-luminosity scale-[1.02] pointer-events-none select-none"
      />
      <div
        className="absolute inset-0 bg-gradient-to-br from-blue-700/55 via-indigo-800/40 to-violet-950/70 pointer-events-none"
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

      <div className={`relative flex items-center justify-between gap-3 flex-wrap ${animate ? 'animate-fade-up' : ''}`}>
        <div className="flex items-center gap-3">
          <div className="p-1.5 rounded-xl bg-white/95 shadow-md">
            <Crest className="w-8 h-8 shrink-0" />
          </div>
          <span className="text-sm font-medium text-white/85">ระบบตัวแทนกิจกรรมของวิทยาลัยเทคนิคปัว</span>
        </div>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/25 px-3 py-1.5 rounded-xl whitespace-nowrap transition-all btn-press"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden />
          <CalendarDays className="w-3.5 h-3.5" aria-hidden />
          <span>ดูปฏิทินกิจกรรม</span>
        </Link>
      </div>

      <div className={`relative ${animate ? 'animate-fade-up stagger-2' : ''}`}>
        <h1 className="font-bold tracking-tight text-4xl sm:text-5xl lg:text-6xl text-white drop-shadow-sm">
          Puatc Ground
        </h1>
        <p className="mt-4 text-sky-100/90 text-sm sm:text-[15px] leading-relaxed">
          ลงชื่อตัวแทนกิจกรรมและดูปฏิทินของวิทยาลัยเทคนิคปัวในที่เดียว ง่าย ครบ จบในคลิกเดียว
        </p>
      </div>

      <div className={`relative ${animate ? 'animate-fade-up stagger-4' : ''}`}>
        <div className="flex items-end justify-between gap-3 mb-3">
          <span className="text-sm font-semibold text-white">ปฏิทินสัปดาห์นี้</span>
          {note && <span className="text-xs text-white/70 text-right">{note}</span>}
        </div>
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
          {days.map((d, i) => {
            const isToday = d === today;
            const weekend = i === 0 || i === 6;
            return (
              <div
                key={d}
                className={`rounded-xl border min-h-16 sm:min-h-20 p-1.5 sm:p-2 flex flex-col items-center justify-center gap-1 transition-transform duration-200 hover:-translate-y-0.5 ${
                  isToday
                    ? 'bg-white border-white text-cobalt shadow-lg shadow-black/15'
                    : 'bg-white/12 backdrop-blur-sm border-white/20 text-white'
                }`}
              >
                <span className={`text-[11px] font-medium ${isToday ? 'text-cobalt/70' : weekend ? 'text-white/50' : 'text-white/75'}`}>
                  {WEEKDAY_LABELS[i]}
                </span>
                <span className={`font-bold text-lg sm:text-xl leading-none ${isToday ? 'text-cobalt' : weekend ? 'text-white/75' : 'text-white'}`}>
                  {Number(d.slice(8, 10))}
                </span>
                {isToday && <span className="text-[10px] font-semibold leading-none text-cobalt">วันนี้</span>}
              </div>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
