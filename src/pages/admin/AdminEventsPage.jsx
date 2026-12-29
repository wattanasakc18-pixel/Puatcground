import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Plus, Pencil, Copy, Trash2, CalendarCog, Search, Check, Image } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useEvents, useCategories, useAllCounts } from '../../hooks/useQueries.js';
import { deleteEvent, copyEvent, approveEvent } from '../../api/events.js';
import { notifyEventApproved } from '../../api/email.js';
import { eventLifecycleStatus, LIFECYCLE_STATUS_META } from '../../lib/eventStatus.js';
import { toThaiError } from '../../lib/errors.js';
import { safeStorage } from '../../lib/safeBrowser.js';
import { useToast } from '../../components/ui/Toast.jsx';
import Button from '../../components/ui/Button.jsx';
import { Field, Input, Select } from '../../components/ui/Field.jsx';
import Modal from '../../components/ui/Modal.jsx';
import ConfirmDialog from '../../components/ui/ConfirmDialog.jsx';
import { LoadingState, EmptyState, ErrorState } from '../../components/ui/States.jsx';
import { LevelBadge, ApprovalBadge } from '../../components/Badges.jsx';

export default function AdminEventsPage() {
  const { user, profile } = useAuth();
  const isAdmin = profile?.role === 'admin';
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [year, setYear] = useState('');
  const [debouncedYear, setDebouncedYear] = useState('');
  const [categoryId, setCategoryId] = useState('');

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setDebouncedYear(year);
    }, 250);
    return () => clearTimeout(t);
  }, [search, year]);

  const events = useEvents({ search: debouncedSearch, year: debouncedYear, categoryId, approvedOnly: false, createdBy: isAdmin ? '' : user?.id });
  const categories = useCategories();
  const counts = useAllCounts();
  const [copyTarget, setCopyTarget] = useState(null);
  const [copyYear, setCopyYear] = useState('');
  const [copyError, setCopyError] = useState('');
  const [busy, setBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [approveTarget, setApproveTarget] = useState(null);
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const totals = useMemo(() => {
    const map = {};
    for (const c of counts.data ?? []) {
      map[c.event_id] = (map[c.event_id] ?? 0) + c.registered;
    }
    return map;
  }, [counts.data]);

  const openCopy = (event) => {
    setCopyTarget(event);
    setCopyYear(String(Number(event.academic_year) + 1 || ''));
    setCopyError('');
  };

  const doCopy = async () => {
    if (!/^\d{4}$/.test(copyYear)) { setCopyError('กรอกปีการศึกษาเป็นตัวเลข 4 หลัก เช่น 2569'); return; }
    setBusy(true);
    try {
      const newId = await copyEvent(copyTarget.id, copyYear);
      toast(isAdmin ? 'คัดลอกกิจกรรมแล้ว กรุณาปรับวันที่ของปีใหม่' : 'คัดลอกกิจกรรมแล้ว กิจกรรมใหม่จะรออนุมัติ กรุณาปรับวันที่ของปีใหม่');
      queryClient.invalidateQueries({ queryKey: ['events'] });
      queryClient.invalidateQueries({ queryKey: ['public-calendar-events'] });
      queryClient.invalidateQueries({ queryKey: ['all-counts'] });
      queryClient.invalidateQueries({ queryKey: ['admin-pending-counts'] });
      navigate(`/admin/events/${newId}/edit`);
    } catch (err) {
      setCopyError(toThaiError(err, 'คัดลอกไม่สำเร็จ'));
    } finally {
      setBusy(false);
    }
  };

  const doDelete = async () => {
    const target = deleteTarget;
    if (!target) return;
    setBusy(true);
    try {
      await deleteEvent(target.id);
      toast('ลบกิจกรรมแล้ว');
      setDeleteTarget(null);
      if (target.approval_status !== 'approved') {
        queryClient.setQueriesData({ queryKey: ['admin-pending-counts'] }, (old) => {
          if (!old) return old;
          const pendingEvents = Math.max(0, (old.pendingEvents ?? 0) - 1);
          const unreadFeedbacks = old.unreadFeedbacks ?? 0;
          return { pendingEvents, unreadFeedbacks, total: pendingEvents + unreadFeedbacks };
        });
      }
      queryClient.invalidateQueries({ queryKey: ['events'] });
      queryClient.invalidateQueries({ queryKey: ['public-calendar-events'] });
      queryClient.invalidateQueries({ queryKey: ['event', target.id] });
      queryClient.invalidateQueries({ queryKey: ['event-counts', target.id] });
      queryClient.invalidateQueries({ queryKey: ['dept-counts'] });
      queryClient.invalidateQueries({ queryKey: ['all-counts'] });
      queryClient.invalidateQueries({ queryKey: ['admin-pending-counts'] });
    } catch (err) {
      toast(err.code === '23503'
        ? 'ลบไม่ได้ เนื่องจากมีผู้ลงชื่อกิจกรรมนี้แล้ว'
        : toThaiError(err, 'ลบไม่สำเร็จ'), 'error');
      setDeleteTarget(null);
    } finally {
      setBusy(false);
    }
  };

  const doApprove = async () => {
    if (!approveTarget) return;
    if ((approveTarget.event_levels?.length ?? 0) === 0) {
      toast('กรุณาตั้งระดับที่เข้าร่วมอย่างน้อย 1 ระดับก่อนอนุมัติ', 'error');
      setApproveTarget(null);
      return;
    }
    setBusy(true);
    const target = approveTarget;
    try {
      await approveEvent(target.id);
      setApproveTarget(null);
      queryClient.setQueriesData({ queryKey: ['admin-pending-counts'] }, (old) => {
        if (!old) return old;
        const pendingEvents = Math.max(0, (old.pendingEvents ?? 0) - 1);
        const unreadFeedbacks = old.unreadFeedbacks ?? 0;
        return { pendingEvents, unreadFeedbacks, total: pendingEvents + unreadFeedbacks };
      });
      queryClient.invalidateQueries({ queryKey: ['events'] });
      queryClient.invalidateQueries({ queryKey: ['public-calendar-events'] });
      queryClient.invalidateQueries({ queryKey: ['event', target.id] });
      queryClient.invalidateQueries({ queryKey: ['event-counts', target.id] });
      queryClient.invalidateQueries({ queryKey: ['dept-counts'] });
      queryClient.invalidateQueries({ queryKey: ['all-counts'] });
      queryClient.invalidateQueries({ queryKey: ['admin-pending-counts'] });
      toast('อนุมัติกิจกรรมแล้ว');

      // ทำเครื่องหมายว่าส่งแจ้งเตือนแล้ว กัน LevelsTab ยิงอีเมลซ้ำเมื่อแก้ไขภายหลัง
      safeStorage.setItem(`notified_${target.id}`, 'true');

      // ส่งอีเมลแจ้ง organizer + นักศึกษาในระดับที่เปิดรับผ่านเซิร์ฟเวอร์ (กันส่งซ้ำระดับฐานข้อมูล)
      notifyEventApproved(target.id)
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
      setApproveTarget(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Unified Header + Action + Filter Card */}
      <section className="bg-white rounded-3xl border border-line/85 shadow-sm overflow-hidden animate-fade-up">
        <div className="h-1.5 bg-gradient-to-r from-cobalt via-indigo-500 to-fuchsia-500" aria-hidden />

        <div className="p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 text-white flex items-center justify-center shadow-md shadow-indigo-500/25 shrink-0">
              <CalendarCog className="w-5 h-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-bold text-ink leading-tight">จัดการกิจกรรม</h1>
                {!events.isPending && !events.isError && (
                  <span className="text-xs font-semibold text-ink/65 bg-surface border border-line/80 rounded-full px-2.5 py-0.5 whitespace-nowrap tabular-nums">
                    {(events.data ?? []).length} รายการ
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-ink/60 mt-0.5">
                สร้าง แก้ไข คัดลอก และจัดการกิจกรรมทั้งหมดของวิทยาลัยเทคนิคปัว
              </p>
            </div>
          </div>

          <Link to="/admin/events/new" className="w-full sm:w-auto shrink-0">
            <Button className="w-full sm:w-auto">
              <Plus className="w-4 h-4" /> สร้างกิจกรรม
            </Button>
          </Link>
        </div>

        <div className="px-4 sm:px-6 py-4 bg-surface/55 border-t border-line/70 grid gap-3 sm:grid-cols-3">
          <Field label="ค้นหาชื่อกิจกรรม" htmlFor="ev-search">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink/45" aria-hidden />
              <Input id="ev-search" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="พิมพ์ชื่อกิจกรรม" />
            </div>
          </Field>
          <Field label="ปีการศึกษา" htmlFor="ev-year">
            <Input id="ev-year" value={year} onChange={(e) => setYear(e.target.value)} placeholder="เช่น 2569 (เว้นว่าง = ทุกปี)" inputMode="numeric" />
          </Field>
          <Field label="หมวดกิจกรรม" htmlFor="ev-cat">
            <Select id="ev-cat" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">ทุกหมวด</option>
              {(categories.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
        </div>
      </section>

      {!isAdmin && (
        <p className="text-sm text-ink/70 bg-sun/8 border border-sun/25 rounded-2xl px-4 py-3">
          กิจกรรมที่คุณสร้างจะอยู่ในสถานะ <strong>รออนุมัติ</strong> จนกว่าผู้ดูแลระบบจะอนุมัติ นักศึกษาจึงจะเห็นและลงชื่อได้
          {' · '}แก้ไขหรือลบได้เฉพาะกิจกรรมที่ยังรออนุมัติ (หลังอนุมัติยังเปลี่ยนโปสเตอร์ได้)
        </p>
      )}

      {events.isPending ? <LoadingState /> : events.isError ? (
        <ErrorState message={toThaiError(events.error)} onRetry={events.refetch} />
      ) : (events.data ?? []).length === 0 ? (
        <EmptyState
          icon={CalendarCog}
          title="ยังไม่มีกิจกรรม"
          hint="กดปุ่ม สร้างกิจกรรม เพื่อเพิ่มกิจกรรมแรก แล้วตั้งระดับที่เข้าร่วมและฟอร์มลงชื่อ"
          action={<Link to="/admin/events/new"><Button><Plus className="w-4 h-4" /> สร้างกิจกรรม</Button></Link>}
        />
      ) : (
        <div className="space-y-3">
          {(events.data ?? []).map((ev, idx) => {
            const pending = ev.approval_status !== 'approved';
            const hasLevels = (ev.event_levels?.length ?? 0) > 0;
            const canEdit = isAdmin || (ev.created_by === user?.id && pending);
            const canEditPosterOnly = !isAdmin && !pending && ev.created_by === user?.id;
            const canCopy = isAdmin || ev.created_by === user?.id;
            const canApprove = isAdmin && pending;
            const lifecycle = !pending ? eventLifecycleStatus(ev.event_levels) : null;
            const lifecycleMeta = lifecycle ? LIFECYCLE_STATUS_META[lifecycle] : null;
            return (
              <div
                key={ev.id}
                style={{ animationDelay: `${Math.min(idx, 10) * 45}ms` }}
                className={`bg-white rounded-2xl border border-line/85 border-l-4 ${
                  pending ? 'border-l-sun' : 'border-l-cobalt'
                } p-4 flex flex-col sm:flex-row sm:items-center gap-3 shadow-2xs card-hover animate-fade-up`}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-semibold">{ev.title}</h2>
                    <ApprovalBadge status={ev.approval_status} />
                    {lifecycleMeta && (
                      <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${lifecycleMeta.className}`}>
                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${lifecycleMeta.dot.replace('animate-pulse', '').trim()}`} aria-hidden />
                        {lifecycleMeta.label}
                      </span>
                    )}
                    {!hasLevels
                      ? <span className="text-xs text-coral">ยังไม่ได้ตั้งระดับ</span>
                      : (ev.event_levels ?? []).map((l) => <LevelBadge key={l.id} level={l.level} />)}
                  </div>
                  <p className="text-sm text-ink/60 mt-1">
                    ปีการศึกษา {ev.academic_year}
                    {ev.event_categories?.name ? ` · ${ev.event_categories.name}` : ''}
                    {' · '}{ev.registration_type === 'booth' ? 'รายทีม' : 'รายบุคคล'}
                    {' · '}ลงชื่อแล้ว {(totals[ev.id] ?? 0).toLocaleString()} คน
                  </p>
                </div>
                <div className="flex gap-2 shrink-0 flex-wrap">
                  {canApprove && (
                    <Button
                      onClick={() => {
                        if (!hasLevels) {
                          toast('กรุณาตั้งระดับที่เข้าร่วมอย่างน้อย 1 ระดับก่อนอนุมัติ', 'error');
                          return;
                        }
                        setApproveTarget(ev);
                      }}
                    >
                      <Check className="w-4 h-4" /> อนุมัติ
                    </Button>
                  )}
                  {canEdit ? (
                    <Link to={`/admin/events/${ev.id}/edit`}><Button variant="secondary"><Pencil className="w-4 h-4" /> แก้ไข</Button></Link>
                  ) : canEditPosterOnly ? (
                    <Link to={`/admin/events/${ev.id}/edit?tab=poster`}><Button variant="secondary"><Image className="w-4 h-4" /> แก้ไขโปสเตอร์</Button></Link>
                  ) : null}
                  {canCopy && (
                    <Button variant="secondary" onClick={() => openCopy(ev)}><Copy className="w-4 h-4" /> คัดลอก</Button>
                  )}
                  {canEdit && (
                    <Button variant="danger" onClick={() => setDeleteTarget(ev)} aria-label={`ลบ ${ev.title}`}><Trash2 className="w-4 h-4" /></Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={Boolean(copyTarget)} onClose={busy ? undefined : () => setCopyTarget(null)} title="คัดลอกกิจกรรมไปปีใหม่">
        <p className="text-sm text-ink/70 mb-3">
          คัดลอก "{copyTarget?.title}" พร้อมระดับและช่องฟอร์ม โดยเลื่อนวันที่ไป 1 ปี อัตโนมัติ แล้วจึงปรับวันที่เองในหน้าแก้ไข
          {!isAdmin && ' · กิจกรรมที่คัดลอกจะอยู่ในสถานะรออนุมัติ'}
        </p>
        <Field label="ปีการศึกษาใหม่" required error={copyError} htmlFor="copy-year">
          <Input id="copy-year" value={copyYear} onChange={(e) => setCopyYear(e.target.value)} inputMode="numeric" placeholder="เช่น 2570" />
        </Field>
        <div className="flex gap-2 justify-end mt-4">
          <Button variant="secondary" onClick={() => setCopyTarget(null)} disabled={busy}>ยกเลิก</Button>
          <Button onClick={doCopy} loading={busy}>คัดลอก</Button>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="ลบกิจกรรม"
        message={`ต้องการลบ "${deleteTarget?.title}" ใช่หรือไม่?\nช่องฟอร์มและระดับของกิจกรรมนี้จะถูกลบด้วย ถ้ามีผู้ลงชื่อแล้วจะลบไม่ได้`}
        confirmLabel="ลบกิจกรรม"
        danger
        loading={busy}
        onConfirm={doDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(approveTarget)}
        title="อนุมัติกิจกรรม"
        message={`อนุมัติ "${approveTarget?.title}" ใช่หรือไม่?\nหลังอนุมัติ นักเรียน นักศึกษาจะเห็นกิจกรรมนี้และลงชื่อได้ตามช่วงรับสมัครที่ตั้งไว้\nระบบจะส่งอีเมลแจ้งเตือนนักศึกษาในระดับที่เปิดรับอัตโนมัติ`}
        confirmLabel="อนุมัติ"
        loading={busy}
        onConfirm={doApprove}
        onCancel={() => setApproveTarget(null)}
      />
    </div>
  );
}