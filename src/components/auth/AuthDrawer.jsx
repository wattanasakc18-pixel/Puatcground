import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, LogIn, UserPlus, X } from 'lucide-react';
import { AuthCardBackContent, useAuthTransition } from '../../context/AuthTransitionContext.jsx';

const LoginPage = lazy(() => import('../../pages/auth/LoginPage.jsx'));
const RegisterPage = lazy(() => import('../../pages/auth/RegisterPage.jsx'));
const ForgotPasswordPage = lazy(() => import('../../pages/auth/ForgotPasswordPage.jsx'));

const MODE_ORDER = {
  login: 0,
  register: 1,
  'forgot-password': 2,
};

/**
 * ตรวจว่าหน้าจอกว้างและสูงพอสำหรับโหมดแบ่งครึ่งหน้าจอ (iPad แนวตั้ง/แนวนอน และ Desktop) หรือไม่
 * - ยกเว้นมือถือแนวนอนที่ความสูงน้อย (< 500px) ให้ใช้โหมดเต็มจอเพื่อให้พิมพ์และเลื่อนได้สะดวก
 * - mount ฟอร์มเพียงชุดเดียวเสมอ เพื่อให้วัดพิกัด 3D Flip ได้แม่นยำ 100%
 */
export function useIsSplitViewport() {
  const query = '(min-width: 768px) and (min-height: 500px)';
  const [isSplit, setIsSplit] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia(query).matches : true,
  );

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const mq = window.matchMedia(query);
    const onChange = (e) => setIsSplit(e.matches);
    setIsSplit(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return isSplit;
}

/**
 * เนื้อหาการ์ด Auth (ใช้ร่วมกันทั้งโหมด Split แบ่งครึ่งจอ และโหมดมือถือสไลด์เต็มจอ)
 * รองรับ 3D Flip การ์ดกลับหลัง -> ขยายเต็มจอ -> วาปเข้า HomePage
 */
