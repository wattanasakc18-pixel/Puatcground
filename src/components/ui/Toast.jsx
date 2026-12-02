import { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const push = useCallback((message, type = 'success') => {
    const id = crypto.randomUUID();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4000);
  }, []);

  return (
    <ToastContext.Provider value={push}>
      {children}
      <div
        className="fixed bottom-20 left-1/2 -translate-x-1/2 sm:bottom-6 sm:right-6 sm:left-auto sm:translate-x-0 z-[60] flex flex-col items-center sm:items-end gap-2 max-w-[calc(100vw-2rem)] sm:max-w-md pointer-events-none"
        role="status"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto inline-flex w-fit max-w-full items-center gap-2.5 rounded-2xl px-4 py-2.5 text-white shadow-xl backdrop-blur-md border animate-toast-in ${
              t.type === 'error'
                ? 'bg-coral/95 border-rose-400/30 shadow-coral/25'
                : 'bg-ink/95 border-white/10 shadow-ink/20'
            }`}
          >
            <span
              className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                t.type === 'error' ? 'bg-white/20' : 'bg-leaf/25 text-emerald-400'
              }`}
            >
              {t.type === 'error'
                ? <AlertCircle className="w-4 h-4" />
                : <CheckCircle2 className="w-4 h-4" />}
            </span>
            <p className="text-sm font-medium leading-snug">{t.message}</p>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
