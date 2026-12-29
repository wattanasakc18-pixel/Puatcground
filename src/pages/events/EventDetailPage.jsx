import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Pencil, Trash2, Plus, Users, Calendar, Clock, ChevronLeft, Trophy, Image, ExternalLink, Save, Search, MapPin, Phone, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useEvent, useFormFields, useMyRegistrations, useDeptCounts, useRoster, useOrganizerLevels } from '../../hooks/useQueries.js';
import { register, cancelRegistration, updateAnswers, registerTeam, updateTeamRegistration, cancelTeamRegistration } from '../../api/registrations.js';
import { updateEvent } from '../../api/events.js';
import { emailRegistered, notifyTeamMembersAdded } from '../../api/email.js';
import { fieldsForLevel, validateAnswers } from '../../lib/answers.js';
import { registrationStatus, STATUS_META, STATUS_REASONS, eventRunStatus, RUN_STATUS_META } from '../../lib/eventStatus.js';
import { fmtDate, fmtDateTime, fullName } from '../../lib/format.js';
import { REGISTRATION_TYPES } from '../../lib/constants.js';
import { toThaiError } from '../../lib/errors.js';
import { isSafeHttpUrl } from '../../lib/sanitize.js';
import Button from '../../components/ui/Button.jsx';
import { Input, Select } from '../../components/ui/Field.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import Modal from '../../components/ui/Modal.jsx';
import ConfirmDialog from '../../components/ui/ConfirmDialog.jsx';
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States.jsx';
import { LevelBadge, RegisteredBadge } from '../../components/Badges.jsx';
import DynamicForm from '../../components/DynamicForm.jsx';
import AnswersSummary from '../../components/AnswersSummary.jsx';
import Avatar from '../../components/Avatar.jsx';
import TeamMemberPicker from '../../components/TeamMemberPicker.jsx';
import { useToast } from '../../components/ui/Toast.jsx';

// ── แถบ Tab ──────────────────────────────────────────────────────────────────
const TABS = [
  { key: 'info', label: 'ข้อมูลกิจกรรม' },
  { key: 'participants', label: 'ผู้เข้าร่วม' },
  { key: 'results', label: 'ผลลัพธ์' },
];

