import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  IdCard,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { requestPasswordResetOtp, resetPasswordWithOtp } from '../../api/auth.js';
import { toThaiError } from '../../lib/errors.js';
import Button from '../../components/ui/Button.jsx';
import { Field, Input } from '../../components/ui/Field.jsx';
import { useToast } from '../../components/ui/Toast.jsx';

export default function ForgotPasswordPage() {
  const toast = useToast();
  const location = useLocation();

  // step: 'request' | 'verify' | 'done'
  const [step, setStep] = useState('request');
  const [studentCode, setStudentCode] = useState('');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [errorTick, setErrorTick] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  const showError = (msg) => {
    setError(msg);
    setErrorTick((n) => n + 1);
  };

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const handleRequestOtp = async (e) => {
    e?.preventDefault();
    setError('');
    if (!studentCode.trim()) {
      showError('กรุณากรอกรหัสนักศึกษา');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      showError('กรุณากรอกอีเมลที่ลงทะเบียนไว้ให้ถูกต้อง');
      return;
    }
    setSubmitting(true);
    try {
      await requestPasswordResetOtp(studentCode, email);
      toast('ส่งรหัส OTP 6 หลักไปยังอีเมลของคุณแล้ว');
      setStep('verify');
      setCooldown(60);
    } catch (err) {
      showError(toThaiError(err, 'ส่งรหัส OTP ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setError('');
    if (!/^\d{6}$/.test(otp.trim())) {
      showError('กรุณากรอกรหัส OTP ตัวเลข 6 หลัก');
      return;
    }
    if (newPassword.length < 8) {
      showError('รหัสผ่านใหม่ต้องยาวอย่างน้อย 8 ตัวอักษร');
      return;
    }
    if (confirmPassword !== newPassword) {
      showError('ยืนยันรหัสผ่านไม่ตรงกัน');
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
      showError(toThaiError(err, 'ตั้งรหัสผ่านใหม่ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง'));
    } finally {
      setSubmitting(false);
    }
  };

  const isVerify = step === 'verify';

  return (
    <div>
      {step === 'done' ? (
        <div className="text-center py-4 space-y-4 animate-scale-in">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center mx-auto shadow-lg shadow-emerald-600/25 border border-white/40">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">ตั้งรหัสผ่านใหม่แล้ว</h1>
            <p className="text-sm text-slate-700/80 mt-1.5 leading-relaxed text-balance">
              คุณสามารถใช้รหัสนักศึกษาและรหัสผ่านใหม่<span className="inline-block">เข้าสู่ระบบได้ทันที</span>
            </p>
          </div>
          <Link to={`/login${location.search}`} className="block pt-2">
            <Button className="liquid-glass-btn-primary shine-hover w-full min-h-12 text-base font-semibold rounded-xl transition-all">
              ไปหน้าเข้าสู่ระบบ
            </Button>
          </Link>
        </div>
      ) : (
        <>
          {/* Header */}
          <div className="flex items-center gap-3 mb-5">
            <span className="w-10 h-10 @[400px]:w-11 @[400px]:h-11 rounded-2xl liquid-glass-btn-primary text-white flex items-center justify-center shrink-0">
              {isVerify ? <ShieldCheck className="w-5 h-5" /> : <KeyRound className="w-5 h-5" />}
            </span>
            <div className="min-w-0">
              <h1 className="text-xl @[400px]:text-2xl @[480px]:text-[26px] font-bold text-slate-900 leading-tight tracking-tight">
                ลืมรหัสผ่าน
              </h1>
              <p className="text-slate-700/80 text-xs @[400px]:text-sm mt-0.5 text-balance">
                {isVerify
                  ? 'กรอก OTP 6 หลักและตั้งรหัสผ่านใหม่'
                  : 'กรอกรหัสนักศึกษาและอีเมลเพื่อรับ OTP'}
              </p>
            </div>
          </div>

          {/* Step Indicator แบบสไลด์สไตล์ Liquid Glass */}
          <div
            className="relative grid grid-cols-2 p-1 mb-5 rounded-2xl bg-slate-900/8 border border-white/65 shadow-[inset_0_1px_2px_rgba(15,23,42,0.08)]"
            aria-label="ขั้นตอนการรีเซ็ตรหัสผ่าน"
          >
            <span
              aria-hidden
              className="absolute top-1 bottom-1 left-1 rounded-xl liquid-glass-btn-primary pointer-events-none will-change-transform transition-transform duration-[350ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{
                width: 'calc((100% - 0.5rem) / 2)',
                transform: `translate3d(${isVerify ? 100 : 0}%, 0, 0)`,
              }}
            />
            <div
              className={`relative z-10 min-h-9 px-1.5 @[400px]:px-2.5 rounded-xl text-[11px] @[380px]:text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors duration-200 ${
                isVerify ? 'text-emerald-800' : 'text-white'
              }`}
            >
              <span
                className={`w-4.5 h-4.5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                  isVerify ? 'bg-emerald-500 text-white' : 'bg-white/22 text-white'
                }`}
              >
                {isVerify ? <Check className="w-3 h-3" aria-hidden /> : '1'}
              </span>
              <span className="whitespace-nowrap">ขอรหัส OTP</span>
            </div>
            <div
              className={`relative z-10 min-h-9 px-1.5 @[400px]:px-2.5 rounded-xl text-[11px] @[380px]:text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors duration-200 ${
                isVerify ? 'text-white' : 'text-slate-700/75'
              }`}
            >
              <span
                className={`w-4.5 h-4.5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                  isVerify ? 'bg-white/22 text-white' : 'bg-slate-900/10 text-slate-700/75'
                }`}
              >
                2
              </span>
              <span className="whitespace-nowrap">ตั้งรหัสผ่านใหม่</span>
            </div>
          </div>

          {error && (
            <p
              key={errorTick}
              role="alert"
              className="text-sm text-coral bg-coral/10 border border-coral/25 rounded-xl px-3.5 py-2.5 mb-4 animate-shake"
            >
              {error}
            </p>
          )}

          {!isVerify ? (
            <form key="step-request" onSubmit={handleRequestOtp} className="space-y-4 animate-auth-from-left">
              <Field label="รหัสนักศึกษา" htmlFor="fp-student-code" required>
                <div className="relative group">
                  <IdCard
                    className="w-4.5 h-4.5 text-ink/40 group-focus-within:text-cobalt transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden
                  />
                  <Input
                    id="fp-student-code"
                    value={studentCode}
                    onChange={(e) => setStudentCode(e.target.value)}
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    placeholder="เช่น 66209010001"
                    className="pl-11 min-h-12"
                  />
                </div>
              </Field>
              <Field label="อีเมลที่ลงทะเบียนไว้" htmlFor="fp-email" required>
                <div className="relative group">
                  <Mail
                    className="w-4.5 h-4.5 text-ink/40 group-focus-within:text-cobalt transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden
                  />
                  <Input
                    id="fp-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    placeholder="name@example.com"
                    className="pl-11 min-h-12"
                  />
                </div>
              </Field>
              <Button
                type="submit"
                loading={submitting}
                className="liquid-glass-btn-primary shine-hover w-full min-h-12 text-base font-semibold rounded-xl transition-all"
              >
                <Mail className="w-4 h-4 shrink-0" aria-hidden />
                <span>ส่งรหัส OTP ไปที่อีเมล</span>
              </Button>
            </form>
          ) : (
            <form key="step-verify" onSubmit={handleReset} className="space-y-4 animate-auth-from-right">
              <div className="rounded-2xl bg-cobalt/12 border border-cobalt/25 px-3.5 py-3 text-xs sm:text-sm text-blue-950/90 leading-relaxed">
                ส่งรหัส OTP 6 หลักไปที่ <strong className="text-slate-900 break-all">{email.trim()}</strong> แล้ว (ใช้ได้ 15 นาที) หากไม่พบลองดูในกล่องจดหมายขยะ (Spam)
              </div>

              <Field label="รหัส OTP 6 หลัก" htmlFor="fp-otp" required>
                <Input
                  id="fp-otp"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="000000"
                  className="min-h-12 text-center text-lg font-bold tracking-[0.35em] tabular-nums"
                />
              </Field>

              <Field label="รหัสผ่านใหม่ (อย่างน้อย 8 ตัวอักษร)" htmlFor="fp-new-pw" required>
                <div className="relative group">
                  <Lock
                    className="w-4.5 h-4.5 text-ink/40 group-focus-within:text-cobalt transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden
                  />
                  <Input
                    id="fp-new-pw"
                    type={showPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    autoComplete="new-password"
                    placeholder="อย่างน้อย 8 ตัวอักษร"
                    className="pl-11 pr-12 min-h-12"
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

              <Field label="ยืนยันรหัสผ่านใหม่" htmlFor="fp-confirm-pw" required>
                <div className="relative group">
                  <Lock
                    className="w-4.5 h-4.5 text-ink/40 group-focus-within:text-cobalt transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden
                  />
                  <Input
                    id="fp-confirm-pw"
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    autoComplete="new-password"
                    placeholder="กรอกรหัสผ่านใหม่อีกครั้ง"
                    className="pl-11 min-h-12"
                  />
                </div>
              </Field>

              <Button
                type="submit"
                loading={submitting}
                className="liquid-glass-btn-primary shine-hover w-full min-h-12 text-base font-semibold rounded-xl transition-all"
              >
                บันทึกรหัสผ่านใหม่
              </Button>

              <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                <button
                  type="button"
                  onClick={() => { setStep('request'); setError(''); setOtp(''); }}
                  className="text-slate-700/75 hover:text-slate-900 font-medium cursor-pointer transition-colors"
                >
                  เปลี่ยนข้อมูลบัญชี
                </button>
                <button
                  type="button"
                  disabled={cooldown > 0 || submitting}
                  onClick={handleRequestOtp}
                  className="inline-flex items-center gap-1 font-semibold text-cobalt hover:underline disabled:text-slate-600/45 disabled:no-underline cursor-pointer disabled:cursor-not-allowed"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden />
                  {cooldown > 0 ? `ส่งใหม่ได้ใน ${cooldown} วิ` : 'ส่งรหัส OTP อีกครั้ง'}
                </button>
              </div>
            </form>
          )}

          <div className="mt-6 pt-4 border-t border-slate-900/10 text-center">
            <Link
              to={`/login${location.search}`}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700/80 hover:text-slate-900 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden />
              <span>กลับไปหน้าเข้าสู่ระบบ</span>
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
