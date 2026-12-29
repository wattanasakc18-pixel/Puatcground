import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Plus, Pencil, Trash2, Tags, Building2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCategories, useDepartments } from '../../hooks/useQueries.js';
import { categoriesApi, departmentsApi } from '../../api/taxonomy.js';
import { toThaiError } from '../../lib/errors.js';
import { useToast } from '../../components/ui/Toast.jsx';
import Button from '../../components/ui/Button.jsx';
import { Input } from '../../components/ui/Field.jsx';
import Modal from '../../components/ui/Modal.jsx';
import ConfirmDialog from '../../components/ui/ConfirmDialog.jsx';
import { LoadingState, EmptyState, ErrorState } from '../../components/ui/States.jsx';

function TaxonomyPanel({ title, icon: Icon, query, api, queryKey, addPlaceholder, accentBar, iconBg }) {
  const { refreshProfile } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [newName, setNewName] = useState('');
  const [editTarget, setEditTarget] = useState(null);
  const [editName, setEditName] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: [queryKey] });
    queryClient.invalidateQueries({ queryKey: ['events'] });
    queryClient.invalidateQueries({ queryKey: ['public-calendar-events'] });
    queryClient.invalidateQueries({ queryKey: ['event'] });
    queryClient.invalidateQueries({ queryKey: ['roster'] });
    queryClient.invalidateQueries({ queryKey: ['users'] });
    queryClient.invalidateQueries({ queryKey: ['feedbacks'] });
    queryClient.invalidateQueries({ queryKey: ['my-registrations'] });
    queryClient.invalidateQueries({ queryKey: ['dept-counts'] });
    queryClient.invalidateQueries({ queryKey: ['event-counts'] });
    queryClient.invalidateQueries({ queryKey: ['all-counts'] });
  };

  const add = async (e) => {
    e.preventDefault();
    if (busy) return;
    const name = newName.trim();
    if (!name) return;
    setBusy(true);
    try {
      await api.create(name);
      setNewName('');
      invalidate();
      toast(`เพิ่ม "${name}" แล้ว`);
    } catch (err) {
      toast(err.code === '23505' ? 'มีชื่อนี้อยู่แล้ว' : toThaiError(err, 'เพิ่มไม่สำเร็จ'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const rename = async (e) => {
    e?.preventDefault();
    if (busy) return;
    const name = editName.trim();
    if (!name) return;
    setBusy(true);
    try {
      await api.rename(editTarget.id, name);
      invalidate();
      if (queryKey === 'departments') refreshProfile().catch(() => {});
      toast('เปลี่ยนชื่อแล้ว');
      setEditTarget(null);
    } catch (err) {
      toast(err.code === '23505' ? 'มีชื่อนี้อยู่แล้ว' : toThaiError(err, 'เปลี่ยนชื่อไม่สำเร็จ'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await api.remove(deleteTarget.id);
      invalidate();
      toast(`ลบ "${deleteTarget.name}" แล้ว`);
      setDeleteTarget(null);
    } catch (err) {
      toast(err.code === '23503'
        ? `ลบไม่ได้ เนื่องจากยังมีข้อมูลใช้งาน "${deleteTarget.name}" อยู่`
        : toThaiError(err, 'ลบไม่สำเร็จ'), 'error');
      setDeleteTarget(null);
    } finally {
      setBusy(false);
    }
  };

  const items = query.data ?? [];

  return (
    <section className="bg-white rounded-3xl border border-line/85 shadow-sm overflow-hidden animate-fade-up">
      <div className={`h-1.5 bg-gradient-to-r ${accentBar}`} aria-hidden />
      <div className="p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 mb-4">
          <h2 className="font-bold text-base text-ink flex items-center gap-2.5">
            <span className={`w-9 h-9 rounded-xl ${iconBg} text-white flex items-center justify-center shadow-sm shrink-0`}>
              <Icon className="w-4 h-4" aria-hidden />
            </span>
            <span>{title}</span>
          </h2>
          {!query.isPending && !query.isError && (
            <span className="text-xs font-semibold text-ink/65 bg-surface border border-line/80 rounded-full px-2.5 py-0.5 tabular-nums">
              {items.length} รายการ
            </span>
          )}
        </div>
        <form onSubmit={add} className="flex gap-2 mb-4">
          <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder={addPlaceholder} aria-label={`เพิ่ม${title}`} />
          <Button type="submit" loading={busy} disabled={!newName.trim()} className="shrink-0"><Plus className="w-4 h-4" /> เพิ่ม</Button>
        </form>

        {query.isPending ? <LoadingState /> : query.isError ? (
          <ErrorState message={toThaiError(query.error)} onRetry={query.refetch} />
        ) : items.length === 0 ? (
          <EmptyState icon={Icon} title={`ยังไม่มี${title}`} hint={`พิมพ์ชื่อในช่องด้านบนแล้วกด เพิ่ม เพื่อสร้าง${title}แรก`} />
        ) : (
          <ul className="divide-y divide-line/80">
            {items.map((item) => (
              <li key={item.id} className="flex items-center gap-2 py-2.5 px-2 -mx-2 rounded-xl hover:bg-surface/80 transition-colors">
                <span className="flex-1 text-sm font-medium text-ink">{item.name}</span>
                <button
                  type="button"
                  onClick={() => { setEditTarget(item); setEditName(item.name); }}
                  aria-label={`เปลี่ยนชื่อ ${item.name}`}
                  className="p-2 rounded-xl text-ink/65 hover:text-cobalt hover:bg-cobalt/10 transition-colors"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(item)}
                  aria-label={`ลบ ${item.name}`}
                  className="p-2 rounded-xl hover:bg-coral/10 text-coral transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Modal open={Boolean(editTarget)} onClose={busy ? undefined : () => setEditTarget(null)} title={`เปลี่ยนชื่อ${title}`}>
        <form onSubmit={rename}>
          <Input value={editName} onChange={(e) => setEditName(e.target.value)} aria-label="ชื่อใหม่" />
          <div className="flex gap-2 justify-end mt-4">
            <Button type="button" variant="secondary" onClick={() => setEditTarget(null)} disabled={busy}>ยกเลิก</Button>
            <Button type="submit" loading={busy} disabled={!editName.trim()}>บันทึก</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`ลบ${title}`}
        message={`ต้องการลบ "${deleteTarget?.name}" หรือไม่?\nถ้ายังมีการใช้งานอยู่จะลบไม่ได้`}
        confirmLabel="ลบ"
        danger
        loading={busy}
        onConfirm={remove}
        onCancel={() => setDeleteTarget(null)}
      />
    </section>
  );
}

export default function SettingsPage() {
  const categories = useCategories();
  const departments = useDepartments();
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <span className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 text-white flex items-center justify-center shadow-md shadow-indigo-500/25 shrink-0">
          <Tags className="w-5 h-5" aria-hidden />
        </span>
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-ink leading-tight">หมวดและแผนก</h1>
          <p className="text-xs sm:text-sm text-ink/60 mt-0.5">จัดการหมวดหมู่กิจกรรมและรายชื่อแผนกวิชาของวิทยาลัยเทคนิคปัว</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-4 items-start">
        <TaxonomyPanel
          title="หมวดกิจกรรม"
          icon={Tags}
          query={categories}
          api={categoriesApi}
          queryKey="categories"
          addPlaceholder="เช่น ประเพณี, กีฬา"
          accentBar="from-sky-500 via-cobalt to-indigo-600"
          iconBg="bg-gradient-to-br from-sky-500 to-cobalt"
        />
        <TaxonomyPanel
          title="แผนกวิชา"
          icon={Building2}
          query={departments}
          api={departmentsApi}
          queryKey="departments"
          addPlaceholder="ชื่อแผนกวิชา"
          accentBar="from-indigo-500 via-violet-500 to-fuchsia-500"
          iconBg="bg-gradient-to-br from-indigo-500 to-fuchsia-600"
        />
      </div>
    </div>
  );
}