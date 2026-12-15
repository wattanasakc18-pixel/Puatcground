import { Suspense, useEffect, useState } from 'react';
import { Link, Navigate, Outlet, useLocation, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useAuthTransition } from '../../context/AuthTransitionContext.jsx';
import { AppSplashScreen } from '../ui/States.jsx';
import Crest from '../Crest.jsx';
import PurpleBackdrop from './PurpleBackdrop.jsx';

/**
 * Layout ร่วมสำหรับหน้า /login, /register และ /forgot-password
 * ใช้พื้นหลังสีม่วง-น้ำเงินเต็มหน้าจอแบบเดียวกับหน้าปฏิทินกิจกรรม (/)
 * เพื่อให้เปลี่ยนผ่านระหว่างหน้าปฏิทิน → สมัครสมาชิก / เข้าสู่ระบบ ได้ลื่นไหลและรองรับทุกขนาดจอ (มือถือ / iPad / คอม)
 */
export default function AuthLayout() {
  const { session, loading } = useAuth();
  const { isTransitioning } = useAuthTransition();
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  const [completing, setCompleting] = useState(false);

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

      {/* Centered Auth Card Area */}
      <div
        id="auth-form-panel"
        className="relative z-10 flex-1 flex items-center justify-center px-3.5 sm:px-6 py-6 sm:py-10 pb-[max(2rem,env(safe-area-inset-bottom))]"
      >
        <Suspense
          fallback={
            <div className="py-12 text-center text-sm text-sky-100/90 font-medium">
              กำลังโหลด...
            </div>
          }
        >
          <Outlet context={{ setCompleting }} />
        </Suspense>
      </div>
    </div>
  );
}
