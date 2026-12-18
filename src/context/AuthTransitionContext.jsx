import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check } from 'lucide-react';
import { useAuth } from './AuthContext.jsx';
import Crest from '../components/Crest.jsx';

const AuthTransitionContext = createContext(null);

/**
 * ดีไซน์ด้านหลังการ์ด VIP หรูหรา (ใช้ร่วมกันทั้งตอนพลิก 3D ใน AuthLayout และตอนขยายเต็มจอใน Portal
 * เพื่อให้จังหวะส่งไม้ต่อจากพลิก -> ขยาย -> วาป ไร้รอยต่อ 100%)
 */
export function AuthCardBackContent({
  expanded = false,
  warping = false,
  introAnimate = false,
  initialScale = 1,
  instantScale = false,
}) {
  const ringGradId = useId();
  const goldGradId = useId();
  const contentScale = warping ? 1.24 : expanded ? 1.08 : initialScale;

  return (
    <div
      className="relative w-full h-full flex flex-col items-center justify-center p-6 text-center select-none overflow-hidden"
      style={{
        background:
          'linear-gradient(148deg, #f8fbff 0%, #eef4ff 46%, #f5f0ff 100%)',
      }}
    >
      {/* แถบสีไล่ระดับด้านบนรับกับ Navbar และธีมหลักของเว็บ */}
      <div
        className="absolute top-0 inset-x-0 h-1 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, #38bdf8 0%, #2563eb 35%, #6366f1 68%, #d946ef 100%)',
        }}
      />

      {/* แสงออโรร่าพาสเทลหรูหราละมุน (ฟ้า Sky + น้ำเงิน Cobalt + ม่วง Indigo/Fuchsia) */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage:
            'radial-gradient(circle at 18% 18%, rgba(56, 189, 248, 0.30) 0%, transparent 50%), radial-gradient(circle at 84% 20%, rgba(192, 132, 252, 0.28) 0%, transparent 48%), radial-gradient(circle at 78% 84%, rgba(99, 102, 241, 0.22) 0%, transparent 50%), radial-gradient(circle at 20% 82%, rgba(232, 121, 249, 0.16) 0%, transparent 48%)',
        }}
      />

      {/* วงแหวนแสงพุ่งออกตอนจังหวะวาปเข้าหน้า Home */}
      {warping && (
        <>
          <span
            className="absolute w-40 h-40 rounded-full border-2 border-indigo-400/65 animate-warp-ring pointer-events-none"
          />
          <span
            className="absolute w-40 h-40 rounded-full border border-sky-400/60 animate-warp-ring pointer-events-none"
            style={{ animationDelay: '70ms' }}
          />
        </>
      )}

      {/* เหรียญตราวิทยาลัย + วงแหวนแสงละเอียด 2 ชั้น */}
      <div
        className="relative z-10 flex flex-col items-center"
        style={{
          transform: `scale(${contentScale})`,
          opacity: warping ? 0 : 1,
          transition: instantScale
            ? 'none'
            : 'transform 440ms cubic-bezier(0.22, 1, 0.36, 1), opacity 380ms cubic-bezier(0.22, 1, 0.36, 1)',
          willChange: 'transform, opacity',
        }}
      >
        <div className="relative flex items-center justify-center w-36 h-36 sm:w-44 sm:h-44 mb-4">
          <span
            className="absolute inset-4 rounded-full pointer-events-none"
            style={{
              background:
                'radial-gradient(circle, rgba(99, 102, 241, 0.22) 0%, rgba(56, 189, 248, 0.16) 50%, transparent 74%)',
            }}
          />

          {/* วงแหวนนอกหมุนทวนเข็ม (เส้นประสีอินดิโก้อ่อนหรู) */}
          <svg
            className="absolute inset-0 w-full h-full animate-lux-orbit-ccw pointer-events-none"
            viewBox="0 0 200 200"
            fill="none"
          >
            <defs>
              <linearGradient id={goldGradId} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#38bdf8" stopOpacity="0" />
                <stop offset="50%" stopColor="#6366f1" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#d946ef" stopOpacity="0" />
              </linearGradient>
            </defs>
            <circle cx="100" cy="100" r="94" stroke="rgba(99, 102, 241, 0.18)" strokeWidth="1.2" strokeDasharray="3 7" />
            <circle cx="100" cy="100" r="94" stroke={`url(#${goldGradId})`} strokeWidth="2" strokeLinecap="round" strokeDasharray="64 526" />
          </svg>

          {/* วงแหวนแสงไล่เฉด Sky -> Cobalt -> Indigo -> Fuchsia */}
          <svg
            className="absolute inset-3.5 w-[calc(100%-1.75rem)] h-[calc(100%-1.75rem)] animate-lux-orbit-cw pointer-events-none"
            viewBox="0 0 160 160"
            fill="none"
          >
            <defs>
              <linearGradient id={ringGradId} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.95" />
                <stop offset="45%" stopColor="#2563eb" stopOpacity="0.95" />
                <stop offset="75%" stopColor="#6366f1" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#d946ef" stopOpacity="0.95" />
              </linearGradient>
            </defs>
            <circle cx="80" cy="80" r="72" stroke="rgba(37, 99, 235, 0.12)" strokeWidth="1.2" />
            <circle cx="80" cy="80" r="72" stroke={`url(#${ringGradId})`} strokeWidth="2.6" strokeLinecap="round" strokeDasharray="240 220" />
          </svg>

          {/* เหรียญตราวิทยาลัย + แสงสะท้อนพาดผ่าน */}
          <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-white border-2 border-white shadow-[0_18px_42px_-10px_rgba(79,70,229,0.32),0_4px_14px_rgba(37,99,235,0.14),inset_0_2px_4px_rgba(255,255,255,1)] flex items-center justify-center p-3 overflow-hidden">
            <Crest className="w-full h-full relative z-10" />
            {introAnimate && (
              <span
                className="absolute inset-y-0 left-0 w-1/2 pointer-events-none z-20 animate-lux-glint"
                style={{
                  animationDelay: '220ms',
                  background:
                    'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.92) 50%, transparent 100%)',
                }}
              />
            )}
          </div>

          {/* ติ๊กถูกสีเขียวยืนยัน */}
          <span
            className={`absolute bottom-6 right-6 sm:bottom-8 sm:right-8 w-7 h-7 rounded-full bg-gradient-to-br from-emerald-400 to-teal-600 text-white flex items-center justify-center shadow-md shadow-emerald-600/35 ring-2 ring-white ${
              introAnimate ? 'animate-splash-badge' : ''
            }`}
            style={introAnimate ? { animationDelay: '240ms' } : undefined}
          >
            <Check className="w-3.5 h-3.5 stroke-[3]" />
          </span>
        </div>

        <p className="text-[10px] sm:text-xs font-semibold tracking-[0.28em] uppercase text-indigo-600/80">
          PUATC GROUND
        </p>
        <p className="font-display font-bold text-xl sm:text-2xl mt-1 tracking-tight bg-gradient-to-r from-blue-600 via-indigo-600 to-fuchsia-600 bg-clip-text text-transparent">
          ยินดีต้อนรับเข้าสู่ระบบ
        </p>
        <div className="w-32 sm:w-40 h-[2px] mt-3.5 rounded-full overflow-hidden">
          <div
            className={`w-full h-full origin-center ${introAnimate ? 'animate-lux-line' : ''}`}
            style={{
              ...(introAnimate ? { animationDelay: '260ms' } : {}),
              background:
                'linear-gradient(90deg, transparent 0%, #38bdf8 22%, #6366f1 55%, #d946ef 80%, transparent 100%)',
            }}
          />
        </div>
      </div>
    </div>
  );
}

