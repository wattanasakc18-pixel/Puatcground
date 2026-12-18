import { useEffect, useId, useState } from 'react';
import { Loader2, Inbox, AlertTriangle } from 'lucide-react';
import Button from './Button.jsx';
import Crest from '../Crest.jsx';

function SplashEmblem({ text, compact = false }) {
  const gradId = useId();
  return (
    <div className="relative flex flex-col items-center text-center select-none">
      {/* ตราวิทยาลัย + วงแหวนแสงไล่เฉดโคจรรอบวงกลมสมูท */}
      <div className={`relative flex items-center justify-center ${compact ? 'mb-4' : 'mb-6'}`}>
        {/* รัศมีแสงนุ่ม ๆ หายใจเบา ๆ */}
        <span
          aria-hidden
          className="absolute -inset-5 rounded-full animate-splash-breath pointer-events-none"
          style={{
            background:
              'radial-gradient(circle, rgba(59, 130, 246, 0.24) 0%, rgba(129, 140, 248, 0.14) 48%, rgba(217, 70, 239, 0) 74%)',
          }}
        />

        {/* วงแหวน SVG ไล่สี Sky -> Cobalt -> Indigo -> Fuchsia หมุนโคจรรอบตรา */}
        <svg
          className="absolute -inset-2.5 w-[calc(100%+20px)] h-[calc(100%+20px)] animate-splash-orbit pointer-events-none"
          viewBox="0 0 120 120"
          fill="none"
          aria-hidden
        >
          <defs>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0" />
              <stop offset="35%" stopColor="#2563eb" stopOpacity="0.95" />
              <stop offset="72%" stopColor="#6366f1" stopOpacity="1" />
              <stop offset="100%" stopColor="#d946ef" stopOpacity="0.95" />
            </linearGradient>
          </defs>
          <circle
            cx="60"
            cy="60"
            r="54"
            stroke="rgba(37, 99, 235, 0.12)"
            strokeWidth="2.5"
          />
          <circle
            cx="60"
            cy="60"
            r="54"
            stroke={`url(#${gradId})`}
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeDasharray="112 228"
          />
        </svg>

        {/* เหรียญกระจกกลมครอบตราวิทยาลัย */}
        <div className="relative w-22 h-22 sm:w-24 sm:h-24 rounded-full bg-white/95 border border-white shadow-[0_18px_42px_-12px_rgba(37,99,235,0.28),inset_0_2px_2px_rgba(255,255,255,1)] flex items-center justify-center p-3.5 animate-splash-crest">
          <Crest className="w-full h-full" />
        </div>
      </div>

      {/* ชื่อเว็บสไลด์ขึ้นจากกรอบมาสก์แบบ Kinetic Reveal */}
      <div className="overflow-hidden py-0.5">
        <h1
          className="font-display font-bold text-2xl sm:text-[28px] tracking-tight bg-gradient-to-r from-blue-600 via-indigo-600 to-fuchsia-600 bg-clip-text text-transparent animate-splash-text"
          style={{ animationDelay: '100ms' }}
        >
          Puatc Ground
        </h1>
      </div>

      <div className="overflow-hidden mt-1">
        <p
          className="text-xs sm:text-sm font-medium text-ink/60 animate-splash-text"
          style={{ animationDelay: '200ms' }}
        >
          {text}
        </p>
      </div>

      {/* แถบโหลด Aurora ลื่นไหล */}
      <div
        className="w-44 sm:w-48 h-1.5 rounded-full bg-cobalt/12 overflow-hidden mt-5 animate-fade-in"
        style={{ animationDelay: '240ms' }}
      >
        <div className="w-1/2 h-full rounded-full bg-gradient-to-r from-sky-400 via-indigo-500 to-fuchsia-500 animate-progress-slide" />
      </div>
    </div>
  );
}

/**
 * แอนิเมชันโหลดเปิดเว็บครั้งแรก (แสดงทันทีตอนเข้าเว็บและค่อย ๆ ยกม่านเปิดหน้าเว็บอย่างนุ่มนวล)
 */
