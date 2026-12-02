import { Loader2, Inbox, AlertTriangle } from 'lucide-react';
import Button from './Button.jsx';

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
