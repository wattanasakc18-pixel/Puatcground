import { useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { CalendarCheck2, Eye, EyeOff, IdCard, Lock } from 'lucide-react';
import { useAuthTransition } from '../../context/AuthTransitionContext.jsx';
import { signIn } from '../../api/auth.js';
import { toThaiError } from '../../lib/errors.js';
import Button from '../../components/ui/Button.jsx';
import { Field, Input } from '../../components/ui/Field.jsx';
import Crest from '../../components/Crest.jsx';

export default function LoginPage() {
  const outletCtx = useOutletContext() ?? {};
  const { triggerAuthTransition, setCompleting: setTransitionCompleting } = useAuthTransition();
  const setCompleting = outletCtx.setCompleting ?? setTransitionCompleting;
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
    <div>
      {/* Header */}
      <div className="flex items-center gap-3 mb-5">
        <div className="w-10 h-10 @[400px]:w-11 @[400px]:h-11 rounded-2xl bg-white border border-slate-200/85 shadow-xs flex items-center justify-center shrink-0">
          <Crest className="w-6 h-6 @[400px]:w-7 @[400px]:h-7" />
        </div>
        <div className="min-w-0">
          <h1 className="text-xl @[400px]:text-2xl @[480px]:text-[26px] font-bold text-slate-900 leading-tight tracking-tight">
            เข้าสู่ระบบ
          </h1>
          <p className="text-slate-700/80 text-xs @[400px]:text-sm mt-0.5 text-balance">
            กรอกรหัสนักศึกษาและรหัสผ่านของคุณ
          </p>
        </div>
      </div>

      {selectedEventTitle && (
        <div className="mb-5 flex items-start gap-2.5 rounded-2xl bg-cobalt/12 border border-cobalt/25 px-3.5 py-2.5 text-xs text-blue-900 animate-scale-in">
          <CalendarCheck2 className="w-4 h-4 shrink-0 mt-0.5 text-cobalt" aria-hidden />
          <p className="leading-relaxed">
            เข้าสู่ระบบแล้วจะพาไปที่กิจกรรม <strong className="font-semibold">"{selectedEventTitle}"</strong> ทันที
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

        <Field label="รหัสนักศึกษา" htmlFor="student_code">
          <div className="relative group">
            <IdCard
              className="w-4.5 h-4.5 text-ink/40 group-focus-within:text-cobalt transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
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
              placeholder="รหัสนักศึกษา 11 หลัก"
              className="pl-11 min-h-12 transition-all duration-200 focus:shadow-[0_0_0_3px_rgba(37,99,235,0.12)]"
            />
          </div>
        </Field>

        <Field label="รหัสผ่าน" htmlFor="password">
          <div className="relative group">
            <Lock
              className="w-4.5 h-4.5 text-ink/40 group-focus-within:text-cobalt transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden
            />
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              placeholder="รหัสผ่าน"
              className="pl-11 pr-12 min-h-12 transition-all duration-200 focus:shadow-[0_0_0_3px_rgba(37,99,235,0.12)]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-xl flex items-center justify-center text-ink/45 hover:text-cobalt hover:bg-slate-100 transition-colors btn-press"
            >
              {showPassword ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
            </button>
          </div>
        </Field>

        <div className="flex justify-end -mt-1">
          <Link
            to={`/forgot-password${location.search}`}
            className="text-xs font-medium text-cobalt hover:underline"
          >
            ลืมรหัสผ่าน?
          </Link>
        </div>

        <div ref={submitBtnRef}>
          <Button
            type="submit"
            loading={submitting}
            className="liquid-glass-btn-primary shine-hover w-full min-h-12 text-base font-semibold rounded-xl transition-all"
          >
            เข้าสู่ระบบ
          </Button>
        </div>
      </form>

      <div className="mt-6 pt-4 border-t border-slate-900/10 text-center">
        <p className="text-sm text-slate-700/80">
          ยังไม่มีบัญชี?{' '}
          <Link
            to={`/register${location.search}`}
            className="text-slate-900 font-semibold hover:text-cobalt hover:underline transition-colors"
          >
            สมัครสมาชิก
          </Link>
        </p>
      </div>
    </div>
  );
}
