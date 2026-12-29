import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Send, Info, Target, Eye, Phone, MessageSquarePlus, LogIn, MessageCircle, Camera, Globe, Clock, CalendarDays } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { sendFeedback } from '../api/feedbacks.js';
import { about } from '../content/about.js';
import { toThaiError } from '../lib/errors.js';
import Button from '../components/ui/Button.jsx';
import { Field, Textarea } from '../components/ui/Field.jsx';
import Footer from '../components/layout/Footer.jsx';
import Crest from '../components/Crest.jsx';
import { useToast } from '../components/ui/Toast.jsx';

const SECTIONS = [
  { key: 'intro',   icon: Info,   title: 'คำนำ',        accent: 'bg-cobalt/12 text-cobalt border-cobalt/20' },
  { key: 'purpose', icon: Target, title: 'จุดประสงค์',   accent: 'bg-leaf/12 text-leaf border-leaf/20' },
  { key: 'vision',  icon: Eye,    title: 'วิสัยทัศน์',    accent: 'bg-violet-500/12 text-violet-600 border-violet-500/20' },
  { key: 'contact', icon: Phone,  title: 'ข้อมูลติดต่อ', accent: 'bg-sun/12 text-sun border-sun/20' },
];

const CHANNEL_META = {
  facebook:  { icon: Globe,         pill: 'bg-blue-50 text-blue-700 border-blue-200/80 hover:bg-blue-100/80' },
  line:      { icon: MessageCircle, pill: 'bg-emerald-50 text-emerald-700 border-emerald-200/80 hover:bg-emerald-100/80' },
  instagram: { icon: Camera,        pill: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200/80 hover:bg-fuchsia-100/80' },
};

function Content() {
  const { session, user, profile } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    if (!message.trim()) { setError('กรุณาเขียนข้อความก่อนส่ง'); return; }
    setSending(true);
    setError('');
    try {
      await sendFeedback(user.id, message.trim());
      queryClient.invalidateQueries({ queryKey: ['feedbacks'] });
      queryClient.invalidateQueries({ queryKey: ['admin-pending-counts'] });
      toast('ส่งคำติชมถึงผู้ดูแลระบบแล้ว ขอบคุณสำหรับข้อเสนอแนะ');
      setMessage('');
    } catch (err) {
      setError(toThaiError(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">

      {/* Hero */}
      <div className="relative isolate overflow-hidden bg-gradient-to-br from-blue-600 via-indigo-600 to-fuchsia-600 rounded-3xl p-6 sm:p-8 text-white shadow-xl shadow-indigo-600/25">
        {/* แสงออโรร่าแบบ radial-gradient คงที่ (ไม่ใช้ blur-3xl + animate-float + animate-gradient เพื่อกันกระพริบบน Chrome Windows) */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: [
              'radial-gradient(360px circle at 10% 8%, rgba(103, 232, 249, 0.34), transparent 68%)',
              'radial-gradient(420px circle at 92% 96%, rgba(252, 211, 77, 0.24), transparent 68%)',
              'radial-gradient(280px circle at 56% 45%, rgba(244, 114, 182, 0.24), transparent 68%)',
            ].join(', '),
          }}
          aria-hidden
        />
        {/* ตราสัญลักษณ์วิทยาลัยเทคนิคปัวซ้อนเป็น overlay (สไตล์เดียวกับแบนเนอร์หน้า Profile) */}
        <div
          className="absolute inset-0 flex items-center justify-end pr-2 sm:pr-10 pointer-events-none select-none"
          aria-hidden
        >
          <div className="w-40 h-40 sm:w-52 sm:h-52 rounded-full border border-white/15 bg-white/[0.04] flex items-center justify-center translate-x-6 sm:translate-x-0">
            <img
              src="/logo.png"
              alt=""
              decoding="async"
              className="w-32 h-32 sm:w-40 sm:h-40 object-contain opacity-22 grayscale brightness-125"
            />
          </div>
        </div>
        {/* dot pattern overlay */}
        <div
          className="absolute inset-0 opacity-20 pointer-events-none"
          style={{
            backgroundImage: 'radial-gradient(circle at 25% 25%, white 1.5px, transparent 1.5px), radial-gradient(circle at 75% 75%, white 1.5px, transparent 1.5px)',
            backgroundSize: '34px 34px',
          }}
        />
        <div className="relative animate-fade-up">
          <span className="inline-flex items-center text-xs font-semibold text-white bg-white/22 border border-white/35 rounded-full px-3.5 py-1 mb-3 shadow-xs">
            Puatc Ground · วิทยาลัยเทคนิคปัว
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold drop-shadow-xs">เกี่ยวกับเรา</h1>
          <p className="text-white/90 mt-2 text-sm max-w-lg leading-relaxed">
            ระบบลงชื่อตัวแทนทำกิจกรรม สำหรับนักเรียน นักศึกษา
          </p>
        </div>
      </div>

      {/* Info cards 2×2 */}
      <div className="grid md:grid-cols-2 gap-4">
        {SECTIONS.map(({ key, icon: Icon, title, accent }, idx) => (
          <div
            key={key}
            style={{ animationDelay: `${(idx + 1) * 60}ms` }}
            className="bg-white rounded-2xl border border-line/85 p-5 space-y-3 card-hover animate-fade-up flex flex-col"
          >
            <div className="flex items-center gap-2.5">
              <span className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${accent}`}>
                <Icon className="w-4 h-4" />
              </span>
              <h2 className="font-bold text-ink">{title}</h2>
            </div>

            {key === 'contact' ? (
              <div className="space-y-3 flex-1">
                <div className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-medium text-ink/70 bg-amber-50/70 border border-amber-200/70 rounded-xl px-2.5 sm:px-3 py-1.5">
                  <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden />
                  <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 leading-snug">
                    {about.contact.split(' · ').map((part, i, arr) => (
                      <span key={part} className="whitespace-nowrap">
                        {part}
                        {i < arr.length - 1 && <span className="ml-1.5 text-amber-500/70" aria-hidden>·</span>}
                      </span>
                    ))}
                  </span>
                </div>

                {Array.isArray(about.developers) && about.developers.length > 0 && (
                  <div className="space-y-2.5">
                    {about.developers.map((dev) => (
                      <div key={dev.name} className="rounded-2xl bg-surface/75 border border-line/75 p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="text-sm font-bold text-ink">{dev.name}</span>
                          {dev.phone && (
                            <a
                              href={dev.phoneHref || `tel:${dev.phone.replace(/\D/g, '')}`}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-cobalt bg-white border border-cobalt/20 rounded-full px-2.5 py-1 hover:bg-cobalt/5 transition-colors tabular-nums"
                            >
                              <Phone className="w-3 h-3" aria-hidden />
                              {dev.phone}
                            </a>
                          )}
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          {(dev.channels ?? []).map((ch) => {
                            const meta = CHANNEL_META[ch.type] ?? CHANNEL_META.facebook;
                            const ChIcon = meta.icon;
                            return (
                              <a
                                key={ch.label}
                                href={ch.href}
                                target="_blank"
                                rel="noreferrer"
                                className={`inline-flex items-center justify-center gap-1.5 text-xs font-semibold rounded-xl border px-2 py-2 transition-colors ${meta.pill}`}
                              >
                                <ChIcon className="w-3.5 h-3.5 shrink-0" aria-hidden />
                                <span className="truncate">{ch.label}</span>
                              </a>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-ink/75 text-sm whitespace-pre-line leading-relaxed">{about[key]}</p>
            )}
          </div>
        ))}
      </div>

      {/* Feedback */}
      <div className="relative bg-white rounded-3xl border border-line/85 shadow-sm overflow-hidden animate-fade-up stagger-5">
        <div className="h-1.5 bg-gradient-to-r from-cobalt via-indigo-500 to-fuchsia-500" aria-hidden />
        <div className="p-6 sm:p-8 space-y-5">
          <div className="flex items-start gap-3.5">
            <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/25 flex items-center justify-center shrink-0">
              <MessageSquarePlus className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-bold text-lg text-ink leading-snug">ส่งคำติชมถึงผู้ดูแลระบบ</h2>
              <p className="text-sm text-ink/60 mt-0.5 leading-relaxed">
                มีอะไรอยากแนะนำหรือรายงานปัญหา บอกเราได้เลย
              </p>
            </div>
          </div>

          {!session || !profile ? (
            <div className="rounded-2xl bg-gradient-to-r from-blue-50/80 via-indigo-50/70 to-fuchsia-50/60 border border-indigo-200/60 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-sm text-ink/75 font-medium">
                กรุณาเข้าสู่ระบบก่อนส่งคำติชมถึงผู้ดูแลระบบ
              </p>
              <Link to="/login" className="shrink-0">
                <Button variant="primary" size="sm">
                  <LogIn className="w-4 h-4" /> เข้าสู่ระบบ
                </Button>
              </Link>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <Field label="ข้อความ" required error={error}>
                <Textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="บอกเราได้ว่าอยากให้มีอะไรปรับปรุง หรือพบปัญหาตรงไหน..."
                  maxLength={2000}
                  className="min-h-32 bg-surface/60 focus:bg-white transition-colors"
                />
              </Field>
              <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <span className="text-xs text-ink/45 tabular-nums">
                  {message.length.toLocaleString()} / 2,000 ตัวอักษร
                </span>
                <Button type="submit" loading={sending} className="w-full sm:w-auto">
                  <Send className="w-4 h-4" /> ส่งคำติชม
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>

    </div>
  );
}

// เข้าได้ทั้งก่อนและหลัง login (หลัง login จะครอบด้วย AppLayout จาก MainShell ใน App.jsx)
export default function AboutPage() {
  const { session, profile, loading } = useAuth();
  if (!loading && session && profile) {
    return <Content />;
  }
  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-40 bg-white/95 border-b border-line/80 shadow-2xs">
        <div className="h-0.5 w-full bg-gradient-to-r from-sky-400 via-indigo-500 to-fuchsia-500" aria-hidden />
        <div className="max-w-6xl mx-auto px-3 sm:px-4 h-15 sm:h-16 flex items-center justify-between gap-2 sm:gap-3">
          <Link to="/" className="flex items-center gap-2 sm:gap-2.5 min-w-0 group">
            <Crest className="w-8 h-8 sm:w-9 sm:h-9 shrink-0 transition-transform duration-300 group-hover:scale-105" />
            <div className="leading-tight min-w-0">
              <span className="font-display font-bold text-[15px] sm:text-lg tracking-tight bg-gradient-to-r from-blue-600 via-indigo-600 to-fuchsia-600 bg-clip-text text-transparent block truncate">
                Puatc Ground
              </span>
              <span className="text-[10px] sm:text-[11px] text-ink/60 font-medium block truncate">วิทยาลัยเทคนิคปัว</span>
            </div>
          </Link>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Link
              to="/"
              className="inline-flex items-center justify-center gap-1.5 min-h-9 sm:min-h-10 px-2.5 sm:px-3.5 rounded-xl text-xs sm:text-sm font-semibold text-cobalt bg-cobalt/8 hover:bg-cobalt/15 border border-cobalt/20 whitespace-nowrap transition-all btn-press"
            >
              <CalendarDays className="w-4 h-4 shrink-0 hidden sm:inline-block" aria-hidden />
              <span>ปฏิทินกิจกรรม</span>
            </Link>
            <Link
              to="/login"
              className="shine-hover inline-flex items-center justify-center gap-1.5 min-h-9 sm:min-h-10 px-3 sm:px-4 rounded-xl text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-cobalt via-indigo-600 to-violet-600 hover:brightness-105 shadow-sm shadow-indigo-500/25 hover:shadow-md hover:-translate-y-0.5 whitespace-nowrap transition-all btn-press"
            >
              <LogIn className="w-4 h-4 shrink-0 hidden sm:inline-block" aria-hidden />
              <span>เข้าสู่ระบบ</span>
            </Link>
          </div>
        </div>
      </header>
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 py-6"><Content /></main>
      <Footer />
    </div>
  );
}
