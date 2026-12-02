import { Loader2, Inbox, AlertTriangle } from 'lucide-react';
import Button from './Button.jsx';
import Crest from '../Crest.jsx';

export function AppSplashScreen({ text = 'กำลังเข้าสู่ระบบ...' }) {
  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center p-6 relative overflow-hidden animate-fade-in"
      role="status"
      aria-live="polite"
    >
      {/* แสงพื้นหลังนุ่มๆ */}
      <div className="absolute -top-24 -left-20 w-80 h-80 rounded-full bg-sky-400/20 blur-3xl animate-float pointer-events-none" aria-hidden />
      <div className="absolute -bottom-24 -right-20 w-80 h-80 rounded-full bg-fuchsia-400/20 blur-3xl animate-float-slow pointer-events-none" aria-hidden />

      <div className="relative flex flex-col items-center text-center animate-scale-in">
        {/* ตราสัญลักษณ์พร้อมวงแหวนหมุน */}
        <div className="relative flex items-center justify-center mb-5">
          <span className="absolute w-24 h-24 rounded-3xl bg-cobalt/15 blur-xl animate-pulse" aria-hidden />
          <span
            className="absolute -inset-2 rounded-[1.75rem] border-2 border-transparent border-t-cobalt border-r-indigo-500 animate-spin"
            style={{ animationDuration: '1.4s' }}
            aria-hidden
          />
          <div className="relative w-20 h-20 rounded-3xl bg-white border border-line/80 shadow-xl shadow-cobalt/15 flex items-center justify-center p-3">
            <Crest className="w-full h-full" />
          </div>
        </div>

        <h1 className="font-display font-bold text-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-fuchsia-600 bg-clip-text text-transparent">
          Puatc Ground
        </h1>
        <p className="text-xs text-ink/55 mt-1">{text}</p>

        {/* แถบโหลดวิ่งนุ่มๆ */}
        <div className="w-44 h-1.5 rounded-full bg-cobalt/12 overflow-hidden mt-4">
          <div className="w-1/2 h-full rounded-full bg-gradient-to-r from-sky-400 via-cobalt to-fuchsia-500 animate-progress-slide" />
        </div>
      </div>
    </div>
  );
}

export function LoadingState({ text = 'กำลังโหลด...' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3.5 py-16 text-ink/60 animate-fade-in" role="status">
      <div className="relative flex items-center justify-center">
        <span className="absolute w-11 h-11 rounded-full bg-cobalt/15 animate-ping" aria-hidden />
        <span className="relative w-11 h-11 rounded-2xl bg-cobalt/10 flex items-center justify-center">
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
