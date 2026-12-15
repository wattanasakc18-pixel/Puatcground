import { useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { ArrowRight, CalendarCheck2, Eye, EyeOff, IdCard, Lock } from 'lucide-react';
import { useAuthTransition } from '../../context/AuthTransitionContext.jsx';
import { signIn } from '../../api/auth.js';
import { toThaiError } from '../../lib/errors.js';
import Button from '../../components/ui/Button.jsx';
import { Field, Input } from '../../components/ui/Field.jsx';
import Crest from '../../components/Crest.jsx';

export default function LoginPage() {
  const { setCompleting } = useOutletContext() ?? {};
  const { triggerAuthTransition } = useAuthTransition();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const submitBtnRef = useRef(null);
  const [studentCode, setStudentCode] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [errorTick, setErrorTick] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const rawNext = searchParams.get('next') || '';
  const nextPath = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/';
  const selectedEventTitle = searchParams.get('event') || '';

  const showError = (msg) => {
    setError(msg);
    setErrorTick((n) => n + 1);
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!studentCode.trim() || !password) {
      showError('กรุณากรอกรหัสนักศึกษาและรหัสผ่าน');
      return;
    }
    setSubmitting(true);
    setCompleting?.(true);
    try {
      await signIn(studentCode, password);
      triggerAuthTransition(submitBtnRef.current, () => navigate(nextPath, { replace: true }));
    } catch (err) {
      showError(toThaiError(err));
      setCompleting?.(false);
      setSubmitting(false);
    }
  };

  return (
    <main className="w-full max-w-md mx-auto">
      <div className="w-full bg-white/97 backdrop-blur-xl rounded-3xl border border-white/65 shadow-[0_24px_64px_-16px_rgba(30,27,75,0.45)] overflow-hidden animate-card-enter">
        {/* แถบสี Aurora ด้านบนของการ์ด */}
        <div
          className="h-1.5 w-full bg-gradient-to-r from-sky-400 via-cobalt via-indigo-500 to-fuchsia-500 animate-gradient"
          aria-hidden
        />

        <div className="p-6 sm:p-8">
          {/* Header พร้อมตราวิทยาลัย */}
          <div className="flex items-center gap-3.5 mb-5 animate-fade-up stagger-1">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-50 via-blue-50 to-indigo-100 border border-cobalt/15 flex items-center justify-center shadow-sm ring-4 ring-cobalt/6 shrink-0">
              <Crest className="w-8 h-8" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-2xl sm:text-[28px] font-bold text-ink leading-tight">
                เข้าสู่ระบบ
              </h1>
              <p className="text-ink/60 text-xs sm:text-sm mt-0.5">
                ใช้รหัสนักศึกษาและรหัสผ่านที่สมัครไว้
              </p>
            </div>
          </div>

          {selectedEventTitle && (
            <div className="mb-5 flex items-start gap-2.5 rounded-2xl bg-cobalt/8 border border-cobalt/20 px-3.5 py-2.5 text-xs text-cobalt animate-scale-in">
              <CalendarCheck2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden />
              <p className="leading-relaxed">
                เข้าสู่ระบบแล้วจะพาไปที่กิจกรรม <strong className="font-bold">"{selectedEventTitle}"</strong> ทันที
              </p>
            </div>
          )}

          <form onSubmit={submit} className="space-y-4">
            {error && (
              <p
                key={errorTick}
                role="alert"
                className="text-sm text-coral bg-coral/10 border border-coral/25 rounded-xl px-3.5 py-2.5 animate-shake"
              >
                {error}
              </p>
            )}

            <div className="animate-fade-up stagger-2">
              <Field label="รหัสนักศึกษา" htmlFor="student_code">
                <div className="relative group">
                  <IdCard
                    className="w-4.5 h-4.5 text-ink/40 group-focus-within:text-cobalt group-focus-within:scale-110 transition-all absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden
                  />
                  <Input
                    id="student_code"
                    value={studentCode}
                    onChange={(e) => setStudentCode(e.target.value)}
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    placeholder="กรอกรหัสนักศึกษา 11 หลัก"
                    className="pl-11 min-h-12 transition-all duration-200 focus:shadow-[0_0_0_4px_rgba(37,99,235,0.12)]"
                  />
                </div>
              </Field>
            </div>

            <div className="animate-fade-up stagger-3">
              <Field label="รหัสผ่าน" htmlFor="password">
                <div className="relative group">
                  <Lock
                    className="w-4.5 h-4.5 text-ink/40 group-focus-within:text-cobalt group-focus-within:scale-110 transition-all absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden
                  />
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    placeholder="กรอกรหัสผ่าน"
                    className="pl-11 pr-12 min-h-12 transition-all duration-200 focus:shadow-[0_0_0_4px_rgba(37,99,235,0.12)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-xl flex items-center justify-center text-ink/45 hover:text-cobalt hover:bg-cobalt/8 transition-colors btn-press"
                  >
                    {showPassword ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
                  </button>
                </div>
              </Field>
            </div>

            <div className="flex justify-end -mt-1 animate-fade-up stagger-4">
              <Link
                to={`/forgot-password${location.search}`}
                className="text-xs font-semibold text-cobalt hover:text-indigo-700 hover:underline transition-colors"
              >
                ลืมรหัสผ่าน?
              </Link>
            </div>

            <div ref={submitBtnRef} className="animate-fade-up stagger-4">
              <Button
                type="submit"
                loading={submitting}
                className="shine-hover group w-full min-h-12 text-base rounded-xl shadow-md shadow-cobalt/25 hover:shadow-lg hover:shadow-indigo-500/30 hover:-translate-y-0.5 flex items-center justify-center gap-2 transition-all"
              >
                <span>เข้าสู่ระบบ</span>
                {!submitting && (
                  <ArrowRight className="w-4.5 h-4.5 transition-transform duration-200 group-hover:translate-x-1" aria-hidden />
                )}
              </Button>
            </div>
          </form>

          <div className="mt-6 pt-5 border-t border-line/70 text-center animate-fade-up stagger-5">
            <p className="text-sm text-ink/60">
              ยังไม่มีบัญชี?{' '}
              <Link
                to={`/register${location.search}`}
                className="text-cobalt font-bold hover:text-indigo-700 hover:underline transition-colors"
              >
                สมัครสมาชิก
              </Link>
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
