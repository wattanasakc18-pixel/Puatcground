import { Suspense, useEffect, useRef, useState } from 'react';
import { Link, Navigate, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, LogIn, UserPlus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useAuthTransition } from '../../context/AuthTransitionContext.jsx';
import { AppSplashScreen } from '../ui/States.jsx';
import Crest from '../Crest.jsx';
import PurpleBackdrop from './PurpleBackdrop.jsx';

const ROUTE_ORDER = {
  '/login': 0,
  '/register': 1,
  '/forgot-password': 2,
};

/**
 * Layout ร่วมสำหรับหน้า /login, /register และ /forgot-password
 * - การ์ดสีขาวกลางจอคงอยู่ตลอดและปรับขนาดความกว้างอย่างนุ่มนวล (Morphing Card) เมื่อสลับ Login ↔ Register
 * - มีแถบสลับโหมด "เข้าสู่ระบบ / สมัครสมาชิก" แบบพื้นหลังสไลด์ (Sliding Pill) พร้อมอนิเมชันสไลด์ฟอร์มซ้าย–ขวาตามทิศทางจริง
 * - รองรับทุกขนาดจอ (มือถือ / iPad / คอม) และส่งต่อพารามิเตอร์ ?next=...&event=... ครบถ้วน
 */
export default function AuthLayout() {
  const { session, loading } = useAuth();
  const { isTransitioning } = useAuthTransition();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [completing, setCompleting] = useState(false);

  // ติดตามทิศทางการเปลี่ยนหน้าเพื่อเล่นอนิเมชันสไลด์ซ้าย/ขวาให้ตรงทิศทาง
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
    <div className="relative min-h-dvh flex flex-col overflow-x-hidden bg-gradient-to-br from-blue-600 via-indigo-700 to-violet-800 animate-gradient">
      <PurpleBackdrop />

      {/* Top Glass Header */}
      <header className="sticky top-0 z-30 bg-indigo-950/35 backdrop-blur-md border-b border-white/15">
        <div className="max-w-6xl mx-auto px-3 sm:px-5 h-15 sm:h-16 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2 sm:gap-2.5 min-w-0 group">
            <div className="p-1 rounded-xl bg-white/95 shadow-md shrink-0 transition-transform duration-300 group-hover:scale-105">
              <Crest className="w-7 h-7 sm:w-8 sm:h-8" />
            </div>
            <div className="leading-tight min-w-0">
              <span className="font-display font-bold text-[15px] sm:text-lg tracking-tight text-white block truncate">
                Puatc Ground
              </span>
              <span className="text-[10px] sm:text-[11px] text-sky-100/80 font-medium block truncate">
                วิทยาลัยเทคนิคปัว
              </span>
            </div>
          </Link>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 min-h-9 sm:min-h-10 px-3 sm:px-4 rounded-xl text-xs sm:text-sm font-semibold text-white bg-white/15 hover:bg-white/25 border border-white/28 backdrop-blur-sm whitespace-nowrap transition-all btn-press shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden />
            <CalendarDays className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 hidden sm:inline-block" aria-hidden />
            <span>ดูปฏิทินกิจกรรม</span>
          </Link>
        </div>
      </header>

      {/* Centered Morphing Auth Card */}
      <div
        id="auth-form-panel"
        className="relative z-10 flex-1 flex items-center justify-center px-3.5 sm:px-6 py-6 sm:py-10 pb-[max(2rem,env(safe-area-inset-bottom))]"
      >
        <main
          className={`w-full mx-auto transition-[max-width] duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isRegister ? 'max-w-xl' : 'max-w-md'
          }`}
        >
          <div className="w-full bg-white/97 backdrop-blur-xl rounded-3xl border border-white/65 shadow-[0_24px_64px_-16px_rgba(30,27,75,0.45)] overflow-hidden animate-card-enter">
            {/* แถบสี Aurora ด้านบนของการ์ด (คงอยู่ต่อเนื่องเมื่อสลับ Login ↔ Register) */}
            <div
              className="h-1.5 w-full bg-gradient-to-r from-sky-400 via-cobalt via-indigo-500 to-fuchsia-500 animate-gradient"
              aria-hidden
            />

            <div className="p-5 sm:p-8">
              {/* แถบสลับโหมด เข้าสู่ระบบ ↔ สมัครสมาชิก แบบพื้นหลังสไลด์สมูท */}
              {isLoginOrRegister && (
                <div
                  className="relative grid grid-cols-2 p-1 mb-6 rounded-2xl bg-bg/95 border border-line/90 shadow-inner"
                  role="tablist"
                  aria-label="สลับหน้าเข้าสู่ระบบและสมัครสมาชิก"
                >
                  <span
                    aria-hidden
                    className="absolute top-1 bottom-1 left-1 rounded-xl bg-gradient-to-r from-cobalt via-indigo-600 to-violet-600 shadow-md shadow-indigo-500/25 pointer-events-none will-change-transform transition-transform duration-350 ease-[cubic-bezier(0.22,1,0.36,1)]"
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
                    className={`relative z-10 min-h-10 rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors duration-200 ${
                      !isRegister ? 'text-white' : 'text-ink/65 hover:text-ink'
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
                    className={`relative z-10 min-h-10 rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors duration-200 ${
                      isRegister ? 'text-white' : 'text-ink/65 hover:text-ink'
                    }`}
                  >
                    <UserPlus className="w-4 h-4 shrink-0" aria-hidden />
                    <span>สมัครสมาชิก</span>
                  </button>
                </div>
              )}

              {/* ฟอร์มด้านในสไลด์เข้าซ้าย/ขวาตามทิศทางการสลับหน้า */}
              <Suspense
                fallback={
                  <div className="py-12 text-center text-sm text-ink/55 font-medium">
                    กำลังโหลดแบบฟอร์ม...
                  </div>
                }
              >
                <div key={pathname} className={slideAnimClass}>
                  <Outlet context={{ setCompleting }} />
                </div>
              </Suspense>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
