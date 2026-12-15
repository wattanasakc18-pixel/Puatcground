import { useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { CalendarCheck2 } from 'lucide-react';
import { useAuthTransition } from '../../context/AuthTransitionContext.jsx';
import { signIn } from '../../api/auth.js';
import { toThaiError } from '../../lib/errors.js';
import Button from '../../components/ui/Button.jsx';
import { Field, Input } from '../../components/ui/Field.jsx';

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
  const [submitting, setSubmitting] = useState(false);

  const rawNext = searchParams.get('next') || '';
  const nextPath = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/';
  const selectedEventTitle = searchParams.get('event') || '';

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!studentCode.trim() || !password) {
      setError('กรุณากรอกรหัสนักศึกษาและรหัสผ่าน');
      return;
    }
    setSubmitting(true);
    setCompleting?.(true);
    try {
      await signIn(studentCode, password);
      triggerAuthTransition(submitBtnRef.current, () => navigate(nextPath, { replace: true }));
    } catch (err) {
      setError(toThaiError(err));
      setCompleting?.(false);
      setSubmitting(false);
    }
  };

  return (
    <main className="w-full max-w-md mx-auto">
      <div className="w-full bg-white/98 backdrop-blur-md rounded-3xl border border-white/60 p-6 sm:p-8 shadow-2xl shadow-indigo-950/30 animate-fade-up">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-ink">เข้าสู่ระบบ</h1>
          <p className="text-ink/60 text-sm mt-1 mb-5">ใช้รหัสนักศึกษาและรหัสผ่านที่สมัครไว้</p>
          {selectedEventTitle && (
            <div className="mb-5 flex items-start gap-2.5 rounded-2xl bg-cobalt/8 border border-cobalt/20 px-3.5 py-2.5 text-xs text-cobalt animate-scale-in">
              <CalendarCheck2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden />
              <p className="leading-relaxed">
                เข้าสู่ระบบแล้วจะพาไปที่กิจกรรม <strong className="font-bold">"{selectedEventTitle}"</strong> ทันที
              </p>
            </div>
          )}
          <form onSubmit={submit} className="space-y-4">
            {error && <p role="alert" className="text-sm text-coral bg-coral/10 border border-coral/20 rounded-xl px-3 py-2 animate-scale-in">{error}</p>}
            <Field label="รหัสนักศึกษา" htmlFor="student_code">
              <Input
                id="student_code"
                value={studentCode}
                onChange={(e) => setStudentCode(e.target.value)}
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder=""
                className="min-h-12"
              />
            </Field>
            <Field label="รหัสผ่าน" htmlFor="password">
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  className="pr-16 min-h-12"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-0 h-full flex items-center text-sm font-semibold text-cobalt"
                >
                  {showPassword ? 'ซ่อน' : 'แสดง'}
                </button>
              </div>
            </Field>
            <div className="flex justify-end -mt-1">
              <Link to={`/forgot-password${location.search}`} className="text-xs font-semibold text-cobalt hover:underline">
                ลืมรหัสผ่าน?
              </Link>
            </div>
            <div ref={submitBtnRef}>
              <Button type="submit" loading={submitting} className="w-full min-h-12 text-base rounded-xl">เข้าสู่ระบบ</Button>
            </div>
          </form>
          <p className="text-sm text-center text-ink/60 mt-5">
            ยังไม่มีบัญชี?{' '}
            <Link to={`/register${location.search}`} className="text-cobalt font-semibold hover:underline">สมัครสมาชิก</Link>
          </p>
      </div>
    </main>
  );
}