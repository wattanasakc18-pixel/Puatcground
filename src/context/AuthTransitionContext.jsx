import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check } from 'lucide-react';
import { useAuth } from './AuthContext.jsx';

const AuthTransitionContext = createContext(null);

const CIRCLE_SIZE = 60;

export function AuthTransitionProvider({ children }) {
  const { loading: authLoading } = useAuth();
  // phase: 'init' -> 'pop' -> 'expand' -> 'fade'
  const [state, setState] = useState(null);
  const timersRef = useRef([]);
  const rafRef = useRef([]);
  const waitingForAuthRef = useRef(false);

  const clearAll = () => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
    rafRef.current.forEach(cancelAnimationFrame);
    rafRef.current = [];
  };

  useEffect(() => () => clearAll(), []);

  // เมื่อวงกลมขยายเต็มจอและ auth โหลดโปรไฟล์เสร็จแล้ว ค่อย fade ออกเข้าหน้า Home
  useEffect(() => {
    if (waitingForAuthRef.current && !authLoading && state?.phase === 'expand') {
      waitingForAuthRef.current = false;
      const tFade = setTimeout(() => {
        setState((prev) => (prev ? { ...prev, phase: 'fade' } : null));
        const tDone = setTimeout(() => setState(null), 700);
        timersRef.current.push(tDone);
      }, 260);
      timersRef.current.push(tFade);
    }
  }, [authLoading, state?.phase]);

  const triggerAuthTransition = useCallback((el, onNavigate) => {
    clearAll();
    waitingForAuthRef.current = false;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let rect = { left: vw / 2 - 140, top: vh / 2 - 24, width: 280, height: 48 };

    if (el && typeof el.getBoundingClientRect === 'function') {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        rect = { left: r.left, top: r.top, width: r.width, height: r.height };
      }
    }

    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const maxRadius = Math.hypot(Math.max(x, vw - x), Math.max(y, vh - y)) * 1.1;
    const scale = Math.max(1, (maxRadius * 2) / CIRCLE_SIZE);

    // Phase 0: เริ่มจากตำแหน่งและขนาดจริงของปุ่มที่กด
    setState({ phase: 'init', rect, x, y, scale });

    // Phase 1 (เฟรมถัดไป): ปุ่มหดเป็นวงกลมและเด้งขึ้นตรงจุดที่ปุ่มอยู่
    const r1 = requestAnimationFrame(() => {
      const r2 = requestAnimationFrame(() => {
        setState((prev) => (prev ? { ...prev, phase: 'pop' } : null));
      });
      rafRef.current.push(r2);
    });
    rafRef.current.push(r1);

    // Phase 2: วงกลมขยายออกเต็มหน้าจอจากจุดที่ปุ่มอยู่
    const tExpand = setTimeout(() => {
      setState((prev) => (prev ? { ...prev, phase: 'expand' } : null));
    }, 480);

    // สลับเส้นทางไปหน้า Home ระหว่างที่วงกลมบังเต็มจอแล้ว
    const tNav = setTimeout(() => {
      onNavigate?.();
      waitingForAuthRef.current = true;
    }, 1300);

    // Fallback กรณี authLoading เป็น false อยู่แล้วตอนที่ tNav รัน
    const tFadeCheck = setTimeout(() => {
      if (waitingForAuthRef.current) {
        waitingForAuthRef.current = false;
        setState((prev) => (prev ? { ...prev, phase: 'fade' } : null));
        const tDone = setTimeout(() => setState(null), 700);
        timersRef.current.push(tDone);
      }
    }, 1600);

    timersRef.current.push(tExpand, tNav, tFadeCheck);
  }, []);

  const isTransitioning = Boolean(state);

  const circleStyle = (() => {
    if (!state) return {};
    if (state.phase === 'init') {
      return {
        left: `${state.rect.left}px`,
        top: `${state.rect.top}px`,
        width: `${state.rect.width}px`,
        height: `${state.rect.height}px`,
        borderRadius: '12px',
        transform: 'scale(1)',
        transition: 'none',
      };
    }
    if (state.phase === 'pop') {
      return {
        left: `${state.x - CIRCLE_SIZE / 2}px`,
        top: `${state.y - CIRCLE_SIZE / 2}px`,
        width: `${CIRCLE_SIZE}px`,
        height: `${CIRCLE_SIZE}px`,
        borderRadius: '9999px',
        transform: 'scale(1.18)',
        transition: 'left 450ms cubic-bezier(0.34, 1.56, 0.64, 1), top 450ms cubic-bezier(0.34, 1.56, 0.64, 1), width 450ms cubic-bezier(0.34, 1.56, 0.64, 1), height 450ms cubic-bezier(0.34, 1.56, 0.64, 1), border-radius 360ms ease, transform 450ms cubic-bezier(0.34, 1.56, 0.64, 1)',
      };
    }
    return {
      left: `${state.x - CIRCLE_SIZE / 2}px`,
      top: `${state.y - CIRCLE_SIZE / 2}px`,
      width: `${CIRCLE_SIZE}px`,
      height: `${CIRCLE_SIZE}px`,
      borderRadius: '9999px',
      transform: `scale(${state.scale})`,
      transition: 'transform 950ms cubic-bezier(0.22, 1, 0.36, 1)',
    };
  })();

  return (
    <AuthTransitionContext.Provider value={{ triggerAuthTransition, isTransitioning }}>
      {children}
      {state && createPortal(
        <div
          aria-hidden
          className={`fixed inset-0 z-[120] pointer-events-none overflow-hidden transition-opacity duration-700 ease-out ${
            state.phase === 'fade' ? 'opacity-0' : 'opacity-100'
          }`}
        >
          {/* ปุ่มที่เด้งเป็นวงกลมแล้วขยายออกจากตำแหน่งเดิมจนเต็มจอ */}
          <div
            className="absolute bg-gradient-to-br from-blue-600 via-indigo-600 to-fuchsia-600 shadow-2xl shadow-indigo-600/40 will-change-transform"
            style={circleStyle}
          />

          {/* ไอคอนติ๊กถูกสีขาวกลางวงกลมตอนเด้งขึ้น */}
          <div
            className={`absolute flex items-center justify-center text-white transition-all duration-200 ${
              state.phase === 'pop' ? 'opacity-100 scale-100' : 'opacity-0 scale-50'
            }`}
            style={{
              width: `${CIRCLE_SIZE}px`,
              height: `${CIRCLE_SIZE}px`,
              left: `${state.x - CIRCLE_SIZE / 2}px`,
              top: `${state.y - CIRCLE_SIZE / 2}px`,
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
