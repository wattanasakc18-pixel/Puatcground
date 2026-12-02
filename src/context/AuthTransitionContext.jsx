import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check } from 'lucide-react';
import { useAuth } from './AuthContext.jsx';

const AuthTransitionContext = createContext(null);

const BASE_SIZE = 56;

export function AuthTransitionProvider({ children }) {
  const { loading: authLoading } = useAuth();
  const [state, setState] = useState(null); // { phase: 'pop' | 'expand' | 'fade', x, y, scale }
  const timersRef = useRef([]);
  const waitingForAuthRef = useRef(false);

  const clearTimers = () => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  };

  useEffect(() => () => clearTimers(), []);

  // เมื่อขยายเต็มจอและ auth โหลดโปรไฟล์เสร็จแล้ว ค่อย fade ออกเข้าหน้า Home
  useEffect(() => {
    if (waitingForAuthRef.current && !authLoading && state?.phase === 'expand') {
      waitingForAuthRef.current = false;
      const tFade = setTimeout(() => {
        setState((prev) => (prev ? { ...prev, phase: 'fade' } : null));
        const tDone = setTimeout(() => setState(null), 440);
        timersRef.current.push(tDone);
      }, 120);
      timersRef.current.push(tFade);
    }
  }, [authLoading, state?.phase]);

  const triggerAuthTransition = useCallback((el, onNavigate) => {
    clearTimers();
    waitingForAuthRef.current = false;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let x = vw / 2;
    let y = vh / 2;

    if (el && typeof el.getBoundingClientRect === 'function') {
      const rect = el.getBoundingClientRect();
      x = rect.left + rect.width / 2;
      y = rect.top + rect.height / 2;
    }

    const maxRadius = Math.hypot(Math.max(x, vw - x), Math.max(y, vh - y)) * 1.08;
    const scale = Math.max(1, (maxRadius * 2) / BASE_SIZE);

    // Phase 1: ปุ่มเด้งขึ้นเป็นวงกลม
    setState({ phase: 'pop', x, y, scale });

    // Phase 2: ขยายออกเป็นวงกลมเต็มจอ
    const tExpand = setTimeout(() => {
      setState((prev) => (prev ? { ...prev, phase: 'expand' } : null));
    }, 220);

    // นำทางไปหน้า Home ระหว่างที่วงกลมบังเต็มจอแล้ว
    const tNav = setTimeout(() => {
      onNavigate?.();
      waitingForAuthRef.current = true;
    }, 640);

    // Fallback กรณี authLoading เป็น false อยู่แล้วตอนที่ tNav รัน
    const tFadeCheck = setTimeout(() => {
      if (waitingForAuthRef.current) {
        waitingForAuthRef.current = false;
        setState((prev) => (prev ? { ...prev, phase: 'fade' } : null));
        const tDone = setTimeout(() => setState(null), 440);
        timersRef.current.push(tDone);
      }
    }, 820);

    timersRef.current.push(tExpand, tNav, tFadeCheck);
  }, []);

  const isTransitioning = Boolean(state);

  return (
    <AuthTransitionContext.Provider value={{ triggerAuthTransition, isTransitioning }}>
      {children}
      {state && createPortal(
        <div
          aria-hidden
          className={`fixed inset-0 z-[120] pointer-events-none overflow-hidden transition-opacity duration-400 ease-out ${
            state.phase === 'fade' ? 'opacity-0' : 'opacity-100'
          }`}
        >
          {/* วงกลมที่เด้งขึ้นจากปุ่มแล้วขยายเต็มจอ */}
          <div
            className={`absolute rounded-full bg-gradient-to-br from-blue-600 via-indigo-600 to-fuchsia-600 shadow-2xl shadow-indigo-600/40 will-change-transform ${
              state.phase === 'pop' ? 'animate-auth-pop' : ''
            }`}
            style={{
              width: `${BASE_SIZE}px`,
              height: `${BASE_SIZE}px`,
              left: `${state.x - BASE_SIZE / 2}px`,
              top: `${state.y - BASE_SIZE / 2}px`,
              transform: state.phase === 'pop' ? 'scale(1)' : `scale(${state.scale})`,
              transition: state.phase === 'pop'
                ? 'none'
                : 'transform 520ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          />

          {/* ไอคอนติ๊กถูกสีขาวตอนปุ่มเด้งขึ้น */}
          <div
            className={`absolute flex items-center justify-center text-white transition-all duration-300 ${
              state.phase === 'pop' ? 'opacity-100 scale-100' : 'opacity-0 scale-150'
            }`}
            style={{
              width: `${BASE_SIZE}px`,
              height: `${BASE_SIZE}px`,
              left: `${state.x - BASE_SIZE / 2}px`,
              top: `${state.y - BASE_SIZE / 2}px`,
            }}
          >
            <Check className="w-7 h-7 stroke-[2.75]" />
          </div>

          {/* โลโก้กลางจอจางๆ ระหว่างวงกลมขยายเต็มจอ */}
          <div
            className={`absolute inset-0 flex flex-col items-center justify-center transition-all duration-300 ${
              state.phase === 'expand' ? 'opacity-100 scale-100 delay-150' : 'opacity-0 scale-95'
            }`}
          >
            <div className="w-16 h-16 rounded-2xl bg-white/18 backdrop-blur-md border border-white/30 p-2 shadow-xl flex items-center justify-center">
              <img src="/logo.png" alt="" className="w-full h-full object-contain drop-shadow-sm" />
            </div>
            <p className="mt-3 text-white font-bold text-lg tracking-wide drop-shadow-xs">Puatc Ground</p>
          </div>
        </div>,
        document.body,
      )}
    </AuthTransitionContext.Provider>
  );
}

export function useAuthTransition() {
  const ctx = useContext(AuthTransitionContext);
  if (!ctx) {
    return {
      triggerAuthTransition: (_el, cb) => cb?.(),
      isTransitioning: false,
    };
  }
  return ctx;
}