function TabBar({ active, onChange }) {
  return (
    <div className="flex gap-1 border-b border-line" role="tablist">
      {TABS.map((t) => (
        <button
          key={t.key}
          role="tab"
          aria-selected={active === t.key}
          onClick={() => onChange(t.key)}
          className={`px-4 py-3 text-sm transition-colors whitespace-nowrap
            ${active === t.key
              ? 'border-b-2 border-cobalt text-cobalt font-bold -mb-px'
              : 'text-ink/65 font-semibold hover:text-ink'}`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

// ── การ์ดสถานะลงชื่อ (sidebar) ───────────────────────────────────────────────
function RegistrationCard({
  event, effectiveLevel, status, runStatus, canSubmit, canEditReg, canCancelReg,
  isAdmin, profile, currentUserId, myRegs, roster = [], rosterReady = true, fields,
  onOpenCreate, onOpenEdit, onCancelRequest,
  adminLevelId, setAdminLevelId,
}) {
  const isBooth = event.registration_type === 'booth';
  const eventLevels = event.event_levels ?? [];
  const individualReg = !isBooth ? myRegs[0] : null;

  const statusMeta = status ? STATUS_META[status] : null;
  const isApproved = event.approval_status === 'approved';
  const bannerMeta = !isApproved
    ? {
        label: 'รออนุมัติกิจกรรม',
        className: 'bg-amber-50 text-amber-700 border border-amber-200',
        dot: 'bg-amber-500',
      }
    : runStatus === 'completed'
      ? {
          label: 'กิจกรรมสิ้นสุดแล้ว',
          className: 'bg-slate-100 text-slate-600 border border-slate-200',
          dot: 'bg-slate-400',
        }
      : runStatus === 'ongoing' && status !== 'open'
        ? {
            label: 'กำลังดำเนินการ',
            className: 'bg-sky-50 text-sky-700 border border-sky-200',
            dot: 'bg-sky-500',
          }
        : effectiveLevel && statusMeta
          ? {
              label: statusMeta.bannerLabel ?? statusMeta.label,
              className: statusMeta.className,
              dot: statusMeta.dot.replace('animate-pulse', '').trim(),
            }
          : null;
  const disabledReason = !isApproved
    ? 'กิจกรรมนี้ยังรอผู้ดูแลระบบอนุมัติ ยังไม่สามารถลงชื่อได้'
    : runStatus === 'completed'
      ? 'กิจกรรมสิ้นสุดแล้ว'
      : status
        ? STATUS_REASONS[status]
        : null;

  return (
    <div className="bg-white rounded-2xl border border-line p-5 space-y-4 shadow-xs">
      {/* สถานะลงชื่อ / สถานะกิจกรรม */}
      {bannerMeta && (
        <div className={`rounded-xl px-4 py-3 flex items-center justify-center gap-2 font-semibold text-sm ${bannerMeta.className}`}>
          {bannerMeta.dot && <span className={`w-2 h-2 rounded-full shrink-0 ${bannerMeta.dot}`} aria-hidden />}
          <span>{bannerMeta.label}</span>
        </div>
      )}

      {/* Admin: เลือกระดับ */}
      {isAdmin && eventLevels.length > 1 && (
        <div>
          <label className="text-xs font-semibold text-ink/75 block mb-1.5" htmlFor="admin-level-card">ลงชื่อในระดับ (ผู้ดูแล)</label>
          <Select
            id="admin-level-card"
            value={effectiveLevel?.id ?? ''}
            onChange={(e) => setAdminLevelId(e.target.value)}
          >
            {eventLevels.map((l) => <option key={l.id} value={l.id}>{l.level}</option>)}
          </Select>
        </div>
      )}

      {/* ไม่มีระดับตรงกับผู้ใช้ */}
      {!effectiveLevel ? (
        <p className="text-sm text-ink/60 text-center">กิจกรรมนี้ไม่ได้เปิดสำหรับ {profile?.level ?? 'ระดับของคุณ'}</p>
      ) : individualReg ? (
        /* ลงชื่อแล้ว (รายบุคคล) */
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <RegisteredBadge />
            <span className="text-xs text-ink/50">{fmtDateTime(individualReg.created_at)}</span>
          </div>
          <AnswersSummary fields={fields} answers={individualReg.answers} />
          {canEditReg || canCancelReg ? (
            <div className="flex gap-2">
              {canEditReg && (
                <Button variant="secondary" className="flex-1 text-sm whitespace-nowrap px-3!" onClick={() => onOpenEdit(individualReg)}>
                  <Pencil className="w-3.5 h-3.5 shrink-0" /> แก้ไข
                </Button>
              )}
              {canCancelReg && (
                <Button variant="danger" className="flex-1 text-sm whitespace-nowrap px-3!" onClick={() => onCancelRequest({ reg: individualReg, cancelWholeTeam: false })}>
                  <Trash2 className="w-3.5 h-3.5 shrink-0" /> ยกเลิก
                </Button>
              )}
            </div>
          ) : (
            <p className="text-xs text-ink/50">
              {runStatus === 'completed'
                ? 'กิจกรรมสิ้นสุดแล้ว'
                : status === 'not-open'
                  ? 'ยังไม่ถึงช่วงเปิดรับสมัคร'
                  : 'ปิดรับสมัครแล้ว หากต้องการแก้ไข/ยกเลิก กรุณาติดต่อผู้จัดกิจกรรม'}
            </p>
          )}
        </div>
      ) : (
        /* รายทีม / เปิดบูธ */
        <div className="space-y-3">
          {isBooth && myRegs.length > 0 && (
            <div className="space-y-2.5">
              {myRegs.map((reg, i) => {
                const members = reg.team_id
                  ? roster.filter((r) => r.team_id === reg.team_id)
                  : [];
                const leaderId = reg.registered_by || reg.user_id;
                const isLeader = isAdmin || !reg.registered_by || reg.registered_by === currentUserId;
                return (
                  <div key={reg.id} className="border border-line rounded-xl p-3.5 space-y-2.5 bg-bg/30">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-ink">ทีมที่ {i + 1}</p>
                      <span className="text-[11px] font-semibold bg-cobalt/10 text-cobalt px-2 py-0.5 rounded-full">
                        {members.length > 0 ? `${members.length} คน` : '1 คน'}
                      </span>
                    </div>

                    {members.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        {members.map((m) => {
                          const isMe = m.user_id === currentUserId;
                          const mIsLeader = m.user_id === leaderId;
                          return (
                            <div key={m.id} className="flex items-center gap-2 bg-white border border-line/80 rounded-lg px-2.5 py-1.5">
                              <Avatar url={m.avatar_url} name={fullName(m)} size="w-6 h-6 text-[10px]" />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-medium text-ink truncate">
                                  {fullName(m)} {isMe && <span className="text-cobalt">(คุณ)</span>}
                                </p>
                              </div>
                              {mIsLeader && (
                                <span className="text-[10px] font-semibold text-cobalt bg-cobalt/10 px-1.5 py-0.5 rounded-full shrink-0">
                                  หัวหน้า
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <AnswersSummary fields={fields} answers={reg.answers} />

                    {canEditReg || canCancelReg ? (
                      <div className="flex gap-2 pt-1">
                        {isLeader && canEditReg && (
                          <Button
                            variant="secondary"
                            size="sm"
                            className="flex-1 gap-1.5 text-xs! px-2.5! whitespace-nowrap"
                            disabled={!rosterReady}
                            onClick={() => onOpenEdit(reg)}
                          >
                            <Pencil className="w-3.5 h-3.5 shrink-0" /> {rosterReady ? 'แก้ไขทีม' : 'กำลังโหลด...'}
                          </Button>
                        )}
                        {canCancelReg && (
                          <Button
                            variant="danger"
                            size="sm"
                            className="flex-1 gap-1.5 text-xs! px-2.5! whitespace-nowrap"
                            disabled={!rosterReady}
                            onClick={() =>
                              onCancelRequest({
                                reg,
                                cancelWholeTeam: isLeader && members.length > 1,
                                memberCount: members.length,
                              })
                            }
                          >
                            <Trash2 className="w-3.5 h-3.5 shrink-0" /> {isLeader && members.length > 1 ? 'ยกเลิกทีม' : 'ยกเลิก'}
                          </Button>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-ink/50 mt-1">
                        {runStatus === 'completed'
                          ? 'กิจกรรมสิ้นสุดแล้ว'
                          : status === 'not-open'
                            ? 'ยังไม่ถึงช่วงเปิดรับสมัคร'
                            : 'ปิดรับสมัครแล้ว'}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {!canSubmit && disabledReason && (
            <p className="text-xs text-ink/60 bg-bg rounded-xl px-3 py-2">{disabledReason}</p>
          )}

          <Button className="w-full" onClick={onOpenCreate} disabled={!canSubmit}>
            <Plus className="w-4 h-4" />
            {isBooth && myRegs.length ? 'ลงชื่อเพิ่ม' : 'ลงชื่อ'}
          </Button>

          {isBooth && myRegs.length === 0 && canSubmit && (
            <p className="text-xs text-ink/55 text-center">ลงชื่อ 1 คน แล้วเพิ่มเพื่อนที่สมัครสมาชิกแล้วเข้าทีมได้</p>
          )}
        </div>
      )}
    </div>
  );
}

// ── Tab: ข้อมูลกิจกรรม ────────────────────────────────────────────────────────
function InfoTab({ event }) {
  return (
    <div className="space-y-4">
      {/* การ์ด: ช่วงเวลา */}
      <div className="bg-white rounded-2xl border border-line p-5">
        <h3 className="text-sm sm:text-base font-bold text-ink flex items-center gap-2 mb-4">
          <span className="w-1.5 h-5 rounded-full bg-cobalt shrink-0" aria-hidden />
          ช่วงเวลาของกิจกรรม
        </h3>
        <div className="grid sm:grid-cols-2 gap-3">
          {(event.event_levels ?? []).map((l) => (
            <div key={l.id} className="bg-bg rounded-2xl border border-line p-4 space-y-3">
              <LevelBadge level={l.level} />
              {/* วันจัดจริง — เด่นที่สุด */}
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-cobalt/12 flex items-center justify-center shrink-0">
                  <Calendar className="w-4 h-4 text-cobalt" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-ink/65 mb-0.5">วันจัดกิจกรรม</p>
                  <p className="text-base font-bold text-ink">{fmtDate(l.event_date, { weekday: 'long' })}</p>
                  {(l.event_start_time || l.event_end_time) && (
                    <p className="text-xs font-medium text-ink/75 mt-0.5">
                      เวลา {l.event_start_time ? l.event_start_time.slice(0, 5) : ''}
                      {l.event_end_time ? ` – ${l.event_end_time.slice(0, 5)}` : ''} น.
                    </p>
                  )}
                </div>
              </div>
              {/* ช่วงรับสมัคร */}
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-white border border-line flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4 text-ink/65" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-ink/65 mb-0.5">ช่วงรับสมัคร</p>
                  <p className="text-sm font-semibold text-ink">{fmtDate(l.reg_open_at)}</p>
                  <p className="text-xs font-medium text-ink/75">ถึง {fmtDate(l.reg_close_at)}</p>
                </div>
              </div>
              {/* โควตา */}
              <div className="text-xs text-ink/70 border-t border-line pt-2.5">
                โควตาต่อแผนก:{' '}
                <span className="text-ink font-semibold">
                  {l.min_per_dept == null && l.max_per_dept == null
                    ? 'ไม่กำหนด'
                    : `${l.min_per_dept != null ? `ขั้นต่ำ ${l.min_per_dept}` : 'ไม่กำหนดขั้นต่ำ'} / ${l.max_per_dept != null ? `สูงสุด ${l.max_per_dept}` : 'ไม่จำกัด'}`}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* การ์ด: รายละเอียด */}
      {event.description && (
        <div className="bg-white rounded-2xl border border-line p-5">
          <h3 className="text-sm sm:text-base font-bold text-ink flex items-center gap-2 mb-3">
            <span className="w-1.5 h-5 rounded-full bg-indigo-500 shrink-0" aria-hidden />
            รายละเอียด
          </h3>
          <p className="text-sm text-ink/85 whitespace-pre-line leading-relaxed">{event.description}</p>
        </div>
      )}

      {/* การ์ด: ข้อมูลเพิ่มเติม */}
      {(event.location || event.contact_phone) && (
        <div className="bg-white rounded-2xl border border-line p-5">
          <h3 className="text-sm sm:text-base font-bold text-ink flex items-center gap-2 mb-3">
            <span className="w-1.5 h-5 rounded-full bg-fuchsia-500 shrink-0" aria-hidden />
            ข้อมูลเพิ่มเติม
          </h3>
          <div className="space-y-3 text-sm">
            {event.location && (
              <div className="flex items-start gap-3">
                <span className="w-8 h-8 rounded-xl bg-coral/10 border border-coral/20 flex items-center justify-center shrink-0 mt-0.5">
                  <MapPin className="w-4 h-4 text-coral" aria-hidden />
                </span>
                <div>
                  <p className="text-xs font-semibold text-ink/65">สถานที่จัด</p>
                  <p className="font-semibold text-ink">{event.location}</p>
                </div>
              </div>
            )}
            {event.contact_phone && (
              <div className="flex items-start gap-3">
                <span className="w-8 h-8 rounded-xl bg-cobalt/10 border border-cobalt/20 flex items-center justify-center shrink-0 mt-0.5">
                  <Phone className="w-4 h-4 text-cobalt" aria-hidden />
                </span>
                <div>
                  <p className="text-xs font-semibold text-ink/65">เบอร์ติดต่อ</p>
                  <a href={`tel:${event.contact_phone}`} className="font-semibold text-cobalt hover:underline">{event.contact_phone}</a>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Tab: ผู้เข้าร่วม ─────────────────────────────────────────────────────────
const PARTICIPANTS_PAGE_SIZE = 25;

function ParticipantsTab({ eventId, rosterQuery }) {
  const roster = rosterQuery.data ?? [];
  const [search, setSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState('all');
  const [page, setPage] = useState(1);

  const levels = useMemo(() => [...new Set(roster.map((r) => r.level).filter(Boolean))], [roster]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return roster.filter((r) => {
      if (levelFilter !== 'all' && r.level !== levelFilter) return false;
      if (q) {
        const hay = `${r.student_code ?? ''} ${fullName(r)} ${r.department_name ?? ''} ${r.class_room ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [roster, search, levelFilter]);

  useEffect(() => {
    setPage(1);
  }, [search, levelFilter, eventId]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PARTICIPANTS_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * PARTICIPANTS_PAGE_SIZE;
  const pageItems = filtered.slice(start, start + PARTICIPANTS_PAGE_SIZE);

  if (rosterQuery.isPending) return <LoadingState text="กำลังโหลดรายชื่อ..." />;
  if (rosterQuery.isError) return <ErrorState message={toThaiError(rosterQuery.error)} onRetry={() => rosterQuery.refetch()} />;
  if (roster.length === 0) {
    return <EmptyState icon={Users} title="ยังไม่มีผู้ลงชื่อ" hint="เป็นคนแรกที่ลงชื่อเป็นตัวแทนของกิจกรรมนี้" />;
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <p className="text-sm text-ink/60 font-medium tabular-nums">
          ทั้งหมด {roster.length.toLocaleString()} คน
          {filtered.length !== roster.length ? ` (ตรงเงื่อนไข ${filtered.length.toLocaleString()} คน)` : ''}
        </p>
        <Link to={`/roster?event=${eventId}`} className="text-sm text-cobalt font-semibold hover:underline">
          ดูตารางเต็ม / ส่งออก CSV · PDF
        </Link>
      </div>

      {/* ค้นหา & กรองระดับ (ช่วยให้หาชื่อเจอไวแม้มีผู้เข้าร่วม 500–2,500 คน) */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink/40" aria-hidden />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ค้นหาชื่อ / รหัสนักศึกษา / แผนก..."
            aria-label="ค้นหาผู้เข้าร่วม"
            className="pl-9 min-h-10 text-sm"
          />
        </div>
        {levels.length > 1 && (
          <div className="flex gap-1 bg-white border border-line rounded-xl p-1 w-fit shrink-0" role="group" aria-label="กรองตามระดับ">
            {['all', ...levels].map((lv) => (
              <button
                key={lv}
                type="button"
                onClick={() => setLevelFilter(lv)}
                className={`px-3 min-h-8 rounded-lg text-xs font-semibold transition-all ${
                  levelFilter === lv
                    ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-2xs'
                    : 'text-ink/60 hover:text-cobalt hover:bg-cobalt/8'
                }`}
              >
                {lv === 'all' ? 'ทั้งหมด' : lv}
              </button>
            ))}
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-line">
          <EmptyState icon={Users} title="ไม่พบผู้เข้าร่วมที่ค้นหา" hint="ลองเปลี่ยนคำค้นหาหรือตัวกรองระดับ" />
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-line overflow-hidden">
          <ul className="divide-y divide-line">
            {pageItems.map((r, i) => (
              <li key={r.id} className="flex items-center gap-3 px-4 py-3">
                <span className="text-xs text-ink/40 font-medium w-7 text-right shrink-0 tabular-nums">
                  {start + i + 1}
                </span>
                <Avatar url={r.avatar_url} name={fullName(r)} size="w-9 h-9 text-xs" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="font-medium truncate text-sm">{fullName(r)}</p>
                    {r.team_id && (
                      <span className="text-[10px] font-semibold bg-indigo-50 text-indigo-600 border border-indigo-200/70 rounded-full px-2 py-0.5 shrink-0">
                        {r.registered_by === r.user_id ? 'หัวหน้าทีม' : 'สมาชิกทีม'}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-ink/50 truncate">{r.student_code} · {r.department_name} · ห้อง {r.class_room}</p>
                </div>
                <LevelBadge level={r.level} />
              </li>
            ))}
          </ul>

          <Pagination
            page={safePage}
            totalPages={totalPages}
            totalItems={filtered.length}
            pageSize={PARTICIPANTS_PAGE_SIZE}
            unit="คน"
            onPageChange={setPage}
            className="px-4 py-3 border-t border-line bg-bg/30"
          />
        </div>
      )}
    </div>
  );
}

const MAX_RESULT_LINKS = 3;

// แปลงค่า result_image_url (รองรับทั้งลิงก์เดี่ยวเดิมและ JSON อาร์เรย์สูงสุด 3 ลิงก์)
function parseResultLinks(raw) {
  if (!raw || typeof raw !== 'string') return [];
  const trimmed = raw.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed
          .slice(0, MAX_RESULT_LINKS)
          .map((item) => (typeof item === 'string'
            ? { url: item.trim(), label: '' }
            : { url: String(item?.url ?? '').trim(), label: String(item?.label ?? '').trim() }))
          .filter((item) => item.url);
      }
    } catch {
      // fallback ด้านล่างหากไม่ใช่ JSON ที่ถูกต้อง
    }
  }
  return [{ url: trimmed, label: '' }];
}

function serializeResultLinks(links) {
  const cleaned = links
    .map((l) => ({ url: String(l?.url ?? '').trim(), label: String(l?.label ?? '').trim() }))
    .filter((l) => l.url)
    .slice(0, MAX_RESULT_LINKS);
  if (cleaned.length === 0) return '';
  if (cleaned.length === 1 && !cleaned[0].label) return cleaned[0].url;
  return JSON.stringify(cleaned);
}

function toEditableLinks(raw) {
  const parsed = parseResultLinks(raw);
  return parsed.length > 0 ? parsed : [{ url: '', label: '' }];
}

// ── Tab: ผลลัพธ์ ─────────────────────────────────────────────────────────────
function ResultsTab({ eventId, rosterQuery, canEdit }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const eventQuery = useEvent(eventId);
  const event = eventQuery.data;
  const [editing, setEditing] = useState(false);
  const [resultText, setResultText] = useState('');
  const [resultLinks, setResultLinks] = useState([{ url: '', label: '' }]);
  const [saving, setSaving] = useState(false);
  const [togglingVisible, setTogglingVisible] = useState(false);

  // sync local form state เมื่อ event โหลดหรืออัปเดต
  useEffect(() => {
    if (event && !editing) {
      setResultText(event.result_text ?? '');
      setResultLinks(toEditableLinks(event.result_image_url));
    }
  }, [event, editing]);

  const roster = rosterQuery.data ?? [];

  // สรุปจำนวนผู้เข้าร่วมแยกแผนก (ต้องเรียก useMemo ก่อน early return เสมอตามกฎ React Hooks)
  const deptSummary = useMemo(() => {
    const map = {};
    roster.forEach((r) => {
      const key = r.department_name || 'ไม่ระบุแผนก';
      if (!map[key]) map[key] = { dept: key, total: 0, levels: {} };
      map[key].total += 1;
      map[key].levels[r.level] = (map[key].levels[r.level] || 0) + 1;
    });
    return Object.values(map).sort((a, b) => b.total - a.total);
  }, [roster]);

  const savedLinks = useMemo(
    () => parseResultLinks(event?.result_image_url).filter((l) => isSafeHttpUrl(l.url)),
    [event?.result_image_url],
  );

  if (!event) return <LoadingState />;

  const eventLevels = event.event_levels ?? [];

  const updateLinkRow = (idx, patch) => {
    setResultLinks((prev) => prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  };

  const addLinkRow = () => {
    setResultLinks((prev) => (prev.length >= MAX_RESULT_LINKS ? prev : [...prev, { url: '', label: '' }]));
  };

  const removeLinkRow = (idx) => {
    setResultLinks((prev) => {
      if (prev.length <= 1) return [{ url: '', label: '' }];
      return prev.filter((_, i) => i !== idx);
    });
  };

  const save = async () => {
    if (!event) return;
    for (let i = 0; i < resultLinks.length; i += 1) {
      const u = resultLinks[i].url.trim();
      if (u && !isSafeHttpUrl(u)) {
        toast(`ลิงก์รูปภาพที่ ${i + 1} ต้องขึ้นต้นด้วย http:// หรือ https://`, 'error');
        return;
      }
    }
    const serialized = serializeResultLinks(resultLinks);
    const id = event.id;
    setSaving(true);
    try {
      await updateEvent(id, { result_text: resultText, result_image_url: serialized });
      queryClient.invalidateQueries({ queryKey: ['event', id] });
      queryClient.invalidateQueries({ queryKey: ['events'] });
      toast('บันทึกผลลัพธ์แล้ว');
      setEditing(false);
    } catch (err) {
      toast(toThaiError(err, 'บันทึกไม่สำเร็จ'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* การ์ด: สรุปจำนวนผู้เข้าร่วม */}
      <div className="bg-white rounded-2xl border border-line p-5">
        <h3 className="text-sm sm:text-base font-bold text-ink mb-3 flex items-center gap-2">
          <Users className="w-4 h-4 text-cobalt" /> สรุปผู้เข้าร่วม ({roster.length} คน)
        </h3>
        {rosterQuery.isPending ? <LoadingState text="กำลังโหลด..." /> : roster.length === 0 ? (
          <p className="text-sm text-ink/50">ยังไม่มีผู้ลงชื่อเข้าร่วม</p>
        ) : (
          <div className="space-y-2">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-3">
              {eventLevels.map((l) => {
                const count = roster.filter((r) => r.level === l.level).length;
                return (
                  <div key={l.id} className="bg-cobalt/5 border border-cobalt/20 rounded-xl px-4 py-3 text-center">
                    <p className="text-xl font-bold text-cobalt">{count}</p>
                    <p className="text-xs text-ink/60">{l.level}</p>
                  </div>
                );
              })}
              <div className="bg-bg border border-line rounded-xl px-4 py-3 text-center">
                <p className="text-xl font-bold text-ink">{roster.length}</p>
                <p className="text-xs text-ink/60">รวมทั้งหมด</p>
              </div>
            </div>
            <div className="rounded-2xl border border-line overflow-x-auto">
              <table className="w-full text-sm min-w-[360px]">
                <thead className="bg-bg border-b border-line">
                  <tr>
                    <th className="text-left px-4 py-2.5 font-bold text-ink/80">แผนกวิชา</th>
                    {eventLevels.map((l) => (
                      <th key={l.id} className="text-center px-3 py-2.5 font-bold text-ink/80">{l.level}</th>
                    ))}
                    <th className="text-center px-3 py-2.5 font-bold text-ink/80">รวม</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {deptSummary.map((d) => (
                    <tr key={d.dept}>
                      <td className="px-4 py-2.5">{d.dept}</td>
                      {eventLevels.map((l) => (
                        <td key={l.id} className="text-center px-3 py-2.5">{d.levels[l.level] || 0}</td>
                      ))}
                      <td className="text-center px-3 py-2.5 font-semibold">{d.total}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* การ์ด: ผลลัพธ์กิจกรรม */}
      <div className="bg-white rounded-2xl border border-line p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm sm:text-base font-bold text-ink flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-500" /> ผลลัพธ์กิจกรรม
          </h3>
          {canEdit && !editing && (
            <button onClick={() => setEditing(true)} className="text-xs text-cobalt hover:underline flex items-center gap-1">
              <Pencil className="w-3.5 h-3.5" /> แก้ไข
            </button>
          )}
        </div>

        {/* toggle ปิด/เปิด */}
        {canEdit && (
          <div className="flex items-center gap-3 bg-bg rounded-xl px-4 py-3 mb-3">
            <button
              type="button"
              role="switch"
              aria-checked={event.result_visible}
              disabled={togglingVisible}
              onClick={async () => {
                setTogglingVisible(true);
                try {
                  await updateEvent(event.id, { result_visible: !event.result_visible });
                  queryClient.invalidateQueries({ queryKey: ['event', event.id] });
                  queryClient.invalidateQueries({ queryKey: ['events'] });
                  toast(event.result_visible ? 'ซ่อนผลลัพธ์จากนักศึกษาแล้ว' : 'เปิดให้นักศึกษาเห็นผลลัพธ์แล้ว');
                } catch (err) {
                  toast(toThaiError(err, 'บันทึกไม่สำเร็จ'), 'error');
                } finally {
                  setTogglingVisible(false);
                }
              }}
              className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${event.result_visible ? 'bg-cobalt' : 'bg-line'}`}
            >
              <span className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white shadow transition-transform ${event.result_visible ? 'translate-x-5' : 'translate-x-0'}`} />
            </button>
            <div>
              <p className="text-sm font-medium">{event.result_visible ? 'เปิดให้นักศึกษาเห็นผลลัพธ์' : 'ซ่อนผลลัพธ์จากนักศึกษา'}</p>
              <p className="text-xs text-ink/50">{event.result_visible ? 'นักศึกษาสามารถดูผลลัพธ์กิจกรรมได้' : 'เฉพาะผู้ดูแลระบบและผู้จัดกิจกรรมเท่านั้นที่เห็น'}</p>
            </div>
          </div>
        )}

        {editing ? (
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium mb-1.5">ผลลัพธ์กิจกรรม / รายละเอียด</label>
              <textarea
                className="w-full min-h-32 px-3 py-2.5 rounded-xl border border-line bg-white text-sm resize-y focus:outline-none focus:ring-2 focus:ring-cobalt/30"
                placeholder="เช่น รางวัลชนะเลิศ: นายสมชาย..., รองชนะเลิศอันดับ 1: ..."
                value={resultText}
                onChange={(e) => setResultText(e.target.value)}
              />
            </div>
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-sm font-medium flex items-center gap-1.5">
                  <Image className="w-3.5 h-3.5 text-cobalt" aria-hidden />
                  <span>ลิงก์รูปภาพ / อัลบั้ม (สูงสุด {MAX_RESULT_LINKS} ลิงก์)</span>
                </label>
                <span className="text-xs text-ink/50 tabular-nums">
                  {resultLinks.length}/{MAX_RESULT_LINKS}
                </span>
              </div>

              <div className="space-y-2.5">
                {resultLinks.map((item, idx) => (
                  <div key={idx} className="rounded-xl border border-line/85 bg-surface/65 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink/75">
                        <span className="w-5 h-5 rounded-full bg-cobalt/12 text-cobalt inline-flex items-center justify-center text-[11px] font-bold">
                          {idx + 1}
                        </span>
                        ลิงก์ที่ {idx + 1}
                      </span>
                      {(resultLinks.length > 1 || item.url || item.label) && (
                        <button
                          type="button"
                          onClick={() => removeLinkRow(idx)}
                          disabled={saving}
                          aria-label={`ลบลิงก์ที่ ${idx + 1}`}
                          className="p-1 rounded-lg text-ink/45 hover:text-coral hover:bg-coral/10 transition-colors"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    <input
                      type="url"
                      className="w-full px-3 py-2 rounded-xl border border-line bg-white text-sm focus:outline-none focus:ring-2 focus:ring-cobalt/30"
                      placeholder="https://..."
                      aria-label={`URL รูปภาพที่ ${idx + 1}`}
                      value={item.url}
                      disabled={saving}
                      onChange={(e) => updateLinkRow(idx, { url: e.target.value })}
                    />
                    <input
                      type="text"
                      maxLength={80}
                      className="w-full px-3 py-2 rounded-xl border border-line bg-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-cobalt/30"
                      placeholder={`ชื่อลิงก์ (ไม่บังคับ) เช่น อัลบั้มภาพชุดที่ ${idx + 1}`}
                      aria-label={`ชื่อลิงก์ที่ ${idx + 1}`}
                      value={item.label}
                      disabled={saving}
                      onChange={(e) => updateLinkRow(idx, { label: e.target.value })}
                    />
                  </div>
                ))}
              </div>

              {resultLinks.length < MAX_RESULT_LINKS && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={addLinkRow}
                  disabled={saving}
                >
                  <Plus className="w-3.5 h-3.5" /> เพิ่มลิงก์รูปภาพ ({resultLinks.length}/{MAX_RESULT_LINKS})
                </Button>
              )}
            </div>
            <div className="flex gap-2 justify-end">
              <Button
                variant="secondary"
                onClick={() => {
                  setEditing(false);
                  setResultText(event.result_text ?? '');
                  setResultLinks(toEditableLinks(event.result_image_url));
                }}
                disabled={saving}
              >
                ยกเลิก
              </Button>
              <Button onClick={save} loading={saving}>
                <Save className="w-4 h-4" /> บันทึก
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {/* แสดงผลเฉพาะเมื่อ visible หรือ canEdit */}
            {(!canEdit && !event.result_visible) ? (
              <p className="text-sm text-ink/40 italic">ยังไม่มีการประกาศผลลัพธ์กิจกรรม</p>
            ) : (
              <>
                {event.result_text ? (
                  <div className="bg-bg rounded-2xl border border-line p-4">
                    <p className="text-sm text-ink/80 whitespace-pre-line leading-relaxed">{event.result_text}</p>
                  </div>
                ) : savedLinks.length === 0 ? (
                  <p className="text-sm text-ink/40 italic">
                    {canEdit ? 'ยังไม่มีผลลัพธ์กิจกรรม กดแก้ไขเพื่อเพิ่ม' : 'ยังไม่มีผลลัพธ์กิจกรรม'}
                  </p>
                ) : null}
                {savedLinks.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {savedLinks.map((link, idx) => (
                      <a
                        key={`${link.url}-${idx}`}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 text-sm font-medium text-cobalt hover:bg-cobalt/10 hover:underline bg-cobalt/5 border border-cobalt/20 rounded-xl px-4 py-2.5 transition-colors"
                      >
                        <Image className="w-4 h-4 shrink-0" aria-hidden />
                        <span>
                          {link.label || (savedLinks.length === 1 ? 'ดูรูปภาพ / อัลบั้มกิจกรรม' : `ดูรูปภาพ / อัลบั้มกิจกรรม ${idx + 1}`)}
                        </span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden />
                      </a>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function EventDetailPage() {
  const { eventId } = useParams();
  const { user, profile } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const eventQuery = useEvent(eventId, { refetchInterval: 20_000 });
  const fieldsQuery = useFormFields(eventId);
  const regsQuery = useMyRegistrations(true);
  const countsQuery = useDeptCounts();
  const rosterQuery = useRoster(eventId, { refetchInterval: 15_000 });
  const isAdmin = profile?.role === 'admin';
  const isOrganizer = profile?.role === 'organizer';
  const organizerLevelsQuery = useOrganizerLevels(isOrganizer ? user?.id : null);

  const [activeTab, setActiveTab] = useState('info');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [answers, setAnswers] = useState({});
  const [formErrors, setFormErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formUploading, setFormUploading] = useState(false);
  const [cancelling, setCancelling] = useState(null);
  const [cancelLoading, setCancelLoading] = useState(false);
  const [adminLevelId, setAdminLevelId] = useState('');
  const [selectedMembers, setSelectedMembers] = useState([]);
  const [initialMemberIds, setInitialMemberIds] = useState([]);
  const [editingLeader, setEditingLeader] = useState(null);

  const event = eventQuery.data;
  const eventLevels = event?.event_levels ?? [];
  const assignedLevelIds = useMemo(() => new Set(organizerLevelsQuery.data ?? []), [organizerLevelsQuery.data]);
  const ownsOrAssigned = Boolean(
    event && (event.created_by === user?.id || eventLevels.some((l) => assignedLevelIds.has(l.id))),
  );
  const canEdit = isAdmin || (isOrganizer && ownsOrAssigned);
  const isApproved = event?.approval_status === 'approved';
  const myLevel = eventLevels.find((l) => l.level === profile?.level);
  const effectiveLevel = isAdmin
    ? (eventLevels.find((l) => l.id === adminLevelId) ?? myLevel ?? eventLevels[0])
    : myLevel;
  const countRow = countsQuery.data?.find((c) => c.event_level_id === effectiveLevel?.id);
  const status = registrationStatus(effectiveLevel, countRow);
  const levelRunStatus = eventRunStatus(effectiveLevel ? [effectiveLevel] : eventLevels);
  const inRegWindow = Boolean(
    effectiveLevel
    && Date.now() >= new Date(effectiveLevel.reg_open_at).getTime()
    && Date.now() <= new Date(effectiveLevel.reg_close_at).getTime(),
  );
  // บังคับลงชื่อได้เฉพาะเมื่ออนุมัติแล้ว กิจกรรมยังไม่สิ้นสุด และอยู่ในช่วงเปิดรับสมัครจริงเท่านั้น
  const canSubmit = Boolean(effectiveLevel) && isApproved && levelRunStatus !== 'completed' && status === 'open';
  // แก้ไข/เพิ่มเพื่อน: นักศึกษาทำได้เฉพาะในช่วงรับสมัครและกิจกรรมยังไม่สิ้นสุด, ผู้ดูแลทำได้ยกเว้นช่วงยังไม่เปิดรับสมัคร
  const canEditReg = Boolean(effectiveLevel) && ((inRegWindow && levelRunStatus !== 'completed') || (isAdmin && status !== 'not-open'));
  // ยกเลิก: นักศึกษาทำได้ในช่วงรับสมัครและกิจกรรมยังไม่สิ้นสุด, ผู้ดูแลยกเลิกรายการที่ลงชื่อไปแล้วได้ตลอด
  const canCancelReg = Boolean(effectiveLevel) && ((inRegWindow && levelRunStatus !== 'completed') || isAdmin);

  const myRegs = useMemo(
    () => (regsQuery.data ?? []).filter((r) => (
      effectiveLevel
        ? r.event_level_id === effectiveLevel.id
        : eventLevels.some((l) => l.id === r.event_level_id)
    )),
    [regsQuery.data, effectiveLevel, eventLevels],
  );
  const modalLevel = editing
    ? (eventLevels.find((l) => l.id === editing.event_level_id) ?? effectiveLevel)
    : effectiveLevel;
  const fields = useMemo(
    () => fieldsForLevel(fieldsQuery.data, effectiveLevel?.level ?? profile?.level),
    [fieldsQuery.data, effectiveLevel, profile],
  );
  const modalFields = useMemo(
    () => fieldsForLevel(fieldsQuery.data, modalLevel?.level ?? profile?.level),
    [fieldsQuery.data, modalLevel, profile],
  );

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['my-registrations'] });
    queryClient.invalidateQueries({ queryKey: ['dept-counts'] });
    queryClient.invalidateQueries({ queryKey: ['event-counts', eventId] });
    queryClient.invalidateQueries({ queryKey: ['all-counts'] });
    queryClient.invalidateQueries({ queryKey: ['roster', eventId] });
  };

  if (eventQuery.isPending) return <LoadingState />;
  if (eventQuery.isError) return <ErrorState message={toThaiError(eventQuery.error)} onRetry={() => eventQuery.refetch()} />;

  const openCreate = () => {
    setAnswers({});
    setFormErrors({});
    setFormError('');
    setSelectedMembers([]);
    setInitialMemberIds([]);
    setEditingLeader(profile);
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (reg) => {
    setAnswers({ ...reg.answers });
    setFormErrors({});
    setFormError('');
    if (event?.registration_type === 'booth' && reg.team_id) {
      const teamRoster = (rosterQuery.data ?? []).filter((r) => r.team_id === reg.team_id);
      const leaderId = reg.registered_by || reg.user_id;
      const leaderRow = teamRoster.find((r) => r.user_id === leaderId);
      setEditingLeader(leaderRow ? { ...leaderRow, id: leaderRow.user_id } : profile);
      const existingMembers = teamRoster
        .filter((r) => r.user_id && r.user_id !== leaderId)
        .map((r) => ({ ...r, id: r.user_id }));
      setSelectedMembers(existingMembers);
      setInitialMemberIds(existingMembers.map((m) => m.id));
    } else {
      setEditingLeader(profile);
      setSelectedMembers([]);
      setInitialMemberIds([]);
    }
    setEditing(reg);
    setFormOpen(true);
  };

  const submitForm = async () => {
    if (!editing) {
      if (!isApproved) {
        setFormError('กิจกรรมนี้ยังไม่ได้รับอนุมัติ');
        return;
      }
      if (eventRunStatus(effectiveLevel ? [effectiveLevel] : eventLevels) === 'completed') {
        setFormError('กิจกรรมสิ้นสุดแล้ว ไม่สามารถลงชื่อได้');
        return;
      }
      const liveStatus = registrationStatus(effectiveLevel, countRow);
      if (liveStatus !== 'open') {
        setFormError(STATUS_REASONS[liveStatus] || 'ขณะนี้ไม่อยู่ในช่วงเปิดรับสมัคร');
        return;
      }
    }
    const errs = validateAnswers(modalFields, answers);
    setFormErrors(errs);
    if (Object.keys(errs).length > 0) return;
    setSubmitting(true);
    setFormError('');
    try {
      if (editing) {
        if (isBooth) {
          try {
            await updateTeamRegistration(editing.id, answers, selectedMembers.map((m) => m.id));
          } catch (rpcErr) {
            const isMissingRpc = rpcErr?.code === 'PGRST202' || rpcErr?.code === '42883';
            if (isMissingRpc && selectedMembers.length === 0) {
              await updateAnswers(editing.id, answers);
            } else {
              throw rpcErr;
            }
          }
          toast('บันทึกข้อมูลทีมแล้ว');
          // แจ้งอีเมลเฉพาะเพื่อนที่เพิ่งถูกเพิ่มเข้าทีมใหม่ (ผ่าน RPC ฝั่งเซิร์ฟเวอร์)
          const newlyAddedIds = selectedMembers
            .map((m) => m.id)
            .filter((id) => !initialMemberIds.includes(id));
          if (newlyAddedIds.length > 0 && modalLevel) {
            notifyTeamMembersAdded({
              eventLevelId: modalLevel.id,
              memberIds: newlyAddedIds,
            }).catch((e) => console.warn('notifyTeamMembersAdded failed:', e));
          }
        } else {
          await updateAnswers(editing.id, answers);
          toast('แก้ไขคำตอบแล้ว');
        }
      } else {
        if (isBooth) {
          try {
            await registerTeam(effectiveLevel.id, answers, selectedMembers.map((m) => m.id));
          } catch (rpcErr) {
            const isMissingRpc = rpcErr?.code === 'PGRST202' || rpcErr?.code === '42883';
            if (isMissingRpc && selectedMembers.length === 0) {
              await register(effectiveLevel.id, user.id, answers);
            } else {
              throw rpcErr;
            }
          }
          const totalCount = 1 + selectedMembers.length;
          toast(totalCount > 1 ? `ลงชื่อแบบทีมสำเร็จ (${totalCount} คน)` : 'ลงชื่อเป็นตัวแทนสำเร็จ');
          if (selectedMembers.length > 0) {
            notifyTeamMembersAdded({
              eventLevelId: effectiveLevel.id,
              memberIds: selectedMembers.map((m) => m.id),
            }).catch((e) => console.warn('notifyTeamMembersAdded failed:', e));
          }
        } else {
          await register(effectiveLevel.id, user.id, answers);
          toast('ลงชื่อเป็นตัวแทนสำเร็จ');
        }
        // ส่งอีเมลยืนยันการลงชื่อ
        if (profile?.email) {
          emailRegistered({
            email: profile.email,
            name: `${profile.title ?? ''}${profile.first_name ?? ''} ${profile.last_name ?? ''}`.trim(),
            eventTitle: event.title,
            eventDate: fmtDate(effectiveLevel.event_date),
            level: effectiveLevel.level,
          }).catch((e) => console.warn('emailRegistered failed:', e));
        }
      }
      invalidate();
      setFormOpen(false);
    } catch (err) {
      setFormError(toThaiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const confirmCancel = async () => {
    setCancelLoading(true);
    try {
      if (cancelling?.cancelWholeTeam && cancelling?.reg?.team_id) {
        await cancelTeamRegistration(cancelling.reg.team_id);
        toast('ยกเลิกการลงชื่อทั้งทีมแล้ว');
      } else {
        await cancelRegistration(cancelling?.reg?.id ?? cancelling?.id);
        toast('ยกเลิกรายการลงชื่อแล้ว');
      }
      invalidate();
      setCancelling(null);
    } catch (err) {
      toast(toThaiError(err), 'error');
    } finally {
      setCancelLoading(false);
    }
  };

  const typeLabel = REGISTRATION_TYPES.find((t) => t.value === event.registration_type)?.label;
  const isBooth = event.registration_type === 'booth';
  const individualReg = !isBooth ? myRegs[0] : null;

  // หาวันเริ่ม-สิ้นสุดจาก event_levels
  const eventDates = eventLevels.map((l) => l.event_date).filter(Boolean).sort();
  const firstDate = eventDates[0];
  const lastDate = eventDates[eventDates.length - 1];
  const dateRange = firstDate
    ? firstDate === lastDate
      ? fmtDate(firstDate)
      : `${fmtDate(firstDate)} – ${fmtDate(lastDate)}`
    : null;

  // จำนวนผู้ลงชื่อ
  const rosterCount = rosterQuery.data?.length ?? 0;
  const runStatus = eventRunStatus(eventLevels);
  const runMeta = runStatus ? RUN_STATUS_META[runStatus] : null;

  return (
    <div className="max-w-6xl mx-auto space-y-0">
      {/* ── Hero Section ──────────────────────────────────────────────── */}
      <div className="relative rounded-2xl overflow-hidden mb-6">
        <div className="h-56 sm:h-72 relative">
          {isSafeHttpUrl(event.poster_url) ? (
            <img
              src={event.poster_url}
              alt=""
              decoding="async"
              className="absolute inset-0 w-full h-full object-cover object-center"
            />
          ) : (
            <>
              <div className="absolute inset-0 bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-700" />
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  backgroundImage: 'radial-gradient(280px circle at 90% 10%, rgba(56, 189, 248, 0.28), transparent 68%)',
                }}
                aria-hidden
              />
              <div
                className="absolute inset-0 opacity-15"
                style={{
                  backgroundImage: `radial-gradient(circle at 20% 50%, white 1px, transparent 1px),
                    radial-gradient(circle at 80% 20%, white 1px, transparent 1px)`,
                  backgroundSize: '48px 48px',
                }}
              />
            </>
          )}

          {/* Back button */}
          <Link
            to="/events"
            className="absolute top-4 left-4 inline-flex items-center gap-1 bg-black/40 hover:bg-black/55 text-white rounded-full px-3 py-1.5 text-sm font-medium transition-all"
          >
            <ChevronLeft className="w-4 h-4" />
            กลับ
          </Link>

          {/* Content overlay at bottom */}
          <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6 bg-gradient-to-t from-black/60 to-transparent">
            <h1 className="text-xl sm:text-2xl font-bold text-white leading-snug mb-2">{event.title}</h1>
            {dateRange && (
              <p className="text-white/80 text-sm mb-2 flex items-center gap-1.5">
                <Calendar className="w-4 h-4" />
                {dateRange}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              {event.event_categories?.name && (
                <span className="text-xs font-medium bg-white/22 border border-white/25 text-white rounded-full px-2.5 py-0.5">
                  {event.event_categories.name}
                </span>
              )}
              <span className="text-xs text-white/70">ปีการศึกษา {event.academic_year}</span>
              <span className="text-xs font-medium bg-white/22 border border-white/25 text-white rounded-full px-2.5 py-0.5">
                {typeLabel}
              </span>
              {runMeta && (
                <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                  runStatus === 'ongoing'
                    ? 'bg-sky-950/60 text-sky-100 border-sky-300/45'
                    : 'bg-slate-900/65 text-slate-100 border-slate-300/40'
                }`}>
                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${runMeta.dot}`} />
                  {runMeta.label}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ── Stats row ─────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        <div className="bg-white rounded-2xl border border-line/85 px-4 py-3.5 text-center shadow-2xs card-hover">
          <p className="text-2xl font-bold text-cobalt">{rosterCount}</p>
          <p className="text-xs font-semibold text-ink/70 mt-0.5">ผู้ลงชื่อทั้งหมด</p>
        </div>
        <div className="bg-white rounded-2xl border border-line/85 px-4 py-3.5 text-center shadow-2xs card-hover">
          <p className="text-2xl font-bold text-indigo-600">{event.event_levels?.length ?? 0}</p>
          <p className="text-xs font-semibold text-ink/70 mt-0.5">ระดับที่เข้าร่วม</p>
        </div>
        {(event.event_levels ?? []).map((l) => {
          const cRow = countsQuery.data?.find((c) => c.event_level_id === l.id);
          const filled = cRow?.registered ?? 0;
          const max = l.max_per_dept;
          return (
            <div key={l.id} className="bg-white rounded-2xl border border-line/85 px-4 py-3.5 text-center shadow-2xs card-hover">
              <p className="text-2xl font-bold text-ink">{filled}{max ? `/${max}` : ''}</p>
              <p className="text-xs font-semibold text-ink/70 mt-0.5">โควตาแผนก {l.level}</p>
            </div>
          );
        })}
      </div>

      {/* ── Main layout: content + sidebar ───────────────────────────── */}
      <div className="grid lg:grid-cols-[1fr_320px] gap-6 items-start">

        {/* ── Left: Tabs + content ──────────────────────────────── */}
        <div className="bg-white rounded-2xl border border-line/85 overflow-hidden shadow-xs">
          <TabBar active={activeTab} onChange={setActiveTab} />
          <div key={activeTab} className="p-5 animate-fade-in">
            {activeTab === 'info' && <InfoTab event={event} />}
            {activeTab === 'participants' && <ParticipantsTab eventId={eventId} rosterQuery={rosterQuery} />}
            {activeTab === 'results' && (
              <ResultsTab
                eventId={eventId}
                rosterQuery={rosterQuery}
                canEdit={canEdit}
              />
            )}
          </div>
        </div>

        {/* ── Right: Registration card ──────────────────────────── */}
        <div className="space-y-4">
          <RegistrationCard
            event={event}
            effectiveLevel={effectiveLevel}
            status={status}
            runStatus={levelRunStatus}
            canSubmit={canSubmit}
            canEditReg={canEditReg}
            canCancelReg={canCancelReg}
            isAdmin={isAdmin}
            profile={profile}
            currentUserId={user?.id}
            myRegs={myRegs}
            roster={rosterQuery.data ?? []}
            rosterReady={rosterQuery.isSuccess}
            fields={fields}
            onOpenCreate={openCreate}
            onOpenEdit={openEdit}
            onCancelRequest={setCancelling}
            adminLevelId={adminLevelId}
            setAdminLevelId={setAdminLevelId}
          />

          {/* ช่วงรับสมัคร (ต่อระดับ) */}
          {(event.event_levels?.length ?? 0) > 0 && (
            <div className="bg-white rounded-2xl border border-line p-4 space-y-3">
              <h3 className="text-sm sm:text-base font-bold text-ink">ช่วงเปิดรับสมัคร</h3>
              {(event.event_levels ?? []).map((l) => (
                <div key={l.id} className="space-y-1">
                  <LevelBadge level={l.level} />
                  <p className="text-xs sm:text-sm font-medium text-ink/75">
                    {fmtDate(l.reg_open_at)} – {fmtDate(l.reg_close_at)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Modals ───────────────────────────────────────────────────── */}
      <Modal
        open={formOpen}
        onClose={() => !submitting && setFormOpen(false)}
        title={editing ? (isBooth ? 'แก้ไขข้อมูลและสมาชิกทีม' : 'แก้ไขคำตอบ') : 'ลงชื่อ'}
      >
        {fieldsQuery.isPending ? <LoadingState text="กำลังโหลดฟอร์ม..." /> : fieldsQuery.isError ? (
          <ErrorState message={toThaiError(fieldsQuery.error, 'โหลดฟอร์มลงชื่อไม่สำเร็จ')} onRetry={() => fieldsQuery.refetch()} />
        ) : (
          <div className="space-y-4">
            {modalFields.length === 0 && !isBooth && (
              <p className="text-sm text-ink/50">กิจกรรมนี้ไม่มีช่องกรอกเพิ่มเติม กดยืนยันเพื่อลงชื่อได้เลย</p>
            )}
            <DynamicForm
              fields={modalFields}
              value={answers}
              onChange={setAnswers}
              errors={formErrors}
              disabled={submitting}
              userId={user?.id}
              onUploadingChange={setFormUploading}
            />
            {isBooth && modalLevel && (
              <TeamMemberPicker
                eventLevelId={modalLevel.id}
                targetLevel={modalLevel.level}
                isAdmin={isAdmin}
                leader={editingLeader ?? profile}
                selectedMembers={selectedMembers}
                initialMemberIds={initialMemberIds}
                onChange={setSelectedMembers}
                disabled={submitting}
              />
            )}
            {formError && (
              <p role="alert" className="text-sm text-coral bg-coral/10 rounded-xl px-3 py-2">{formError}</p>
            )}
            <div className="flex gap-2 justify-end">
              <Button variant="secondary" onClick={() => setFormOpen(false)} disabled={submitting || formUploading}>ยกเลิก</Button>
              <Button onClick={submitForm} loading={submitting} disabled={formUploading}>
                {formUploading
                  ? 'กำลังอัปโหลดรูป...'
                  : editing
                    ? 'บันทึกการแก้ไข'
                    : (isBooth && selectedMembers.length > 0 ? `ยืนยันลงชื่อ (${1 + selectedMembers.length} คน)` : 'ยืนยันลงชื่อ')}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(cancelling)}
        title={cancelling?.cancelWholeTeam ? 'ยกเลิกการลงชื่อทั้งทีม' : 'ยกเลิกการลงชื่อ'}
        message={
          cancelling?.cancelWholeTeam
            ? `ต้องการยกเลิกการลงชื่อของทีมนี้ทั้ง ${cancelling.memberCount} คนใช่หรือไม่? ทุกคนในทีมจะถูกนำออกจากรายชื่อตัวแทน`
            : 'ต้องการยกเลิกรายการลงชื่อนี้ใช่หรือไม่? รายการนี้จะถูกนำออกจากรายชื่อตัวแทน'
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
