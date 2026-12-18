import { Suspense, useEffect, useRef, useState } from 'react';
import { Link, Navigate, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, LogIn, UserPlus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useAuthTransition } from '../../context/AuthTransitionContext.jsx';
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
  const { isTransitioning } = useAuthTransition();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [completing, setCompleting] = useState(false);
  const scrollRef = useRef(null);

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
    const root = document.documentElement;
    const nextCount = Number(root.dataset.liquidGlassCount || 0) + 1;
    root.dataset.liquidGlassCount = String(nextCount);
    root.classList.add('liquid-glass-page');
    return () => {
      const rem = Math.max(0, Number(root.dataset.liquidGlassCount || 1) - 1);
      root.dataset.liquidGlassCount = String(rem);
      if (rem === 0) root.classList.remove('liquid-glass-page');
    };
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0, left: 0, behavior: 'instant' });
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
    <div className="relative h-dvh flex flex-col overflow-hidden bg-slate-900">
      {/* ภาพมุมสูงวิทยาลัยเทคนิคปัวคมชัดเป็นฉากหลัง เพื่อให้กระจก Liquid Glass มีมิติหักเหแสงจริง */}
      <div className="absolute inset-0 pointer-events-none select-none overflow-hidden transform-gpu" aria-hidden>
        <img
          src="/college-aerial.jpg"
          alt=""
          decoding="async"
          className="w-full h-full object-cover object-center scale-[1.03]"
        />
        {/* ฟิล์มโปร่งใสโทนธรรมชาติบาง ๆ (ไม่มีสีม่วงทับ) เพื่อขับมิติของกระจก Liquid Glass */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(15, 23, 42, 0.36) 0%, rgba(15, 23, 42, 0.18) 45%, rgba(15, 23, 42, 0.44) 100%)',
          }}
        />
      </div>

      {/* Top Glass Header (อยู่นอกชั้น scroll เพื่อให้เต็มขอบขวาไม่แหว่ง) */}
      <header className="relative z-30 shrink-0 bg-slate-950/24 backdrop-blur-xl border-b border-white/20">
        <div className="max-w-6xl mx-auto px-3 sm:px-5 h-15 sm:h-16 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2 sm:gap-2.5 min-w-0 group">
            <div className="p-1 rounded-xl bg-white/90 shadow-md shrink-0 transition-transform duration-300 group-hover:scale-105">
              <Crest className="w-7 h-7 sm:w-8 sm:h-8" />
            </div>
            <div className="leading-tight min-w-0">
              <span className="font-bold text-[15px] sm:text-lg tracking-tight text-white drop-shadow-xs block truncate">
                Puatc Ground
              </span>
              <span className="text-[10px] sm:text-[11px] text-white/80 font-medium block truncate">
                วิทยาลัยเทคนิคปัว
              </span>
            </div>
          </Link>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 min-h-9 sm:min-h-10 px-3 sm:px-4 rounded-full text-xs sm:text-sm font-semibold text-white bg-white/18 hover:bg-white/28 border border-white/35 backdrop-blur-md shadow-sm whitespace-nowrap transition-all btn-press shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden />
            <CalendarDays className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 hidden sm:inline-block" aria-hidden />
            <span>ดูปฏิทินกิจกรรม</span>
          </Link>
        </div>
      </header>

      {/* ชั้นเลื่อนหน้าจอพร้อม Liquid Glass Scrollbar โปร่งใสเต็มจอ */}
      <div ref={scrollRef} className="relative z-10 flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-none flex flex-col liquid-glass-scroll">
      {/* Floating Single Liquid Glass Card */}
      <div
        id="auth-form-panel"
        className="relative z-10 flex-1 flex items-center justify-center px-3.5 sm:px-6 py-6 sm:py-10 pb-[max(2rem,env(safe-area-inset-bottom))]"
      >
        <main
          className={`w-full mx-auto transition-[max-width] duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isRegister ? 'max-w-xl' : 'max-w-md'
          }`}
        >
          <div className="liquid-glass-shell overflow-hidden animate-card-enter">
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
        </main>
      </div>
      </div>
    </div>
  );
}
