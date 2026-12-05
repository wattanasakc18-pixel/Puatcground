import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { safeUUID } from '../../lib/safeBrowser.js';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const autoTimersRef = useRef(new Map());
  const exitTimersRef = useRef(new Map());

  useEffect(() => () => {
    autoTimersRef.current.forEach(clearTimeout);
    autoTimersRef.current.clear();
    exitTimersRef.current.forEach(clearTimeout);
    exitTimersRef.current.clear();
  }, []);

  const dismiss = useCallback((id) => {
    const autoTimer = autoTimersRef.current.get(id);
    if (autoTimer) {
      clearTimeout(autoTimer);
      autoTimersRef.current.delete(id);
    }
    if (exitTimersRef.current.has(id)) return;

    setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    const exitTimer = setTimeout(() => {
      exitTimersRef.current.delete(id);
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 260);
    exitTimersRef.current.set(id, exitTimer);
  }, []);

  const push = useCallback((message, type = 'success') => {
    const id = safeUUID();
    setToasts((prev) => [...prev, { id, message, type, leaving: false }]);
    const autoTimer = setTimeout(() => {
      autoTimersRef.current.delete(id);
      dismiss(id);
    }, 3300);
    autoTimersRef.current.set(id, autoTimer);
  }, [dismiss]);

  return (
    <ToastContext.Provider value={push}>
      {children}
      {toasts.length > 0 && createPortal(
        <div
          className="fixed top-[calc(1rem+env(safe-area-inset-top))] inset-x-4 flex flex-col items-center md:top-auto md:inset-x-auto md:bottom-6 md:right-6 md:items-end z-[80] gap-2.5 md:max-w-md pointer-events-none"
          role="status"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              onClick={() => dismiss(t.id)}
              className={`pointer-events-auto cursor-pointer inline-flex w-fit max-w-[calc(100vw-2rem)] md:max-w-md items-center gap-2.5 rounded-2xl px-4 py-2.5 text-white shadow-2xl backdrop-blur-md border ${
                t.leaving ? 'animate-toast-out' : 'animate-toast-in'
              } ${
                t.type === 'error'
                  ? 'bg-coral/95 border-rose-300/35 shadow-coral/30'
                  : 'bg-ink/95 border-white/15 shadow-slate-950/25'
              }`}
            >
              <span
                className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                  t.type === 'error' ? 'bg-white/20 text-white' : 'bg-leaf/25 text-emerald-400'
                }`}
              >
                {t.type === 'error'
                  ? <AlertCircle className="w-4 h-4" />
                  : <CheckCircle2 className="w-4 h-4" />}
              </span>
              <p className="text-sm font-medium leading-snug">{t.message}</p>
            </div>
          ))}
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
