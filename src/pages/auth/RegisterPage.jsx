import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { ArrowRight, CalendarCheck2, Check, Eye, EyeOff, ImagePlus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useAuthTransition } from '../../context/AuthTransitionContext.jsx';
import { signUp } from '../../api/auth.js';
import { updateProfile } from '../../api/profiles.js';
import { uploadAvatar } from '../../api/storage.js';
import { departmentsApi } from '../../api/taxonomy.js';
import { toThaiError } from '../../lib/errors.js';
import { LEVELS, TITLES, MAX_AVATAR_SIZE } from '../../lib/constants.js';
import Button from '../../components/ui/Button.jsx';
import { Field, Input, Select } from '../../components/ui/Field.jsx';
import Crest from '../../components/Crest.jsx';
import { useToast } from '../../components/ui/Toast.jsx';

const initial = {
  student_code: '', title: '', first_name: '', last_name: '',
  department_id: '', level: '', class_room: '', email: '', phone: '',
  password: '', confirm: '',
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function RegisterPage() {
  const { setCompleting } = useOutletContext() ?? {};
  const { refreshProfile } = useAuth();
  const { triggerAuthTransition } = useAuthTransition();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const submitBtnRef = useRef(null);

  const rawNext = searchParams.get('next') || '';
  const nextPath = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/';
  const selectedEventTitle = searchParams.get('event') || '';
  const toast = useToast();
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [errorTick, setErrorTick] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [departments, setDepartments] = useState([]);
  const [deptLoading, setDeptLoading] = useState(true);
  const [deptError, setDeptError] = useState('');
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const loadDepartments = useCallback(() => {
    setDeptLoading(true);
    setDeptError('');
    departmentsApi.list()
      .then(setDepartments)
      .catch((err) => setDeptError(toThaiError(err, 'โหลดรายชื่อแผนกไม่สำเร็จ ตรวจสอบการตั้งค่า Supabase ในไฟล์ .env')))
      .finally(() => setDeptLoading(false));
  }, []);

  useEffect(loadDepartments, [loadDepartments]);

  useEffect(() => () => { if (avatarPreview) URL.revokeObjectURL(avatarPreview); }, [avatarPreview]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const pickAvatar = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrors((er) => ({ ...er, avatar: 'เลือกได้เฉพาะไฟล์รูปภาพ' }));
      return;
    }
    if (file.size > MAX_AVATAR_SIZE) {
      setErrors((er) => ({ ...er, avatar: 'รูปต้องไม่เกิน 2 MB' }));
      return;
    }
    setErrors((er) => ({ ...er, avatar: '' }));
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  // คำนวณความคืบหน้าการกรอกข้อมูลบังคับแบบเรียลไทม์สำหรับแถบ Aurora Progress
  const completionPct = useMemo(() => {
    const checks = [
      /^\d{11}$/.test(form.student_code),
      Boolean(form.title),
      Boolean(form.first_name.trim()),
      Boolean(form.last_name.trim()),
      Boolean(form.department_id),
      Boolean(form.level),
      Boolean(form.class_room.trim()),
      EMAIL_RE.test(form.email.trim()),
      form.password.length >= 8,
      form.password.length >= 8 && form.confirm === form.password,
    ];
    const done = checks.filter(Boolean).length;
    return Math.round((done / checks.length) * 100);
  }, [form]);

  const pwLongEnough = form.password.length >= 8;
  const pwMatched = pwLongEnough && form.confirm === form.password;

  const validate = () => {
    const er = {};
    if (!/^\d{11}$/.test(form.student_code)) er.student_code = 'รหัสนักศึกษาต้องเป็นตัวเลข 11 หลักเท่านั้น';
    if (!form.title) er.title = 'เลือกคำนำหน้า';
    if (!form.first_name.trim()) er.first_name = 'กรอกชื่อ';
    if (!form.last_name.trim()) er.last_name = 'กรอกนามสกุล';
    if (!form.department_id) er.department_id = 'เลือกแผนกวิชา';
    if (!form.level) er.level = 'เลือกระดับชั้น';
    if (!form.class_room.trim()) er.class_room = 'กรอกชั้นปี/ห้อง เช่น 2/1';
    else if (form.class_room.trim().length > 10) er.class_room = 'ไม่เกิน 10 ตัวอักษร';
    if (!EMAIL_RE.test(form.email.trim())) er.email = 'กรอกอีเมลให้ถูกต้อง';
    if (form.password.length < 8) er.password = 'อย่างน้อย 8 ตัวอักษร';
    if (form.confirm !== form.password) er.confirm = 'รหัสผ่านไม่ตรงกัน';
    setErrors(er);
    return Object.keys(er).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    if (!validate()) {
      setErrorTick((n) => n + 1);
      return;
    }
    setSubmitting(true);
    setCompleting?.(true);
    try {
      const meta = {
        title: form.title,
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        department_id: form.department_id,
        level: form.level,
        class_room: form.class_room.trim(),
        contact_email: form.email.trim(),
        phone: form.phone.trim(),
        avatar_url: '',
      };
      const data = await signUp(form.student_code, form.password, meta);
      if (data.session) {
        // อัปโหลดรูปหลังสมัครสำเร็จ ถ้าพลาด การสมัครต้องยังสำเร็จ
        if (avatarFile) {
          try {
            const url = await uploadAvatar(data.session.user.id, avatarFile);
            await updateProfile(data.session.user.id, { avatar_url: url });
          } catch {
            toast('สมัครสำเร็จ แต่อัปโหลดรูปไม่สำเร็จ เพิ่มรูปภายหลังได้ที่หน้าโปรไฟล์', 'error');
          }
        }
        await refreshProfile(data.session.user.id);
        triggerAuthTransition(submitBtnRef.current, () => navigate(nextPath, { replace: true }));
      } else {
        setCompleting?.(false);
        toast('สมัครสำเร็จ กรุณาเข้าสู่ระบบ');
        navigate(`/login${location.search}`, { replace: true });
      }
    } catch (err) {
      setSubmitError(toThaiError(err));
      setErrorTick((n) => n + 1);
      setCompleting?.(false);
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {/* Header พร้อมตราวิทยาลัยและแถบความคืบหน้า */}
      <div className="space-y-3 pb-1 animate-fade-up stagger-1">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-50 via-blue-50 to-indigo-100 border border-cobalt/15 flex items-center justify-center shadow-sm ring-4 ring-cobalt/6 shrink-0">
            <Crest className="w-8 h-8" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-2xl sm:text-[26px] font-bold text-ink leading-tight">
              สร้างบัญชีนักศึกษา
            </h1>
            <p className="text-ink/60 text-xs sm:text-sm mt-0.5">
              สมัครครั้งเดียว ใช้ลงชื่อได้ทุกกิจกรรมของวิทยาลัย
            </p>
          </div>
        </div>

        {/* แถบความคืบหน้าการกรอกข้อมูล (Aurora smooth bar) */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] font-semibold">
            <span className="text-ink/55">ความครบถ้วนของข้อมูล</span>
            <span className={completionPct === 100 ? 'text-emerald-600' : 'text-cobalt'}>
              {completionPct === 100 ? 'พร้อมสมัครแล้ว ✓' : `${completionPct}%`}
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-bg overflow-hidden">
            <div
              className={`h-full rounded-full transition-[width] duration-350 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                completionPct === 100
                  ? 'bg-gradient-to-r from-emerald-400 to-teal-500'
                  : 'bg-gradient-to-r from-sky-400 via-cobalt to-fuchsia-500'
              }`}
              style={{ width: `${completionPct}%` }}
            />
          </div>
        </div>

        {selectedEventTitle && (
          <div className="flex items-start gap-2.5 rounded-2xl bg-cobalt/8 border border-cobalt/20 px-3.5 py-2.5 text-xs text-cobalt animate-scale-in">
            <CalendarCheck2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden />
            <p className="leading-relaxed">
              สมัครสมาชิกเสร็จแล้วจะพาไปลงชื่อกิจกรรม <strong className="font-bold">"{selectedEventTitle}"</strong> ทันที
            </p>
          </div>
        )}
      </div>

      {submitError && (
        <p
          key={errorTick}
          role="alert"
          className="text-sm text-coral bg-coral/10 border border-coral/25 rounded-xl px-3.5 py-2.5 animate-shake"
        >
          {submitError}
        </p>
      )}

      {/* Avatar picker */}
      <div className="flex items-center gap-4 animate-fade-up stagger-2">
        <label className="group relative w-20 h-20 rounded-2xl bg-bg border-2 border-dashed border-line hover:border-cobalt/60 flex items-center justify-center overflow-hidden cursor-pointer shrink-0 transition-all hover:scale-[1.03] btn-press">
          {avatarPreview
            ? <img src={avatarPreview} alt="ตัวอย่างรูปโปรไฟล์" className="w-full h-full object-cover animate-scale-in" />
            : <ImagePlus className="w-7 h-7 text-ink/40 group-hover:text-cobalt transition-colors" />}
          <input type="file" accept="image/*" onChange={pickAvatar} className="absolute inset-0 opacity-0 cursor-pointer" aria-label="เลือกรูปโปรไฟล์" />
        </label>
        <div className="text-sm text-ink/60">
          <p className="font-semibold text-ink">รูปโปรไฟล์ (ไม่บังคับ)</p>
          <p className="text-xs mt-0.5">แตะกรอบด้านซ้ายเพื่อเลือกรูป (ไม่เกิน 2 MB)</p>
          {errors.avatar && <p className="text-xs text-coral mt-0.5">{errors.avatar}</p>}
        </div>
      </div>

      <div className="space-y-4 animate-fade-up stagger-3">
        <Field label="รหัสนักศึกษา (ใช้เป็น Username)" htmlFor="student_code" required error={errors.student_code}>
          <Input
            id="student_code"
            value={form.student_code}
            onChange={(e) => setForm((f) => ({ ...f, student_code: e.target.value.replace(/\D/g, '').slice(0, 11) }))}
            inputMode="numeric"
            maxLength={11}
            placeholder="กรอกตัวเลข 11 หลัก"
            autoComplete="username"
            className="transition-all duration-200 focus:shadow-[0_0_0_4px_rgba(37,99,235,0.12)]"
          />
        </Field>

        <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
          <Field label="คำนำหน้า" htmlFor="title" required error={errors.title}>
            <Select id="title" value={form.title} onChange={set('title')}>
              <option value="">เลือก</option>
              {TITLES.map((t) => <option key={t} value={t}>{t}</option>)}
            </Select>
          </Field>
          <Field label="ชื่อ" htmlFor="first_name" required error={errors.first_name}>
            <Input id="first_name" value={form.first_name} onChange={set('first_name')} />
          </Field>
          <Field label="นามสกุล" htmlFor="last_name" required error={errors.last_name}>
            <Input id="last_name" value={form.last_name} onChange={set('last_name')} />
          </Field>
        </div>

        <Field label="แผนกวิชา" htmlFor="department" required error={errors.department_id || deptError}>
          <Select id="department" value={form.department_id} onChange={set('department_id')} disabled={deptLoading}>
            <option value="">{deptLoading ? 'กำลังโหลดแผนกวิชา...' : 'เลือกแผนกวิชา'}</option>
            {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </Select>
          {deptError && (
            <Button variant="secondary" onClick={loadDepartments} className="mt-2 text-sm">ลองโหลดแผนกใหม่</Button>
          )}
        </Field>

        <Field label="ระดับชั้น" required error={errors.level}>
          <div className="relative grid grid-cols-2 p-1 rounded-xl bg-bg border border-line" role="group" aria-label="ระดับชั้น">
            <span
              aria-hidden
              className={`absolute top-1 bottom-1 left-1 rounded-lg bg-gradient-to-r from-cobalt via-indigo-600 to-violet-600 shadow-sm pointer-events-none will-change-transform transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                LEVELS.includes(form.level) ? 'opacity-100' : 'opacity-0'
              }`}
              style={{
                width: `calc((100% - 0.5rem) / ${LEVELS.length})`,
                transform: `translate3d(${Math.max(0, LEVELS.indexOf(form.level)) * 100}%, 0, 0)`,
              }}
            />
            {LEVELS.map((lv) => (
              <button
                key={lv}
                type="button"
                onClick={() => setForm((f) => ({ ...f, level: lv }))}
                aria-pressed={form.level === lv}
                className={`relative z-10 min-h-10 rounded-lg font-semibold transition-colors duration-200 ${
                  form.level === lv ? 'text-white' : 'text-ink/75 hover:text-ink'
                }`}
              >
                {lv}
              </button>
            ))}
          </div>
        </Field>
      </div>

      <div className="space-y-4 animate-fade-up stagger-4">
        <Field label="ชั้นปี/ห้อง" htmlFor="class_room" required error={errors.class_room}>
          <Input id="class_room" value={form.class_room} onChange={set('class_room')} placeholder="เช่น 2/1" maxLength={10} />
        </Field>

        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="อีเมลติดต่อ" htmlFor="email" required error={errors.email}>
            <Input id="email" type="email" value={form.email} onChange={set('email')} autoComplete="email" />
          </Field>
          <Field label="เบอร์โทร (ไม่บังคับ)" htmlFor="phone">
            <Input id="phone" type="tel" value={form.phone} onChange={set('phone')} autoComplete="tel" />
          </Field>
        </div>

        <Field label="รหัสผ่าน" htmlFor="password" required error={errors.password}>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              value={form.password}
              onChange={set('password')}
              autoComplete="new-password"
              className="pr-11 transition-all duration-200 focus:shadow-[0_0_0_4px_rgba(37,99,235,0.12)]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
              className="absolute right-1 top-1/2 -translate-y-1/2 h-9 w-9 rounded-xl flex items-center justify-center text-ink/45 hover:text-cobalt hover:bg-cobalt/8 transition-colors btn-press"
            >
              {showPassword ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
            </button>
          </div>
        </Field>

        <Field label="ยืนยันรหัสผ่าน" htmlFor="confirm" required error={errors.confirm}>
          <Input
            id="confirm"
            type={showPassword ? 'text' : 'password'}
            value={form.confirm}
            onChange={set('confirm')}
            autoComplete="new-password"
            className="transition-all duration-200 focus:shadow-[0_0_0_4px_rgba(37,99,235,0.12)]"
          />
        </Field>

        {/* ตัวช่วยเช็กรหัสผ่านแบบสด */}
        {(form.password.length > 0 || form.confirm.length > 0) && (
          <div className="flex flex-wrap gap-2 text-[11px] font-semibold animate-fade-in">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border transition-all duration-250 ${
                pwLongEnough
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-bg text-ink/55 border-line'
              }`}
            >
              <Check className={`w-3 h-3 transition-transform duration-250 ${pwLongEnough ? 'scale-100' : 'scale-75 opacity-40'}`} aria-hidden />
              <span>อย่างน้อย 8 ตัวอักษร</span>
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border transition-all duration-250 ${
                pwMatched
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-bg text-ink/55 border-line'
              }`}
            >
              <Check className={`w-3 h-3 transition-transform duration-250 ${pwMatched ? 'scale-100' : 'scale-75 opacity-40'}`} aria-hidden />
              <span>ยืนยันรหัสผ่านตรงกัน</span>
            </span>
          </div>
        )}
      </div>

      <div ref={submitBtnRef} className="pt-1 animate-fade-up stagger-5">
        <Button
          type="submit"
          loading={submitting}
          className="shine-hover group w-full min-h-12 text-base rounded-xl shadow-md shadow-cobalt/25 hover:shadow-lg hover:shadow-indigo-500/30 hover:-translate-y-0.5 flex items-center justify-center gap-2 transition-all"
        >
          <span>สมัครสมาชิก</span>
          {!submitting && (
            <ArrowRight className="w-4.5 h-4.5 transition-transform duration-200 group-hover:translate-x-1" aria-hidden />
          )}
        </Button>
      </div>

      <div className="pt-3 border-t border-line/70 text-center">
        <p className="text-sm text-ink/60">
          มีบัญชีแล้ว?{' '}
          <Link to={`/login${location.search}`} className="text-cobalt font-bold hover:text-indigo-700 hover:underline transition-colors">
            เข้าสู่ระบบ
          </Link>
        </p>
      </div>
    </form>
  );
}
