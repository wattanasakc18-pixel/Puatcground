import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { CalendarCheck2, Eye, EyeOff, ImagePlus } from 'lucide-react';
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
  const outletCtx = useOutletContext() ?? {};
  const { refreshProfile } = useAuth();
  const { triggerAuthTransition, setCompleting: setTransitionCompleting } = useAuthTransition();
  const setCompleting = outletCtx.setCompleting ?? setTransitionCompleting;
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
      {/* Header */}
      <div className="space-y-3 pb-1">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 @[400px]:w-11 @[400px]:h-11 rounded-2xl bg-white border border-slate-200/85 shadow-xs flex items-center justify-center shrink-0">
            <Crest className="w-6 h-6 @[400px]:w-7 @[400px]:h-7" />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl @[400px]:text-2xl @[480px]:text-[26px] font-bold text-slate-900 leading-tight tracking-tight">
              สมัครสมาชิก
            </h1>
            <p className="text-slate-700/80 text-xs @[400px]:text-sm mt-0.5 text-balance">
              กรอกข้อมูลนักศึกษาเพื่อสร้างบัญชีใหม่
            </p>
          </div>
        </div>

        {selectedEventTitle && (
          <div className="flex items-start gap-2.5 rounded-2xl bg-cobalt/12 border border-cobalt/25 px-3.5 py-2.5 text-xs text-blue-900 animate-scale-in">
            <CalendarCheck2 className="w-4 h-4 shrink-0 mt-0.5 text-cobalt" aria-hidden />
            <p className="leading-relaxed">
              สมัครสมาชิกเสร็จแล้วจะพาไปลงชื่อกิจกรรม <strong className="font-semibold">"{selectedEventTitle}"</strong> ทันที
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
      <div className="flex items-center gap-3.5 @[420px]:gap-4">
        <label className="group relative w-16 h-16 @[420px]:w-20 @[420px]:h-20 rounded-2xl bg-slate-50 border border-dashed border-slate-300 hover:border-cobalt/70 flex items-center justify-center overflow-hidden cursor-pointer shrink-0 transition-colors btn-press shadow-xs">
          {avatarPreview
            ? <img src={avatarPreview} alt="ตัวอย่างรูปโปรไฟล์" className="w-full h-full object-cover animate-scale-in" />
            : <ImagePlus className="w-6 h-6 text-slate-600/60 group-hover:text-cobalt transition-colors" />}
          <input type="file" accept="image/*" onChange={pickAvatar} className="absolute inset-0 opacity-0 cursor-pointer" aria-label="เลือกรูปโปรไฟล์" />
        </label>
        <div className="text-sm text-slate-700/80">
          <p className="font-medium text-slate-900">รูปโปรไฟล์ (ไม่บังคับ)</p>
          <p className="text-xs mt-0.5">ไฟล์รูปภาพไม่เกิน 2 MB</p>
          {errors.avatar && <p className="text-xs text-coral mt-0.5">{errors.avatar}</p>}
        </div>
      </div>

      <Field label="รหัสนักศึกษา (ใช้เป็น Username)" htmlFor="student_code" required error={errors.student_code}>
        <Input
          id="student_code"
          value={form.student_code}
          onChange={(e) => setForm((f) => ({ ...f, student_code: e.target.value.replace(/\D/g, '').slice(0, 11) }))}
          inputMode="numeric"
          maxLength={11}
          placeholder="กรอกตัวเลข 11 หลัก"
          autoComplete="username"
        />
      </Field>

      <div className="grid grid-cols-[90px_1fr_1fr] @[420px]:grid-cols-[110px_1fr_1fr] gap-2 @[420px]:gap-3">
        <Field label="คำนำหน้า" htmlFor="title" required error={errors.title}>
          <Select id="title" value={form.title} onChange={set('title')} className="px-2.5 @[420px]:px-3.5">
            <option value="">เลือก</option>
            {TITLES.map((t) => <option key={t} value={t}>{t}</option>)}
          </Select>
        </Field>
        <Field label="ชื่อ" htmlFor="first_name" required error={errors.first_name}>
          <Input id="first_name" value={form.first_name} onChange={set('first_name')} className="px-2.5 @[420px]:px-3.5" />
        </Field>
        <Field label="นามสกุล" htmlFor="last_name" required error={errors.last_name}>
          <Input id="last_name" value={form.last_name} onChange={set('last_name')} className="px-2.5 @[420px]:px-3.5" />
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
        <div className="relative grid grid-cols-2 p-1 rounded-xl bg-slate-100 border border-slate-200/90 shadow-[inset_0_1px_2px_rgba(15,23,42,0.06)]" role="group" aria-label="ระดับชั้น">
          <span
            aria-hidden
            className={`absolute top-1 bottom-1 left-1 rounded-lg liquid-glass-btn-primary pointer-events-none will-change-transform transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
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
                form.level === lv ? 'text-white' : 'text-slate-800/75 hover:text-slate-950'
              }`}
            >
              {lv}
            </button>
          ))}
        </div>
      </Field>

      <Field label="ชั้นปี/ห้อง" htmlFor="class_room" required error={errors.class_room}>
        <Input id="class_room" value={form.class_room} onChange={set('class_room')} placeholder="เช่น 2/1" maxLength={10} />
      </Field>

      <div className="grid grid-cols-1 @[440px]:grid-cols-2 gap-3">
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
            placeholder="อย่างน้อย 8 ตัวอักษร"
            className="pr-11"
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
            className="absolute right-1 top-1/2 -translate-y-1/2 h-9 w-9 rounded-xl flex items-center justify-center text-ink/45 hover:text-cobalt hover:bg-slate-100 transition-colors btn-press"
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
        />
      </Field>

      <div ref={submitBtnRef} className="pt-1">
        <Button
          type="submit"
          loading={submitting}
          className="liquid-glass-btn-primary shine-hover w-full min-h-12 text-base font-semibold rounded-xl transition-all"
        >
          สมัครสมาชิก
        </Button>
      </div>

      <div className="pt-3 border-t border-slate-900/10 text-center">
        <p className="text-sm text-slate-700/80">
          มีบัญชีแล้ว?{' '}
          <Link to={`/login${location.search}`} className="text-slate-900 font-semibold hover:text-cobalt hover:underline transition-colors">
            เข้าสู่ระบบ
          </Link>
        </p>
      </div>
    </form>
  );
}
