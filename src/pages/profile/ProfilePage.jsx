import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Pencil, Trash2, ImagePlus, History, Mail, Phone, IdCard,
  Building2, GraduationCap, CalendarCheck2, KeyRound, ShieldCheck,
  CalendarDays, ArrowRight, Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useMyRegistrations, useDepartments } from '../../hooks/useQueries.js';
import { updateProfile } from '../../api/profiles.js';
import { updatePassword } from '../../api/auth.js';
import { uploadAvatar, validateAvatarFile } from '../../api/storage.js';
import { listFormFieldsForEvents } from '../../api/events.js';
import { cancelRegistration, cancelTeamRegistration, updateAnswers } from '../../api/registrations.js';
import { fieldsForLevel, validateAnswers } from '../../lib/answers.js';
import { registrationStatus, eventRunStatus, RUN_STATUS_META } from '../../lib/eventStatus.js';
import { fullName, fmtDate, fmtDateTime } from '../../lib/format.js';
import { LEVELS, TITLES, ROLE_LABELS } from '../../lib/constants.js';
import { toThaiError } from '../../lib/errors.js';
import Button from '../../components/ui/Button.jsx';
import Modal from '../../components/ui/Modal.jsx';
import ConfirmDialog from '../../components/ui/ConfirmDialog.jsx';
import { Field, Input, Select } from '../../components/ui/Field.jsx';
import { LoadingState, EmptyState, ErrorState } from '../../components/ui/States.jsx';
import { LevelBadge } from '../../components/Badges.jsx';
import DynamicForm from '../../components/DynamicForm.jsx';
import AnswersSummary from '../../components/AnswersSummary.jsx';
import Avatar from '../../components/Avatar.jsx';
import { useToast } from '../../components/ui/Toast.jsx';

