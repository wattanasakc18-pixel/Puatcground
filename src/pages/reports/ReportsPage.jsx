import { useMemo, useState } from 'react';
import { BarChart3, Download, Printer, Users } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useEvents, useOrganizerLevels, useEventCounts, useRoster, useFormFields, useDepartments } from '../../hooks/useQueries.js';
import { exportRosterCsv } from '../../lib/rosterCsv.js';
import { fieldsForLevel } from '../../lib/answers.js';
import { toThaiError } from '../../lib/errors.js';
import Button from '../../components/ui/Button.jsx';
import { Field, Select } from '../../components/ui/Field.jsx';
import { LoadingState, EmptyState, ErrorState } from '../../components/ui/States.jsx';
import DeptSummaryBar from '../../components/DeptSummaryBar.jsx';
import RosterPrintModal from '../../components/RosterPrintModal.jsx';
import { LevelBadge } from '../../components/Badges.jsx';

export default function ReportsPage() {
  const { user, profile } = useAuth();
  const isAdmin = profile?.role === 'admin';
  const events = useEvents({ approvedOnly: false });
  const assigned = useOrganizerLevels(isAdmin ? null : user?.id);
  const [eventId, setEventId] = useState('');
  const [levelFilter, setLevelFilter] = useState('all');
  const [printOpen, setPrintOpen] = useState(false);

  const visibleEvents = useMemo(() => {
    const all = events.data ?? [];
    if (isAdmin) return all;
    const ids = new Set(assigned.data ?? []);
    return all.filter((ev) => ev.created_by === user?.id || (ev.event_levels ?? []).some((l) => ids.has(l.id)));
  }, [events.data, isAdmin, assigned.data, user?.id]);

  const event = visibleEvents.find((e) => e.id === eventId) ?? null;
  const activeEventId = event?.id ?? '';
  const counts = useEventCounts(activeEventId, { refetchInterval: 30_000 });
  const roster = useRoster(activeEventId, { refetchInterval: 30_000 });
  const fields = useFormFields(activeEventId);
  const departmentsQuery = useDepartments();

  const filteredCounts = useMemo(() => {
    const rows = counts.data ?? [];
    return levelFilter === 'all' ? rows : rows.filter((c) => c.level === levelFilter);
  }, [counts.data, levelFilter]);

  const filteredRosterRows = useMemo(
    () => (roster.data ?? []).filter((r) => levelFilter === 'all' || r.level === levelFilter),
    [roster.data, levelFilter],
  );

  const visibleLevels = useMemo(
    () => (event?.event_levels ?? []).filter((l) => levelFilter === 'all' || l.level === levelFilter),
    [event?.event_levels, levelFilter],
  );

  const total = filteredCounts.reduce((sum, c) => sum + c.registered, 0);

  const perLevel = useMemo(() => {
    const map = {};
    for (const c of counts.data ?? []) map[c.level] = (map[c.level] ?? 0) + c.registered;
    return map;
  }, [counts.data]);

  const deptRows = useMemo(() => {
    const map = {};
    for (const c of filteredCounts) {
      if (!map[c.department_id]) map[c.department_id] = { name: c.department_name, levels: {}, rowTotal: 0 };
      map[c.department_id].levels[c.level] = c;
      map[c.department_id].rowTotal += c.registered ?? 0;
    }
    return Object.values(map).sort((a, b) => a.name.localeCompare(b.name, 'th'));
  }, [filteredCounts]);

  const activeFields = useMemo(
    () => (
      levelFilter === 'all'
        ? (fields.data ?? []).filter((f) => f.is_active).sort((a, b) => a.sort_order - b.sort_order)
        : fieldsForLevel(fields.data, levelFilter)
    ),
    [fields.data, levelFilter],
  );

  const exportCsv = () => {
    if (filteredRosterRows.length === 0) return;
    exportRosterCsv({
      event,
      levelLabel: levelFilter === 'all' ? 'ทุกระดับ' : levelFilter,
      rows: filteredRosterRows,
      fields: activeFields,
    });
  };

  const loading = events.isPending || (!isAdmin && assigned.isPending);
  const error = events.error ?? (!isAdmin ? assigned.error : null);

  return (
    <div className="space-y-4">
      {/* Unified Header + Filter Card (สไตล์เดียวกับหน้าจัดการกิจกรรมและผู้ใช้) */}
      <section className="bg-white rounded-3xl border border-line/85 shadow-sm overflow-hidden animate-fade-up">
        <div className="h-1.5 bg-gradient-to-r from-cobalt via-indigo-500 to-fuchsia-500" aria-hidden />
        <div className="p-4 sm:p-6 flex items-center gap-3">
          <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 text-white flex items-center justify-center shadow-md shadow-indigo-500/25 shrink-0">
            <BarChart3 className="w-5 h-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold text-ink leading-tight">รายงาน</h1>
            <p className="text-xs sm:text-sm text-ink/60 mt-0.5">
              สรุปจำนวนผู้ลงชื่อแยกตามแผนกวิชาและระดับชั้น พร้อมส่งออกใบรายชื่อ PDF และ CSV
            </p>
          </div>
        </div>

        {!loading && !error && visibleEvents.length > 0 && (
          <div className="px-4 sm:px-6 py-4 bg-surface/55 border-t border-line/70 grid gap-3 sm:grid-cols-2">
            <Field label="เลือกกิจกรรม" htmlFor="rp-event">
              <Select id="rp-event" value={eventId} onChange={(e) => { setEventId(e.target.value); setLevelFilter('all'); }}>
                <option value="">— เลือกกิจกรรม —</option>
                {visibleEvents.map((ev) => <option key={ev.id} value={ev.id}>{ev.title} (ปี {ev.academic_year})</option>)}
              </Select>
            </Field>
            {event && (event.event_levels?.length ?? 0) > 1 && (
              <Field label="ระดับ" htmlFor="rp-level">
                <Select id="rp-level" value={levelFilter} onChange={(e) => setLevelFilter(e.target.value)}>
                  <option value="all">ทุกระดับ</option>
                  {(event.event_levels ?? []).map((l) => <option key={l.id} value={l.level}>{l.level}</option>)}
                </Select>
              </Field>
            )}
          </div>
        )}
      </section>

      {loading ? <LoadingState /> : error ? (
        <ErrorState
          message={toThaiError(error)}
          onRetry={() => {
            events.refetch();
            if (!isAdmin) assigned.refetch();
          }}
        />
      ) : visibleEvents.length === 0 ? (
        <EmptyState
          icon={BarChart3}
          title={isAdmin ? 'ยังไม่มีกิจกรรม' : 'ยังไม่มีกิจกรรมของคุณ'}
          hint={isAdmin ? 'สร้างกิจกรรมในหน้า จัดการกิจกรรม ก่อนดูรายงาน' : 'สร้างกิจกรรมของคุณเองในหน้า จัดการกิจกรรม หรือให้ผู้ดูแลระบบกำหนดให้คุณดูแลกิจกรรมในหน้า ผู้ใช้'}
        />
      ) : (
        <>
          {!event ? (
            <div className="bg-white rounded-2xl border border-line/85 shadow-sm">
              <EmptyState icon={BarChart3} title="เลือกกิจกรรมเพื่อดูรายงาน" hint="เลือกจากช่องด้านบนเพื่อสรุปจำนวนผู้ลงชื่อรายแผนกและระดับ" />
            </div>
          ) : counts.isLoading ? <LoadingState /> : counts.isError ? (
            <ErrorState message={toThaiError(counts.error)} onRetry={counts.refetch} />
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 animate-fade-up">
                <div className="bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 text-white rounded-2xl p-4 sm:p-5 shadow-md shadow-indigo-500/20 flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs sm:text-sm text-white/85 font-medium">ผู้ลงชื่อรวม{levelFilter !== 'all' ? ` (${levelFilter})` : ''}</p>
                    <p className="text-3xl font-bold mt-1.5 tabular-nums leading-none">{total.toLocaleString()}</p>
                  </div>
                  <span className="w-9 h-9 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0">
                    <Users className="w-4 h-4" aria-hidden />
                  </span>
                </div>
                {(event.event_levels ?? []).map((l) => (
                  <div key={l.id} className="bg-white rounded-2xl border border-line/85 p-4 sm:p-5 shadow-sm card-hover">
                    <LevelBadge level={l.level} />
                    <p className="text-3xl font-bold text-ink mt-2.5 tabular-nums leading-none">{(perLevel[l.level] ?? 0).toLocaleString()}</p>
                  </div>
                ))}
              </div>

              <DeptSummaryBar
                counts={filteredCounts}
                departments={departmentsQuery.data ?? []}
                eventLevels={levelFilter === 'all' ? (event?.event_levels ?? []) : (event?.event_levels ?? []).filter((l) => l.level === levelFilter)}
              />

              <div className="bg-white rounded-2xl border border-line/85 shadow-sm overflow-hidden animate-fade-up">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm min-w-[440px]">
                    <thead>
                      <tr className="bg-surface text-left border-b border-line/80">
                        <th className="px-4 py-3 font-semibold text-ink/80">แผนกวิชา</th>
                        {visibleLevels.map((l) => (
                          <th key={l.id} className="px-4 py-3 font-semibold text-ink/80 text-center">{l.level}</th>
                        ))}
                        {visibleLevels.length > 1 && (
                          <th className="px-4 py-3 font-semibold text-ink/80 text-center">รวม</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line/80">
                      {deptRows.map((d) => (
                        <tr key={d.name} className="hover:bg-surface/60 transition-colors">
                          <td className="px-4 py-2.5 font-medium text-ink">{d.name}</td>
                          {visibleLevels.map((l) => {
                            const c = d.levels[l.level];
                            if (!c) return <td key={l.id} className="px-4 py-2.5 text-center text-ink/40">-</td>;
                            return (
                              <td key={l.id} className={`px-4 py-2.5 text-center tabular-nums ${c.is_below_min ? 'text-coral font-semibold' : ''}`}>
                                {c.registered}{c.min_per_dept != null ? `/${c.min_per_dept}` : ''}
                                {c.is_full && <span className="block text-xs text-coral">เต็ม</span>}
                              </td>
                            );
                          })}
                          {visibleLevels.length > 1 && (
                            <td className="px-4 py-2.5 text-center font-semibold tabular-nums">{d.rowTotal.toLocaleString()}</td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-surface border-t border-line font-bold">
                        <td className="px-4 py-3">รวมทั้งหมด</td>
                        {visibleLevels.map((l) => (
                          <td key={l.id} className="px-4 py-3 text-center tabular-nums">
                            {(perLevel[l.level] ?? 0).toLocaleString()}
                          </td>
                        ))}
                        {visibleLevels.length > 1 && (
                          <td className="px-4 py-3 text-center text-cobalt tabular-nums">{total.toLocaleString()}</td>
                        )}
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              {(roster.isError || fields.isError) && (
                <ErrorState
                  message={toThaiError(roster.error ?? fields.error, 'โหลดข้อมูลสำหรับส่งออกไม่สำเร็จ')}
                  onRetry={() => {
                    if (roster.isError) roster.refetch();
                    if (fields.isError) fields.refetch();
                  }}
                />
              )}

              <div className="flex items-center justify-end gap-2 flex-wrap">
                <Button
                  variant="secondary"
                  onClick={() => setPrintOpen(true)}
                  disabled={roster.isLoading || fields.isLoading || roster.isError || fields.isError || filteredRosterRows.length === 0}
                >
                  <Printer className="w-4 h-4" /> พิมพ์ใบรายชื่อ / PDF{roster.data ? ` (${filteredRosterRows.length.toLocaleString()})` : ''}
                </Button>
                <Button
                  onClick={exportCsv}
                  disabled={roster.isLoading || fields.isLoading || roster.isError || fields.isError || filteredRosterRows.length === 0}
                >
                  <Download className="w-4 h-4" /> ส่งออก CSV{roster.data ? ` (${filteredRosterRows.length.toLocaleString()} รายชื่อ)` : ''}
                </Button>
              </div>
            </>
          )}
        </>
      )}

      <RosterPrintModal
        open={printOpen}
        onClose={() => setPrintOpen(false)}
        event={event}
        levelLabel={levelFilter === 'all' ? 'ทุกระดับ' : levelFilter}
        deptLabel="ทุกแผนก"
        rows={filteredRosterRows}
        fields={activeFields}
      />
    </div>
  );
}