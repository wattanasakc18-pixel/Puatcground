import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, Printer, Users, Search, CheckCircle2, ListChecks } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useEvents, useRoster, useFormFields, useEventCounts, useDepartments } from '../../hooks/useQueries.js';
import { fieldsForLevel, formatAnswer } from '../../lib/answers.js';
import { fullName, fmtDate } from '../../lib/format.js';
import { exportRosterCsv } from '../../lib/rosterCsv.js';
import { isSafeHttpUrl } from '../../lib/sanitize.js';
import { toThaiError } from '../../lib/errors.js';
import { safeStorage } from '../../lib/safeBrowser.js';
import Button from '../../components/ui/Button.jsx';
import { Field, Input, Select } from '../../components/ui/Field.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import { LoadingState, EmptyState, ErrorState } from '../../components/ui/States.jsx';
import DeptSummaryBar from '../../components/DeptSummaryBar.jsx';
import RosterPrintModal from '../../components/RosterPrintModal.jsx';
import Avatar from '../../components/Avatar.jsx';
import { LevelBadge } from '../../components/Badges.jsx';

function AnswerCell({ field, value }) {
  if (field.field_type === 'image' && isSafeHttpUrl(value)) {
    return (
      <a href={value} target="_blank" rel="noopener noreferrer">
        <img src={value} alt={field.label} className="w-12 h-12 rounded-lg object-cover border border-line" />
      </a>
    );
  }
  return <span className="break-words">{formatAnswer(field, value)}</span>;
}

const PAGE_SIZE = 50;

