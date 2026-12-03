import { Link } from 'react-router-dom';
import { CalendarDays, Home, Info, ListChecks, MapPin, MessageSquarePlus, User } from 'lucide-react';
import Crest from '../Crest.jsx';

const QUICK_LINKS = [
  { to: '/', label: 'หน้าแรก', icon: Home },
  { to: '/events', label: 'กิจกรรมและลงชื่อ', icon: CalendarDays },
  { to: '/roster', label: 'รายชื่อตัวแทน', icon: ListChecks },
  { to: '/about', label: 'เกี่ยวกับเรา', icon: Info },
  { to: '/profile', label: 'โปรไฟล์ของฉัน', icon: User },
];

export default function Footer() {
  const thaiYear = new Date().getFullYear() + 543;

  return (
    <footer className="mt-10 bg-white/85 backdrop-blur-md border-t border-line/80">
      <div
        className="h-0.5 w-full bg-gradient-to-r from-sky-400/75 via-indigo-500/75 to-fuchsia-500/75"
        aria-hidden
      />

      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="grid gap-8 md:grid-cols-12 items-start">
          {/* Brand */}
          <div className="md:col-span-5 space-y-3">
            <Link to="/" className="inline-flex items-center gap-2.5 group">
              <Crest className="w-9 h-9 shrink-0 transition-transform duration-300 group-hover:scale-105" />
              <div className="leading-tight">
                <span className="font-bold text-base tracking-tight bg-gradient-to-r from-blue-600 via-indigo-600 to-fuchsia-600 bg-clip-text text-transparent block">
                  Puatc Ground
                </span>
                <span className="text-xs text-ink/60 font-medium">วิทยาลัยเทคนิคปัว</span>
              </div>
            </Link>
            <p className="text-xs sm:text-sm text-ink/65 leading-relaxed max-w-md">
              ระบบสารสนเทศศูนย์กลางรวบรวมปฏิทินกิจกรรม ประชาสัมพันธ์ข่าวสาร และลงชื่อตัวแทนทำกิจกรรมออนไลน์สำหรับนักเรียนนักศึกษาวิทยาลัยเทคนิคปัว
            </p>
          </div>

          {/* Quick links */}
          <div className="md:col-span-4 space-y-2.5">
            <h2 className="text-xs sm:text-sm font-bold text-ink">เมนูลัด</h2>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-2">
              {QUICK_LINKS.map((l) => (
                <li key={l.to}>
                  <Link
                    to={l.to}
                    className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-ink/70 hover:text-cobalt transition-colors font-medium"
                  >
                    <l.icon className="w-3.5 h-3.5 text-cobalt/75 shrink-0" aria-hidden />
                    <span>{l.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* College & Feedback */}
          <div className="md:col-span-3 space-y-2.5">
            <h2 className="text-xs sm:text-sm font-bold text-ink">ติดต่อและช่วยเหลือ</h2>
            <div className="space-y-2 text-xs sm:text-sm text-ink/70">
              <p className="flex items-start gap-1.5 leading-relaxed">
                <MapPin className="w-3.5 h-3.5 text-indigo-500 shrink-0 mt-0.5" aria-hidden />
                <span>วิทยาลัยเทคนิคปัว อ.ปัว จ.น่าน</span>
              </p>
              <Link
                to="/about"
                className="inline-flex items-center gap-1.5 text-cobalt font-semibold hover:underline"
              >
                <MessageSquarePlus className="w-3.5 h-3.5 shrink-0" aria-hidden />
                <span>ส่งคำติชม / แจ้งปัญหา</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-7 pt-5 border-t border-line/70 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-ink/55 text-center sm:text-left">
          <p>© {thaiYear} Puatc Ground · วิทยาลัยเทคนิคปัว</p>
          <p>ระบบลงชื่อตัวแทนทำกิจกรรมออนไลน์</p>
        </div>
      </div>
    </footer>
  );
}
