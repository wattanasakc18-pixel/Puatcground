import { STATUS_META } from '../lib/eventStatus.js';

const PILL = 'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold';

export function StatusBadge({ status }) {
  const meta = STATUS_META[status];
  if (!meta) return null;
  return (
    <span className={`${PILL} ${meta.className}`}>
      {status === 'open' && (
        <span className="w-1.5 h-1.5 rounded-full bg-cobalt animate-pulse" aria-hidden />
      )}
      {meta.label}
    </span>
  );
}

export function LevelBadge({ level }) {
  const className = level === 'รวม'
    ? 'bg-ink/5 text-ink/70 border border-line'
    : level === 'ปวช.'
      ? 'bg-sun/10 text-sun border border-sun/25'
      : 'bg-cobalt/10 text-cobalt border border-cobalt/25';
  return <span className={`${PILL} ${className}`}>{level}</span>;
}

export function RegisteredBadge({ children = 'ลงชื่อแล้ว' }) {
  return (
    <span className={`${PILL} bg-leaf text-white shadow-xs`}>
      <span className="w-1.5 h-1.5 rounded-full bg-white" aria-hidden />
      {children}
    </span>
  );
}

export function ApprovalBadge({ status }) {
  const approved = status === 'approved';
  return (
    <span className={`${PILL} ${approved ? 'bg-leaf/10 text-leaf border border-leaf/20' : 'bg-sun/10 text-sun border border-sun/20'}`}>
      {approved ? 'อนุมัติแล้ว' : 'รออนุมัติ'}
    </span>
  );
}