export default function ProfilePage() {
  const { user, profile, refreshProfile } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const departmentsQuery = useDepartments();
  const regsQuery = useMyRegistrations(false);

  const [editOpen, setEditOpen] = useState(false);
  const [form, setForm] = useState({});
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => () => { if (avatarPreview) URL.revokeObjectURL(avatarPreview); }, [avatarPreview]);

  const [pw, setPw] = useState('');
  const [pwConfirm, setPwConfirm] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [pwError, setPwError] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  const [editing, setEditing] = useState(null);
  const [answers, setAnswers] = useState({});
  const [formErrors, setFormErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [cancelling, setCancelling] = useState(null);
  const [cancelLoading, setCancelLoading] = useState(false);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  const regs = regsQuery.data ?? [];
  const eventIds = useMemo(() => [...new Set(regs.map((r) => r.event_levels?.event_id).filter(Boolean))], [regs]);
  const fieldsQuery = useQuery({
    queryKey: ['form-fields-multi', eventIds],
    queryFn: () => listFormFieldsForEvents(eventIds),
    enabled: eventIds.length > 0,
  });

  const isAdmin = profile?.role === 'admin';
  const regWindowStatus = (reg) => registrationStatus(reg.event_levels, null, now);
  const regRunStatus = (reg) => (reg.event_levels ? eventRunStatus([reg.event_levels], now) : null);
  const canEditReg = (reg) => {
    const st = regWindowStatus(reg);
    const run = regRunStatus(reg);
    if (run === 'completed') return isAdmin && st === 'closed';
    return st === 'open' || (isAdmin && st === 'closed');
  };
  const canCancelReg = (reg) => {
    const st = regWindowStatus(reg);
    const run = regRunStatus(reg);
    if (run === 'completed') return isAdmin && Boolean(reg.event_levels);
    return st === 'open' || (isAdmin && Boolean(reg.event_levels));
  };
  const isTeamLeader = (reg) => Boolean(reg.team_id) && (isAdmin || !reg.registered_by || reg.registered_by === user?.id);

  const openEdit = () => {
    setForm({
      title: profile?.title ?? '',
      first_name: profile?.first_name ?? '',
      last_name: profile?.last_name ?? '',
      department_id: profile?.department_id ?? '',
      level: profile?.level ?? '',
      class_room: profile?.class_room ?? '',
      email: profile?.email ?? '',
      phone: profile?.phone ?? '',
    });
    setAvatarFile(null);
    setAvatarPreview('');
    setSaveError('');
    setEditOpen(true);
  };

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const pickAvatar = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      validateAvatarFile(file);
    } catch (err) {
      setSaveError(err.message || 'ไฟล์รูปภาพไม่ถูกต้อง');
      return;
    }
    setSaveError('');
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  const saveProfile = async () => {
    if (!form.first_name?.trim() || !form.last_name?.trim() || !form.class_room?.trim()) {
      setSaveError('กรุณากรอกชื่อ นามสกุล และชั้นปี/ห้องให้ครบ');
      return;
    }
    const trimmedEmail = form.email?.trim() || '';
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setSaveError('รูปแบบอีเมลไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง');
      return;
    }
    setSaving(true);
    setSaveError('');
    try {
      let avatarUrl;
      if (avatarFile) avatarUrl = await uploadAvatar(user.id, avatarFile);
      await updateProfile(user.id, {
        title: form.title,
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        department_id: form.department_id || null,
        level: form.level || null,
        class_room: form.class_room.trim(),
        email: form.email?.trim() || '',
        phone: form.phone?.trim() || '',
        ...(avatarUrl ? { avatar_url: avatarUrl } : {}),
      });
      await refreshProfile();
      queryClient.invalidateQueries({ queryKey: ['roster'] });
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['dept-counts'] });
      toast('บันทึกโปรไฟล์แล้ว');
      setEditOpen(false);
    } catch (err) {
      setSaveError(toThaiError(err));
    } finally {
      setSaving(false);
    }
  };

  const savePassword = async (e) => {
    e?.preventDefault();
    if (pw.length < 8) { setPwError('รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร'); return; }
    if (pw !== pwConfirm) { setPwError('รหัสผ่านไม่ตรงกัน'); return; }
    setPwSaving(true);
    setPwError('');
    try {
      await updatePassword(pw);
      toast('เปลี่ยนรหัสผ่านแล้ว');
      setPw('');
      setPwConfirm('');
    } catch (err) {
      setPwError(toThaiError(err));
    } finally {
      setPwSaving(false);
    }
  };

  const openEditReg = (reg) => {
    setAnswers({ ...reg.answers });
    setFormErrors({});
    setFormError('');
    setEditing(reg);
  };

  const submitAnswers = async () => {
    if (!editing?.event_levels) return;
    const fields = fieldsForLevel(fieldsQuery.data?.filter((f) => f.event_id === editing.event_levels.event_id), editing.event_levels.level);
    const errs = validateAnswers(fields, answers);
    setFormErrors(errs);
    if (Object.keys(errs).length > 0) return;
    setSubmitting(true);
    setFormError('');
    try {
      await updateAnswers(editing.id, answers);
      toast('แก้ไขคำตอบแล้ว');
      queryClient.invalidateQueries({ queryKey: ['my-registrations'] });
      queryClient.invalidateQueries({ queryKey: ['roster'] });
      queryClient.invalidateQueries({ queryKey: ['dept-counts'] });
      queryClient.invalidateQueries({ queryKey: ['event-counts'] });
      queryClient.invalidateQueries({ queryKey: ['all-counts'] });
      setEditing(null);
    } catch (err) {
      setFormError(toThaiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const confirmCancel = async () => {
    if (!cancelling) return;
    setCancelLoading(true);
    try {
      if (isTeamLeader(cancelling)) {
        await cancelTeamRegistration(cancelling.team_id);
        toast('ยกเลิกการลงชื่อทั้งทีมแล้ว');
      } else {
        await cancelRegistration(cancelling.id);
        toast('ยกเลิกรายการลงชื่อแล้ว');
      }
      queryClient.invalidateQueries({ queryKey: ['my-registrations'] });
      queryClient.invalidateQueries({ queryKey: ['roster'] });
      queryClient.invalidateQueries({ queryKey: ['dept-counts'] });
      queryClient.invalidateQueries({ queryKey: ['event-counts'] });
      queryClient.invalidateQueries({ queryKey: ['all-counts'] });
      setCancelling(null);
    } catch (err) {
      toast(toThaiError(err), 'error');
    } finally {
      setCancelLoading(false);
    }
  };

  const levelChanged = form.level && form.level !== profile?.level;
  const deptChanged = form.department_id && form.department_id !== profile?.department_id;
  const activeRegCount = useMemo(() => regs.filter((r) => !r.cancelled_at).length, [regs]);

  return (
    <div className="space-y-6 max-w-5xl mx-auto">

      {/* ── Cover-Style Profile Card ── */}
      <section className="bg-white rounded-3xl border border-line/85 shadow-md shadow-indigo-950/5 overflow-hidden animate-fade-up">
        {/* Aurora Cover Banner */}
        <div className="relative isolate h-28 sm:h-36 bg-gradient-to-br from-blue-600 via-indigo-600 to-fuchsia-600 overflow-hidden">
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              backgroundImage: [
                'radial-gradient(280px circle at 12% 10%, rgba(103, 232, 249, 0.34), transparent 68%)',
                'radial-gradient(320px circle at 90% 96%, rgba(252, 211, 77, 0.24), transparent 68%)',
              ].join(', '),
            }}
            aria-hidden
          />
          {/* ตราสัญลักษณ์วิทยาลัยเทคนิคปัวซ้อนเป็น overlay กลางแบนเนอร์ */}
          <div
            className="absolute inset-0 flex items-center justify-center pointer-events-none select-none"
            aria-hidden
          >
            <div className="relative flex items-center justify-center">
              <div className="w-40 h-40 sm:w-56 sm:h-56 rounded-full border border-white/15 bg-white/[0.04] flex items-center justify-center">
                <img
                  src="/logo.png"
                  alt=""
                  decoding="async"
                  className="w-32 h-32 sm:w-44 sm:h-44 object-contain opacity-22 grayscale brightness-125"
                />
              </div>
            </div>
          </div>
          <div
            className="absolute inset-0 bg-gradient-to-r from-blue-700/30 via-transparent to-fuchsia-800/35 pointer-events-none"
            aria-hidden
          />
          <div
            className="absolute inset-0 opacity-15 pointer-events-none"
            style={{
              backgroundImage: 'radial-gradient(circle at 25% 25%, white 1.5px, transparent 1.5px), radial-gradient(circle at 75% 75%, white 1.5px, transparent 1.5px)',
              backgroundSize: '30px 30px',
            }}
          />
          <div className="relative h-full flex items-start justify-end p-4 sm:p-5">
            <button
              type="button"
              onClick={openEdit}
              className="inline-flex items-center gap-1.5 bg-white/95 hover:bg-white text-indigo-700 font-semibold text-xs sm:text-sm px-3.5 py-2 rounded-xl shadow-md shadow-black/15 hover:-translate-y-0.5 transition-all cursor-pointer btn-press"
            >
              <Pencil className="w-3.5 h-3.5" /> แก้ไขโปรไฟล์
            </button>
          </div>
        </div>

        {/* Avatar + Identity */}
        <div className="px-5 sm:px-7 pb-6">
          <div className="flex flex-col sm:flex-row sm:items-start gap-4">
            <div className="relative z-10 -mt-12 sm:-mt-14 w-fit shrink-0">
              <div className="rounded-full ring-4 ring-white shadow-xl bg-white p-0.5">
                <Avatar url={profile?.avatar_url} name={fullName(profile)} size="w-22 h-22 sm:w-28 sm:h-28 text-2xl sm:text-3xl" />
              </div>
              <button
                type="button"
                onClick={openEdit}
                title="เปลี่ยนรูปโปรไฟล์"
                aria-label="เปลี่ยนรูปโปรไฟล์"
                className="absolute bottom-1 right-1 w-8 h-8 rounded-full bg-white text-cobalt border border-line shadow-md flex items-center justify-center hover:bg-cobalt hover:text-white transition-colors cursor-pointer"
              >
                <ImagePlus className="w-4 h-4" />
              </button>
            </div>

            <div className="min-w-0 flex-1 pt-1 sm:pt-4">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-bold text-ink leading-tight break-words">
                  {fullName(profile)}
                </h1>
                {profile?.role && (
                  <span className={`text-xs font-semibold rounded-full px-2.5 py-0.5 shadow-2xs ${profile.role === 'admin'
                      ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-white'
                      : profile.role === 'organizer'
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white'
                        : 'bg-cobalt/10 text-cobalt border border-cobalt/20'
                    }`}>
                    {ROLE_LABELS[profile.role] ?? profile.role}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 mt-2">
                {profile?.student_code && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink/70 bg-surface border border-line/75 rounded-full px-2.5 py-1">
                    <IdCard className="w-3.5 h-3.5 text-cobalt" aria-hidden />
                    {profile.student_code}
                  </span>
                )}
                {profile?.department_name && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink/70 bg-surface border border-line/75 rounded-full px-2.5 py-1">
                    <Building2 className="w-3.5 h-3.5 text-indigo-500" aria-hidden />
                    {profile.department_name}
                  </span>
                )}
                {(profile?.level || profile?.class_room) && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink/70 bg-surface border border-line/75 rounded-full px-2.5 py-1">
                    <GraduationCap className="w-3.5 h-3.5 text-fuchsia-500" aria-hidden />
                    {[profile?.level, profile?.class_room ? `ห้อง ${profile.class_room}` : ''].filter(Boolean).join(' · ')}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Contact & Activity Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 px-5 sm:px-7 py-4 bg-gradient-to-r from-surface/80 via-blue-50/35 to-fuchsia-50/30 border-t border-line/70">
          <div className="flex items-center gap-3 bg-white/90 rounded-2xl border border-line/70 px-3.5 py-2.5">
            <span className="w-9 h-9 rounded-xl bg-blue-50 text-cobalt border border-blue-100 flex items-center justify-center shrink-0">
              <Mail className="w-4 h-4" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-ink/65">อีเมลติดต่อ</p>
              <p className="text-xs sm:text-sm font-semibold text-ink break-all leading-snug">
                {profile?.email || 'ยังไม่ระบุ'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 bg-white/90 rounded-2xl border border-line/70 px-3.5 py-2.5">
            <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center shrink-0">
              <Phone className="w-4 h-4" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-ink/65">เบอร์โทรศัพท์</p>
              <p className="text-xs sm:text-sm font-semibold text-ink tabular-nums">
                {profile?.phone || 'ยังไม่ระบุ'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 bg-white/90 rounded-2xl border border-line/70 px-3.5 py-2.5">
            <span className="w-9 h-9 rounded-xl bg-violet-50 text-violet-600 border border-violet-100 flex items-center justify-center shrink-0">
              <CalendarCheck2 className="w-4 h-4" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-ink/65">กิจกรรมที่ลงชื่ออยู่</p>
              <p className="text-xs sm:text-sm font-semibold text-ink tabular-nums">
                {activeRegCount} รายการ
                {regs.length > activeRegCount && (
                  <span className="text-xs font-normal text-ink/45"> (ทั้งหมด {regs.length})</span>
                )}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Main Content Grid ── */}
      <div className="grid lg:grid-cols-[1fr_340px] gap-5 items-start">

        {/* ── ประวัติการลงชื่อ ── */}
        <section className="bg-white rounded-3xl border border-line/85 shadow-sm overflow-hidden animate-fade-up stagger-2" aria-label="ประวัติการลงชื่อ">
          <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-line/70">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-sm shadow-blue-500/25 flex items-center justify-center shrink-0">
                <History className="w-5 h-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <h2 className="font-bold text-base text-ink leading-snug">ประวัติการลงชื่อ</h2>
                <p className="text-xs text-ink/55">รายการกิจกรรมที่คุณลงชื่อเข้าร่วมทั้งหมด</p>
              </div>
            </div>
            <span className="text-xs font-semibold text-ink/60 bg-surface border border-line/80 rounded-full px-2.5 py-0.5 shrink-0 whitespace-nowrap">
              {regs.length} รายการ
            </span>
          </div>

          <div className="p-5 sm:p-6">
            {regsQuery.isPending ? <LoadingState /> : regsQuery.isError ? (
              <ErrorState message={toThaiError(regsQuery.error)} onRetry={() => regsQuery.refetch()} />
            ) : regs.length === 0 ? (
              <div className="flex flex-col items-center justify-center text-center py-10 px-4">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-100/80 border border-indigo-200/60 text-cobalt flex items-center justify-center mb-4">
                  <History className="w-7 h-7" aria-hidden />
                </div>
                <h3 className="font-bold text-base text-ink">ยังไม่มีประวัติการลงชื่อ</h3>
                <p className="text-sm text-ink/55 mt-1 max-w-xs leading-relaxed">
                  ไปเลือกกิจกรรมที่เปิดรับสมัครและลงชื่อเป็นตัวแทนแผนกได้เลย
                </p>
                <Link to="/events" className="mt-5">
                  <Button variant="primary" size="sm">
                    ดูกิจกรรมทั้งหมด <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
              </div>
            ) : (
              <ul className="space-y-3">
                {regs.map((reg) => {
                  const cancelled = Boolean(reg.cancelled_at);
                  const el = reg.event_levels;
                  const ev = el?.events;
                  const runStatus = regRunStatus(reg);
                  const runMeta = runStatus ? RUN_STATUS_META[runStatus] : null;
                  const fields = fieldsForLevel(fieldsQuery.data?.filter((f) => f.event_id === el?.event_id), el?.level);
                  return (
                    <li
                      key={reg.id}
                      className={`rounded-2xl border p-4 transition-all ${cancelled
                          ? 'border-line/70 bg-surface/50 opacity-65'
                          : 'border-line/85 border-l-4 border-l-cobalt bg-white hover:border-cobalt/35 hover:shadow-sm'
                        }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          {ev?.id ? (
                            <Link to={`/events/${ev.id}`} className="font-bold text-ink hover:text-cobalt transition-colors text-sm sm:text-base leading-snug inline-block">
                              {ev.title}
                            </Link>
                          ) : (
                            <span className="font-bold text-ink text-sm sm:text-base leading-snug inline-block">
                              {ev?.title || 'กิจกรรม'}
                            </span>
                          )}
                          <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-xs text-ink/60">
                            <LevelBadge level={el?.level} />
                            <span className="inline-flex items-center gap-1 bg-surface border border-line/65 rounded-full px-2 py-0.5">
                              <CalendarDays className="w-3 h-3 text-cobalt/80" aria-hidden />
                              จัด {fmtDate(el?.event_date)}
                            </span>
                            {runMeta && (
                              <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${runMeta.className}`}>
                                <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${runMeta.dot.replace('animate-pulse', '').trim()}`} aria-hidden />
                                {runMeta.label}
                              </span>
                            )}
                            {reg.team_id && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 text-indigo-600 border border-indigo-200/70 px-2 py-0.5 font-semibold">
                                <Users className="w-3 h-3" aria-hidden />
                                {reg.registered_by && reg.registered_by !== user?.id ? 'ถูกเพิ่มเข้าทีม' : 'หัวหน้าทีม'}
                              </span>
                            )}
                            {cancelled && <span className="rounded-full bg-ink/10 text-ink/60 px-2 py-0.5 font-medium">ยกเลิกแล้ว</span>}
                          </div>
                        </div>
                      </div>
                      <div className="mt-2.5">
                        <AnswersSummary fields={fields} answers={reg.answers} />
                      </div>
                      {!cancelled && (canEditReg(reg) || canCancelReg(reg)) && (
                        <div className="flex gap-2 mt-3 pt-2.5 border-t border-line/60 flex-wrap">
                          {canEditReg(reg) && (
                            reg.team_id ? (
                              isTeamLeader(reg) && ev?.id && (
                                <Link to={`/events/${ev.id}`}>
                                  <Button variant="secondary" className="text-xs !min-h-8 !px-3">
                                    <Pencil className="w-3 h-3" /> จัดการทีม / แก้ไข
                                  </Button>
                                </Link>
                              )
                            ) : (
                              <Button variant="secondary" className="text-xs !min-h-8 !px-3" onClick={() => openEditReg(reg)}>
                                <Pencil className="w-3 h-3" /> แก้ไขคำตอบ
                              </Button>
                            )
                          )}
                          {canCancelReg(reg) && (
                            <Button variant="danger" className="text-xs !min-h-8 !px-3" onClick={() => setCancelling(reg)}>
                              <Trash2 className="w-3 h-3" /> {isTeamLeader(reg) ? 'ยกเลิกทีม' : 'ยกเลิก'}
                            </Button>
                          )}
                        </div>
                      )}
                      {!cancelled && !canEditReg(reg) && !canCancelReg(reg) && (
                        <p className="text-xs text-ink/50 mt-2.5 pt-2 border-t border-line/60">
                          {runStatus === 'completed'
                            ? 'กิจกรรมสิ้นสุดแล้ว'
                            : regWindowStatus(reg) === 'not-open'
                              ? 'ยังไม่ถึงช่วงเปิดรับสมัคร'
                              : 'ปิดรับสมัครแล้ว หากต้องการแก้ไข/ยกเลิก กรุณาติดต่อผู้จัดกิจกรรม'}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        {/* ── Sidebar: เปลี่ยนรหัสผ่าน ── */}
        <section className="bg-white rounded-3xl border border-line/85 shadow-sm overflow-hidden animate-fade-up stagger-3">
          <div className="h-1.5 bg-gradient-to-r from-cobalt via-indigo-500 to-fuchsia-500" aria-hidden />
          <div className="p-5 sm:p-6">
            <div className="flex items-center gap-3 mb-4">
              <span className="w-10 h-10 rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white shadow-sm shadow-fuchsia-500/25 flex items-center justify-center shrink-0">
                <KeyRound className="w-5 h-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <h2 className="font-bold text-base text-ink leading-snug">เปลี่ยนรหัสผ่าน</h2>
                <p className="text-xs text-ink/55">ตั้งรหัสผ่านใหม่อย่างน้อย 8 ตัวอักษร</p>
              </div>
            </div>

            <form onSubmit={savePassword} className="space-y-3.5">
              <Field label="รหัสผ่านใหม่" required error={pwError}>
                <div className="relative">
                  <Input
                    type={showPw ? 'text' : 'password'}
                    value={pw}
                    onChange={(e) => setPw(e.target.value)}
                    autoComplete="new-password"
                    placeholder="อย่างน้อย 8 ตัวอักษร"
                    className="pr-14"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    className="absolute right-3 top-0 h-full flex items-center text-xs font-semibold text-cobalt cursor-pointer"
                  >
                    {showPw ? 'ซ่อน' : 'แสดง'}
                  </button>
                </div>
              </Field>
              <Field label="ยืนยันรหัสผ่านใหม่" required>
                <Input
                  type={showPw ? 'text' : 'password'}
                  value={pwConfirm}
                  onChange={(e) => setPwConfirm(e.target.value)}
                  autoComplete="new-password"
                  placeholder="กรอกรหัสผ่านใหม่อีกครั้ง"
                />
              </Field>
              <Button type="submit" loading={pwSaving} className="w-full mt-1">
                <ShieldCheck className="w-4 h-4" /> บันทึกรหัสผ่านใหม่
              </Button>
            </form>
          </div>
        </section>

      </div>

      <Modal open={editOpen} onClose={() => !saving && setEditOpen(false)} title="แก้ไขโปรไฟล์">
        <div className="space-y-4">
          <div className="rounded-2xl bg-gradient-to-r from-surface/90 via-blue-50/45 to-indigo-50/40 border border-line/80 p-4 flex items-center gap-4">
            <div className="w-18 h-18 rounded-full ring-2 ring-white shadow-md bg-white overflow-hidden flex items-center justify-center shrink-0">
              {avatarPreview || profile?.avatar_url
                ? <img src={avatarPreview || profile.avatar_url} alt="รูปโปรไฟล์" className="w-full h-full object-cover" />
                : <ImagePlus className="w-6 h-6 text-ink/40" />}
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div>
                <p className="text-sm font-semibold text-ink leading-snug">รูปโปรไฟล์</p>
                <p className="text-xs text-ink/55 leading-relaxed">รองรับไฟล์ภาพไม่เกิน 10 MB · รหัสนักศึกษาเปลี่ยนไม่ได้</p>
              </div>
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-cobalt bg-white hover:bg-cobalt/5 border border-cobalt/25 rounded-xl px-3 py-1.5 shadow-2xs transition-colors cursor-pointer">
                <ImagePlus className="w-3.5 h-3.5" aria-hidden />
                <span>{avatarFile ? 'เปลี่ยนรูปอีกครั้ง' : 'เลือกรูปใหม่'}</span>
                <input type="file" accept="image/*" onChange={pickAvatar} className="sr-only" aria-label="เปลี่ยนรูปโปรไฟล์" />
              </label>
            </div>
          </div>
          {(levelChanged || deptChanged) && (
            <p className="text-sm bg-sun/5 border border-sun/20 rounded-xl px-3 py-2">
              การเปลี่ยนระดับชั้น/แผนกมีผลต่อสิทธิ์และโควตาการลงชื่อในกิจกรรมต่างๆ
            </p>
          )}
          <div className="grid grid-cols-3 gap-3">
            <Field label="คำนำหน้า">
              <Select value={form.title ?? ''} onChange={set('title')}>
                <option value="">เลือก</option>
                {TITLES.map((t) => <option key={t} value={t}>{t}</option>)}
              </Select>
            </Field>
            <Field label="ชื่อ" required>
              <Input value={form.first_name ?? ''} onChange={set('first_name')} />
            </Field>
            <Field label="นามสกุล" required>
              <Input value={form.last_name ?? ''} onChange={set('last_name')} />
            </Field>
          </div>
          <Field label="แผนกวิชา">
            <Select value={form.department_id ?? ''} onChange={set('department_id')}>
              <option value="">เลือกแผนกวิชา</option>
              {(departmentsQuery.data ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </Select>
          </Field>
          <Field label="ระดับชั้น">
            <div className="grid grid-cols-2 gap-2">
              {LEVELS.map((lv) => (
                <button
                  key={lv}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, level: lv }))}
                  aria-pressed={form.level === lv}
                  className={`min-h-11 rounded-xl border font-medium ${form.level === lv ? 'bg-cobalt text-white border-cobalt' : 'bg-white border-line'}`}
                >
                  {lv}
                </button>
              ))}
            </div>
          </Field>
          <Field label="ชั้นปี/ห้อง" required>
            <Input value={form.class_room ?? ''} onChange={set('class_room')} maxLength={10} placeholder="เช่น 2/1" />
          </Field>
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="อีเมลติดต่อ">
              <Input type="email" value={form.email ?? ''} onChange={set('email')} />
            </Field>
            <Field label="เบอร์โทร">
              <Input type="tel" value={form.phone ?? ''} onChange={set('phone')} />
            </Field>
          </div>
          {saveError && <p role="alert" className="text-sm text-coral bg-coral/10 rounded-xl px-3 py-2">{saveError}</p>}
          <div className="grid grid-cols-2 gap-3 pt-2">
            <Button variant="secondary" onClick={() => setEditOpen(false)} disabled={saving} className="w-full">ยกเลิก</Button>
            <Button onClick={saveProfile} loading={saving} className="w-full">บันทึก</Button>
          </div>
        </div>
      </Modal>

      <Modal open={Boolean(editing)} onClose={() => !submitting && setEditing(null)} title="แก้ไขคำตอบ">
        {editing?.event_levels && (
          <div className="space-y-4">
            <DynamicForm
              fields={fieldsForLevel(fieldsQuery.data?.filter((f) => f.event_id === editing.event_levels?.event_id), editing.event_levels?.level)}
              value={answers}
              onChange={setAnswers}
              errors={formErrors}
              disabled={submitting}
              userId={user?.id}
            />
            {formError && <p role="alert" className="text-sm text-coral bg-coral/10 rounded-xl px-3 py-2">{formError}</p>}
            <div className="flex gap-2 justify-end">
              <Button variant="secondary" onClick={() => setEditing(null)} disabled={submitting}>ยกเลิก</Button>
              <Button onClick={submitAnswers} loading={submitting}>บันทึกการแก้ไข</Button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(cancelling)}
        title={cancelling && isTeamLeader(cancelling) ? 'ยกเลิกการลงชื่อทั้งทีม' : 'ยกเลิกการลงชื่อ'}
        message={
          cancelling && isTeamLeader(cancelling)
            ? `ต้องการยกเลิกการลงชื่อทั้งทีมของ "${cancelling?.event_levels?.events?.title ?? ''}" ใช่หรือไม่? สมาชิกทุกคนในทีมจะถูกนำออกจากรายชื่อตัวแทน`
            : `ต้องการยกเลิกการลงชื่อ "${cancelling?.event_levels?.events?.title ?? ''}" ใช่หรือไม่?`
        }
        confirmLabel="ยืนยันยกเลิก"
        danger
        loading={cancelLoading}
        onConfirm={confirmCancel}
        onCancel={() => setCancelling(null)}
      />
    </div>
  );
}