/**
 * แอนิเมชัน 3 จังหวะหลังกด Login/Register:
 * 1. phase='flip'       : การ์ด Login จริงพลิกกลับหลัง 3D 180° เผยด้านหลังการ์ดหรู (560ms)
 * 2. phase='expandInit' : ส่งไม้ต่อให้ Portal Card ณ พิกัดเดิมของการ์ดเป๊ะ ๆ (1 เฟรม)
 * 3. phase='expand'     : การ์ดด้านหลังขยายใหญ่เต็มหน้าจอ (460ms) พร้อมสลับไปหน้า Home ด้านหลัง
 * 4. phase='warp'       : พุ่งวาปขยายทะลุหน้าจอเข้าสู่หน้า Home ทันที (460ms)
 */
export function AuthTransitionProvider({ children }) {
  const { loading: authLoading } = useAuth();
  const authLoadingRef = useRef(authLoading);
  authLoadingRef.current = authLoading;

  // phase: null | 'flip' | 'expandInit' | 'expand' | 'warp'
  const [phase, setPhase] = useState(null);
  const [completing, setCompleting] = useState(false);
  const [cardRect, setCardRect] = useState(null);
  const timersRef = useRef([]);
  const rafRef = useRef([]);
  const readyToWarpRef = useRef(false);

  const clearAll = () => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
    rafRef.current.forEach(cancelAnimationFrame);
    rafRef.current = [];
  };

  useEffect(() => () => clearAll(), []);

  const beginWarp = useCallback(() => {
    clearAll();
    readyToWarpRef.current = false;
    setCompleting(false);
    setPhase('warp');
    // รอจน animation ของ warp (460ms) และ home-zoom-in (540ms) จบครบก่อนล้าง phase
    const tDone = setTimeout(() => {
      setPhase(null);
      setCardRect(null);
    }, 560);
    timersRef.current.push(tDone);
  }, []);

  // ถ้าโปรไฟล์เพิ่งโหลดเสร็จระหว่างขยายเต็มจอแล้ว ให้วาปเข้าหน้า Home ทันที
  useEffect(() => {
    if (readyToWarpRef.current && !authLoading && phase === 'expand') {
      beginWarp();
    }
  }, [authLoading, phase, beginWarp]);

  const triggerAuthTransition = useCallback((_el, onNavigate) => {
    clearAll();
    readyToWarpRef.current = false;

    const reduced = typeof window !== 'undefined'
      && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (reduced) {
      setCompleting(false);
      onNavigate?.();
      return;
    }

    // ซ่อนคีย์บอร์ดมือถือทันที (ถ้าเปิดอยู่) เพื่อไม่ให้ขนาดหน้าจอเด้งเปลี่ยนระหว่างพลิกการ์ด
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    // 1. สั่งการ์ด Login พลิก 3D กลับหลัง 180°
    setCardRect(null);
    setPhase('flip');

    // 2. เมื่อพลิก 180° จบ (560ms) วัดพิกัดการ์ดจริงแล้วส่งไม้ต่อให้ Portal Card ขยายใหญ่เต็มจอ
    const tExpand = setTimeout(() => {
      const cardEl = document.querySelector('[data-auth-card]');
      if (cardEl) {
        const r = cardEl.getBoundingClientRect();
        const vh = window.innerHeight || 800;
        const vw = window.innerWidth || 400;
        const clampedTop = Math.max(0, Math.min(r.top, vh - 80));
        const clampedHeight = Math.min(r.height, vh - clampedTop);
        const radius = Number(cardEl.getAttribute('data-auth-radius') || 24);
        const scale = Number(cardEl.getAttribute('data-auth-scale') || 1);
        setCardRect({
          left: Math.max(0, r.left),
          top: clampedTop,
          width: Math.min(r.width, vw),
          height: Math.max(220, clampedHeight),
          radius,
          scale,
        });
      } else {
        const vw = window.innerWidth || 1024;
        const vh = window.innerHeight || 768;
        const w = Math.min(448, vw - 32);
        const h = Math.min(520, vh - 96);
        setCardRect({
          left: (vw - w) / 2,
          top: (vh - h) / 2,
          width: w,
          height: h,
          radius: 24,
          scale: 1,
        });
      }

      setPhase('expandInit');

      // เฟรมถัดไปขยายเต็มจอ 100vw x 100dvh
      const r1 = requestAnimationFrame(() => {
        const r2 = requestAnimationFrame(() => setPhase('expand'));
        rafRef.current.push(r2);
      });
      rafRef.current.push(r1);

      // 3. เมื่อการ์ดขยายคลุมเต็มจอแล้ว (420ms) สลับเส้นทางไปหน้า Home ด้านหลัง
      const tNav = setTimeout(() => {
        setCompleting(false);
        onNavigate?.();
      }, 420);

      // 4. จังหวะวาปเข้าหน้า Home (520ms หลังเริ่มขยาย)
      const tWarp = setTimeout(() => {
        if (!authLoadingRef.current) {
          beginWarp();
        } else {
          readyToWarpRef.current = true;
        }
      }, 540);

      // Safety cap กันหน้าค้างกรณีเน็ตหลุด
      const tSafety = setTimeout(() => {
        if (readyToWarpRef.current) beginWarp();
      }, 4200);

      timersRef.current.push(tNav, tWarp, tSafety);
    }, 560);

    timersRef.current.push(tExpand);
  }, [beginWarp]);

  const isTransitioning = Boolean(phase);
  const showPortal = (phase === 'expandInit' || phase === 'expand' || phase === 'warp') && Boolean(cardRect);
  const isExpanded = phase === 'expand' || phase === 'warp';
  const isWarping = phase === 'warp';

  return (
    <AuthTransitionContext.Provider
      value={{
        triggerAuthTransition,
        isTransitioning,
        phase,
        completing,
        setCompleting,
        enteringHome: phase === 'warp',
      }}
    >
      {children}
      {showPortal && createPortal(
        <div
          aria-hidden
          className={`fixed inset-0 z-[120] overflow-hidden ${isWarping ? 'pointer-events-none' : ''}`}
        >
          {/* การ์ดด้านหลังที่ขยายจากกรอบเดิมขึ้นเต็มหน้าจอ แล้วพุ่งวาปทะลุเข้าหน้า Home */}
          <div
            className="fixed overflow-hidden"
            style={{
              left: isExpanded ? 0 : cardRect.left,
              top: isExpanded ? 0 : cardRect.top,
              width: isExpanded ? '100%' : cardRect.width,
              height: isExpanded ? '100%' : cardRect.height,
              borderRadius: isExpanded ? 0 : (cardRect.radius ?? 24),
              border: isExpanded ? '0px solid transparent' : '1.5px solid rgba(255, 255, 255, 0.92)',
              boxShadow: isExpanded
                ? 'none'
                : '0 28px 64px -16px rgba(37, 99, 235, 0.28)',
              opacity: isWarping ? 0 : 1,
              transform: isWarping ? 'scale(1.18)' : 'scale(1)',
              transition: phase === 'expandInit'
                ? 'none'
                : isWarping
                  ? 'transform 460ms cubic-bezier(0.22, 1, 0.36, 1), opacity 420ms cubic-bezier(0.22, 1, 0.36, 1)'
                  : 'left 440ms cubic-bezier(0.22, 1, 0.36, 1), top 440ms cubic-bezier(0.22, 1, 0.36, 1), width 440ms cubic-bezier(0.22, 1, 0.36, 1), height 440ms cubic-bezier(0.22, 1, 0.36, 1), border-radius 440ms cubic-bezier(0.22, 1, 0.36, 1)',
              willChange: 'transform, opacity, width, height, left, top',
            }}
          >
            <AuthCardBackContent
              expanded={isExpanded}
              warping={isWarping}
              initialScale={cardRect.scale ?? 1}
              instantScale={phase === 'expandInit'}
            />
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
      phase: null,
      completing: false,
      setCompleting: () => {},
      enteringHome: false,
    };
  }
  return ctx;
}
