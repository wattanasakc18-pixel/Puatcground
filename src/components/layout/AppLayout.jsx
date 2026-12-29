import { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { NavLink, Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Home, CalendarDays, ListChecks, Info, User, Menu, LogOut, ChevronDown, BarChart3, Users, Tags, MessageSquareWarning, CalendarCog } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useAuthTransition } from '../../context/AuthTransitionContext.jsx';
import { useAdminPendingCounts } from '../../hooks/useQueries.js';
import { useRealtimeSync } from '../../hooks/useRealtimeSync.js';
import { signOut } from '../../api/auth.js';
import { fullName, fmtDate, todayStr } from '../../lib/format.js';
import Avatar from '../Avatar.jsx';
import Crest from '../Crest.jsx';
import Footer from './Footer.jsx';
import Modal from '../ui/Modal.jsx';
import { LoadingState } from '../ui/States.jsx';

const MAIN_LINKS = [
  { to: '/', label: 'หน้าแรก', icon: Home, end: true },
  { to: '/events', label: 'กิจกรรมและลงชื่อ', icon: CalendarDays },
  { to: '/roster', label: 'รายชื่อตัวแทน', icon: ListChecks },
  { to: '/about', label: 'เกี่ยวกับเรา', icon: Info },
];

const MANAGE_LINKS = [
  { to: '/admin/events', label: 'จัดการกิจกรรม', icon: CalendarCog, roles: ['admin', 'organizer'] },
  { to: '/reports', label: 'รายงาน', icon: BarChart3, roles: ['admin', 'organizer'] },
  { to: '/admin/users', label: 'ผู้ใช้', icon: Users, roles: ['admin'] },
  { to: '/admin/settings', label: 'หมวดและแผนก', icon: Tags, roles: ['admin'] },
  { to: '/admin/feedbacks', label: 'คำติชม', icon: MessageSquareWarning, roles: ['admin'] },
];

