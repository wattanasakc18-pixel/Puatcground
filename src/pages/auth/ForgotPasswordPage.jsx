import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, KeyRound, Mail, RefreshCw, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { requestPasswordResetOtp, resetPasswordWithOtp } from '../../api/auth.js';
import { toThaiError } from '../../lib/errors.js';
import Button from '../../components/ui/Button.jsx';
import { Field, Input } from '../../components/ui/Field.jsx';
import { AppSplashScreen } from '../../components/ui/States.jsx';
import AuthPanel from '../../components/auth/AuthPanel.jsx';
import { useToast } from '../../components/ui/Toast.jsx';

export default function ForgotPasswordPage() {
  const { session, loading } = useAuth();
  const toast = useToast();

  // step: 'request' | 'verify' | 'done'
  const [step, setStep] = useState('request');
  const [studentCode, setStudentCode] = useState('');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  if (loading) return <AppSplashScreen text="กำลังเตรียมหน้าเว็บไซต์..." />;
  if (session) return <Navigate to="/" replace />;

  const handleRequestOtp = async (e) => {
    e?.preventDefault();
    setError('');
    if (!studentCode.trim()) {
      setError('กรุณากรอกรหัสนักศึกษา');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('กรุณากรอกอีเมลที่ลงทะเบียนไว้ให้ถูกต้อง');
      return;
    }
    setSubmitting(true);
    try {
      await requestPasswordResetOtp(studentCode, email);
      toast('ส่งรหัส OTP 6 หลักไปยังอีเมลของคุณแล้ว');
      setStep('verify');
      setCooldown(60);
    } catch (err) {
      setError(toThaiError(err, 'ส่งรหัส OTP ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setError('');
    if (!/^\d{6}$/.test(otp.trim())) {
      setError('กรุณากรอกรหัส OTP ตัวเลข 6 หลัก');
      return;
    }
    if (newPassword.length < 8) {
      setError('รหัสผ่านใหม่ต้องยาวอย่างน้อย 8 ตัวอักษร');
      return;
    }
    if (confirmPassword !== newPassword) {
      setError('ยืนยันรหัสผ่านไม่ตรงกัน');
      return;
    }
    setSubmitting(true);
    try {
      await resetPasswordWithOtp({
        studentCode,
        email,
        otp,
        newPassword,
      });
      toast('เปลี่ยนรหัสผ่านเรียบร้อยแล้ว');
      setStep('done');
    } catch (err) {
      setError(toThaiError(err, 'ตั้งรหัสผ่านใหม่ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-bg">
      <AuthPanel />
      <main className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md bg-white rounded-3xl border border-line/85 p-6 sm:p-8 shadow-lg shadow-slate-900/5 animate-fade-up">
          {step === 'done' ? (
            <div className="text-center py-4 space-y-4 animate-scale-in">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/25">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-ink">ตั้งรหัสผ่านใหม่แล้ว</h2>
                <p className="text-sm text-ink/60 mt-1.5 leading-relaxed">
                  คุณสามารถใช้รหัสนักศึกษาและรหัสผ่านใหม่เข้าสู่ระบบได้ทันที
                </p>
              </div>
              <Link to="/login" className="block pt-2">
                <Button className="w-full min-h-12 text-base rounded-xl">
                  ไปหน้าเข้าสู่ระบบ
                </Button>
              </Link>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3 mb-4">
                <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 text-white flex items-center justify-center shadow-md shadow-indigo-500/25 shrink-0">
                  {step === 'request' ? <KeyRound className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
                </span>
                <div>
                  <h2 className="text-2xl font-bold text-ink leading-tight">ลืมรหัสผ่าน</h2>
                  <p className="text-ink/60 text-xs sm:text-sm mt-0.5">
                    {step === 'request'
                      ? 'ยืนยันรหัสนักศึกษาและอีเมลเพื่อรับรหัส OTP'
                      : 'กรอกรหัส OTP 6 หลักจากอีเมลและตั้งรหัสผ่านใหม่'}
                  </p>
                </div>
              </div>

              {/* Step indicator */}
              <div className="grid grid-cols-2 gap-2 mb-5">
                <div className={`rounded-xl px-3 py-2 text-xs font-semibold border flex items-center gap-2 ${
                  step === 'request'
                    ? 'bg-cobalt/8 border-cobalt/30 text-cobalt'
                    : 'bg-emerald-50/70 border-emerald-200/80 text-emerald-700'
                }`}>
                  <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                    step === 'request' ? 'bg-cobalt text-white' : 'bg-emerald-500 text-white'
                  }`}>1</span>
                  <span className="truncate">ขอรหัส OTP</span>
                </div>
                <div className={`rounded-xl px-3 py-2 text-xs font-semibold border flex items-center gap-2 ${
                  step === 'verify'
                    ? 'bg-cobalt/8 border-cobalt/30 text-cobalt'
                    : 'bg-surface border-line/70 text-ink/45'
                }`}>
                  <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                    step === 'verify' ? 'bg-cobalt text-white' : 'bg-line text-ink/50'
                  }`}>2</span>
                  <span className="truncate">ตั้งรหัสผ่านใหม่</span>
                </div>
              </div>

              {error && (
                <p role="alert" className="text-sm text-coral bg-coral/10 border border-coral/20 rounded-xl px-3.5 py-2.5 mb-4 animate-scale-in">
                  {error}
                </p>
              )}

              {step === 'request' ? (
                <form onSubmit={handleRequestOtp} className="space-y-4">
                  <Field label="รหัสนักศึกษา" htmlFor="fp-student-code" required>
                    <Input
                      id="fp-student-code"
                      value={studentCode}
                      onChange={(e) => setStudentCode(e.target.value)}
                      autoComplete="username"
                      placeholder="เช่น 66209010001"
                      className="min-h-12"
                    />
                  </Field>
                  <Field label="อีเมลที่ลงทะเบียนไว้" htmlFor="fp-email" required>
                    <Input
                      id="fp-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      autoComplete="email"
                      placeholder="name@example.com"
                      className="min-h-12"
                    />
                  </Field>
                  <Button type="submit" loading={submitting} className="w-full min-h-12 text-base rounded-xl">
                    <Mail className="w-4 h-4" /> ส่งรหัส OTP ไปที่อีเมล
                  </Button>
                </form>
              ) : (
                <form onSubmit={handleReset} className="space-y-4">
                  <div className="rounded-2xl bg-gradient-to-r from-blue-50/90 via-indigo-50/75 to-fuchsia-50/60 border border-indigo-200/60 px-4 py-3 text-xs sm:text-sm text-ink/75 leading-relaxed">
                    ส่งรหัส OTP 6 หลักไปที่ <strong className="text-ink break-all">{email.trim()}</strong> แล้ว (ใช้ได้ 15 นาที) หากไม่พบลองดูในกล่องจดหมายขยะ (Spam)
                  </div>

                  <Field label="รหัส OTP 6 หลัก" htmlFor="fp-otp" required>
                    <Input
                      id="fp-otp"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      placeholder="000000"
                      className="min-h-12 text-center text-lg font-bold tracking-[0.35em]"
                    />
                  </Field>

                  <Field label="รหัสผ่านใหม่ (อย่างน้อย 8 ตัวอักษร)" htmlFor="fp-new-pw" required>
                    <div className="relative">
                      <Input
                        id="fp-new-pw"
                        type={showPassword ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        autoComplete="new-password"
                        className="pr-16 min-h-12"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-3 top-0 h-full flex items-center text-sm font-semibold text-cobalt cursor-pointer"
                      >
                        {showPassword ? 'ซ่อน' : 'แสดง'}
                      </button>
                    </div>
                  </Field>

                  <Field label="ยืนยันรหัสผ่านใหม่" htmlFor="fp-confirm-pw" required>
                    <Input
                      id="fp-confirm-pw"
                      type={showPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      autoComplete="new-password"
                      className="min-h-12"
                    />
                  </Field>

                  <Button type="submit" loading={submitting} className="w-full min-h-12 text-base rounded-xl">
                    บันทึกรหัสผ่านใหม่
                  </Button>

                  <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                    <button
                      type="button"
                      onClick={() => { setStep('request'); setError(''); setOtp(''); }}
                      className="text-ink/55 hover:text-ink font-medium cursor-pointer"
                    >
                      เปลี่ยนข้อมูลบัญชี
                    </button>
                    <button
                      type="button"
                      disabled={cooldown > 0 || submitting}
                      onClick={handleRequestOtp}
                      className="inline-flex items-center gap-1 font-semibold text-cobalt hover:underline disabled:text-ink/40 disabled:no-underline cursor-pointer disabled:cursor-not-allowed"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      {cooldown > 0 ? `ส่งใหม่ได้ใน ${cooldown} วิ` : 'ส่งรหัส OTP อีกครั้ง'}
                    </button>
                  </div>
                </form>
              )}

              <div className="mt-6 pt-4 border-t border-line/70 text-center">
                <Link to="/login" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink/65 hover:text-cobalt transition-colors">
                  <ArrowLeft className="w-4 h-4" /> กลับไปหน้าเข้าสู่ระบบ
                </Link>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
