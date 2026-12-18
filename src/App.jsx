import { Component, lazy, Suspense, useEffect } from 'react';
import { Routes, Route, Navigate, Link, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ShieldX } from 'lucide-react';
import { isSupabaseConfigured } from './lib/supabase.js';
import { signOut } from './api/auth.js';
import { useAuth } from './context/AuthContext.jsx';
import { useAuthTransition } from './context/AuthTransitionContext.jsx';
import AppLayout from './components/layout/AppLayout.jsx';
import { AppSplashScreen, BootSplash, ErrorState, LoadingState } from './components/ui/States.jsx';
import Button from './components/ui/Button.jsx';
import NetworkStatusBanner from './components/NetworkStatusBanner.jsx';

// Route-level code splitting ลดขนาด bundle เริ่มต้นให้โหลดไวแม้มีผู้ใช้พร้อมกัน 1,500–2,500 คน
const HomePage = lazy(() => import('./pages/HomePage.jsx'));
const PublicCalendarPage = lazy(() => import('./pages/PublicCalendarPage.jsx'));
const AboutPage = lazy(() => import('./pages/AboutPage.jsx'));
const EventsPage = lazy(() => import('./pages/events/EventsPage.jsx'));
const EventDetailPage = lazy(() => import('./pages/events/EventDetailPage.jsx'));
const RosterPage = lazy(() => import('./pages/roster/RosterPage.jsx'));
const ProfilePage = lazy(() => import('./pages/profile/ProfilePage.jsx'));
const ReportsPage = lazy(() => import('./pages/reports/ReportsPage.jsx'));
const AdminEventsPage = lazy(() => import('./pages/admin/AdminEventsPage.jsx'));
const EventEditorPage = lazy(() => import('./pages/admin/EventEditorPage.jsx'));
const SettingsPage = lazy(() => import('./pages/admin/SettingsPage.jsx'));
const UsersPage = lazy(() => import('./pages/admin/UsersPage.jsx'));
const FeedbacksPage = lazy(() => import('./pages/admin/FeedbacksPage.jsx'));

function ConfigNotice() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-line p-6 max-w-md space-y-3">
        <h1 className="text-xl font-bold">ยังไม่ได้ตั้งค่าการเชื่อมต่อ</h1>
        <ol className="list-decimal list-inside space-y-2 text-sm text-ink/80">
          <li>คัดลอกไฟล์ <code className="bg-bg px-1 rounded">.env.example</code> เป็น <code className="bg-bg px-1 rounded">.env</code></li>
          <li>ใส่ค่า VITE_SUPABASE_URL และ VITE_SUPABASE_PUBLISHABLE_KEY จาก Supabase Dashboard</li>
          <li>หยุดแล้วรัน <code className="bg-bg px-1 rounded">npm run dev</code> ใหม่</li>
        </ol>
        <p className="text-sm text-ink/60">ดูรายละเอียดใน README.md</p>
      </div>
    </div>
  );
}

function RouteCanonical() {
  const { pathname } = useLocation();
  useEffect(() => {
    const link = document.querySelector('link[rel="canonical"]');
    if (link) {
      link.setAttribute('href', `https://puatcground.vercel.app${pathname === '/' ? '/' : pathname}`);
    }
  }, [pathname]);
  return null;
}

function RequireAuth({ children }) {
  const { session, profile, loading, refreshProfile } = useAuth();
  const { isTransitioning } = useAuthTransition();
  const navigate = useNavigate();
  const location = useLocation();
  if (loading) return isTransitioning ? null : <AppSplashScreen text="กำลังเข้าสู่ระบบ..." />;
  if (!session) {
    const target = `${location.pathname}${location.search}`;
    const loginUrl = target && target !== '/' ? `/login?next=${encodeURIComponent(target)}` : '/login';
    return <Navigate to={loginUrl} replace />;
  }
  if (!profile) {
    const handleSignOut = async () => {
      try { await signOut(); } catch { /* ignore */ }
      navigate('/login', { replace: true });
    };
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="space-y-3 text-center max-w-md w-full">
          <ErrorState message="โหลดโปรไฟล์ไม่สำเร็จ" onRetry={() => refreshProfile()} />
          <Button variant="ghost" onClick={handleSignOut}>ออกจากระบบเพื่อเข้าสู่ระบบใหม่</Button>
        </div>
      </div>
    );
  }
  return children;
}