export function BootSplash({ ready = false }) {
  const [minElapsed, setMinElapsed] = useState(false);
  const [phase, setPhase] = useState('visible'); // 'visible' | 'exiting' | 'gone'

  useEffect(() => {
    const reduced = typeof window !== 'undefined'
      && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const minMs = reduced ? 120 : 880;
    const tMin = setTimeout(() => setMinElapsed(true), minMs);
    // Safety cap: กันหน้าค้างกรณีเน็ตหลุดนานเกิน 4 วินาที
    const tCap = setTimeout(() => setPhase((p) => (p === 'visible' ? 'exiting' : p)), 4200);
    return () => {
      clearTimeout(tMin);
      clearTimeout(tCap);
    };
  }, []);

  useEffect(() => {
    if (ready && minElapsed && phase === 'visible') {
      setPhase('exiting');
    }
  }, [ready, minElapsed, phase]);

  useEffect(() => {
    if (phase !== 'exiting') return undefined;
    const tGone = setTimeout(() => setPhase('gone'), 520);
    return () => clearTimeout(tGone);
  }, [phase]);

  if (phase === 'gone') return null;

  const isExiting = phase === 'exiting';

  return (
    <div
      className={`fixed inset-0 z-[110] flex flex-col items-center justify-center p-6 overflow-hidden bg-bg transition-[opacity,transform,translate,scale] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        isExiting ? 'opacity-0 scale-[1.03] pointer-events-none' : 'opacity-100 scale-100'
      }`}
      role="status"
      aria-live="polite"
      aria-label="กำลังเปิดเว็บไซต์ Puatc Ground"
    >
      {/* แถบสีไล่ระดับด้านบนสุดรับกับ Navbar */}
      <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-sky-400 via-indigo-500 to-fuchsia-500" aria-hidden />

      {/* ฉากหลัง Aurora นุ่มนวลโทนเดียวกับเว็บ */}
      <div
        className="absolute inset-0 pointer-events-none"
        aria-hidden
        style={{
          backgroundImage:
            'radial-gradient(at 18% 18%, rgba(56, 189, 248, 0.22) 0px, transparent 50%), radial-gradient(at 84% 16%, rgba(168, 85, 247, 0.20) 0px, transparent 48%), radial-gradient(at 80% 85%, rgba(99, 102, 241, 0.16) 0px, transparent 50%), radial-gradient(at 15% 84%, rgba(16, 185, 129, 0.12) 0px, transparent 48%)',
        }}
      />

      <div
        className={`relative z-10 transition-[opacity,transform,translate,scale] duration-[400ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isExiting ? 'opacity-0 -translate-y-4 scale-95' : 'opacity-100 translate-y-0 scale-100'
        }`}
      >
        <SplashEmblem text="วิทยาลัยเทคนิคปัว · กำลังเตรียมหน้าเว็บไซต์" />
      </div>
    </div>
  );
}

export function AppSplashScreen({ text = 'กำลังเข้าสู่ระบบ...' }) {
  return (
    <div
      className="min-h-dvh flex flex-col items-center justify-center p-6 relative overflow-hidden bg-bg animate-fade-in"
      role="status"
      aria-live="polite"
    >
      <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-sky-400 via-indigo-500 to-fuchsia-500" aria-hidden />
      <div
        className="absolute inset-0 pointer-events-none"
        aria-hidden
        style={{
          backgroundImage:
            'radial-gradient(at 18% 18%, rgba(56, 189, 248, 0.20) 0px, transparent 50%), radial-gradient(at 84% 16%, rgba(168, 85, 247, 0.18) 0px, transparent 48%), radial-gradient(at 80% 85%, rgba(99, 102, 241, 0.14) 0px, transparent 50%)',
        }}
      />
      <div className="relative z-10">
        <SplashEmblem text={text} compact />
      </div>
    </div>
  );
}

export function LoadingState({ text = 'กำลังโหลด...' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3.5 py-16 text-ink/60 animate-fade-in" role="status">
      <div className="relative flex items-center justify-center">
        <span className="relative w-12 h-12 rounded-2xl bg-white border border-indigo-100 shadow-sm flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-cobalt" aria-hidden />
        </span>
      </div>
      <p className="text-sm font-medium">{text}</p>
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, hint, action }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6 bg-white/90 border border-line/80 rounded-2xl shadow-2xs animate-fade-up">
      <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-cobalt/10 to-indigo-500/10 border border-cobalt/10 flex items-center justify-center">
        <Icon className="w-7 h-7 text-cobalt/60" aria-hidden />
      </div>
      <p className="font-semibold text-ink mt-3.5">{title}</p>
      {hint && <p className="text-ink/60 text-sm mt-1.5 max-w-sm leading-relaxed">{hint}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ message = 'เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง', onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6 bg-coral/5 border border-coral/20 rounded-2xl animate-scale-in" role="alert">
      <div className="w-14 h-14 rounded-2xl bg-coral/15 flex items-center justify-center">
        <AlertTriangle className="w-7 h-7 text-coral" aria-hidden />
      </div>
      <p className="font-semibold mt-3.5 text-ink">โหลดข้อมูลไม่สำเร็จ</p>
      <p className="text-ink/60 text-sm mt-1.5 max-w-sm">{message}</p>
      {onRetry && <Button variant="secondary" onClick={onRetry} className="mt-4">ลองใหม่</Button>}
    </div>
  );
}
