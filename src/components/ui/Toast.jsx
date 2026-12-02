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
      <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] space-y-2 w-[calc(100%-2rem)] max-w-sm pointer-events-none" role="status">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-center gap-3 rounded-2xl px-4 py-3 text-white shadow-xl backdrop-blur-md border animate-toast-in ${
              t.type === 'error'
                ? 'bg-coral/95 border-rose-400/30 shadow-coral/25'
                : 'bg-ink/95 border-white/10 shadow-ink/20'
            }`}
          >
            <span className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${
              t.type === 'error' ? 'bg-white/20' : 'bg-leaf/25 text-emerald-400'
            }`}>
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
