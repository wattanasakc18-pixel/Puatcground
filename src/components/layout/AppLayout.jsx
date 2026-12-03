import { useState } from 'react';
import { NavLink, Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { Home, CalendarDays, ListChecks, Info, User, Menu, LogOut, ChevronDown, BarChart3, Users, Tags, MessageSquareWarning, CalendarCog, Bell, CheckCircle2, PlayCircle, CheckCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useEventNotifications } from '../../hooks/useEventNotifications.js';
import { signOut } from '../../api/auth.js';
import { fullName, fmtDate, fmtDateTime, todayStr } from '../../lib/format.js';
import Avatar from '../Avatar.jsx';
import Crest from '../Crest.jsx';
import Footer from './Footer.jsx';
import Modal from '../ui/Modal.jsx';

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
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const { notifications, unreadCount, markRead, markAllRead } = useEventNotifications();
  const role = profile?.role ?? 'student';
  const manageLinks = MANAGE_LINKS.filter((l) => l.roles.includes(role));

  const logout = async () => {
    await signOut();
    setMenuOpen(false);
    setProfileDropdownOpen(false);
    navigate('/login', { replace: true });
  };

  const navLinkClass = ({ isActive }) =>
    `px-3.5 py-2 rounded-xl text-sm font-medium transition-all whitespace-nowrap btn-press ${
      isActive
        ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-semibold shadow-sm shadow-cobalt/25'
        : 'text-ink/70 hover:text-cobalt hover:bg-cobalt/8'
    }`;

  return (
    <div className="min-h-screen flex flex-col pb-16 md:pb-0">
      <a
        href="#main"
        className="absolute left-2 top-2 z-[70] -translate-y-20 focus:translate-y-0 transition-transform bg-white border border-cobalt rounded-md px-3 py-2 text-sm font-medium"
      >
        ข้ามไปเนื้อหา
      </a>
      {(manageOpen || profileDropdownOpen || notifOpen) && (
        <div
          className="fixed inset-0 z-30"
          onClick={() => {
            setManageOpen(false);
            setProfileDropdownOpen(false);
            setNotifOpen(false);
          }}
          aria-hidden
        />
      )}
      <header className="sticky top-0 z-40 bg-white/85 backdrop-blur-md border-b border-line/80 shadow-[0_4px_20px_-8px_rgb(37_99_235/0.12)]">
        {/* แถบสีไล่ระดับด้านบนสุด */}
        <div className="h-1 w-full bg-gradient-to-r from-sky-400 via-indigo-500 to-fuchsia-500 animate-gradient" aria-hidden />
        <div className="max-w-6xl mx-auto px-4">
          <div className="flex items-center gap-3 h-14">
            {/* Logo */}
            <Link to="/" className="group flex items-center gap-2.5 shrink-0">
              <Crest className="w-9 h-9 shrink-0 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6" />
              <div className="leading-tight hidden sm:block">
                <span className="block font-display font-bold text-base bg-gradient-to-r from-blue-600 via-indigo-600 to-fuchsia-600 bg-clip-text text-transparent">
                  Puatc Ground
                </span>
                <span className="block text-[11px] text-ink/55 -mt-0.5">ระบบลงชื่อตัวแทนทำกิจกรรม · วิทยาลัยเทคนิคปัว</span>
              </div>
            </Link>

            {/* Divider */}
            <div className="hidden md:block w-px h-5 bg-line shrink-0 mx-1" />

            {/* Nav links — desktop */}
            <nav className="hidden md:flex items-center gap-1 flex-1 min-w-0" aria-label="เมนูหลัก">
              {MAIN_LINKS.map((l) => (
                <NavLink key={l.to} to={l.to} end={l.end} className={navLinkClass}>{l.label}</NavLink>
              ))}
              {manageLinks.length > 0 && (
                <div className="relative">
                  <button
                    onClick={() => setManageOpen((v) => !v)}
                    aria-expanded={manageOpen}
                    className={`px-3.5 py-2 rounded-xl text-sm font-medium flex items-center gap-1 whitespace-nowrap transition-all btn-press ${
                      manageOpen
                        ? 'bg-gradient-to-r from-indigo-600 to-fuchsia-600 text-white shadow-sm'
                        : 'text-ink/70 hover:text-cobalt hover:bg-cobalt/8'
                    }`}
                  >
                    จัดการ
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${manageOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {manageOpen && (
                      <div className="absolute left-0 top-full mt-2 z-50 bg-white border border-line/80 rounded-2xl shadow-xl py-1.5 px-1.5 min-w-48 animate-dropdown" style={{ transformOrigin: 'top left' }}>
                        {manageLinks.map((l) => (
                          <NavLink
                            key={l.to}
                            to={l.to}
                            onClick={() => setManageOpen(false)}
                            className={({ isActive }) =>
                              `flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                                isActive ? 'text-white bg-gradient-to-r from-blue-600 to-indigo-600 shadow-xs' : 'text-ink/80 hover:bg-cobalt/8 hover:text-cobalt'
                              }`
                            }
                          >
                            <l.icon className="w-4 h-4 shrink-0" /> {l.label}
                          </NavLink>
                        ))}
                      </div>
                  )}
                </div>
              )}
            </nav>

            {/* Right side */}
            <div className="ml-auto flex items-center gap-2 shrink-0">
              <span className="hidden lg:inline-flex items-center text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200/70 rounded-full px-3 py-1">
                {fmtDate(todayStr())}
              </span>

              {/* Notification Bell (Desktop + Mobile) */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen((v) => !v);
                    setManageOpen(false);
                    setProfileDropdownOpen(false);
                  }}
                  aria-expanded={notifOpen}
                  aria-label="การแจ้งเตือนกิจกรรม"
                  className="relative w-10 h-10 rounded-xl bg-white/80 hover:bg-cobalt/8 border border-line/80 hover:border-cobalt/30 flex items-center justify-center text-ink/75 hover:text-cobalt transition-all btn-press shadow-2xs"
                >
                  <Bell className="w-4 h-4 sm:w-[18px] sm:h-[18px]" aria-hidden />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-coral text-white text-[10px] font-bold flex items-center justify-center shadow-sm ring-2 ring-white tabular-nums">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="fixed sm:absolute right-3 sm:right-0 top-16 sm:top-full sm:mt-2 z-50 w-[calc(100vw-1.5rem)] sm:w-88 bg-white border border-line/85 rounded-2xl shadow-2xl overflow-hidden animate-dropdown">
                    <div className="px-4 py-3 border-b border-line/80 bg-gradient-to-r from-blue-50/90 via-indigo-50/80 to-fuchsia-50/70 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Bell className="w-4 h-4 text-cobalt" aria-hidden />
                        <span className="font-bold text-sm text-ink">แจ้งเตือนกิจกรรม</span>
                        {unreadCount > 0 && (
                          <span className="text-[11px] font-bold bg-cobalt text-white rounded-full px-2 py-0.5 tabular-nums">
                            {unreadCount} ใหม่
                          </span>
                        )}
                      </div>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllRead}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-cobalt hover:underline cursor-pointer"
                        >
                          <CheckCheck className="w-3.5 h-3.5" /> อ่านทั้งหมด
                        </button>
                      )}
                    </div>

                    {notifications.length === 0 ? (
                      <div className="px-4 py-8 text-center text-sm text-ink/55">
                        <Bell className="w-7 h-7 mx-auto mb-2 text-ink/25" aria-hidden />
                        <p className="font-medium text-ink/70">ยังไม่มีการแจ้งเตือน</p>
                        <p className="text-xs text-ink/50 mt-0.5">เมื่อกิจกรรมที่ลงชื่อเริ่มหรือสิ้นสุดจะแจ้งเตือนที่นี่</p>
                      </div>
                    ) : (
                      <ul className="max-h-80 overflow-y-auto divide-y divide-line/65">
                        {notifications.map((n) => (
                          <li key={n.id}>
                            <Link
                              to={`/events/${n.eventId}`}
                              onClick={() => {
                                markRead(n.id);
                                setNotifOpen(false);
                              }}
                              className={`flex items-start gap-3 px-4 py-3 hover:bg-surface/80 transition-colors ${
                                n.read ? 'opacity-70' : 'bg-cobalt/[0.03]'
                              }`}
                            >
                              <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                                n.type === 'team_added'
                                  ? 'bg-indigo-50 text-indigo-600 border border-indigo-200/70'
                                  : n.type === 'started'
                                    ? 'bg-emerald-50 text-emerald-600 border border-emerald-200/70'
                                    : 'bg-blue-50 text-cobalt border border-blue-200/70'
                              }`}>
                                {n.type === 'team_added'
                                  ? <Users className="w-4 h-4" aria-hidden />
                                  : n.type === 'started'
                                    ? <PlayCircle className="w-4 h-4" aria-hidden />
                                    : <CheckCircle2 className="w-4 h-4" aria-hidden />}
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <p className="text-xs font-bold text-ink">{n.title}</p>
                                  {!n.read && <span className="w-2 h-2 rounded-full bg-cobalt shrink-0" aria-hidden />}
                                </div>
                                <p className="text-xs text-ink/75 mt-0.5 leading-relaxed">{n.message}</p>
                                <p className="text-[11px] text-ink/45 mt-1">{fmtDateTime(new Date(n.timestamp).toISOString())}</p>
                              </div>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              {/* Desktop Profile Menu */}
              <div className="relative hidden md:block">
                <button
                  onClick={() => setProfileDropdownOpen((v) => !v)}
                  aria-expanded={profileDropdownOpen}
                  aria-label="เมนูโปรไฟล์"
                  className="flex items-center gap-2 px-2.5 py-1 rounded-xl bg-white/80 hover:bg-cobalt/8 border border-line/80 hover:border-cobalt/30 transition-all btn-press shadow-2xs"
                >
                  <Avatar url={profile?.avatar_url} name={fullName(profile)} size="w-7 h-7 text-xs" />
                  <span className="text-sm font-medium text-ink max-w-[130px] truncate">{fullName(profile)}</span>
                  <ChevronDown className={`w-3.5 h-3.5 text-ink/50 transition-transform duration-200 ${profileDropdownOpen ? 'rotate-180' : ''}`} />
                </button>

                {profileDropdownOpen && (
                    <div className="absolute right-0 top-full mt-2 z-50 bg-white border border-line/80 rounded-2xl shadow-xl py-2 min-w-58 overflow-hidden animate-dropdown">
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
                        {manageLinks.map((l) => (
                          <Link
                            key={l.to}
                            to={l.to}
                            onClick={() => setProfileDropdownOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-ink/80 hover:bg-cobalt/8 hover:text-cobalt"
                          >
                            <l.icon className="w-4 h-4 text-ink/50" /> {l.label}
                          </Link>
                        ))}
                        <div className="h-px bg-line my-1" />
                        <button
                          onClick={logout}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-coral hover:bg-coral/10 w-full font-medium"
                        >
                          <LogOut className="w-4 h-4" /> ออกจากระบบ
                        </button>
                      </div>
                    </div>
                )}
              </div>

              {/* Mobile hamburger button */}
              <button
                onClick={() => setMenuOpen(true)}
                aria-label="เปิดเมนู"
                className="md:hidden flex items-center gap-1 px-3 min-h-10 rounded-xl bg-cobalt/8 text-cobalt hover:bg-cobalt/15 text-sm font-medium btn-press"
              >
                <Menu className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </header>

      <main id="main" className="flex-1 w-full max-w-6xl mx-auto px-4 py-6 md:py-8">
        <div key={location.pathname} className="page-enter">
          {children ?? <Outlet />}
        </div>
      </main>

      <Footer />

      {/* แถบเมนูล่างสำหรับมือถือ */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/92 backdrop-blur-md border-t border-line/80 shadow-[0_-6px_24px_-8px_rgb(37_99_235/0.12)]" aria-label="เมนูหลัก">
        <div className="grid grid-cols-5">
          {MAIN_LINKS.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 min-h-15 py-1.5 text-[11px] transition-all active:scale-90 ${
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
                  <span>{l.label === 'กิจกรรมและลงชื่อ' ? 'กิจกรรม' : l.label}</span>
                </>
              )}
            </NavLink>
          ))}
          {/* โปรไฟล์ — กดที่รูปโปรไฟล์ */}
          <NavLink
            to="/profile"
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 min-h-15 py-1.5 text-[11px] transition-all active:scale-90 ${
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
            {manageLinks.map((l) => (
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
                <l.icon className="w-5 h-5" /> {l.label}
              </NavLink>
            ))}
          </div>
        )}

        {/* ออกจากระบบ */}
        <div className="mt-4 pt-3 border-t border-line">
          <button onClick={logout} className="flex items-center gap-3 px-3 min-h-11 rounded-xl hover:bg-coral/10 text-coral font-medium w-full">
            <LogOut className="w-5 h-5" /> ออกจากระบบ
          </button>
        </div>
      </Modal>
    </div>
  );
}
