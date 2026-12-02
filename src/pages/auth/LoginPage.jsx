import { useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useAuthTransition } from '../../context/AuthTransitionContext.jsx';
import { signIn } from '../../api/auth.js';
import { toThaiError } from '../../lib/errors.js';
import Button from '../../components/ui/Button.jsx';
import { Field, Input } from '../../components/ui/Field.jsx';
import { AppSplashScreen } from '../../components/ui/States.jsx';
import AuthPanel from '../../components/auth/AuthPanel.jsx';

export default function LoginPage() {
  const { session, loading } = useAuth();
  const { triggerAuthTransition, isTransitioning } = useAuthTransition();
  const navigate = useNavigate();
  const submitBtnRef = useRef(null);
  const [studentCode, setStudentCode] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [completing, setCompleting] = useState(false);

  if (loading && !completing && !isTransitioning) return <AppSplashScreen text="กำลังเข้าสู่ระบบ..." />;
  if (session && !completing && !isTransitioning) return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!studentCode.trim() || !password) {
      setError('กรุณากรอกรหัสนักศึกษาและรหัสผ่าน');
      return;
    }
    setSubmitting(true);
    setCompleting(true);
    try {
      await signIn(studentCode, password);
      triggerAuthTransition(submitBtnRef.current, () => navigate('/', { replace: true }));
    } catch (err) {
      setError(toThaiError(err));
      setCompleting(false);
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-bg">
      <AuthPanel />
      <main className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-sm bg-white rounded-3xl border border-line/85 p-6 sm:p-8 shadow-lg shadow-slate-900/5 animate-fade-up">
          <h2 className="text-3xl font-bold text-ink">เข้าสู่ระบบ</h2>
          <p className="text-ink/60 text-sm mt-1 mb-6">ใช้รหัสนักศึกษาและรหัสผ่านที่สมัครไว้</p>
          <form onSubmit={submit} className="space-y-4">
            {error && <p role="alert" className="text-sm text-coral bg-coral/10 border border-coral/20 rounded-xl px-3 py-2 animate-scale-in">{error}</p>}
            <Field label="รหัสนักศึกษา" htmlFor="student_code">
              <Input
                id="student_code"
                value={studentCode}
                onChange={(e) => setStudentCode(e.target.value)}
                autoComplete="username"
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
              <Link to="/forgot-password" className="text-xs font-semibold text-cobalt hover:underline">
                ลืมรหัสผ่าน?
              </Link>
            </div>
            <div ref={submitBtnRef} className={isTransitioning ? 'opacity-0' : ''}>
              <Button type="submit" loading={submitting} className="w-full min-h-12 text-base rounded-xl">เข้าสู่ระบบ</Button>
            </div>
          </form>
          <p className="text-sm text-center text-ink/60 mt-5">
            ยังไม่มีบัญชี?{' '}
            <Link to="/register" className="text-cobalt font-semibold hover:underline">สมัครสมาชิก</Link>
          </p>
        </div>
      </main>
    </div>
  );
}