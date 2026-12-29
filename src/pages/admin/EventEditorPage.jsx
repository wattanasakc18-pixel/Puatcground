import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Check, Copy, Crop, ImagePlus, X, FileText, Layers, Image, ClipboardList } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useEvent, useCategories, useEventCounts, useOrganizerLevels } from '../../hooks/useQueries.js';
import {
  createEvent, updateEvent, createEventLevel, updateEventLevel, deleteEventLevel, approveEvent,
} from '../../api/events.js';
import { uploadEventPoster } from '../../api/storage.js';
import { notifyEventApproved } from '../../api/email.js';
import { LEVELS, REGISTRATION_TYPES } from '../../lib/constants.js';
import { toDatetimeLocal, localToTimestamptz, todayStr } from '../../lib/format.js';
import { toThaiError } from '../../lib/errors.js';
import { safeStorage } from '../../lib/safeBrowser.js';
import { useToast } from '../../components/ui/Toast.jsx';
import Button from '../../components/ui/Button.jsx';
import ConfirmDialog from '../../components/ui/ConfirmDialog.jsx';
import ImageCropperModal from '../../components/ui/ImageCropperModal.jsx';
import { Field, Input, Select, Textarea, DateInput, TimeInput } from '../../components/ui/Field.jsx';
import { LoadingState, ErrorState } from '../../components/ui/States.jsx';
import { ApprovalBadge, LevelBadge } from '../../components/Badges.jsx';
import FormBuilder from './FormBuilder.jsx';

const TABS = [
  { value: 'general', label: 'ข้อมูลทั่วไป', icon: FileText },
  { value: 'levels', label: 'ระดับที่เข้าร่วม', icon: Layers },
  { value: 'poster', label: 'โปสเตอร์', icon: Image },
  { value: 'form', label: 'ฟอร์มลงชื่อ', icon: ClipboardList },
];

