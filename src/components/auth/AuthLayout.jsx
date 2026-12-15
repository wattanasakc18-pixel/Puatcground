import { Suspense, useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useAuthTransition } from '../../context/AuthTransitionContext.jsx';
import { AppSplashScreen, LoadingState } from '../ui/States.jsx';
import AuthPanel from './AuthPanel.jsx';

/**
 * Layout ร่วมสำหรับหน้า /login, /register และ /forgot-password
 * - ทำให้ฝั่งซ้าย (AuthPanel) คงอยู่ตลอดเมื่อสลับไปหน้า ลืมรหัสผ่าน / สมัครสมาชิก (ไม่กระพริบและไม่เล่นอนิเมชันซ้ำ)
 * - ตอนเข้าหน้า /login ครั้งแรกจะเล่นอนิเมชันทั้ง 2 ฝั่งเหมือนเดิม
 */
export default function AuthLayout() {
  const { session, loading } = useAuth();
  const { isTransitioning } = useAuthTransition();
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  const [completing, setCompleting] = useState(false);
  // เล่นอนิเมชันฝั่งซ้ายเฉพาะตอนเข้าหน้า /login ครั้งแรกเท่านั้น
  const [animateLeft] = useState(() => pathname === '/login');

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

  return (
    <div className="min-h-dvh grid lg:grid-cols-2 bg-bg pb-[env(safe-area-inset-bottom)]">
      <div className="lg:sticky lg:top-0 lg:h-dvh lg:overflow-y-auto">
        <AuthPanel
          note={isRegister ? 'สมัครครั้งเดียว ใช้ลงชื่อได้ทุกกิจกรรม' : undefined}
          animate={animateLeft}
        />
      </div>
      <div id="auth-form-panel" className="flex flex-col justify-center">
        <Suspense fallback={<div className="flex items-center justify-center p-10 min-h-[60vh]"><LoadingState /></div>}>
          <Outlet context={{ setCompleting }} />
        </Suspense>
      </div>
    </div>
  );
}
