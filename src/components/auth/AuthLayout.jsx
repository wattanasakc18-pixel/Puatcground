import { Suspense, useEffect, useRef, useState } from 'react';
import { Link, Navigate, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, LogIn, UserPlus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { AuthCardBackContent, useAuthTransition } from '../../context/AuthTransitionContext.jsx';
import { AppSplashScreen } from '../ui/States.jsx';
import Crest from '../Crest.jsx';

const ROUTE_ORDER = {
  '/login': 0,
  '/register': 1,
  '/forgot-password': 2,
};

/**
 * Layout ร่วมสำหรับหน้า /login, /register และ /forgot-password
 * การ์ด Liquid Glass ใบเดียวลอยกลางจอเหนือภาพมุมสูงวิทยาลัยเทคนิคปัวคมชัด
 */
export default function AuthLayout() {
  const { session, loading } = useAuth();
  const { isTransitioning, phase: transitionPhase } = useAuthTransition();
  const isFlipping = transitionPhase === 'flip';
  const isPortalTakingOver = transitionPhase === 'expandInit' || transitionPhase === 'expand' || transitionPhase === 'warp';
  const isFlipped = isFlipping || isPortalTakingOver;
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [completing, setCompleting] = useState(false);

  const prevPathRef = useRef(pathname);
  const slideDirRef = useRef('none');
  if (prevPathRef.current !== pathname) {
    const prevOrder = ROUTE_ORDER[prevPathRef.current] ?? 0;
    const nextOrder = ROUTE_ORDER[pathname] ?? 0;
    slideDirRef.current = nextOrder >= prevOrder ? 'right' : 'left';
    prevPathRef.current = pathname;
  }

  const rawNext = searchParams.get('next') || '';
  const safeNext = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/';

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname]);

  if (loading && !completing && !isTransitioning) {
    return <AppSplashScreen text={pathname === '/login' ? 'กำลังเข้าสู่ระบบ...' : 'กำลังเตรียมหน้าเว็บไซต์...'} />;
  }
  if (session && !completing && !isTransitioning) {
    return <Navigate to={safeNext} replace />;
  }

  const isRegister = pathname === '/register';
  const isLoginOrRegister = pathname === '/login' || pathname === '/register';
  const slideAnimClass =
    slideDirRef.current === 'right'
      ? 'animate-auth-from-right'
      : slideDirRef.current === 'left'
        ? 'animate-auth-from-left'
        : '';

  return (
    <div className="relative min-h-dvh flex flex-col bg-bg">
      {/* ภาพมุมสูงวิทยาลัยเทคนิคปัวคมชัดเป็นธรรมชาติ ไม่มีหมอกขาวขุ่นทับ เพื่อให้กระจก Liquid Glass มีมิติจริง */}
      <div className="fixed inset-0 pointer-events-none select-none overflow-hidden" aria-hidden>
        <img
          src="/college-aerial.jpg"
          alt=""
          decoding="async"
          className={`w-full h-full object-cover object-center transition-[transform,scale] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isFlipped ? 'scale-[1.04]' : 'scale-100'
          }`}
        />
        <div
          className="absolute inset-0 transition-opacity duration-500"
          style={{
            background: isFlipped
              ? 'linear-gradient(180deg, rgba(15, 23, 42, 0.32) 0%, rgba(15, 23, 42, 0.24) 50%, rgba(15, 23, 42, 0.42) 100%)'
              : 'linear-gradient(180deg, rgba(15, 23, 42, 0.10) 0%, rgba(15, 23, 42, 0.06) 50%, rgba(15, 23, 42, 0.18) 100%)',
          }}
        />
      </div>

      {/* Top Light Header สอดคล้องกับ Navbar ด้านในเว็บ (ไม่ใช้ backdrop-blur เพื่อกันกระพริบบน Chrome Windows) */}
      <header
        className={`sticky top-0 z-30 shrink-0 bg-white/95 border-b border-slate-200/80 shadow-xs transition-[opacity,transform,translate] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isFlipped ? 'opacity-0 -translate-y-2 pointer-events-none' : 'opacity-100 translate-y-0'
        }`}
      >
        <div className="h-1 w-full bg-gradient-to-r from-sky-400 via-indigo-500 to-fuchsia-500" aria-hidden />
        <div className="max-w-6xl mx-auto px-3 sm:px-5 h-14 sm:h-15 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2 sm:gap-2.5 min-w-0 group">
            <Crest className="w-8 h-8 sm:w-9 sm:h-9 shrink-0 transition-transform duration-300 group-hover:scale-105" />
            <div className="leading-tight min-w-0">
              <span className="font-bold text-[15px] sm:text-lg tracking-tight text-ink block truncate">
                Puatc Ground
              </span>
              <span className="text-[10px] sm:text-[11px] text-ink/55 font-medium block truncate">
                วิทยาลัยเทคนิคปัว
              </span>
            </div>
          </Link>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 min-h-9 sm:min-h-10 px-3 sm:px-4 rounded-full text-xs sm:text-sm font-semibold text-ink bg-white/85 hover:bg-white hover:text-cobalt border border-slate-200/90 hover:border-cobalt/35 shadow-2xs whitespace-nowrap transition-all btn-press shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden />
            <CalendarDays className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 hidden sm:inline-block text-cobalt" aria-hidden />
            <span>ดูปฏิทินกิจกรรม</span>
          </Link>
        </div>
      </header>

      {/* Floating Single Liquid Glass Card */}
      <div
        id="auth-form-panel"
        className="relative z-10 flex-1 flex items-center justify-center px-3.5 sm:px-6 py-6 sm:py-10 pb-[max(2rem,env(safe-area-inset-bottom))]"
      >
        <main
          className={`auth-flip-scene w-full mx-auto animate-fade-in transition-[max-width] duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isRegister ? 'max-w-xl' : 'max-w-md'
          }`}
        >
          {/* 3D Flip Container: หน้าการ์ด (ฟอร์ม Login/Register) ↔ หลังการ์ด (VIP Crest หรูหรา) */}
          <div
            data-auth-card
            className="auth-flip-inner"
            style={{
              transform: isFlipped ? 'rotateY(180deg) scale(1.02)' : 'rotateY(0deg) scale(1)',
              transition: 'transform 560ms cubic-bezier(0.4, 0, 0.2, 1)',
              opacity: isPortalTakingOver ? 0 : 1,
            }}
          >
            {/* ด้านหน้าการ์ด: ฟอร์มเข้าสู่ระบบ / สมัครสมาชิก */}
            <div className="auth-flip-face liquid-glass-shell overflow-hidden">
              {/* กระจกฝ้านมสว่าง (พื้นที่ฟอร์ม) */}
              <section className="liquid-glass-right relative z-10 p-5 sm:p-8 flex flex-col justify-center">
              {/* แถบสลับโหมด เข้าสู่ระบบ ↔ สมัครสมาชิก แบบกระจกสไลด์ */}
              {isLoginOrRegister && (
                <div
                  className="relative grid grid-cols-2 p-1 mb-6 rounded-2xl bg-slate-900/8 border border-white/60 shadow-[inset_0_1px_2px_rgba(15,23,42,0.08)]"
                  role="tablist"
                  aria-label="สลับหน้าเข้าสู่ระบบและสมัครสมาชิก"
                >
                  <span
                    aria-hidden
                    className="absolute top-1 bottom-1 left-1 rounded-xl bg-white/92 border border-white shadow-[0_6px_16px_-6px_rgba(15,23,42,0.22),inset_0_1px_0_rgba(255,255,255,1)] pointer-events-none will-change-transform transition-transform duration-350 ease-[cubic-bezier(0.22,1,0.36,1)]"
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
                    className={`relative z-10 min-h-10 rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors duration-200 ${
                      !isRegister ? 'text-slate-900' : 'text-slate-700/75 hover:text-slate-900'
                    }`}
                  >
                    <LogIn className="w-4 h-4 shrink-0" aria-hidden />
                    <span>เข้าสู่ระบบ</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={isRegister}
                    onClick={() => {
                      if (!isRegister) navigate(`/register${search}`);
                    }}
                    className={`relative z-10 min-h-10 rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors duration-200 ${
                      isRegister ? 'text-slate-900' : 'text-slate-700/75 hover:text-slate-900'
                    }`}
                  >
                    <UserPlus className="w-4 h-4 shrink-0" aria-hidden />
                    <span>สมัครสมาชิก</span>
                  </button>
                </div>
              )}

              {/* ฟอร์มด้านในสไลด์ซ้าย/ขวาอย่างนุ่มนวล */}
              <Suspense
                fallback={
                  <div className="py-12 text-center text-sm text-slate-700/75 font-medium">
                    กำลังโหลดแบบฟอร์ม...
                  </div>
                }
              >
                <div key={pathname} className={slideAnimClass}>
                  <Outlet context={{ setCompleting }} />
                </div>
              </Suspense>
            </section>
            </div>

            {/* ด้านหลังการ์ด 3D: พลิกกลับมาเจอแผ่นหลังสว่างโทน Aurora หรูหราพร้อมตราวิทยาลัยก่อนขยายใหญ่เต็มจอ */}
            <div
              aria-hidden
              className="auth-flip-back absolute inset-0 rounded-[26px] overflow-hidden border-[1.5px] border-white/92 shadow-[0_28px_64px_-16px_rgba(37,99,235,0.28)]"
            >
              {isFlipped && <AuthCardBackContent introAnimate />}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