function GeneralTab({ event, hasRegistrations = false, onCreated }) {
  const { user, profile } = useAuth();
  const isAdmin = profile?.role === 'admin';
  const categories = useCategories();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState(() => ({
    title: event?.title ?? '',
    description: event?.description ?? '',
    location: event?.location ?? '',
    contact_phone: event?.contact_phone ?? '',
    category_id: event?.category_id ?? '',
    academic_year: event?.academic_year ?? String(Number(todayStr().slice(0, 4)) + 543),
    registration_type: event?.registration_type ?? 'individual',
  }));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.title.trim()) errs.title = 'กรอกชื่อกิจกรรม';
    if (!/^\d{4}$/.test(form.academic_year)) errs.academic_year = 'ปีการศึกษาต้องเป็นตัวเลข 4 หลัก เช่น 2569';
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    setSaving(true);
    try {
      const payload = { ...form, title: form.title.trim(), category_id: form.category_id || null };
      if (event) {
        await updateEvent(event.id, payload);
        queryClient.invalidateQueries({ queryKey: ['event', event.id] });
        queryClient.invalidateQueries({ queryKey: ['events'] });
        queryClient.invalidateQueries({ queryKey: ['public-calendar-events'] });
        toast('บันทึกข้อมูลทั่วไปแล้ว');
      } else {
        const created = await createEvent({ ...payload, created_by: user.id, approval_status: isAdmin ? 'approved' : 'pending' });
        queryClient.invalidateQueries({ queryKey: ['events'] });
        queryClient.invalidateQueries({ queryKey: ['public-calendar-events'] });
        queryClient.invalidateQueries({ queryKey: ['all-counts'] });
        queryClient.invalidateQueries({ queryKey: ['admin-pending-counts'] });
        toast(isAdmin ? 'สร้างกิจกรรมแล้ว ต่อไปตั้งระดับที่เข้าร่วม' : 'สร้างกิจกรรมแล้ว (รออนุมัติ) ต่อไปตั้งระดับที่เข้าร่วม');
        onCreated(created.id);
      }
    } catch (err) {
      if (mutated) {
        await queryClient.refetchQueries({ queryKey: ['event', event.id] });
        onSaved?.();
      }
      toast(toThaiError(err, 'บันทึกไม่สำเร็จ'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="bg-white rounded-3xl border border-line/85 p-5 sm:p-6 space-y-5 shadow-sm">
      <Field label="ชื่อกิจกรรม" required error={errors.title} htmlFor="g-title">
        <Input id="g-title" value={form.title} onChange={set('title')} placeholder="เช่น วันไหว้ครู" />
      </Field>
      <Field label="รายละเอียด" htmlFor="g-desc">
        <Textarea id="g-desc" value={form.description} onChange={set('description')} placeholder="อธิบายกิจกรรม สถานที่ เครื่องแต่งกาย ฯลฯ" />
      </Field>
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="สถานที่จัด" htmlFor="g-location">
          <Input id="g-location" value={form.location} onChange={set('location')} placeholder="เช่น หอประชุมใหญ่ อาคาร 1" />
        </Field>
        <Field label="เบอร์ติดต่อ" htmlFor="g-phone">
          <Input id="g-phone" type="tel" value={form.contact_phone} onChange={set('contact_phone')} placeholder="เช่น 081-234-5678" />
        </Field>
      </div>
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="หมวดกิจกรรม" htmlFor="g-cat">
          <Select id="g-cat" value={form.category_id} onChange={set('category_id')}>
            <option value="">ไม่ระบุหมวด</option>
            {(categories.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field label="ปีการศึกษา" required error={errors.academic_year} htmlFor="g-year">
          <Input id="g-year" value={form.academic_year} onChange={set('academic_year')} inputMode="numeric" placeholder="เช่น 2569" />
        </Field>
      </div>
      <Field label="ประเภทการลงชื่อ" required>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {REGISTRATION_TYPES.map((t) => (
            <button
              key={t.value}
              type="button"
              disabled={hasRegistrations}
              onClick={() => !hasRegistrations && setForm((f) => ({ ...f, registration_type: t.value }))}
              aria-pressed={form.registration_type === t.value}
              className={`min-h-11 rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition-all ${
                hasRegistrations ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
              } ${
                form.registration_type === t.value
                  ? 'border-cobalt bg-cobalt/10 text-cobalt shadow-2xs'
                  : 'border-line bg-white text-ink/70 hover:bg-surface'
              }`}
            >
              {t.label}{t.value === 'booth' ? ' (ลงได้หลายคน)' : ' (ลงได้ครั้งเดียว)'}
            </button>
          ))}
        </div>
        {hasRegistrations && (
          <p className="text-xs text-ink/55 mt-1.5">ไม่สามารถเปลี่ยนประเภทการลงชื่อได้ เนื่องจากมีผู้ลงชื่อในกิจกรรมนี้แล้ว</p>
        )}
      </Field>
      <div className="flex justify-end pt-2 border-t border-line/70">
        <Button type="submit" loading={saving} className="w-full sm:w-auto">
          {event ? 'บันทึกข้อมูลทั่วไป' : 'สร้างกิจกรรม'}
        </Button>
      </div>
    </form>
  );
}

function emptyRow(level) {
  return {
    level, enabled: false, id: null,
    event_date: '', reg_open_at: '', reg_close_at: '', min_per_dept: '', max_per_dept: '',
    event_start_time: '', event_end_time: '',
  };
}

function rowFromLevel(l) {
  return {
    level: l.level, enabled: true, id: l.id,
    event_date: l.event_date ?? '',
    // แปลง timestamptz (UTC) เป็นเวลากรุงเทพ (+07:00) ก่อนตัดเอาเฉพาะวันที่ ป้องกันวันที่ถอยหลัง 1 วันทุกครั้งที่บันทึก
    reg_open_at: l.reg_open_at ? toDatetimeLocal(l.reg_open_at).slice(0, 10) : '',
    reg_close_at: l.reg_close_at ? toDatetimeLocal(l.reg_close_at).slice(0, 10) : '',
    min_per_dept: l.min_per_dept ?? '',
    max_per_dept: l.max_per_dept ?? '',
    event_start_time: l.event_start_time ? l.event_start_time.slice(0, 5) : '',
    event_end_time: l.event_end_time ? l.event_end_time.slice(0, 5) : '',
  };
}

function LevelsTab({ event, rows, setRows, onSaved }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const setRow = (level, patch) =>
    setRows((rs) => rs.map((r) => (r.level === level ? { ...r, ...patch } : r)));

  const copyFromOther = (level) => {
    const other = rows.find((r) => r.level !== level);
    if (!other?.enabled) { toast('อีกระดับยังไม่ได้เปิดใช้ ไม่มีค่าให้คัดลอก', 'error'); return; }
    setRow(level, {
      event_date: other.event_date,
      reg_open_at: other.reg_open_at,
      reg_close_at: other.reg_close_at,
      min_per_dept: other.min_per_dept,
      max_per_dept: other.max_per_dept,
      event_start_time: other.event_start_time,
      event_end_time: other.event_end_time,
    });
  };

  const validate = () => {
    const errs = {};
    const enabled = rows.filter((r) => r.enabled);
    if (enabled.length === 0) errs._ = 'เลือกอย่างน้อย 1 ระดับที่เข้าร่วม';
    for (const r of enabled) {
      const e = {};
      if (!r.event_date) e.event_date = 'กรอกวันจัดกิจกรรม';
      if (!r.reg_open_at) e.reg_open_at = 'กรอกวันเปิดรับสมัคร';
      if (!r.reg_close_at) e.reg_close_at = 'กรอกวันปิดรับสมัคร';
      if (r.reg_open_at && r.reg_close_at && r.reg_close_at < r.reg_open_at) e.reg_close_at = 'วันปิดต้องไม่ก่อนวันเปิด';
      if (r.event_date && r.reg_open_at && r.reg_open_at > r.event_date) e.reg_open_at = 'วันเปิดรับสมัครต้องไม่เกินวันจัดกิจกรรม';
      if (r.event_date && r.reg_close_at && r.reg_close_at > r.event_date) e.reg_close_at = 'วันปิดรับสมัครต้องไม่เกินวันจัดกิจกรรม';
      if (r.event_start_time && r.event_end_time && r.event_end_time <= r.event_start_time) {
        e.event_end_time = 'เวลาสิ้นสุดต้องหลังเวลาเริ่ม';
      }
      const min = r.min_per_dept === '' ? null : Number(r.min_per_dept);
      const max = r.max_per_dept === '' ? null : Number(r.max_per_dept);
      if (min != null && (!Number.isInteger(min) || min < 0)) e.min_per_dept = 'ขั้นต่ำต้องเป็นจำนวนเต็ม 0 ขึ้นไป';
      if (max != null && (!Number.isInteger(max) || max < 1)) e.max_per_dept = 'สูงสุดต้องเป็นจำนวนเต็ม 1 ขึ้นไป';
      if (min != null && max != null && min > max) e.max_per_dept = 'สูงสุดต้องไม่น้อยกว่าขั้นต่ำ';
      if (Object.keys(e).length > 0) errs[r.level] = e;
    }
    return errs;
  };

  const save = async () => {
    const errs = validate();
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    setSaving(true);
    let mutated = false;
    try {
      const isInitialSetup = (event.event_levels?.length ?? 0) === 0;
      const isCopiedNew = Boolean(event.copied_from && !safeStorage.getItem(`notified_${event.id}`));
      // ลบระดับที่ปิดใช้งานก่อน เพื่อลดโอกาสเกิดการบันทึกค้างครึ่งเดียวเมื่อมีผู้ลงชื่ออยู่แล้ว (23503)
      for (const r of rows) {
        if (!r.enabled && r.id) {
          try {
            await deleteEventLevel(r.id);
            mutated = true;
          } catch (err) {
            if (err.code === '23503') throw new Error(`ปิดระดับ ${r.level} ไม่ได้ เนื่องจากมีผู้ลงชื่อแล้ว`);
            throw err;
          }
        }
      }
      for (const r of rows) {
        if (r.enabled) {
          const payload = {
            event_id: event.id,
            level: r.level,
            event_date: r.event_date,
            reg_open_at: `${r.reg_open_at}T00:00:00+07:00`,
            reg_close_at: `${r.reg_close_at}T23:59:59+07:00`,
            min_per_dept: r.min_per_dept === '' ? null : Number(r.min_per_dept),
            max_per_dept: r.max_per_dept === '' ? null : Number(r.max_per_dept),
            event_start_time: r.event_start_time || null,
            event_end_time: r.event_end_time || null,
          };
          if (r.id) await updateEventLevel(r.id, payload);
          else await createEventLevel(payload);
          mutated = true;
        }
      }
      await queryClient.refetchQueries({ queryKey: ['event', event.id] });
      onSaved?.();
      queryClient.invalidateQueries({ queryKey: ['events'] });
      queryClient.invalidateQueries({ queryKey: ['public-calendar-events'] });
      queryClient.invalidateQueries({ queryKey: ['event-counts', event.id] });
      queryClient.invalidateQueries({ queryKey: ['all-counts'] });
      queryClient.invalidateQueries({ queryKey: ['dept-counts'] });
      toast('บันทึกระดับที่เข้าร่วมแล้ว');

      // ถ้าเป็นกิจกรรมที่อนุมัติแล้ว และเพิ่งตั้งระดับครั้งแรกหรือเพิ่งคัดลอกมา ให้ส่งแจ้งเตือนนักศึกษาอัตโนมัติ (กันส่งซ้ำทั้ง localStorage และฐานข้อมูล)
      const alreadyNotified = safeStorage.getItem(`notified_${event.id}`);
      if (!alreadyNotified && (isInitialSetup || isCopiedNew) && event.approval_status === 'approved' && rows.some((r) => r.enabled)) {
        safeStorage.setItem(`notified_${event.id}`, 'true');
        notifyEventApproved(event.id)
          .then((res) => {
            if (res?.alreadySent) return;
            if (res?.sentStudents > 0) {
              toast(`ส่งอีเมลแจ้งเตือนกิจกรรมใหม่ให้นักศึกษาอัตโนมัติแล้ว (${res.sentStudents} คน)`);
            }
          })
          .catch((e) => {
            safeStorage.removeItem(`notified_${event.id}`);
            console.warn('Auto notify new event failed:', e);
            toast('บันทึกแล้ว แต่ส่งอีเมลแจ้งเตือนไม่สำเร็จ กรุณาตรวจสอบระบบอีเมล', 'error');
          });
      }
    } catch (err) {
      if (mutated) {
        await queryClient.refetchQueries({ queryKey: ['event', event.id] });
        onSaved?.();
      }
      toast(toThaiError(err, 'บันทึกไม่สำเร็จ'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-blue-50/75 border border-blue-200/60 px-4 py-3 text-xs sm:text-sm text-ink/75 leading-relaxed">
        <strong>คำแนะนำ:</strong> ทำรวม = เปิดทั้งสองระดับและตั้งวันเดียวกัน · ทำแยก = ตั้งคนละวัน/โควตา · ระดับเดียว = เปิดแค่ระดับเดียว
      </div>
      {errors._ && <p role="alert" className="text-coral text-sm bg-coral/10 border border-coral/20 rounded-xl px-3.5 py-2.5">{errors._}</p>}

      {rows.map((r) => {
        const e = errors[r.level] ?? {};
        return (
          <div
            key={r.level}
            className={`bg-white rounded-3xl border shadow-sm overflow-hidden transition-all ${
              r.enabled ? 'border-cobalt/35' : 'border-line/85 opacity-75'
            }`}
          >
            {/* Level Header Bar */}
            <div className={`px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 flex-wrap ${
              r.enabled ? 'bg-surface/60 border-b border-line/70' : ''
            }`}>
              <button
                type="button"
                role="switch"
                aria-checked={r.enabled}
                onClick={() => setRow(r.level, { enabled: !r.enabled })}
                className="flex items-center gap-3 cursor-pointer text-left"
              >
                <span className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors ${
                  r.enabled ? 'bg-cobalt' : 'bg-line'
                }`}>
                  <span className={`inline-block h-5 w-5 rounded-full bg-white shadow-xs transform transition-transform mt-0.5 ${
                    r.enabled ? 'translate-x-5.5' : 'translate-x-0.5'
                  }`} />
                </span>
                <div className="flex items-center gap-2 flex-wrap">
                  <LevelBadge level={r.level} />
                  <span className="font-bold text-sm sm:text-base text-ink">เข้าร่วมกิจกรรมนี้</span>
                </div>
              </button>

              {r.enabled && (
                <Button variant="secondary" size="sm" onClick={() => copyFromOther(r.level)} className="w-full sm:w-auto text-xs">
                  <Copy className="w-3.5 h-3.5" /> คัดลอกค่าจากอีกระดับ
                </Button>
              )}
            </div>

            {r.enabled && (
              <div className="p-4 sm:p-6 space-y-5">
                {/* แถว 1: วันจัดกิจกรรม + เวลาเริ่ม + เวลาสิ้นสุด (เรียงครบ 3 ช่องบนจอใหญ่ ไม่มีช่องโหว่) */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Field label="วันจัดกิจกรรม" required error={e.event_date} htmlFor={`date-${r.level}`}>
                    <DateInput id={`date-${r.level}`} value={r.event_date} onChange={(val) => setRow(r.level, { event_date: val })} />
                  </Field>
                  <Field label="เวลาเริ่มกิจกรรม" htmlFor={`start-${r.level}`}>
                    <TimeInput
                      id={`start-${r.level}`}
                      value={r.event_start_time}
                      onChange={(val) => setRow(r.level, { event_start_time: val })}
                    />
                  </Field>
                  <Field label="เวลาสิ้นสุดกิจกรรม" error={e.event_end_time} htmlFor={`end-${r.level}`}>
                    <TimeInput
                      id={`end-${r.level}`}
                      value={r.event_end_time}
                      onChange={(val) => setRow(r.level, { event_end_time: val })}
                    />
                  </Field>
                </div>

                {/* แถว 2: ช่วงรับสมัคร */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-line/65">
                  <Field label="เปิดรับสมัคร" required error={e.reg_open_at} htmlFor={`open-${r.level}`}>
                    <DateInput id={`open-${r.level}`} value={r.reg_open_at} onChange={(val) => setRow(r.level, { reg_open_at: val })} />
                  </Field>
                  <Field label="ปิดรับสมัคร" required error={e.reg_close_at} htmlFor={`close-${r.level}`}>
                    <DateInput id={`close-${r.level}`} value={r.reg_close_at} onChange={(val) => setRow(r.level, { reg_close_at: val })} />
                  </Field>
                </div>

                {/* แถว 3: โควตาต่อแผนก */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-line/65">
                  <Field label="ขั้นต่ำต่อแผนก (เว้นว่าง = ไม่กำหนด)" error={e.min_per_dept} htmlFor={`min-${r.level}`}>
                    <Input id={`min-${r.level}`} type="number" min="0" value={r.min_per_dept} onChange={(ev) => setRow(r.level, { min_per_dept: ev.target.value })} placeholder="เช่น 2" />
                  </Field>
                  <Field label="สูงสุดต่อแผนก (เว้นว่าง = ไม่จำกัด)" error={e.max_per_dept} htmlFor={`max-${r.level}`}>
                    <Input id={`max-${r.level}`} type="number" min="1" value={r.max_per_dept} onChange={(ev) => setRow(r.level, { max_per_dept: ev.target.value })} placeholder="ไม่จำกัด" />
                  </Field>
                </div>
              </div>
            )}
          </div>
        );
      })}

      <div className="flex justify-end">
        <Button onClick={save} loading={saving} className="w-full sm:w-auto">บันทึกระดับที่เข้าร่วม</Button>
      </div>
    </div>
  );
}

function PosterTab({ event }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [preview, setPreview] = useState(event?.poster_url || null);
  const [cropSrc, setCropSrc] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    setPreview(event?.poster_url || null);
  }, [event?.poster_url]);

  useEffect(() => () => {
    if (cropSrc && cropSrc.startsWith('blob:')) URL.revokeObjectURL(cropSrc);
  }, [cropSrc]);

  const handleSelectFile = (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast('กรุณาเลือกไฟล์รูปภาพเท่านั้น', 'error');
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      toast('ขนาดไฟล์ต้นฉบับต้องไม่เกิน 12 MB', 'error');
      return;
    }
    if (cropSrc && cropSrc.startsWith('blob:')) URL.revokeObjectURL(cropSrc);
    setCropSrc(URL.createObjectURL(file));
  };

  const handleUploadCropped = async (croppedFile) => {
    setUploading(true);
    try {
      const url = await uploadEventPoster(event.id, croppedFile);
      await updateEvent(event.id, { poster_url: url });
      queryClient.invalidateQueries({ queryKey: ['event', event.id] });
      queryClient.invalidateQueries({ queryKey: ['events'] });
      queryClient.invalidateQueries({ queryKey: ['public-calendar-events'] });
      setPreview(url);
      if (cropSrc && cropSrc.startsWith('blob:')) URL.revokeObjectURL(cropSrc);
      setCropSrc(null);
      toast('อัปโหลดโปสเตอร์แล้ว');
    } catch (err) {
      toast(toThaiError(err, 'อัปโหลดไม่สำเร็จ'), 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleRemove = async () => {
    setRemoving(true);
    try {
      await updateEvent(event.id, { poster_url: '' });
      queryClient.invalidateQueries({ queryKey: ['event', event.id] });
      queryClient.invalidateQueries({ queryKey: ['events'] });
      queryClient.invalidateQueries({ queryKey: ['public-calendar-events'] });
      setPreview(null);
      toast('ลบโปสเตอร์แล้ว');
    } catch (err) {
      toast(toThaiError(err, 'ลบไม่สำเร็จ'), 'error');
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-line/85 p-5 sm:p-6 shadow-sm space-y-4">
      <p className="text-sm text-ink/70 leading-relaxed">
        โปสเตอร์จะแสดงเป็นพื้นหลังของหน้ากิจกรรมและบนการ์ด รองรับ JPG, PNG, WEBP สามารถลากจัดตำแหน่งและซูมครอปรูปได้
      </p>

      {/* Preview */}
      <div className="relative w-full aspect-[3/1] rounded-2xl overflow-hidden border border-line bg-bg shadow-xs">
        {preview ? (
          <>
            <img
              src={preview}
              alt="โปสเตอร์กิจกรรม"
              className="w-full h-full object-cover"
            />
            <button
              onClick={handleRemove}
              disabled={removing}
              className="absolute top-3 right-3 bg-black/60 hover:bg-black/80 text-white rounded-full p-1.5 transition-colors"
              aria-label="ลบโปสเตอร์"
            >
              <X className="w-4 h-4" />
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full h-full flex flex-col items-center justify-center gap-2 text-ink/40 hover:text-cobalt hover:bg-cobalt/[0.03] transition-colors"
          >
            <ImagePlus className="w-10 h-10" />
            <p className="text-sm font-medium">ยังไม่มีโปสเตอร์ · คลิกเพื่ออัปโหลดและครอปรูป</p>
          </button>
        )}
      </div>

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          handleSelectFile(file);
        }}
        disabled={uploading}
      />

      {/* Action buttons */}
      <div className="flex flex-col sm:flex-row flex-wrap gap-2.5">
        <Button onClick={() => fileInputRef.current?.click()} loading={uploading} className="w-full sm:w-auto">
          <ImagePlus className="w-4 h-4" />
          {preview ? 'เปลี่ยนโปสเตอร์' : 'อัปโหลดโปสเตอร์'}
        </Button>
        {preview && (
          <Button
            variant="secondary"
            disabled={uploading}
            onClick={() => setCropSrc(preview)}
            className="w-full sm:w-auto"
          >
            <Crop className="w-4 h-4" />
            ครอป / จัดตำแหน่งรูปเดิม
          </Button>
        )}
      </div>

      <ImageCropperModal
        open={Boolean(cropSrc)}
        imageSrc={cropSrc}
        loading={uploading}
        onClose={() => {
          if (cropSrc && cropSrc.startsWith('blob:')) URL.revokeObjectURL(cropSrc);
          setCropSrc(null);
        }}
        onConfirm={handleUploadCropped}
      />
    </div>
  );
}

export default function EventEditorPage() {
  const { id } = useParams();
  const isNew = !id;
  const { user, profile } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const isAdmin = profile?.role === 'admin';
  const isOrganizer = profile?.role === 'organizer';
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') ?? 'general';
  const eventQuery = useEvent(id);
  const counts = useEventCounts(id);
  const organizerLevelsQuery = useOrganizerLevels(isOrganizer ? user?.id : null);
  const event = eventQuery.data;
  const hasRegistrations = (counts.data ?? []).some((c) => c.registered > 0);
  const assignedLevelIds = useMemo(() => new Set(organizerLevelsQuery.data ?? []), [organizerLevelsQuery.data]);
  const ownsOrAssigned = Boolean(
    event && (event.created_by === user?.id || (event.event_levels ?? []).some((l) => assignedLevelIds.has(l.id))),
  );
  // organizer ที่เป็นเจ้าของ + pending หรือ admin หรือสร้างใหม่ → แก้ได้ทุก tab
  // organizer ที่เป็นเจ้าของหรือได้รับมอบหมายดูแล → แก้โปสเตอร์ได้หลังอนุมัติ
  const canEditAll = isAdmin || isNew || (event?.created_by === user?.id && event?.approval_status === 'pending');
  const canEditPoster = isOrganizer && ownsOrAssigned;
  const locked = !isNew && event && !canEditAll && !canEditPoster;

  // เก็บ state ของ LevelsTab ที่นี่เพื่อไม่ให้ข้อมูลหายเวลาเปลี่ยน tab
  const [levelsRows, setLevelsRows] = useState(null);
  const [approving, setApproving] = useState(false);
  const [approveConfirmOpen, setApproveConfirmOpen] = useState(false);

  const handleApprove = async () => {
    if (!event) return;
    if ((event.event_levels?.length ?? 0) === 0) {
      toast('กรุณาตั้งระดับที่เข้าร่วมอย่างน้อย 1 ระดับก่อนอนุมัติ', 'error');
      setApproveConfirmOpen(false);
      return;
    }
    setApproving(true);
    try {
      await approveEvent(event.id);
      setApproveConfirmOpen(false);
      queryClient.setQueriesData({ queryKey: ['admin-pending-counts'] }, (old) => {
        if (!old) return old;
        const pendingEvents = Math.max(0, (old.pendingEvents ?? 0) - 1);
        const unreadFeedbacks = old.unreadFeedbacks ?? 0;
        return { pendingEvents, unreadFeedbacks, total: pendingEvents + unreadFeedbacks };
      });
      await queryClient.invalidateQueries({ queryKey: ['event', event.id] });
      queryClient.invalidateQueries({ queryKey: ['events'] });
      queryClient.invalidateQueries({ queryKey: ['public-calendar-events'] });
      queryClient.invalidateQueries({ queryKey: ['all-counts'] });
      queryClient.invalidateQueries({ queryKey: ['admin-pending-counts'] });
      toast('อนุมัติกิจกรรมแล้ว');

      // ทำเครื่องหมายว่าส่งแจ้งเตือนแล้ว กัน LevelsTab ยิงอีเมลซ้ำเมื่อแก้ไขภายหลัง
      safeStorage.setItem(`notified_${event.id}`, 'true');

      // ส่งแจ้งเตือน organizer + นักศึกษาในระดับที่เปิดรับผ่านเซิร์ฟเวอร์
      notifyEventApproved(event.id)
        .then((res) => {
          if (res?.alreadySent) return;
          if (res?.sentStudents > 0) {
            toast(`ส่งอีเมลแจ้งเตือนให้นักศึกษาแล้ว (${res.sentStudents} คน)`);
          }
        })
        .catch((e) => {
          console.warn('notifyEventApproved failed:', e);
          toast('อนุมัติแล้ว แต่ส่งอีเมลแจ้งเตือนไม่สำเร็จ กรุณาตรวจสอบระบบอีเมล', 'error');
        });
    } catch (err) {
      toast(toThaiError(err, 'อนุมัติไม่สำเร็จ'), 'error');
    } finally {
      setApproving(false);
    }
  };

  // รีเซ็ต levelsRows เมื่อเปลี่ยนกิจกรรมที่กำลังแก้ไข
  useEffect(() => {
    setLevelsRows(null);
  }, [id]);

  // เมื่อ event โหลดเสร็จและยังไม่มี levelsRows ให้ init จากข้อมูลล่าสุด
  useEffect(() => {
    if (event && levelsRows === null) {
      const existingLevels = event.event_levels ?? [];
      setLevelsRows(
        LEVELS.map((level) => {
          const existing = existingLevels.find((l) => l.level === level);
          return existing ? rowFromLevel(existing) : emptyRow(level);
        }),
      );
    }
  }, [event, levelsRows]);

  const visibleTabs = isNew
    ? TABS.slice(0, 1)
    : canEditAll
      ? TABS
      : canEditPoster
        ? TABS.filter((t) => t.value === 'poster')
        : TABS;

  const activeTab = visibleTabs.some((t) => t.value === tab) ? tab : visibleTabs[0].value;
  const showTabs = Boolean((isNew || event) && !locked);

  const tabListRef = useRef(null);
  const tabItemRefs = useRef(new Map());
  const [tabPill, setTabPill] = useState({ left: 0, top: 0, width: 0, height: 0, visible: false });
  const [tabPillAnimated, setTabPillAnimated] = useState(false);

  const setTabItemRef = (value) => (el) => {
    if (el) tabItemRefs.current.set(value, el);
    else tabItemRefs.current.delete(value);
  };

  const measureTabPill = useCallback(() => {
    const listEl = tabListRef.current;
    const itemEl = tabItemRefs.current.get(activeTab);
    if (!listEl || !itemEl) return false;
    const listRect = listEl.getBoundingClientRect();
    const itemRect = itemEl.getBoundingClientRect();
    if (listRect.width === 0 || itemRect.width === 0) return false;
    const next = {
      left: itemRect.left - listRect.left,
      top: itemRect.top - listRect.top,
      width: itemRect.width,
      height: itemRect.height,
      visible: true,
    };
    setTabPill((prev) => (
      prev.visible === next.visible
      && Math.abs(prev.left - next.left) < 0.5
      && Math.abs(prev.top - next.top) < 0.5
      && Math.abs(prev.width - next.width) < 0.5
      && Math.abs(prev.height - next.height) < 0.5
        ? prev
        : next
    ));
    return true;
  }, [activeTab]);

  useLayoutEffect(() => {
    if (!showTabs) return undefined;
    const measured = measureTabPill();
    if (measured && !tabPillAnimated) {
      const r1 = requestAnimationFrame(() => setTabPillAnimated(true));
      return () => cancelAnimationFrame(r1);
    }
    return undefined;
  }, [showTabs, measureTabPill, visibleTabs.length, tabPillAnimated]);

  useEffect(() => {
    if (!showTabs) return undefined;
    const listEl = tabListRef.current;
    if (!listEl) return undefined;
    const onResize = () => measureTabPill();
    window.addEventListener('resize', onResize);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    ro?.observe(listEl);
    document.fonts?.ready?.then(onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      ro?.disconnect();
    };
  }, [showTabs, measureTabPill]);

  useEffect(() => {
    if (isNew && tab !== 'general') {
      setSearchParams({}, { replace: true });
    } else if (!isNew && event && !visibleTabs.some((t) => t.value === tab)) {
      setSearchParams({ tab: visibleTabs[0].value }, { replace: true });
    }
  }, [isNew, event, tab, visibleTabs, setSearchParams]);

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      {/* Unified Header + Tab Bar Card */}
      <section className="bg-white rounded-3xl border border-line/85 shadow-sm overflow-hidden">
        <div className="h-1.5 bg-gradient-to-r from-cobalt via-indigo-500 to-fuchsia-500" aria-hidden />
        <div className="px-4 sm:px-6 py-4 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to="/admin/events"
              aria-label="กลับไปรายการกิจกรรม"
              className="w-10 h-10 rounded-xl bg-surface hover:bg-line/70 border border-line/80 flex items-center justify-center shrink-0 transition-colors"
            >
              <ArrowLeft className="w-5 h-5 text-ink" />
            </Link>
            <div className="min-w-0 flex items-center gap-2.5 flex-wrap">
              <h1 className="text-lg sm:text-2xl font-bold text-ink leading-tight break-words">
                {isNew ? 'สร้างกิจกรรมใหม่' : `แก้ไข: ${event?.title ?? ''}`}
              </h1>
              {!isNew && event && <ApprovalBadge status={event.approval_status} />}
            </div>
          </div>
          {isAdmin && event && event.approval_status === 'pending' && (
            <Button
              onClick={() => {
                if ((event.event_levels?.length ?? 0) === 0) {
                  toast('กรุณาตั้งระดับที่เข้าร่วมอย่างน้อย 1 ระดับก่อนอนุมัติ', 'error');
                  setSearchParams({ tab: 'levels' });
                  return;
                }
                setApproveConfirmOpen(true);
              }}
              loading={approving}
              className="w-full sm:w-auto"
            >
              <Check className="w-4 h-4" /> อนุมัติคำขอนี้
            </Button>
          )}
        </div>

        {showTabs && (
          <div
            ref={tabListRef}
            className={`relative border-t border-line/70 bg-surface/55 p-1.5 grid gap-1.5 ${
              visibleTabs.length >= 4
                ? 'grid-cols-2 sm:grid-cols-4'
                : visibleTabs.length === 1
                  ? 'grid-cols-1'
                  : 'grid-cols-2'
            }`}
            role="tablist"
          >
            {/* แถบพื้นหลังสไลด์ตามแท็บที่เลือก */}
            <span
              aria-hidden
              style={{
                transform: `translate3d(${tabPill.left}px, ${tabPill.top}px, 0)`,
                width: `${tabPill.width}px`,
                height: `${tabPill.height}px`,
                opacity: tabPill.visible ? 1 : 0,
                transition: tabPillAnimated
                  ? 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1), width 340ms cubic-bezier(0.22, 1, 0.36, 1), height 340ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease'
                  : 'none',
              }}
              className="pointer-events-none absolute left-0 top-0 z-0 rounded-xl bg-gradient-to-r from-cobalt to-indigo-600 shadow-sm shadow-cobalt/25 will-change-transform"
            />
            {visibleTabs.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.value;
              return (
                <button
                  key={t.value}
                  ref={setTabItemRef(t.value)}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSearchParams({ tab: t.value })}
                  className={`relative z-10 min-h-11 px-3 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-200 cursor-pointer ${
                    active
                      ? 'text-white'
                      : 'text-ink/70 hover:text-ink hover:bg-white/80'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden />
                  <span className="truncate">{t.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {locked && (
        <div className="bg-sun/8 border border-sun/25 rounded-2xl p-4 text-sm text-ink/75">
          กิจกรรมนี้ได้รับอนุมัติแล้ว จึงแก้ไขไม่ได้ กรุณาติดต่อผู้ดูแลระบบหากต้องการเปลี่ยนแปลง
        </div>
      )}

      {!isNew && eventQuery.isLoading ? <LoadingState /> : null}
      {!isNew && eventQuery.isError ? (
        <ErrorState message={toThaiError(eventQuery.error)} onRetry={eventQuery.refetch} />
      ) : null}

      {(isNew || event) && !locked && (
        <>
          {activeTab === 'general' && canEditAll && (
            <GeneralTab
              key={event?.id ?? 'new'}
              event={event}
              hasRegistrations={hasRegistrations}
              onCreated={(newId) => navigate(`/admin/events/${newId}/edit?tab=levels`, { replace: true })}
            />
          )}
          {activeTab === 'levels' && canEditAll && event && levelsRows && (
            <LevelsTab key={event.id} event={event} rows={levelsRows} setRows={setLevelsRows} onSaved={() => setLevelsRows(null)} />
          )}
          {activeTab === 'poster' && event && (
            <PosterTab key={event.id} event={event} />
          )}
          {activeTab === 'form' && canEditAll && event && (
            <FormBuilder key={event.id} event={event} hasRegistrations={hasRegistrations} />
          )}
        </>
      )}

      <ConfirmDialog
        open={approveConfirmOpen}
        title="อนุมัติกิจกรรม"
        message={`อนุมัติ "${event?.title}" ใช่หรือไม่?\nหลังอนุมัติ นักเรียน นักศึกษาจะเห็นกิจกรรมนี้และลงชื่อได้ตามช่วงรับสมัครที่ตั้งไว้\nระบบจะส่งอีเมลแจ้งเตือนนักศึกษาในระดับที่เปิดรับอัตโนมัติ`}
        confirmLabel="อนุมัติ"
        loading={approving}
        onConfirm={handleApprove}
        onCancel={() => !approving && setApproveConfirmOpen(false)}
      />
    </div>
  );
}