export default function RosterPage() {
  const { profile } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const eventId = searchParams.get('event') ?? '';
  const [eventSearch, setEventSearch] = useState('');
  const [memberSearch, setMemberSearch] = useState('');
  const [year, setYear] = useState('');
  const [level, setLevel] = useState('all');
  const [dept, setDept] = useState('');
  const [page, setPage] = useState(1);
  const [printOpen, setPrintOpen] = useState(false);
  const listTopRef = useRef(null);
  const [showMissingDepts, setShowMissingDepts] = useState(() => {
    return safeStorage.getItem('roster_show_missing_depts') === 'true';
  });

  useEffect(() => {
    setPage(1);
  }, [eventId, level, dept, memberSearch]);

  // รีเซ็ตตัวกรองระดับและแผนกเมื่อเปลี่ยนกิจกรรม เพื่อไม่ให้ค้างระดับที่กิจกรรมใหม่ไม่มี
  useEffect(() => {
    setLevel('all');
    setDept('');
  }, [eventId]);

  const toggleMissingDepts = () => {
    setShowMissingDepts((prev) => {
      const next = !prev;
      safeStorage.setItem('roster_show_missing_depts', String(next));
      return next;
    });
  };

  const eventsQuery = useEvents();
  const departmentsQuery = useDepartments();
  const rosterQuery = useRoster(eventId, { refetchInterval: 30_000 });
  const fieldsQuery = useFormFields(eventId);
  const countsQuery = useEventCounts(eventId, { refetchInterval: 30_000 });

  const canExport = ['admin', 'organizer'].includes(profile?.role);
  const events = eventsQuery.data ?? [];
  const years = useMemo(() => [...new Set(events.map((e) => e.academic_year))].sort().reverse(), [events]);
  const event = events.find((e) => e.id === eventId);
  const fields = useMemo(
    () => (
      level === 'all'
        ? (fieldsQuery.data ?? []).filter((f) => f.is_active).sort((a, b) => a.sort_order - b.sort_order)
        : fieldsForLevel(fieldsQuery.data, level)
    ),
    [fieldsQuery.data, level],
  );

  const rows = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    return (rosterQuery.data ?? []).filter((r) => {
      if (level !== 'all' && r.level !== level) return false;
      if (dept && r.department_id !== dept) return false;
      if (q) {
        const hay = `${r.student_code ?? ''} ${fullName(r)} ${r.department_name ?? ''} ${r.class_room ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rosterQuery.data, level, dept, memberSearch]);

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageStart = (safePage - 1) * PAGE_SIZE;
  const pageRows = useMemo(
    () => rows.slice(pageStart, pageStart + PAGE_SIZE),
    [rows, pageStart],
  );

  const goPage = (nextPage) => {
    setPage(nextPage);
    listTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const selectableEvents = useMemo(() => {
    const filtered = events.filter(
      (e) => (!year || e.academic_year === year) && (!eventSearch.trim() || e.title.toLowerCase().includes(eventSearch.trim().toLowerCase())),
    );
    // คงกิจกรรมที่เลือกอยู่ใน dropdown เสมอ เพื่อไม่ให้ dropdown แสดง "เลือกกิจกรรม" ขัดกับตารางด้านล่าง
    if (event && !filtered.some((e) => e.id === event.id)) {
      return [event, ...filtered];
    }
    return filtered;
  }, [events, year, eventSearch, event]);

  const pickEvent = (id) => setSearchParams(id ? { event: id } : {});
  const levelLabel = level === 'all' ? 'ทุกระดับ' : level;
  const deptLabel = dept
    ? (departmentsQuery.data ?? []).find((d) => d.id === dept)?.name ?? 'ทุกแผนก'
    : 'ทุกแผนก';

  // คำนวณแผนกที่ยังไม่ได้ลงชื่อ
  const allDepartments = departmentsQuery.data ?? [];
  const allRoster = rosterQuery.data ?? [];
  const activeEventLevels = event?.event_levels ?? [];
  const levelOptions = useMemo(
    () => activeEventLevels.map((l) => l.level),
    [activeEventLevels],
  );
  const effectiveLevel = level !== 'all' && !levelOptions.includes(level) ? 'all' : level;

  const missingDeptsInfo = useMemo(() => {
    if (!allDepartments.length || !activeEventLevels.length) return { list: [], count: 0, byLevel: {} };

    if (effectiveLevel !== 'all') {
      const regDeptIds = new Set(
        allRoster.filter((r) => r.level === effectiveLevel).map((r) => r.department_id),
      );
      const list = allDepartments.filter((d) => !regDeptIds.has(d.id));
      return { list, count: list.length, byLevel: {} };
    }

    // level === 'all'
    const byLevel = {};
    for (const lv of activeEventLevels) {
      const regDeptIds = new Set(
        allRoster.filter((r) => r.level === lv.level).map((r) => r.department_id),
      );
      byLevel[lv.level] = allDepartments.filter((d) => !regDeptIds.has(d.id));
    }
    // แผนกที่ยังไม่ได้ลงในระดับใดเลย (ทั้งกิจกรรม)
    const regDeptIdsAll = new Set(allRoster.map((r) => r.department_id));
    const list = allDepartments.filter((d) => !regDeptIdsAll.has(d.id));
    return { list, count: list.length, byLevel };
  }, [allDepartments, allRoster, activeEventLevels, effectiveLevel]);

  const exportBlocked = fieldsQuery.isPending || fieldsQuery.isError;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white flex items-center justify-center shadow-sm shadow-fuchsia-500/25">
            <ListChecks className="w-5 h-5" aria-hidden />
          </span>
          <span>รายชื่อตัวแทน</span>
        </h1>
        {canExport && event && rows.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap">
            <Button variant="secondary" onClick={() => setPrintOpen(true)} disabled={exportBlocked}>
              <Printer className="w-4 h-4" /> พิมพ์ / PDF ({rows.length.toLocaleString()})
            </Button>
            <Button variant="secondary" onClick={() => exportRosterCsv({ event, levelLabel, rows, fields })} disabled={exportBlocked}>
              <Download className="w-4 h-4" /> ส่งออก CSV ({rows.length.toLocaleString()})
            </Button>
          </div>
        )}
      </div>

      <div className="bg-white/95 rounded-2xl border border-line/85 p-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3 shadow-sm">
        <Field label="ค้นหากิจกรรม">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-3.5 text-ink/40" aria-hidden />
            <Input value={eventSearch} onChange={(e) => setEventSearch(e.target.value)} placeholder="ชื่อกิจกรรม" className="pl-9" />
          </div>
        </Field>
        <Field label="ปีการศึกษา">
          <Select value={year} onChange={(e) => setYear(e.target.value)}>
            <option value="">ทุกปี</option>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </Select>
        </Field>
        <Field label="กิจกรรม">
          <Select value={eventId} onChange={(e) => pickEvent(e.target.value)}>
            <option value="">เลือกกิจกรรม</option>
            {selectableEvents.map((e) => <option key={e.id} value={e.id}>{e.title} ({e.academic_year})</option>)}
          </Select>
        </Field>
        <Field label="แผนก">
          <Select value={dept} onChange={(e) => setDept(e.target.value)} disabled={!event}>
            <option value="">ทุกแผนก</option>
            {(departmentsQuery.data ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </Select>
        </Field>
      </div>

      {!event ? (
        <div className="bg-white rounded-2xl border border-line">
          {eventsQuery.isPending ? <LoadingState /> : eventsQuery.isError ? (
            <ErrorState message={toThaiError(eventsQuery.error)} onRetry={() => eventsQuery.refetch()} />
          ) : events.length === 0 ? (
            <EmptyState icon={Users} title="ยังไม่มีกิจกรรม" hint="เมื่อผู้ดูแลระบบสร้างกิจกรรมแล้ว จะเลือกรายชื่อดูได้ที่นี่" />
          ) : (
            <EmptyState icon={Users} title="เลือกกิจกรรมเพื่อดูรายชื่อ" hint="ใช้ช่องค้นหาด้านบนเพื่อหากิจกรรมที่ต้องการ" />
          )}
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between gap-3 flex-wrap">
            {levelOptions.length > 1 ? (() => {
              const opts = [['all', 'ทั้งหมด'], ...levelOptions.map((l) => [l, l])];
              const activeIdx = Math.max(0, opts.findIndex(([v]) => v === effectiveLevel));
              return (
                <div
                  className="relative grid bg-white border border-line/85 rounded-xl p-1 shadow-2xs"
                  style={{
                    gridTemplateColumns: `repeat(${opts.length}, minmax(0, 1fr))`,
                    minWidth: `${opts.length * 76}px`,
                  }}
                  role="group"
                  aria-label="กรองตามระดับ"
                >
                  <span
                    aria-hidden
                    className="absolute top-1 bottom-1 left-1 rounded-lg bg-gradient-to-r from-cobalt to-indigo-600 shadow-xs pointer-events-none transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    style={{
                      width: `calc((100% - 0.5rem) / ${opts.length})`,
                      transform: `translate3d(${activeIdx * 100}%, 0, 0)`,
                    }}
                  />
                  {opts.map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setLevel(value)}
                      aria-pressed={effectiveLevel === value}
                      className={`relative z-10 px-3 min-h-9 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors duration-200 ${
                        effectiveLevel === value ? 'text-white' : 'text-ink/60 hover:text-ink'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              );
            })() : <div />}

            {/* Switch เปิด/ปิด ฟังก์ชั่นดูแผนกที่ยังไม่ได้ลงชื่อ */}
            <label className="flex items-center gap-2.5 bg-white border border-line rounded-xl px-3 py-1.5 cursor-pointer select-none hover:border-line/80 transition-colors shadow-2xs">
              <span className="text-xs sm:text-sm font-medium text-ink/80">
                ดูแผนกที่ยังไม่ลงชื่อ
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={showMissingDepts}
                onClick={toggleMissingDepts}
                className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${showMissingDepts ? 'bg-coral' : 'bg-line'}`}
              >
                <span
                  className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${showMissingDepts ? 'translate-x-5' : 'translate-x-0'}`}
                />
              </button>
            </label>
          </div>

          {/* กล่องแสดงแผนกที่ยังไม่ได้ลงชื่อ เมื่อเปิด Switch */}
          {showMissingDepts && !rosterQuery.isPending && !departmentsQuery.isPending && !rosterQuery.isError && (
            <div className="bg-gradient-to-br from-rose-50/90 to-orange-50/70 border border-coral/25 rounded-2xl p-4 sm:p-5 space-y-3 shadow-xs animate-scale-in">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-coral shrink-0" />
                  <h2 className="font-semibold text-sm text-ink">
                    แผนกที่ยังไม่ได้ลงชื่อ{level !== 'all' ? ` (${level})` : ''}
                  </h2>
                </div>
                {(level !== 'all' || activeEventLevels.length <= 1) && (
                  <span className="text-xs text-coral font-medium bg-coral/10 border border-coral/20 px-2.5 py-0.5 rounded-full">
                    ขาดอีก {missingDeptsInfo.count} แผนก (ลงแล้ว {allDepartments.length - missingDeptsInfo.count}/{allDepartments.length} แผนก)
                  </span>
                )}
              </div>

              {level !== 'all' || activeEventLevels.length <= 1 ? (
                missingDeptsInfo.list.length === 0 ? (
                  <div className="bg-white rounded-xl border border-leaf/30 p-3 text-leaf flex items-center gap-2 text-sm font-medium">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>ทุกแผนกลงชื่อครบแล้ว</span>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {missingDeptsInfo.list.map((d) => (
                      <span
                        key={d.id}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-medium bg-white border border-coral/30 text-ink/80 shadow-2xs"
                      >
                        <span className="w-2 h-2 rounded-full bg-coral/70" />
                        {d.name}
                      </span>
                    ))}
                  </div>
                )
              ) : (
                <div className="space-y-3 pt-1">
                  {activeEventLevels.map((lv) => {
                    const missingForLv = missingDeptsInfo.byLevel[lv.level] ?? [];
                    return (
                      <div key={lv.level} className="bg-white rounded-xl border border-line p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2">
                            <LevelBadge level={lv.level} />
                            <span className="text-xs text-ink/60">
                              {missingForLv.length === 0 ? 'ครบทุกแผนกแล้ว' : `ขาดอีก ${missingForLv.length} แผนก`}
                            </span>
                          </div>
                        </div>
                        {missingForLv.length === 0 ? (
                          <p className="text-xs text-leaf font-medium flex items-center gap-1 pl-1">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> ทุกแผนกลงชื่อครบแล้ว
                          </p>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {missingForLv.map((d) => (
                              <span
                                key={d.id}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-bg border border-coral/20 text-ink/80 shadow-2xs"
                              >
                                <span className="w-1.5 h-1.5 rounded-full bg-coral/70" />
                                {d.name}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {countsQuery.data && (
            <DeptSummaryBar
              counts={level === 'all' ? countsQuery.data : countsQuery.data.filter((c) => c.level === level)}
              departments={departmentsQuery.data ?? []}
              eventLevels={level === 'all' ? (event?.event_levels ?? []) : (event?.event_levels ?? []).filter((l) => l.level === level)}
            />
          )}

          <div ref={listTopRef} className="bg-white rounded-2xl border border-line overflow-hidden scroll-mt-20">
            {!rosterQuery.isPending && !rosterQuery.isError && allRoster.length > 0 && (
              <div className="p-3 sm:p-4 border-b border-line/80 bg-bg/35 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="relative flex-1 sm:max-w-xs">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink/40" aria-hidden />
                  <Input
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    placeholder="ค้นหาชื่อ / รหัสนักศึกษา / ห้อง..."
                    aria-label="ค้นหารายชื่อตัวแทน"
                    className="pl-9 min-h-10 text-sm"
                  />
                </div>
                <p className="text-xs font-semibold text-ink/60 tabular-nums">
                  {rows.length > 0
                    ? `แสดง ${(pageStart + 1).toLocaleString()}–${Math.min(pageStart + PAGE_SIZE, rows.length).toLocaleString()} จาก ${rows.length.toLocaleString()} รายการ`
                    : '0 รายการ'}
                </p>
              </div>
            )}
            {rosterQuery.isPending || fieldsQuery.isPending ? <LoadingState /> : rosterQuery.isError || fieldsQuery.isError ? (
              <ErrorState
                message={toThaiError(rosterQuery.error ?? fieldsQuery.error)}
                onRetry={() => {
                  if (rosterQuery.isError) rosterQuery.refetch();
                  if (fieldsQuery.isError) fieldsQuery.refetch();
                }}
              />
            ) : rows.length === 0 ? (
              <EmptyState icon={Users} title="ไม่พบรายชื่อผู้ลงชื่อ" hint="ลองปรับคำค้นหาหรือตัวกรองระดับ/แผนก" />
            ) : (
              <>
                {/* เดสก์ท็อป: ตาราง */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-line bg-bg text-left">
                        <th className="px-3 py-2.5 font-medium">#</th>
                        <th className="px-3 py-2.5 font-medium">ชื่อ-สกุล</th>
                        <th className="px-3 py-2.5 font-medium">รหัสนักศึกษา</th>
                        <th className="px-3 py-2.5 font-medium">แผนก</th>
                        <th className="px-3 py-2.5 font-medium">ระดับ</th>
                        <th className="px-3 py-2.5 font-medium">ห้อง</th>
                        {fields.map((f) => <th key={f.id} className="px-3 py-2.5 font-medium">{f.label}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {pageRows.map((r, i) => (
                        <tr key={r.id} className="border-b border-line last:border-0">
                          <td className="px-3 py-2.5 text-ink/50 tabular-nums">{pageStart + i + 1}</td>
                          <td className="px-3 py-2.5">
                            <span className="flex items-center gap-2">
                              <Avatar url={r.avatar_url} name={fullName(r)} size="w-8 h-8 text-xs" />
                              <span className="font-medium whitespace-nowrap">{fullName(r)}</span>
                              {r.team_id && (
                                <span className="text-[10px] font-semibold bg-indigo-50 text-indigo-600 border border-indigo-200/70 rounded-full px-2 py-0.5 whitespace-nowrap">
                                  {r.registered_by === r.user_id ? 'หัวหน้าทีม' : 'สมาชิกทีม'}
                                </span>
                              )}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 tabular-nums">{r.student_code}</td>
                          <td className="px-3 py-2.5">{r.department_name}</td>
                          <td className="px-3 py-2.5">{r.level}</td>
                          <td className="px-3 py-2.5">{r.class_room}</td>
                          {fields.map((f) => <td key={f.id} className="px-3 py-2.5"><AnswerCell field={f} value={r.answers?.[f.id]} /></td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {/* มือถือ: การ์ดต่อคน */}
                <ul className="md:hidden divide-y divide-line">
                  {pageRows.map((r, i) => (
                    <li key={r.id} className="p-4">
                      <div className="flex items-center gap-3">
                        <Avatar url={r.avatar_url} name={fullName(r)} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="font-medium">{pageStart + i + 1}. {fullName(r)}</p>
                            {r.team_id && (
                              <span className="text-[10px] font-semibold bg-indigo-50 text-indigo-600 border border-indigo-200/70 rounded-full px-2 py-0.5">
                                {r.registered_by === r.user_id ? 'หัวหน้าทีม' : 'สมาชิกทีม'}
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-ink/50">{r.student_code} · {r.department_name} · {r.level} · ห้อง {r.class_room}</p>
                        </div>
                      </div>
                      {fields.some((f) => r.answers?.[f.id] !== undefined) && (
                        <dl className="mt-2 space-y-1 text-sm">
                          {fields.filter((f) => r.answers?.[f.id] !== undefined).map((f) => (
                            <div key={f.id} className="flex gap-2">
                              <dt className="text-ink/50 shrink-0">{f.label}:</dt>
                              <dd><AnswerCell field={f} value={r.answers[f.id]} /></dd>
                            </div>
                          ))}
                        </dl>
                      )}
                    </li>
                  ))}
                </ul>
                <Pagination
                  page={safePage}
                  totalPages={totalPages}
                  totalItems={rows.length}
                  pageSize={PAGE_SIZE}
                  unit="รายการ"
                  onPageChange={goPage}
                  className="px-4 py-3 border-t border-line bg-bg/30"
                />
              </>
            )}
          </div>
          {event && <p className="text-sm text-ink/50">รวม {rows.length.toLocaleString()} รายการ · {event.title} · อัปเดตล่าสุด ณ วันที่โหลด ({fmtDate(new Date())})</p>}
        </>
      )}

      {canExport && (
        <RosterPrintModal
          open={printOpen}
          onClose={() => setPrintOpen(false)}
          event={event}
          levelLabel={levelLabel}
          deptLabel={deptLabel}
          rows={rows}
          fields={fields}
        />
      )}
    </div>
  );
}