export default function AppLayout({ children }) {
  const { profile } = useAuth();
  const { enteringHome: enteringFromAuth, isTransitioning } = useAuthTransition();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  // ล็อกสถานะการเข้าจาก Login เพื่อกันไม่ให้สลับคลาสกลับเป็น page-enter แล้วหน้า Home กระพริบซ้ำตอนแอนิเมชันจบ
  const [enteredViaAuth, setEnteredViaAuth] = useState(() => isTransitioning || enteringFromAuth);
  const prevPathRef = useRef(location.pathname);

  useEffect(() => {
    if (enteringFromAuth || isTransitioning) {
      setEnteredViaAuth(true);
    }
  }, [enteringFromAuth, isTransitioning]);

  useEffect(() => {
    if (prevPathRef.current !== location.pathname) {
      prevPathRef.current = location.pathname;
      if (!isTransitioning && !enteringFromAuth) {
        setEnteredViaAuth(false);
      }
    }
  }, [location.pathname, isTransitioning, enteringFromAuth]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [pendingNavKey, setPendingNavKey] = useState(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const role = profile?.role ?? 'student';
  const isAdmin = role === 'admin';
  const manageLinks = MANAGE_LINKS.filter((l) => l.roles.includes(role));
  useRealtimeSync();

  // เลื่อนขึ้นบนสุดทันทีเมื่อสลับหน้า และปิดเมนู/ดรอปดาวน์ทั้งหมด
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    setMenuOpen(false);
    setManageOpen(false);
    setProfileDropdownOpen(false);
    setPendingNavKey(null);
  }, [location.pathname]);

  // กด Escape ปิดดรอปดาวน์บนเดสก์ท็อป
  useEffect(() => {
    if (!manageOpen && !profileDropdownOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setManageOpen(false);
        setProfileDropdownOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [manageOpen, profileDropdownOpen]);

  const adminCountsQuery = useAdminPendingCounts();
  const pendingEvents = isAdmin ? (adminCountsQuery.data?.pendingEvents ?? 0) : 0;
  const unreadFeedbacks = isAdmin ? (adminCountsQuery.data?.unreadFeedbacks ?? 0) : 0;
  const adminBadgeTotal = isAdmin ? (adminCountsQuery.data?.total ?? 0) : 0;

  const badgeForRoute = (to) => {
    if (!isAdmin) return 0;
    if (to === '/admin/events') return pendingEvents;
    if (to === '/admin/feedbacks') return unreadFeedbacks;
    return 0;
  };

  const logout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await signOut();
    } catch {
      // แม้ signOut มีปัญหาเครือข่าย ให้ล้างแคชและกลับหน้า login
    } finally {
      queryClient.clear();
      setMenuOpen(false);
      setManageOpen(false);
      setProfileDropdownOpen(false);
      setLoggingOut(false);
      navigate('/login', { replace: true });
    }
  };

  const navRef = useRef(null);
  const navItemRefs = useRef(new Map());
  const [pill, setPill] = useState({ left: 0, top: 0, width: 0, height: 0, visible: false });
  const [pillAnimated, setPillAnimated] = useState(false);

  const isManageRoute = location.pathname.startsWith('/admin') || location.pathname.startsWith('/reports');
  const activeNavKey = pendingNavKey
    ?? ((manageOpen || isManageRoute) && manageLinks.length > 0
      ? 'manage'
      : location.pathname === '/'
        ? '/'
        : location.pathname === '/events' || location.pathname.startsWith('/events/')
          ? '/events'
          : location.pathname === '/roster' || location.pathname.startsWith('/roster/')
            ? '/roster'
            : location.pathname === '/about' || location.pathname === '/about/'
              ? '/about'
              : null);

  const activeMobileIdx = location.pathname === '/'
    ? 0
    : location.pathname === '/events' || location.pathname.startsWith('/events/')
      ? 1
      : location.pathname === '/roster' || location.pathname.startsWith('/roster/')
        ? 2
        : location.pathname === '/about' || location.pathname === '/about/'
          ? 3
          : location.pathname === '/profile'
            ? 4
            : -1;

  const setNavItemRef = (key) => (el) => {
    if (el) navItemRefs.current.set(key, el);
    else navItemRefs.current.delete(key);
  };

  const measurePill = useCallback(() => {
    const navEl = navRef.current;
    if (!navEl || navEl.offsetWidth === 0) return; // ซ่อนอยู่บนมือถือ

    if (!activeNavKey) {
      setPill((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }

    const itemEl = navItemRefs.current.get(activeNavKey);
    if (!itemEl) return;

    // ใช้ offsetLeft/offsetTop/offsetWidth/offsetHeight เพื่อไม่ได้รับผลกระทบจาก transform: scale() ตอนกดปุ่ม
    let left = 0;
    let top = 0;
    let el = itemEl;
    while (el && el !== navEl) {
      left += el.offsetLeft;
      top += el.offsetTop;
      el = el.offsetParent;
    }
    let width = itemEl.offsetWidth;
    let height = itemEl.offsetHeight;
    if (el !== navEl) {
      const navRect = navEl.getBoundingClientRect();
      const itemRect = itemEl.getBoundingClientRect();
      left = itemRect.left - navRect.left;
      top = itemRect.top - navRect.top;
      width = itemRect.width;
      height = itemRect.height;
    }

    const next = { left, top, width, height, visible: true };
    setPill((prev) => (
      prev.visible === next.visible
      && Math.abs(prev.left - next.left) < 0.5
      && Math.abs(prev.top - next.top) < 0.5
      && Math.abs(prev.width - next.width) < 0.5
      && Math.abs(prev.height - next.height) < 0.5
        ? prev
        : next
    ));
  }, [activeNavKey]);

  useLayoutEffect(() => {
    measurePill();
  }, [measurePill, adminBadgeTotal, manageLinks.length]);

  // เปิด transition สไลด์หลังวาดเฟรมแรกเสร็จแล้ว และรีเซ็ตเมื่อ pill ซ่อน (เช่น หน้า /profile)
  useEffect(() => {
    if (!pill.visible) {
      setPillAnimated(false);
      return undefined;
    }
    let r2 = 0;
    const r1 = requestAnimationFrame(() => {
      r2 = requestAnimationFrame(() => setPillAnimated(true));
    });
    return () => {
      cancelAnimationFrame(r1);
      cancelAnimationFrame(r2);
    };
  }, [pill.visible]);

  useEffect(() => {
    const navEl = navRef.current;
    if (!navEl) return undefined;
    let rafId = 0;
    const onResize = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => measurePill());
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    ro?.observe(navEl);
    document.fonts?.ready?.then(onResize);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      ro?.disconnect();
    };
  }, [measurePill]);

  const navLinkClass = (to) => {
    const isActive = activeNavKey === to;
    return `relative z-10 px-2 lg:px-2.5 xl:px-3 py-2 rounded-xl text-[13px] lg:text-sm font-semibold transition-colors duration-200 whitespace-nowrap btn-press ${
      isActive
        ? 'text-white'
        : 'text-ink/70 hover:text-cobalt hover:bg-cobalt/8'
    }`;
  };

  return (
    <div className="min-h-dvh flex flex-col pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0">
      <a
        href="#main"
        className="absolute left-2 top-2 z-[70] -translate-y-20 focus:translate-y-0 transition-transform bg-white border border-cobalt rounded-md px-3 py-2 text-sm font-medium"
      >
        ข้ามไปเนื้อหา
      </a>
      {(manageOpen || profileDropdownOpen) && (
        <div
          className="fixed inset-0 z-30"
          onClick={() => {
            setManageOpen(false);
            setProfileDropdownOpen(false);
          }}
          aria-hidden
        />
      )}
      <header className={`sticky top-0 z-40 bg-white/95 border-b border-line/80 shadow-xs ${enteringFromAuth ? 'animate-nav-drop-in' : ''}`}>
        {/* แถบสีไล่ระดับด้านบนสุด */}
        <div className="h-1 w-full bg-gradient-to-r from-sky-400 via-indigo-500 to-fuchsia-500" aria-hidden />
        <div className="max-w-6xl xl:max-w-7xl mx-auto px-3 lg:px-4">
          <div className="flex items-center gap-2 lg:gap-3 h-14">
            {/* Logo */}
            <Link
              to="/"
              onClick={() => {
                setManageOpen(false);
                setProfileDropdownOpen(false);
                if (location.pathname !== '/') setPendingNavKey('/');
              }}
              className="group flex items-center gap-2 lg:gap-2.5 shrink-0"
            >
              <Crest className="w-8 h-8 lg:w-9 lg:h-9 shrink-0 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6" />
              <div className="leading-tight hidden sm:block">
                <span className="block font-display font-bold text-[15px] lg:text-base whitespace-nowrap bg-gradient-to-r from-blue-600 via-indigo-600 to-fuchsia-600 bg-clip-text text-transparent">
                  Puatc Ground
                </span>
                <span className="hidden xl:block text-[11px] text-ink/55 -mt-0.5 whitespace-nowrap">ระบบลงชื่อตัวแทนทำกิจกรรม · วิทยาลัยเทคนิคปัว</span>
              </div>
            </Link>

            {/* Divider */}
            <div className="hidden lg:block w-px h-5 bg-line shrink-0 mx-0.5 xl:mx-1" />

            {/* Nav links — desktop / tablet */}
            <nav ref={navRef} className="relative hidden md:flex items-center gap-0.5 lg:gap-1 flex-1 min-w-0" aria-label="เมนูหลัก">
              {/* แถบพื้นหลังสไลด์ตามเมนูที่เลือก */}
              <span
                aria-hidden
                style={{
                  transform: `translate3d(${pill.left}px, ${pill.top}px, 0)`,
                  width: `${pill.width}px`,
                  height: `${pill.height}px`,
                  opacity: pill.visible ? 1 : 0,
                  transition: pillAnimated
                    ? 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1), width 340ms cubic-bezier(0.22, 1, 0.36, 1), height 340ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease'
                    : 'opacity 200ms ease',
                }}
                className={`pointer-events-none absolute left-0 top-0 z-0 rounded-xl shadow-sm shadow-cobalt/25 will-change-transform ${
                  manageOpen
                    ? 'bg-gradient-to-r from-indigo-600 to-fuchsia-600'
                    : 'bg-gradient-to-r from-blue-600 to-indigo-600'
                }`}
              />
              {MAIN_LINKS.map((l) => (
                <NavLink
                  key={l.to}
                  ref={setNavItemRef(l.to)}
                  to={l.to}
                  end={l.end}
                  onClick={() => {
                    setManageOpen(false);
                    setProfileDropdownOpen(false);
                    if (l.to !== location.pathname) setPendingNavKey(l.to);
                  }}
                  className={() => navLinkClass(l.to)}
                >
                  {l.label}
                </NavLink>
              ))}
              {manageLinks.length > 0 && (
                <div className="relative">
                  <button
                    ref={setNavItemRef('manage')}
                    type="button"
                    onClick={() => {
                      setProfileDropdownOpen(false);
                      setManageOpen((v) => !v);
                    }}
                    aria-expanded={manageOpen}
                    className={`relative z-10 px-2 lg:px-2.5 xl:px-3 py-2 rounded-xl text-[13px] lg:text-sm font-semibold flex items-center gap-1 whitespace-nowrap transition-colors duration-200 btn-press ${
                      activeNavKey === 'manage'
                        ? 'text-white'
                        : 'text-ink/70 hover:text-cobalt hover:bg-cobalt/8'
                    }`}
                  >
                    จัดการ
                    {adminBadgeTotal > 0 && (
                      <span className="min-w-5 h-5 px-1.5 rounded-full bg-coral text-white text-[11px] font-bold inline-flex items-center justify-center shadow-2xs tabular-nums">
                        {adminBadgeTotal > 99 ? '99+' : adminBadgeTotal}
                      </span>
                    )}
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${manageOpen ? 'rotate-180' : ''}`} />
                  </button>
                  <div
                    aria-hidden={!manageOpen}
                    inert={!manageOpen}
                    className={`absolute left-0 top-full mt-2 z-50 bg-white border border-line/80 rounded-2xl shadow-xl py-1.5 px-1.5 min-w-52 origin-top-left will-change-transform transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      manageOpen
                        ? 'opacity-100 translate-y-0 scale-100 pointer-events-auto'
                        : 'opacity-0 -translate-y-1.5 scale-95 pointer-events-none'
                    }`}
                  >
                    {manageLinks.map((l) => {
                      const count = badgeForRoute(l.to);
                      return (
                        <NavLink
                          key={l.to}
                          to={l.to}
                          onClick={() => {
                            if (l.to !== location.pathname) setPendingNavKey('manage');
                            setManageOpen(false);
                          }}
                          className={({ isActive }) =>
                            `flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                              isActive ? 'text-white bg-gradient-to-r from-blue-600 to-indigo-600 shadow-xs' : 'text-ink/80 hover:bg-cobalt/8 hover:text-cobalt'
                            }`
                          }
                        >
                          <l.icon className="w-4 h-4 shrink-0" />
                          <span className="flex-1">{l.label}</span>
                          {count > 0 && (
                            <span className="min-w-5 h-5 px-1.5 rounded-full bg-coral text-white text-[11px] font-bold inline-flex items-center justify-center tabular-nums">
                              {count > 99 ? '99+' : count}
                            </span>
                          )}
                        </NavLink>
                      );
                    })}
                  </div>
                </div>
              )}
            </nav>

            {/* Right side */}
            <div className="ml-auto flex items-center gap-2 lg:gap-2.5 shrink-0">
              <span className="hidden xl:inline-flex items-center text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200/70 rounded-full px-3 py-1 whitespace-nowrap">
                {fmtDate(todayStr())}
              </span>

              {/* Desktop / Tablet Profile Menu */}
              <div className="relative hidden md:block">
                <button
                  onClick={() => {
                    setManageOpen(false);
                    setProfileDropdownOpen((v) => !v);
                  }}
                  aria-expanded={profileDropdownOpen}
                  aria-label="เมนูโปรไฟล์"
                  title={fullName(profile)}
                  className="flex items-center gap-1.5 lg:gap-2 px-1.5 lg:px-2.5 py-1 rounded-xl bg-white hover:bg-cobalt/8 border border-line/80 hover:border-cobalt/30 transition-all btn-press shadow-2xs"
                >
                  <Avatar url={profile?.avatar_url} name={fullName(profile)} size="w-7 h-7 text-xs" />
                  <span className="hidden lg:inline text-sm font-medium text-ink max-w-[120px] xl:max-w-[130px] truncate">{fullName(profile)}</span>
                  <ChevronDown className={`w-3.5 h-3.5 text-ink/50 shrink-0 transition-transform duration-200 ${profileDropdownOpen ? 'rotate-180' : ''}`} />
                </button>

                <div
                  aria-hidden={!profileDropdownOpen}
                  inert={!profileDropdownOpen}
                  className={`absolute right-0 top-full mt-2 z-50 bg-white border border-line/80 rounded-2xl shadow-xl py-2 min-w-58 overflow-hidden origin-top-right will-change-transform transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    profileDropdownOpen
                      ? 'opacity-100 translate-y-0 scale-100 pointer-events-auto'
                      : 'opacity-0 -translate-y-1.5 scale-95 pointer-events-none'
                  }`}
                >
                  <div className="px-4 py-2.5 border-b border-line bg-gradient-to-r from-blue-50 via-indigo-50 to-fuchsia-50">
                    <p className="font-semibold text-sm text-ink truncate">{fullName(profile)}</p>
                    <p className="text-xs text-ink/65 truncate mt-0.5">
                      {profile?.student_code ? `${profile.student_code} · ` : ''}{profile?.department_name || 'ไม่ระบุแผนก'}
                    </p>
                  </div>
                  <div className="p-1.5 space-y-0.5">
                    <Link
                      to="/profile"
                      onClick={() => setProfileDropdownOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-ink/80 hover:bg-cobalt/8 hover:text-cobalt font-medium"
                    >
                      <User className="w-4 h-4 text-cobalt" /> โปรไฟล์ของฉัน
                    </Link>
                    {manageLinks.map((l) => {
                      const count = badgeForRoute(l.to);
                      return (
                        <Link
                          key={l.to}
                          to={l.to}
                          onClick={() => {
                            if (l.to !== location.pathname) setPendingNavKey('manage');
                            setProfileDropdownOpen(false);
                          }}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-ink/80 hover:bg-cobalt/8 hover:text-cobalt"
                        >
                          <l.icon className="w-4 h-4 text-ink/50 shrink-0" />
                          <span className="flex-1">{l.label}</span>
                          {count > 0 && (
                            <span className="min-w-5 h-5 px-1.5 rounded-full bg-coral text-white text-[11px] font-bold inline-flex items-center justify-center tabular-nums">
                              {count > 99 ? '99+' : count}
                            </span>
                          )}
                        </Link>
                      );
                    })}
                    <div className="h-px bg-line my-1" />
                    <button
                      type="button"
                      disabled={loggingOut}
                      onClick={logout}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-coral hover:bg-coral/10 w-full font-medium disabled:opacity-50"
                    >
                      <LogOut className="w-4 h-4" /> ออกจากระบบ
                    </button>
                  </div>
                </div>
              </div>

              {/* Mobile hamburger button */}
              <button
                onClick={() => setMenuOpen(true)}
                aria-label="เปิดเมนู"
                className="relative md:hidden flex items-center gap-1 px-3 min-h-10 rounded-xl bg-cobalt/8 text-cobalt hover:bg-cobalt/15 text-sm font-medium btn-press"
              >
                <Menu className="w-5 h-5" />
                {adminBadgeTotal > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-coral text-white text-[10px] font-bold flex items-center justify-center shadow-sm ring-2 ring-white tabular-nums">
                    {adminBadgeTotal > 99 ? '99+' : adminBadgeTotal}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      </header>

      <main id="main" className="flex-1 w-full max-w-6xl mx-auto px-4 py-6 md:py-8">
        <Suspense fallback={<div className="min-h-[50vh] flex items-center justify-center"><LoadingState /></div>}>
          <div
            key={location.pathname}
            className={
              enteringFromAuth
                ? 'animate-home-zoom-in'
                : enteredViaAuth
                  ? ''
                  : 'page-enter'
            }
          >
            {children ?? <Outlet />}
          </div>
        </Suspense>
      </main>

      <Footer />

      {/* แถบเมนูล่างสำหรับมือถือ (รองรับ safe-area ของ iPhone Home Indicator) */}
      <nav className={`md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 border-t border-line/80 shadow-[0_-6px_24px_-8px_rgb(37_99_235/0.12)] pb-[env(safe-area-inset-bottom)] ${enteringFromAuth ? 'animate-bottom-bar-in' : ''}`} aria-label="เมนูหลัก">
        {/* แถบสไลด์ด้านบนของเมนูล่างมือถือ */}
        <div
          aria-hidden
          style={{
            transform: `translate3d(${Math.max(0, activeMobileIdx) * 100}%, 0, 0)`,
            opacity: activeMobileIdx >= 0 ? 1 : 0,
          }}
          className="pointer-events-none absolute top-0 left-0 w-1/5 flex justify-center transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
        >
          <span className="h-[3px] w-10 rounded-b-full bg-gradient-to-r from-blue-600 via-indigo-600 to-fuchsia-500" />
        </div>
        <div className="grid grid-cols-5">
          {MAIN_LINKS.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 min-h-15 py-1.5 text-[11px] transition-all duration-200 active:scale-95 ${
                  isActive ? 'text-cobalt font-semibold' : 'text-ink/50'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className={`px-3.5 py-1 rounded-full transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs'
                      : ''
                  }`}>
                    <l.icon className="w-5 h-5" aria-hidden />
                  </span>
                  <span className="whitespace-nowrap">
                    {l.label === 'กิจกรรมและลงชื่อ'
                      ? 'กิจกรรม'
                      : l.label === 'รายชื่อตัวแทน'
                        ? 'รายชื่อ'
                        : l.label}
                  </span>
                </>
              )}
            </NavLink>
          ))}
          {/* โปรไฟล์ — กดที่รูปโปรไฟล์ */}
          <NavLink
            to="/profile"
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 min-h-15 py-1.5 text-[11px] transition-all duration-200 active:scale-95 ${
                isActive ? 'text-cobalt font-semibold' : 'text-ink/50'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span className={`p-0.5 rounded-full transition-all ${isActive ? 'ring-2 ring-cobalt ring-offset-1' : ''}`}>
                  <Avatar url={profile?.avatar_url} name={fullName(profile)} size="w-6 h-6 text-[10px]" />
                </span>
                <span>โปรไฟล์</span>
              </>
            )}
          </NavLink>
        </div>
      </nav>

      {/* เมนูมือถือ: ข้อมูลผู้ใช้ + เมนูทั้งหมด + เมนูจัดการ + ออกจากระบบ */}
      <Modal open={menuOpen} onClose={() => setMenuOpen(false)} title="เมนู">
        <Link
          to="/profile"
          onClick={() => setMenuOpen(false)}
          className="flex items-center gap-3 p-3.5 rounded-2xl bg-gradient-to-r from-blue-50 via-indigo-50 to-fuchsia-50 hover:from-blue-100/80 hover:to-fuchsia-100/80 border border-indigo-200/70 transition-all mb-4 group"
        >
          <Avatar url={profile?.avatar_url} name={fullName(profile)} size="w-12 h-12 text-sm" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-ink group-hover:text-cobalt transition-colors truncate">{fullName(profile)}</p>
            <p className="text-xs text-ink/60 truncate">{profile?.department_name || 'ไม่ระบุแผนก'} · {profile?.level || 'ไม่ระบุระดับ'}</p>
            <span className="text-[11px] text-cobalt font-semibold mt-0.5 inline-block">แตะเพื่อดูโปรไฟล์ของคุณ →</span>
          </div>
        </Link>

        {/* เมนูหลัก */}
        <div className="space-y-1">
          <p className="text-xs font-bold text-ink/65 px-3 mb-1.5">เมนูหลัก</p>
          {MAIN_LINKS.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.end}
              onClick={() => setMenuOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 min-h-11 rounded-xl font-medium transition-all ${
                  isActive ? 'text-white bg-gradient-to-r from-blue-600 to-indigo-600 font-semibold shadow-xs' : 'text-ink/80 hover:bg-cobalt/8'
                }`
              }
            >
              <l.icon className="w-5 h-5" /> {l.label}
            </NavLink>
          ))}
          <NavLink
            to="/profile"
            onClick={() => setMenuOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 min-h-11 rounded-xl font-medium transition-all ${
                isActive ? 'text-white bg-gradient-to-r from-blue-600 to-indigo-600 font-semibold shadow-xs' : 'text-ink/80 hover:bg-cobalt/8'
              }`
            }
          >
            <User className="w-5 h-5" /> โปรไฟล์ของฉัน
          </NavLink>
        </div>

        {/* เมนูจัดการ (admin / organizer) */}
        {manageLinks.length > 0 && (
          <div className="space-y-1 mt-4 pt-3 border-t border-line">
            <p className="text-xs font-bold text-ink/65 px-3 mb-1.5">การจัดการ</p>
            {manageLinks.map((l) => {
              const count = badgeForRoute(l.to);
              return (
                <NavLink
                  key={l.to}
                  to={l.to}
                  onClick={() => setMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 min-h-11 rounded-xl font-medium transition-all ${
                      isActive ? 'text-white bg-gradient-to-r from-indigo-600 to-fuchsia-600 font-semibold shadow-xs' : 'text-ink/80 hover:bg-cobalt/8'
                    }`
                  }
                >
                  <l.icon className="w-5 h-5 shrink-0" />
                  <span className="flex-1">{l.label}</span>
                  {count > 0 && (
                    <span className="min-w-5 h-5 px-1.5 rounded-full bg-coral text-white text-[11px] font-bold inline-flex items-center justify-center tabular-nums">
                      {count > 99 ? '99+' : count}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </div>
        )}

        {/* ออกจากระบบ */}
        <div className="mt-4 pt-3 border-t border-line">
          <button
            type="button"
            disabled={loggingOut}
            onClick={logout}
            className="flex items-center gap-3 px-3 min-h-11 rounded-xl hover:bg-coral/10 text-coral font-medium w-full disabled:opacity-50"
          >
            <LogOut className="w-5 h-5" /> ออกจากระบบ
          </button>
        </div>
      </Modal>
    </div>
  );
}
