import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Search, Users, CalendarCheck, KeyRound, Trash2, ShieldCheck, GraduationCap } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useUsers, useDepartments, useEvents, useOrganizerLevels } from '../../hooks/useQueries.js';
import { setUserRole, resetUserPassword, deleteUser } from '../../api/profiles.js';
import { emailPasswordReset } from '../../api/email.js';
import { addOrganizer, removeOrganizer } from '../../api/events.js';
import { LEVELS, ROLE_LABELS } from '../../lib/constants.js';
import { fullName } from '../../lib/format.js';
import { toThaiError } from '../../lib/errors.js';
import { useToast } from '../../components/ui/Toast.jsx';
import Button from '../../components/ui/Button.jsx';
import { Field, Input, Select } from '../../components/ui/Field.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import Modal from '../../components/ui/Modal.jsx';
import ConfirmDialog from '../../components/ui/ConfirmDialog.jsx';
import Avatar from '../../components/Avatar.jsx';
import { LoadingState, EmptyState, ErrorState } from '../../components/ui/States.jsx';

function OrganizerModal({ target, onClose }) {
  const events = useEvents({ approvedOnly: false });
  const assigned = useOrganizerLevels(target?.id);
  const toast = useToast();
  const queryClient = useQueryClient();
  const [eventId, setEventId] = useState('');
  const [selected, setSelected] = useState([]);
  const [original, setOriginal] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (target && assigned.data) {
      setSelected(assigned.data);
      setOriginal(assigned.data);
    }
  }, [target, assigned.data]);

  const event = (events.data ?? []).find((e) => e.id === eventId);

  const toggle = (levelId) =>
    setSelected((s) => (s.includes(levelId) ? s.filter((x) => x !== levelId) : [...s, levelId]));

  const save = async () => {
    setSaving(true);
    try {
      const adds = selected.filter((id) => !original.includes(id));
      const removes = original.filter((id) => !selected.includes(id));
      for (const id of adds) await addOrganizer(id, target.id);
      for (const id of removes) await removeOrganizer(id, target.id);
      toast('บันทึกผู้จัดกิจกรรมแล้ว');
      onClose();
    } catch (err) {
      toast(toThaiError(err, 'บันทึกไม่สำเร็จ'), 'error');
    } finally {
      if (target?.id) queryClient.invalidateQueries({ queryKey: ['organizer-levels', target.id] });
      setSaving(false);
    }
  };

  return (
    <Modal open={Boolean(target)} onClose={saving ? undefined : onClose} title={`ผู้จัดกิจกรรม: ${fullName(target)}`} wide>
      <p className="text-sm text-ink/60 mb-3">
        เลือกระดับกิจกรรมที่ให้ผู้ใช้นี้ดูแล (ดูรายงาน แก้ไขโปสเตอร์ ประกาศผล และส่งออก CSV/PDF ของกิจกรรมที่ดูแล)
      </p>
      {target?.role === 'student' && (
        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 mb-3">
          หมายเหตุ: ผู้ใช้นี้ยังมีบทบาทเป็น "นักเรียน" — กรุณาเปลี่ยนบทบาทเป็น <strong>"ผู้จัดกิจกรรม"</strong> ด้วย เพื่อให้สามารถเข้าหน้าจัดการกิจกรรม รายงาน และส่งออกไฟล์ได้
        </p>
      )}
      {events.isPending || assigned.isPending ? <LoadingState /> : events.isError || assigned.isError ? (
        <ErrorState
          message={toThaiError(events.error ?? assigned.error)}
          onRetry={() => {
            events.refetch();
            if (target?.id) assigned.refetch();
          }}
        />
      ) : (events.data ?? []).length === 0 ? (
        <EmptyState icon={CalendarCheck} title="ยังไม่มีกิจกรรม" hint="สร้างกิจกรรมก่อนจึงจะกำหนดผู้ดูแลได้" />
      ) : (
        <div className="space-y-4">
          <Field label="เลือกกิจกรรม" htmlFor="org-event">
            <Select id="org-event" value={eventId} onChange={(e) => setEventId(e.target.value)}>
              <option value="">— เลือกกิจกรรม —</option>
              {events.data.map((ev) => (
                <option key={ev.id} value={ev.id}>{ev.title} (ปี {ev.academic_year})</option>
              ))}
            </Select>
          </Field>
          {event && (
            (event.event_levels?.length ?? 0) === 0 ? (
              <p className="text-sm text-coral">กิจกรรมนี้ยังไม่ได้ตั้งระดับที่เข้าร่วม ไปตั้งในหน้าแก้ไขกิจกรรมก่อน</p>
            ) : (
              <div className="space-y-2">
                {(event.event_levels ?? []).map((l) => (
                  <label key={l.id} className="flex items-center gap-3 min-h-11 bg-bg rounded-xl px-3 cursor-pointer">
                    <input type="checkbox" checked={selected.includes(l.id)} onChange={() => toggle(l.id)} className="w-5 h-5 accent-cobalt" />
                    <span className="text-sm">ระดับ {l.level}</span>
                  </label>
                ))}
              </div>
            )
          )}
          {(original.length > 0 || selected.length > 0) && (
            <p className="text-xs text-ink/50">ดูแลอยู่ทั้งหมด {selected.length} ระดับกิจกรรม (รวมทุกกิจกรรม)</p>
          )}
          <div className="flex gap-2 justify-end">
            <Button variant="secondary" onClick={onClose} disabled={saving}>ปิด</Button>
            <Button onClick={save} loading={saving}>บันทึก</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

const PAGE_SIZE = 30;

// สีสถานะและไอคอนของแต่ละบทบาท (สอดคล้องกับหน้าโปรไฟล์: Admin ส้ม-ทอง, ผู้จัด เขียวมรกต, นักเรียน น้ำเงิน)
const ROLE_STYLES = {
  admin: {
    border: 'border-l-amber-500',
    badge: 'bg-gradient-to-r from-amber-400 to-orange-500 text-white shadow-2xs',
    select: '!bg-amber-50/75 !border-amber-300/80 hover:!border-amber-400',
    icon: ShieldCheck,
  },
  organizer: {
    border: 'border-l-emerald-500',
    badge: 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-2xs',
    select: '!bg-emerald-50/75 !border-emerald-300/80 hover:!border-emerald-400',
    icon: CalendarCheck,
  },
  student: {
    border: 'border-l-cobalt/45',
    badge: 'bg-cobalt/10 text-cobalt border border-cobalt/20',
    select: '!bg-blue-50/45 !border-cobalt/25 hover:!border-cobalt/45',
    icon: GraduationCap,
  },
};

export default function UsersPage() {
  const { user, refreshProfile } = useAuth();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [level, setLevel] = useState('');
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, departmentId, level, role]);

  const users = useUsers({ search: debouncedSearch, departmentId, level, role, page, pageSize: PAGE_SIZE });
  const userItems = users.data?.items ?? [];
  const totalUsers = users.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalUsers / PAGE_SIZE));

  // ถ้าลบผู้ใช้คนสุดท้ายในหน้าปัจจุบันแล้วจำนวนหน้าลดลง ให้ย้อนกลับหน้าสุดท้ายที่มีข้อมูลอัตโนมัติ
  useEffect(() => {
    if (!users.isPending && page > totalPages) {
      setPage(totalPages);
    }
  }, [users.isPending, page, totalPages]);
  const departments = useDepartments();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [roleChange, setRoleChange] = useState(null);
  const [orgTarget, setOrgTarget] = useState(null);
  const [resetTarget, setResetTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetError, setResetError] = useState('');
  const [resetting, setResetting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const requestRoleChange = (target, newRole) => {
    if (target.role === newRole) return;
    if (target.id === user.id && newRole !== 'admin') {
      toast('ไม่สามารถลดสิทธิ์ตัวเองได้ ให้ผู้ดูแลระบบคนอื่นเป็นคนเปลี่ยน', 'error');
      return;
    }
    setRoleChange({ target, newRole });
  };

  const confirmRoleChange = async () => {
    setBusy(true);
    try {
      await setUserRole(roleChange.target.id, roleChange.newRole);
      queryClient.invalidateQueries({ queryKey: ['users'] });
      if (roleChange.target.id === user.id) await refreshProfile();
      toast(`เปลี่ยนบทบาทเป็น "${ROLE_LABELS[roleChange.newRole]}" แล้ว`);
      setRoleChange(null);
    } catch (err) {
      toast(toThaiError(err, 'เปลี่ยนบทบาทไม่สำเร็จ'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const openReset = (u) => {
    setResetTarget(u);
    setNewPassword('');
    setResetError('');
  };

  const confirmReset = async () => {
    if (newPassword.length < 8) { setResetError('รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร'); return; }
    setResetting(true);
    setResetError('');
    try {
      await resetUserPassword(resetTarget.id, newPassword);
      // ส่งอีเมลแจ้งรหัสผ่านใหม่ (ไม่บล็อกการรีเซ็ต แต่แจ้งเตือนแอดมินหากส่งเมลไม่สำเร็จ)
      let emailFailed = false;
      if (resetTarget.email?.trim()) {
        try {
          await emailPasswordReset({
            email: resetTarget.email,
            name: fullName(resetTarget),
            newPassword,
          });
        } catch (mailErr) {
          emailFailed = true;
          console.warn('emailPasswordReset failed:', mailErr);
        }
      }
      if (emailFailed) {
        toast(`รีเซ็ตรหัสผ่านของ ${fullName(resetTarget)} แล้ว แต่ส่งอีเมลไม่สำเร็จ กรุณาแจ้งรหัสใหม่ให้ผู้ใช้โดยตรง`, 'error');
      } else {
        toast(`รีเซ็ตรหัสผ่านของ ${fullName(resetTarget)} แล้ว`);
      }
      setResetTarget(null);
    } catch (err) {
      setResetError(toThaiError(err, 'รีเซ็ตรหัสผ่านไม่สำเร็จ'));
    } finally {
      setResetting(false);
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await deleteUser(deleteTarget.id);
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['roster'] });
      queryClient.invalidateQueries({ queryKey: ['dept-counts'] });
      queryClient.invalidateQueries({ queryKey: ['event-counts'] });
      queryClient.invalidateQueries({ queryKey: ['all-counts'] });
      queryClient.invalidateQueries({ queryKey: ['feedbacks'] });
      queryClient.invalidateQueries({ queryKey: ['admin-pending-counts'] });
      queryClient.invalidateQueries({ queryKey: ['organizer-levels'] });
      toast(`ลบบัญชี ${fullName(deleteTarget)} แล้ว`);
      setDeleteTarget(null);
    } catch (err) {
      toast(toThaiError(err, 'ลบบัญชีไม่สำเร็จ'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Unified Header + Filter Card (สไตล์เดียวกับหน้าจัดการกิจกรรมและรายงาน) */}
      <section className="bg-white rounded-3xl border border-line/85 shadow-sm overflow-hidden animate-fade-up">
        <div className="h-1.5 bg-gradient-to-r from-cobalt via-indigo-500 to-fuchsia-500" aria-hidden />
        <div className="p-4 sm:p-6 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 text-white flex items-center justify-center shadow-md shadow-indigo-500/25 shrink-0">
              <Users className="w-5 h-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-bold text-ink leading-tight">ผู้ใช้</h1>
                {!users.isPending && !users.isError && (
                  <span className="text-xs font-semibold text-ink/65 bg-surface border border-line/80 rounded-full px-2.5 py-0.5 whitespace-nowrap tabular-nums">
                    ทั้งหมด {totalUsers.toLocaleString()} คน
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-ink/60 mt-0.5">
                จัดการบัญชีผู้ใช้งาน บทบาท มอบหมายผู้จัดกิจกรรม และรีเซ็ตรหัสผ่าน
              </p>
            </div>
          </div>
        </div>

        <div className="px-4 sm:px-6 py-4 bg-surface/55 border-t border-line/70 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="ค้นหา (รหัส/ชื่อ)" htmlFor="u-search">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink/40" aria-hidden />
              <Input id="u-search" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="รหัสนักศึกษา หรือชื่อ" />
            </div>
          </Field>
          <Field label="แผนกวิชา" htmlFor="u-dept">
            <Select id="u-dept" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
              <option value="">ทุกแผนก</option>
              {(departments.data ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </Select>
          </Field>
          <Field label="ระดับชั้น" htmlFor="u-level">
            <Select id="u-level" value={level} onChange={(e) => setLevel(e.target.value)}>
              <option value="">ทุกระดับ</option>
              {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
            </Select>
          </Field>
          <Field label="บทบาท" htmlFor="u-role">
            <Select id="u-role" value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="">ทุกบทบาท</option>
              {Object.entries(ROLE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </Select>
          </Field>
        </div>
      </section>

      {users.isPending ? <LoadingState /> : users.isError ? (
        <ErrorState message={toThaiError(users.error)} onRetry={users.refetch} />
      ) : userItems.length === 0 ? (
        <EmptyState icon={Users} title="ไม่พบผู้ใช้" hint="ลองเปลี่ยนคำค้นหาหรือตัวกรอง หรือนักศึกษายังไม่ได้สมัครสมาชิก" />
      ) : (
        <div className={`space-y-2.5 transition-opacity ${users.isPlaceholderData ? 'opacity-60' : 'opacity-100'}`}>
          {userItems.map((u) => {
            const rs = ROLE_STYLES[u.role] ?? ROLE_STYLES.student;
            const RoleIcon = rs.icon;
            return (
              <div
                key={u.id}
                className={`bg-white rounded-2xl border border-line/85 border-l-4 ${rs.border} p-4 flex flex-col lg:flex-row lg:items-center gap-3 shadow-2xs hover:shadow-sm transition-shadow`}
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <Avatar url={u.avatar_url} name={fullName(u)} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold text-sm text-ink truncate">
                        {fullName(u)} {u.id === user.id && <span className="text-xs font-medium text-cobalt">(คุณ)</span>}
                      </p>
                      <span className={`inline-flex items-center gap-1 text-[11px] font-semibold rounded-full px-2.5 py-0.5 shrink-0 ${rs.badge}`}>
                        <RoleIcon className="w-3 h-3" aria-hidden />
                        {ROLE_LABELS[u.role] ?? u.role}
                      </span>
                    </div>
                    <p className="text-xs text-ink/60 truncate mt-0.5">
                      {[u.student_code, u.department_name || 'ไม่ระบุแผนก', u.level, u.class_room ? `ห้อง ${u.class_room}` : null].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <div className="w-full sm:w-36">
                    <Select
                      value={u.role}
                      onChange={(e) => requestRoleChange(u, e.target.value)}
                      aria-label={`บทบาทของ ${fullName(u)}`}
                      className={`min-h-11 text-sm ${rs.select}`}
                    >
                      {Object.entries(ROLE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </Select>
                  </div>
                  <Button variant="secondary" onClick={() => setOrgTarget(u)} className="text-xs sm:text-sm flex-1 sm:flex-none">
                    <CalendarCheck className="w-4 h-4" /> ดูแลกิจกรรม
                  </Button>
                  <Button variant="secondary" onClick={() => openReset(u)} className="text-xs sm:text-sm flex-1 sm:flex-none">
                    <KeyRound className="w-4 h-4" /> รีเซ็ตรหัส
                  </Button>
                  {u.id !== user.id && (
                    <Button
                      variant="danger"
                      onClick={() => setDeleteTarget(u)}
                      className="!px-3"
                      aria-label={`ลบบัญชี ${fullName(u)}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              </div>
            );
          })}

          <Pagination
            page={page}
            totalPages={totalPages}
            totalItems={totalUsers}
            pageSize={PAGE_SIZE}
            unit="คน"
            disabled={users.isFetching}
            onPageChange={(nextPage) => {
              setPage(nextPage);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="pt-3 px-1"
          />
        </div>
      )}

      <ConfirmDialog
        open={Boolean(roleChange)}
        title="เปลี่ยนบทบาท"
        message={`เปลี่ยนบทบาทของ "${fullName(roleChange?.target)}" จาก "${ROLE_LABELS[roleChange?.target?.role]}" เป็น "${ROLE_LABELS[roleChange?.newRole]}" ใช่หรือไม่?`}
        confirmLabel="เปลี่ยนบทบาท"
        loading={busy}
        onConfirm={confirmRoleChange}
        onCancel={() => setRoleChange(null)}
      />

      {orgTarget && <OrganizerModal target={orgTarget} onClose={() => setOrgTarget(null)} />}
      {/* Modal รีเซ็ตรหัสผ่าน */}
      <Modal open={Boolean(resetTarget)} onClose={() => !resetting && setResetTarget(null)} title={`รีเซ็ตรหัสผ่าน: ${fullName(resetTarget)}`}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!resetting) confirmReset();
          }}
          className="space-y-4"
        >
          <p className="text-sm text-ink/60">
            กำหนดรหัสผ่านใหม่ให้ <span className="font-medium text-ink">{fullName(resetTarget)}</span> (รหัสนักศึกษา {resetTarget?.student_code})
          </p>
          <div>
            <label className="block text-sm font-medium mb-1.5">
              รหัสผ่านใหม่ <span className="text-coral">*</span>
            </label>
            <Input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="อย่างน้อย 8 ตัวอักษร"
              autoComplete="new-password"
              disabled={resetting}
            />
          </div>
          {resetError && (
            <p role="alert" className="text-sm text-coral bg-coral/10 rounded-xl px-3 py-2">{resetError}</p>
          )}
          <div className="flex gap-2 justify-end">
            <Button type="button" variant="secondary" onClick={() => setResetTarget(null)} disabled={resetting}>ยกเลิก</Button>
            <Button type="submit" loading={resetting}>
              <KeyRound className="w-4 h-4" /> ยืนยันรีเซ็ต
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="ลบบัญชีผู้ใช้"
        message={`ลบบัญชี "${fullName(deleteTarget)}" (รหัส ${deleteTarget?.student_code}) อย่างถาวรใช่หรือไม่?\n\nข้อมูลการลงชื่อกิจกรรมทั้งหมดของผู้ใช้นี้จะถูกลบตาม และไม่สามารถกู้คืนได้`}
        confirmLabel="ลบบัญชี"
        danger
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => !deleting && setDeleteTarget(null)}
      />
    </div>
  );
}