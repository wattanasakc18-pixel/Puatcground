import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from './AuthContext.jsx';

const AuthTransitionContext = createContext(null);

// แถบสี 3 ชั้นโทน Aurora ของเว็บ กวาดจากขวาไปซ้ายแบบ Canva "กวาดสี"
const BANDS = [
  {
    id: 'sky',
    bg: 'linear-gradient(135deg, #38bdf8 0%, #2563eb 100%)',
    enterDelay: 0,
    exitDelay: 140,
  },
  {
    id: 'indigo',
    bg: 'linear-gradient(135deg, #2563eb 0%, #6366f1 100%)',
    enterDelay: 70,
    exitDelay: 70,
  },
  {
    id: 'aurora',
    bg: 'linear-gradient(135deg, #2563eb 0%, #4f46e5 52%, #c026d3 100%)',
    enterDelay: 140,
    exitDelay: 0,
  },
];

export function AuthTransitionProvider({ children }) {
  const { loading: authLoading } = useAuth();
  const authLoadingRef = useRef(authLoading);
  authLoadingRef.current = authLoading;
  // phase: 'init' -> 'enter' -> 'exit'
  const [phase, setPhase] = useState(null);
  const timersRef = useRef([]);
  const rafRef = useRef([]);
  const readyToExitRef = useRef(false);

  const clearAll = () => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
    rafRef.current.forEach(cancelAnimationFrame);
    rafRef.current = [];
  };

  useEffect(() => () => clearAll(), []);

  const beginExit = useCallback(() => {
    clearAll();
    readyToExitRef.current = false;
    setPhase('exit');
    const tDone = setTimeout(() => setPhase(null), 760);
    timersRef.current.push(tDone);
  }, []);

  // หลังหน่วงครบ 500ms และโปรไฟล์โหลดเสร็จแล้ว ค่อยกวาดสีออกไปทางซ้ายเผยหน้า Home
  useEffect(() => {
    if (readyToExitRef.current && !authLoading && phase === 'enter') {
      beginExit();
    }
  }, [authLoading, phase, beginExit]);

  const triggerAuthTransition = useCallback((_el, onNavigate) => {
    clearAll();
    readyToExitRef.current = false;

    // 1. วางแผ่นสีไว้นอกจอฝั่งขวา
    setPhase('init');

    // 2. กวาดสีเข้าเต็มจอจากขวา → ซ้าย (520ms + stagger 140ms = 660ms)
    const r1 = requestAnimationFrame(() => {
      const r2 = requestAnimationFrame(() => setPhase('enter'));
      rafRef.current.push(r2);
    });
    rafRef.current.push(r1);

    // 3. เมื่อกวาดบังเต็มจอแล้ว สลับไปหน้า Home ด้านหลัง
    const tNav = setTimeout(() => {
      onNavigate?.();
    }, 660);

    // 4. หน่วงเวลา 500ms แล้วกวาดสีออกไปทางซ้ายเผยหน้า Home (รอ auth โหลดเสร็จถ้าเน็ตช้า)
    const tExit = setTimeout(() => {
      if (!authLoadingRef.current) {
        beginExit();
      } else {
        readyToExitRef.current = true;
      }
    }, 1160); // 660ms (กวาดเข้าเต็มจอ) + 500ms (หน่วงเวลา)

    // Safety cap: ป้องกันหน้าค้างกรณีเน็ตหลุดนานเกิน 4 วินาที
    const tSafety = setTimeout(() => {
      if (readyToExitRef.current) beginExit();
    }, 4500);

    timersRef.current.push(tNav, tExit, tSafety);
  }, [beginExit]);

  const isTransitioning = Boolean(phase);

  return (
    <AuthTransitionContext.Provider value={{ triggerAuthTransition, isTransitioning }}>
      {children}
      {phase && createPortal(
        <div aria-hidden className="fixed inset-0 z-[120] pointer-events-none overflow-hidden">
          {BANDS.map((band) => {
            const tx = phase === 'init' ? '100%' : phase === 'enter' ? '0%' : '-100%';
            const delay = phase === 'enter' ? band.enterDelay : phase === 'exit' ? band.exitDelay : 0;
            return (
              <div
                key={band.id}
                className="absolute inset-0 will-change-transform"
                style={{
                  background: band.bg,
                  transform: `translate3d(${tx}, 0, 0)`,
                  transition: phase === 'init'
                    ? 'none'
                    : `transform 540ms cubic-bezier(0.76, 0, 0.24, 1) ${delay}ms`,
                }}
              />
            );
          })}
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
