import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

// จัดการลำดับซ้อนของ Modal และล็อกการเลื่อนพื้นหลังแบบนับจำนวน ป้องกันกรณีซ้อนหลาย Modal แล้ว scroll ค้าง
const modalStack = [];
let savedBodyOverflow = '';

export default function Modal({ open, onClose, title, children, wide = false }) {
  const modalId = useId();
  const [rendered, setRendered] = useState(open);
  const [visible, setVisible] = useState(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (open) {
      setRendered(true);
      let r2 = 0;
      const r1 = requestAnimationFrame(() => {
        r2 = requestAnimationFrame(() => setVisible(true));
      });
      return () => {
        cancelAnimationFrame(r1);
        cancelAnimationFrame(r2);
      };
    }
    setVisible(false);
    const t = setTimeout(() => setRendered(false), 240);
    return () => clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;

    if (modalStack.length === 0) {
      savedBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    modalStack.push(modalId);

    const onKey = (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      // ปิดเฉพาะ Modal ที่อยู่บนสุดเท่านั้น
      if (modalStack[modalStack.length - 1] !== modalId) return;
      onCloseRef.current?.();
    };
    document.addEventListener('keydown', onKey);

    return () => {
      document.removeEventListener('keydown', onKey);
      const idx = modalStack.lastIndexOf(modalId);
      if (idx !== -1) modalStack.splice(idx, 1);
      if (modalStack.length === 0) {
        document.body.style.overflow = savedBodyOverflow;
      }
    };
  }, [open, modalId]);

  if (!rendered) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
      <div
        className={`fixed inset-0 bg-ink/45 backdrop-blur-sm transition-opacity duration-[220ms] ease-out ${
          visible ? 'opacity-100' : 'opacity-0'
        }`}
        onClick={onClose}
        aria-hidden
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative bg-white w-full ${wide ? 'sm:max-w-3xl' : 'sm:max-w-md'} max-h-[90dvh] flex flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl pb-2 border border-line/80 shadow-2xl will-change-transform transition-[transform,opacity] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          visible
            ? 'opacity-100 translate-y-0 sm:scale-100'
            : 'opacity-0 translate-y-8 sm:translate-y-3 sm:scale-95'
        }`}
      >
        <div className="shrink-0 flex items-center justify-between gap-3 px-5 pt-4 sm:px-6 sm:pt-5 pb-3 border-b border-line/60">
          <h2 className="text-lg font-bold text-ink leading-snug min-w-0">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิด"
            className="p-2 -mr-1 rounded-xl text-ink/60 hover:text-ink hover:bg-bg btn-press shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 sm:px-6 pt-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-4">
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
}