function Forbidden() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-20 text-center">
      <div className="w-14 h-14 rounded-2xl bg-coral/10 flex items-center justify-center">
        <ShieldX className="w-7 h-7 text-coral" />
      </div>
      <h1 className="text-xl font-bold">ไม่มีสิทธิ์เข้าถึง</h1>
      <p className="text-ink/60 text-sm">หน้านี้สำหรับบทบาทที่ได้รับสิทธิ์เท่านั้น</p>
      <Link to="/"><Button variant="secondary">กลับหน้าแรก</Button></Link>
    </div>
  );
}

export function RequireRole({ roles, children }) {
  const { profile } = useAuth();
  if (!roles.includes(profile?.role)) return <Forbidden />;
  return children;
}

class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-4">
          <ErrorState
            message="โหลดหน้าเว็บไม่สำเร็จ อาจมีการอัปเดตเวอร์ชันใหม่ กรุณารีเฟรชหน้าเว็บ"
            onRetry={() => window.location.reload()}
          />
        </div>
      );
    }
    return this.props.children;
  }
}

const AUTH_PATHS = new Set(['/login', '/register', '/forgot-password']);

function MainShell() {
  const { session, profile, loading } = useAuth();
  const { isTransitioning, completing } = useAuthTransition();
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  const isAbout = pathname === '/about' || pathname === '/about/';
  const isHome = pathname === '/' || pathname === '';
  const isAuthRoute = AUTH_PATHS.has(pathname);

  // หน้าปฏิทินสาธารณะ (/) + แผงเข้าสู่ระบบ/สมัครสมาชิก/ลืมรหัสผ่านที่สไลด์ออกมาจากฝั่งขวาในหน้าเดียวกัน
  if (isHome || isAuthRoute) {
    if (loading && !completing && !isTransitioning) {
      return <AppSplashScreen text={pathname === '/login' ? 'กำลังเข้าสู่ระบบ...' : 'กำลังเตรียมหน้าเว็บไซต์...'} />;
    }
    if (session && isAuthRoute && !completing && !isTransitioning) {
      const rawNext = searchParams.get('next') || '';
      const safeNext = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/';
      return <Navigate to={safeNext} replace />;
    }
    const holdGuestView = !session || (isAuthRoute && (isTransitioning || completing));
    if (holdGuestView) {
      return (
        <Suspense fallback={<div className="min-h-[60vh] flex items-center justify-center"><LoadingState /></div>}>
          <PublicCalendarPage authMode={isAuthRoute ? pathname.slice(1) : null} />
        </Suspense>
      );
    }
  }

  // หน้า /about เปิดได้ทั้งก่อนและหลังเข้าสู่ระบบ:
  // เมื่อเข้าสู่ระบบแล้ว ใช้ AppLayout ตัวเดียวกับทุกหน้า เพื่อไม่ให้ Navbar unmount ตอนสลับไป/กลับหน้า /about
  if (isAbout && (loading || !session || !profile)) {
    return (
      <Suspense fallback={<div className="min-h-[60vh] flex items-center justify-center"><LoadingState /></div>}>
        <Outlet />
      </Suspense>
    );
  }
  return <RequireAuth><AppLayout /></RequireAuth>;
}

export default function App() {
  const { loading } = useAuth();
  if (!isSupabaseConfigured) return <ConfigNotice />;
  return (
    <AppErrorBoundary>
      <BootSplash ready={!loading} />
      <RouteCanonical />
      <NetworkStatusBanner />
      <Suspense fallback={<div className="min-h-[60vh] flex items-center justify-center"><LoadingState /></div>}>
        <Routes>
          <Route element={<MainShell />}>
            <Route index element={<HomePage />} />
            <Route path="login" element={null} />
            <Route path="register" element={null} />
            <Route path="forgot-password" element={null} />
            <Route path="about" element={<AboutPage />} />
            <Route path="events" element={<EventsPage />} />
            <Route path="events/:eventId" element={<EventDetailPage />} />
            <Route path="roster" element={<RosterPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="reports" element={<RequireRole roles={['admin', 'organizer']}><ReportsPage /></RequireRole>} />
            <Route path="admin/events" element={<RequireRole roles={['admin', 'organizer']}><AdminEventsPage /></RequireRole>} />
            <Route path="admin/events/new" element={<RequireRole roles={['admin', 'organizer']}><EventEditorPage /></RequireRole>} />
            <Route path="admin/events/:id/edit" element={<RequireRole roles={['admin', 'organizer']}><EventEditorPage /></RequireRole>} />
            <Route path="admin/settings" element={<RequireRole roles={['admin']}><SettingsPage /></RequireRole>} />
            <Route path="admin/users" element={<RequireRole roles={['admin']}><UsersPage /></RequireRole>} />
            <Route path="admin/feedbacks" element={<RequireRole roles={['admin']}><FeedbacksPage /></RequireRole>} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </AppErrorBoundary>
  );
}