function AuthCardCore({ activeMode, slideAnimClass, onClose, isMobile = false }) {
  const navigate = useNavigate();
  const { search } = useLocation();
  const { phase: transitionPhase } = useAuthTransition();
  const bodyRef = useRef(null);

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, [activeMode]);

  const isFlipping = transitionPhase === 'flip';
  const isPortalTakingOver =
    transitionPhase === 'expandInit' ||
    transitionPhase === 'expand' ||
    transitionPhase === 'warp';
  const isFlipped = isFlipping || isPortalTakingOver;

  const isRegister = activeMode === 'register';
  const isLoginOrRegister = activeMode === 'login' || activeMode === 'register';

  // บนมือถือขณะพลิก 3D ให้ดึงการ์ดถอยหลังเล็กน้อย (scale 0.84) + มนขอบ 28px เพื่อไม่ให้มุมการ์ดทะลุขอบจอ
  // และทำให้จังหวะขยายใหญ่เต็มจอต่อจากนั้นเห็นชัดสมูทไร้รอยต่อ
  const cardTransform = isFlipped
    ? isMobile
      ? 'rotateY(180deg) scale(0.84)'
      : 'rotateY(180deg) scale(0.985)'
    : 'rotateY(0deg) scale(1)';

  return (
    <div
      data-auth-card
      data-auth-radius={isMobile ? '28' : '24'}
      data-auth-scale={isMobile ? '0.84' : '0.985'}
      className={`auth-flip-inner w-full ${isMobile ? 'h-full' : ''}`}
      style={{
        transform: cardTransform,
        transition: 'transform 560ms cubic-bezier(0.4, 0, 0.2, 1)',
        opacity: isPortalTakingOver ? 0 : 1,
      }}
    >
      {/* ด้านหน้าการ์ด: ฟอร์มเข้าสู่ระบบ / สมัครสมาชิก / ลืมรหัสผ่าน */}
      <div
        className={`auth-flip-face flex flex-col overflow-hidden border-white/95 transition-[border-radius,box-shadow] duration-[320ms] ease-out ${
          isMobile
            ? isFlipped
              ? 'h-full rounded-[28px] border-[1.5px] shadow-[0_24px_56px_-16px_rgba(15,23,42,0.34)]'
              : 'h-full rounded-none border-l shadow-[-20px_0_54px_-14px_rgba(15,23,42,0.28)]'
            : 'max-h-[calc(100dvh-92px)] rounded-[24px] border-[1.5px] shadow-[0_24px_56px_-18px_rgba(15,23,42,0.24),0_8px_22px_-10px_rgba(37,99,235,0.14)]'
        }`}
        style={{
          background:
            'linear-gradient(160deg, rgba(255, 255, 255, 0.96) 0%, rgba(244, 248, 255, 0.94) 55%, rgba(248, 245, 255, 0.95) 100%)',
        }}
      >
        {/* แถบสีไล่ระดับด้านบนสุดเชื่อมธีมเดียวกับเว็บ */}
        <div
          className={`w-full shrink-0 bg-gradient-to-r from-sky-400 via-indigo-500 to-fuchsia-500 ${
            isMobile ? 'min-h-1 pt-[env(safe-area-inset-top)]' : 'h-1'
          }`}
          aria-hidden
        />

        {/* แถบหัวการ์ด: ปุ่มย่อ/ปิดกลับไปดูปฏิทินเต็มจอ */}
        <div className="shrink-0 flex items-center justify-between gap-2 px-3.5 sm:px-5 py-2.5 border-b border-slate-200/75 bg-white/80">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-ink/70 hover:text-cobalt px-2.5 py-1.5 -ml-2 rounded-xl hover:bg-cobalt/8 transition-colors btn-press whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden />
            <span>{isMobile ? 'กลับไปดูปฏิทิน' : 'ดูปฏิทินเต็มจอ'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="w-8 h-8 rounded-full bg-slate-100/90 hover:bg-slate-200/80 text-ink/70 hover:text-ink flex items-center justify-center transition-colors btn-press shrink-0"
          >
            <X className="w-4 h-4" aria-hidden />
          </button>
        </div>

        {/* เนื้อหาแบบฟอร์ม เลื่อนขึ้นลงอิสระภายในกรอบการ์ด (สลับเป็น overflow-hidden ตอนพลิก 3D เพื่อกันชั้น scroll ทะลุหลังการ์ดบนมือถือ) */}
        <div
          ref={bodyRef}
          className={`liquid-glass-right @container flex-1 min-h-0 px-3.5 @[420px]:px-6 @[520px]:px-7 py-4 @[420px]:py-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] ${
            isFlipped ? 'overflow-hidden pointer-events-none' : 'overflow-y-auto overscroll-contain'
          }`}
        >
          <div className="max-w-[460px] mx-auto w-full">
              {/* แถบสลับโหมด เข้าสู่ระบบ ↔ สมัครสมาชิก แบบสไลด์ */}
              {isLoginOrRegister && (
                <div
                  className="relative grid grid-cols-2 p-1 mb-4 @[420px]:mb-5 rounded-2xl bg-slate-900/6 border border-white/80 shadow-[inset_0_1px_2px_rgba(15,23,42,0.08)]"
                  role="tablist"
                  aria-label="สลับหน้าเข้าสู่ระบบและสมัครสมาชิก"
                >
                  <span
                    aria-hidden
                    className="absolute top-1 bottom-1 left-1 rounded-xl bg-white border border-slate-100 shadow-[0_6px_16px_-6px_rgba(15,23,42,0.2)] pointer-events-none will-change-transform transition-transform duration-[350ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
                    style={{
                      width: 'calc((100% - 0.5rem) / 2)',
                      transform: `translate3d(${isRegister ? 100 : 0}%, 0, 0)`,
                    }}
                  />
                  <button
                    type="button"
                    role="tab"
                    aria-selected={!isRegister}
                    onClick={() => {
                      if (isRegister) navigate(`/login${search}`);
                    }}
                    className={`relative z-10 min-h-10 rounded-xl text-xs @[380px]:text-sm font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors duration-200 ${
                      !isRegister ? 'text-cobalt' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <LogIn className="w-3.5 h-3.5 @[380px]:w-4 @[380px]:h-4 shrink-0" aria-hidden />
                    <span>เข้าสู่ระบบ</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={isRegister}
                    onClick={() => {
                      if (!isRegister) navigate(`/register${search}`);
                    }}
                    className={`relative z-10 min-h-10 rounded-xl text-xs @[380px]:text-sm font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors duration-200 ${
                      isRegister ? 'text-cobalt' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <UserPlus className="w-3.5 h-3.5 @[380px]:w-4 @[380px]:h-4 shrink-0" aria-hidden />
                    <span>สมัครสมาชิก</span>
                  </button>
                </div>
              )}

              <Suspense
                fallback={
                  <div className="py-12 text-center text-sm text-ink/60 font-medium">
                    กำลังโหลดแบบฟอร์ม...
                  </div>
                }
              >
                <div key={activeMode} className={slideAnimClass}>
                  {activeMode === 'register' ? (
                    <RegisterPage />
                  ) : activeMode === 'forgot-password' ? (
                    <ForgotPasswordPage />
                  ) : (
                    <LoginPage />
                  )}
                </div>
              </Suspense>
          </div>
        </div>
      </div>

      {/* ด้านหลังการ์ด 3D: พลิกกลับมาเจอแผ่นหลังสว่างโทน Aurora หรูหราพร้อมตราวิทยาลัยก่อนขยายเต็มจอ */}
      <div
        aria-hidden
        className={`auth-flip-back absolute inset-0 overflow-hidden border-[1.5px] border-white/95 shadow-[0_28px_64px_-16px_rgba(37,99,235,0.28)] ${
          isMobile ? 'rounded-[28px]' : 'rounded-[24px]'
        }`}
      >
        {isFlipped && <AuthCardBackContent introAnimate />}
      </div>
    </div>
  );
}

/**
 * แผงเข้าสู่ระบบ/สมัครสมาชิก/ลืมรหัสผ่าน ที่สไลด์เข้ามา "แบ่งครึ่งจอ" คู่กับหน้าปฏิทิน (iPad 768px+ / Desktop)
 * และบนมือถือ (< 768px) จะสไลด์เต็มจอเข้ามาจากด้านขวาเพื่อให้กรอกง่ายไม่บีบแคบ
 */
export default function AuthDrawer({ mode, variant = 'split' }) {
  const navigate = useNavigate();
  const { phase: transitionPhase } = useAuthTransition();

  const open = Boolean(mode);
  const [rendered, setRendered] = useState(open);
  const [visible, setVisible] = useState(false);
  const [settled, setSettled] = useState(false);

  const lastModeRef = useRef(mode || 'login');
  const prevModeRef = useRef(mode);
  const slideDirRef = useRef('none');

  if (mode) {
    if (prevModeRef.current && prevModeRef.current !== mode) {
      const prevOrder = MODE_ORDER[prevModeRef.current] ?? 0;
      const nextOrder = MODE_ORDER[mode] ?? 0;
      slideDirRef.current = nextOrder >= prevOrder ? 'right' : 'left';
    } else if (!prevModeRef.current) {
      slideDirRef.current = 'none';
    }
    lastModeRef.current = mode;
    prevModeRef.current = mode;
  } else if (!rendered) {
    prevModeRef.current = null;
    slideDirRef.current = 'none';
  }

  const activeMode = mode || lastModeRef.current;

  useEffect(() => {
    if (open) {
      setRendered(true);
      setSettled(false);
      let r2 = 0;
      let settleTimer = 0;
      const r1 = requestAnimationFrame(() => {
        r2 = requestAnimationFrame(() => {
          setVisible(true);
          settleTimer = window.setTimeout(() => setSettled(true), 430);
        });
      });
      return () => {
        cancelAnimationFrame(r1);
        cancelAnimationFrame(r2);
        window.clearTimeout(settleTimer);
      };
    }
    setSettled(false);
    setVisible(false);
    const t = window.setTimeout(() => setRendered(false), 420);
    return () => window.clearTimeout(t);
  }, [open]);

  // กด Esc ปิดแผงกลับไปดูปฏิทินเต็มจอ และล็อก scroll เฉพาะโหมดมือถือ
  useEffect(() => {
    if (!open) return undefined;
    const prevOverflow = variant === 'mobile' ? document.body.style.overflow : null;
    if (variant === 'mobile') document.body.style.overflow = 'hidden';

    const onKey = (e) => {
      if (e.key === 'Escape' && !e.defaultPrevented && !transitionPhase) {
        navigate('/');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      if (variant === 'mobile' && prevOverflow !== null) {
        document.body.style.overflow = prevOverflow;
      }
      window.removeEventListener('keydown', onKey);
    };
  }, [open, variant, navigate, transitionPhase]);

  const closePanel = () => {
    if (transitionPhase) return;
    navigate('/');
  };

  const slideAnimClass =
    slideDirRef.current === 'right'
      ? 'animate-auth-from-right'
      : slideDirRef.current === 'left'
        ? 'animate-auth-from-left'
        : '';

  const isPortalTakingOver =
    transitionPhase === 'expandInit' ||
    transitionPhase === 'expand' ||
    transitionPhase === 'warp';

  // ── โหมดแบ่งครึ่งหน้าจอ (iPad 768px+ & Desktop): สไลด์เข้ามาแบ่งครึ่งขวา หัวการ์ดระดับเดียวกับปฏิทินเป๊ะ ──
  if (variant === 'split') {
    const allowOverflow = Boolean(transitionPhase) || (open && settled);
    return (
      <aside
        aria-label="แบบฟอร์มเข้าสู่ระบบและสมัครสมาชิก"
        aria-hidden={!open}
        className={`shrink-0 sticky top-[78px] transition-[width,opacity] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          open
            ? 'w-[49%] lg:w-[47%] xl:w-[min(44%,520px)] opacity-100'
            : 'w-0 opacity-0 pointer-events-none'
        } ${allowOverflow ? 'overflow-visible' : 'overflow-hidden'}`}
      >
        {rendered && (
          <div
            className={`w-full min-w-[340px] lg:min-w-[420px] transition-[transform,translate,opacity] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
              visible ? 'translate-none opacity-100' : 'translate-x-10 opacity-0'
            }`}
          >
            <div className="auth-flip-scene w-full">
              <AuthCardCore
                activeMode={activeMode}
                slideAnimClass={slideAnimClass}
                onClose={closePanel}
              />
            </div>
          </div>
        )}
      </aside>
    );
  }

  // ── โหมดมือถือ (< 768px): สไลด์เต็มจอเข้ามาจากด้านขวาเพื่อให้กรอกง่าย ──
  if (!rendered) return null;

  return (
    <div
      className="fixed inset-0 z-50 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label={
        activeMode === 'register'
          ? 'สมัครสมาชิก'
          : activeMode === 'forgot-password'
            ? 'ลืมรหัสผ่าน'
            : 'เข้าสู่ระบบ'
      }
    >
      <div
        onClick={closePanel}
        aria-hidden
        className={`fixed inset-0 transition-[opacity,background-color] duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          transitionPhase === 'flip' || transitionPhase === 'expandInit' || transitionPhase === 'expand'
            ? 'bg-indigo-950/35 opacity-100'
            : visible && transitionPhase !== 'warp'
              ? 'bg-slate-900/35 opacity-100'
              : 'bg-slate-900/35 opacity-0 pointer-events-none'
        }`}
      />
      <div className="fixed inset-0 flex justify-end pointer-events-none">
        <div
          className={`w-full h-full transition-[transform,translate,opacity] duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
            visible
              ? 'translate-none opacity-100 pointer-events-auto'
              : 'translate-x-[106%] opacity-0 pointer-events-none'
          }`}
        >
          <div className="auth-flip-scene w-full h-full">
            <AuthCardCore
              activeMode={activeMode}
              slideAnimClass={slideAnimClass}
              onClose={closePanel}
              isMobile
            />
          </div>
        </div>
      </div>
    </div>
  );
}
