import { useEffect, useState } from 'react';
import { Search, UserPlus, X, Users, Check, AlertCircle } from 'lucide-react';
import { searchMembers } from '../api/registrations.js';
import { fullName } from '../lib/format.js';
import { toThaiError } from '../lib/errors.js';
import Avatar from './Avatar.jsx';
import { LevelBadge } from './Badges.jsx';

export default function TeamMemberPicker({
  eventLevelId,
  targetLevel,
  isAdmin = false,
  leader,
  selectedMembers = [],
  initialMemberIds = [],
  onChange,
  disabled = false,
}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!eventLevelId) return;
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const rows = await searchMembers(query, eventLevelId);
        if (active) setResults(rows);
      } catch (err) {
        if (active) {
          const msg = err?.code === 'PGRST202' || err?.code === '42883'
            ? 'ระบบค้นหาเพื่อนยังไม่ได้เปิดใช้งานในฐานข้อมูล (ต้องรัน SQL migration ก่อน)'
            : toThaiError(err, 'ค้นหาสมาชิกไม่สำเร็จ');
          setError(msg);
        }
      } finally {
        if (active) setLoading(false);
      }
    }, 220);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, eventLevelId]);

  const selectedIds = new Set(selectedMembers.map((m) => m.id));
  const initialIdSet = new Set(initialMemberIds);
  const leaderId = leader?.id;

  const addMember = (member) => {
    if (disabled || selectedIds.has(member.id) || member.id === leaderId) return;
    onChange([...selectedMembers, member]);
  };

  const removeMember = (memberId) => {
    if (disabled) return;
    onChange(selectedMembers.filter((m) => m.id !== memberId));
  };

  return (
    <div className="space-y-3 pt-2 border-t border-line">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-cobalt/10 text-cobalt flex items-center justify-center shrink-0">
            <Users className="w-4 h-4" />
          </span>
          <div>
            <p className="text-sm font-semibold text-ink">สมาชิกในทีม ({1 + selectedMembers.length} คน)</p>
            <p className="text-[11px] text-ink/55">เพิ่มเพื่อนที่สมัครสมาชิกในเว็บแล้วเข้าร่วมทีมได้</p>
          </div>
        </div>
      </div>

      {/* รายชื่อสมาชิกปัจจุบันในทีม */}
      <div className="space-y-1.5">
        {leader && (
          <div className="flex items-center gap-2.5 bg-cobalt/[0.05] border border-cobalt/20 rounded-xl px-3 py-2">
            <Avatar url={leader.avatar_url} name={fullName(leader)} size="w-8 h-8 text-xs" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-ink truncate">{fullName(leader)}</p>
              <p className="text-[11px] text-ink/55 truncate">
                {leader.student_code ? `${leader.student_code} · ` : ''}
                {leader.department_name || 'ไม่ระบุแผนก'}
                {leader.level ? ` · ${leader.level}` : ''}
              </p>
            </div>
            <span className="text-[11px] font-semibold text-cobalt bg-white border border-cobalt/25 rounded-full px-2 py-0.5 shrink-0">
              หัวหน้าทีม
            </span>
          </div>
        )}

        {selectedMembers.map((m) => (
          <div
            key={m.id}
            className="flex items-center gap-2.5 bg-white border border-line rounded-xl px-3 py-2 animate-scale-in"
          >
            <Avatar url={m.avatar_url} name={fullName(m)} size="w-8 h-8 text-xs" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-ink truncate">{fullName(m)}</p>
              <p className="text-[11px] text-ink/55 truncate">
                {m.student_code ? `${m.student_code} · ` : ''}
                {m.department_name || 'ไม่ระบุแผนก'}
                {m.level ? ` · ${m.level}` : ''}
                {m.class_room ? ` ${m.class_room}` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => removeMember(m.id)}
              disabled={disabled}
              aria-label={`ลบ ${fullName(m)} ออกจากทีม`}
              className="p-1.5 rounded-lg text-ink/40 hover:text-coral hover:bg-coral/10 transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      {/* ช่องค้นหาเพื่อน */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink/40" aria-hidden />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            disabled={disabled}
            placeholder="ค้นหาชื่อ-สกุล หรือ รหัสนักศึกษาเพื่อเพิ่มเพื่อน..."
            className="w-full min-h-10 pl-9 pr-3 rounded-xl border border-line bg-bg/60 text-sm focus:bg-white focus:border-cobalt transition-colors"
          />
        </div>

        {error ? (
          <div className="flex items-start gap-2 text-xs text-coral bg-coral/5 border border-coral/20 rounded-xl px-3 py-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        ) : (
          <div className="max-h-48 overflow-y-auto rounded-xl border border-line/80 bg-bg/40 divide-y divide-line/60">
            {loading ? (
              <p className="text-xs text-ink/50 text-center py-4">กำลังค้นหาสมาชิก...</p>
            ) : results.length === 0 ? (
              <p className="text-xs text-ink/50 text-center py-4">
                {query.trim() ? 'ไม่พบสมาชิกที่ค้นหา' : 'ยังไม่มีรายชื่อสมาชิกอื่น'}
              </p>
            ) : (
              results.map((m) => {
                const isSelected = selectedIds.has(m.id) || m.id === leaderId;
                const alreadyInOtherTeam = Boolean(m.already_registered) && !initialIdSet.has(m.id);
                const wrongLevel = !isAdmin && targetLevel && m.level !== targetLevel;
                const missingDept = !m.department_id;
                const blocked = isSelected || alreadyInOtherTeam || wrongLevel || missingDept;

                return (
                  <div
                    key={m.id}
                    className="flex items-center gap-2.5 px-3 py-2 bg-white hover:bg-cobalt/[0.03] transition-colors"
                  >
                    <Avatar url={m.avatar_url} name={fullName(m)} size="w-8 h-8 text-xs" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p className="text-xs font-medium text-ink truncate">{fullName(m)}</p>
                        {m.level && <LevelBadge level={m.level} />}
                      </div>
                      <p className="text-[11px] text-ink/55 truncate">
                        {m.student_code} · {m.department_name || 'ไม่ระบุแผนก'} {m.class_room}
                      </p>
                    </div>
                    {isSelected ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-leaf bg-leaf/10 rounded-full px-2.5 py-1 shrink-0">
                        <Check className="w-3 h-3" /> อยู่ในทีม
                      </span>
                    ) : alreadyInOtherTeam ? (
                      <span className="text-[11px] font-medium text-ink/50 bg-bg rounded-full px-2.5 py-1 shrink-0">
                        ลงชื่อแล้ว
                      </span>
                    ) : wrongLevel ? (
                      <span className="text-[11px] font-medium text-sun bg-sun/10 rounded-full px-2.5 py-1 shrink-0">
                        คนละระดับ
                      </span>
                    ) : missingDept ? (
                      <span className="text-[11px] font-medium text-coral bg-coral/10 rounded-full px-2.5 py-1 shrink-0">
                        ยังไม่ระบุแผนก
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => addMember(m)}
                        disabled={disabled || blocked}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-white bg-cobalt hover:bg-cobalt/90 rounded-lg px-2.5 py-1.5 btn-press shrink-0"
                      >
                        <UserPlus className="w-3.5 h-3.5" /> เพิ่ม
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
}
