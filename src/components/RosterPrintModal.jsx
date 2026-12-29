import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { FileText, Printer, ClipboardCheck, ListOrdered, Building2, Check } from 'lucide-react';
import { formatAnswer } from '../lib/answers.js';
import { REGISTRATION_TYPES } from '../lib/constants.js';
import { fmtDate, fmtDateTime, fullName } from '../lib/format.js';
import Modal from './ui/Modal.jsx';
import Button from './ui/Button.jsx';

const PREVIEW_ROW_LIMIT = 60;

function sanitizeFilenamePart(str) {
  return String(str ?? '')
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 60);
}

// คำนวณรายชื่อที่เรียงลำดับแล้ว พร้อมหมายเลขทีม (กรณีลงชื่อแบบทีม/บูธ)
function prepareRows(rows, sortBy) {
  const list = [...rows];
  if (sortBy === 'dept') {
    list.sort((a, b) => {
      const deptCmp = (a.department_name || '').localeCompare(b.department_name || '', 'th');
      if (deptCmp !== 0) return deptCmp;
      const lvlCmp = (a.level || '').localeCompare(b.level || '', 'th');
      if (lvlCmp !== 0) return lvlCmp;
      // จับกลุ่มสมาชิกทีมเดียวกันให้อยู่ติดกัน และให้หัวหน้าทีมขึ้นก่อน
      const teamCmp = (a.team_id || '').localeCompare(b.team_id || '');
      if (teamCmp !== 0) return teamCmp;
      const aLeader = a.team_id && a.registered_by === a.user_id ? 0 : 1;
      const bLeader = b.team_id && b.registered_by === b.user_id ? 0 : 1;
      if (aLeader !== bLeader) return aLeader - bLeader;
      return (a.student_code || '').localeCompare(b.student_code || '');
    });
  }

  // กำหนดเลขทีมตามลำดับที่ปรากฏ
  const teamNoMap = new Map();
  let nextTeamNo = 1;
  for (const r of list) {
    if (r.team_id && !teamNoMap.has(r.team_id)) {
      teamNoMap.set(r.team_id, nextTeamNo++);
    }
  }

  return {
    sortedRows: list,
    teamNoMap,
    teamCount: teamNoMap.size,
  };
}

function RosterSheet({
  event,
  levelLabel,
  deptLabel,
  rows,
  teamNoMap,
  teamCount,
  printableFields,
  mode,
  showSignatures,
  printedAt,
  isPreview = false,
  totalCount,
}) {
  const allEventLevels = event?.event_levels ?? [];
  const filteredEventLevels = levelLabel && levelLabel !== 'ทุกระดับ' && levelLabel !== 'ทั้งหมด'
    ? allEventLevels.filter((l) => l.level === levelLabel)
    : allEventLevels;
  const eventLevels = filteredEventLevels.length > 0 ? filteredEventLevels : allEventLevels;
  const eventDates = eventLevels.map((l) => l.event_date).filter(Boolean).sort();
  const dateRange = eventDates.length === 0
    ? '-'
    : eventDates[0] === eventDates[eventDates.length - 1]
      ? fmtDate(eventDates[0])
      : `${fmtDate(eventDates[0])} – ${fmtDate(eventDates[eventDates.length - 1])}`;

  const typeLabel = REGISTRATION_TYPES.find((t) => t.value === event?.registration_type)?.label;
  const isDetail = mode === 'detail';
  const showDetailFields = isDetail && printableFields.length > 0;

  // สรุปจำนวนตามระดับชั้น
  const levelSummary = useMemo(() => {
    const map = new Map();
    for (const r of rows) {
      const lv = r.level || 'ไม่ระบุ';
      map.set(lv, (map.get(lv) ?? 0) + 1);
    }
    return [...map.entries()];
  }, [rows]);

  const displayRows = isPreview && rows.length > PREVIEW_ROW_LIMIT
    ? rows.slice(0, PREVIEW_ROW_LIMIT)
    : rows;

  return (
    <div className="text-slate-900 bg-white font-body leading-snug">
      {/* ── หัวเอกสารราชการ วิทยาลัยเทคนิคปัว ── */}
      <div className="flex items-center gap-3.5 pb-3 border-b-2 border-slate-800">
        <img
          src="/logo.png"
          alt="ตราสัญลักษณ์วิทยาลัยเทคนิคปัว"
          loading="eager"
          className="w-13 h-13 object-contain shrink-0"
        />
        <div className="flex-1 min-w-0">
          <h1 className="text-[17px] font-bold text-slate-950 leading-tight">
            {isDetail ? 'บัญชีรายชื่อตัวแทนเข้าร่วมกิจกรรม' : 'ใบลงชื่อตัวแทนเข้าร่วมกิจกรรม'}
          </h1>
          <p className="text-[12.5px] font-semibold text-slate-700 mt-0.5">
            วิทยาลัยเทคนิคปัว · สำนักงานคณะกรรมการการอาชีวศึกษา
          </p>
        </div>
        <div className="text-right shrink-0 text-[11px] text-slate-600 leading-relaxed">
          <p className="font-semibold text-slate-800">ปีการศึกษา {event?.academic_year || '-'}</p>
          <p>พิมพ์เมื่อ {printedAt}</p>
        </div>
      </div>

      {/* ── กล่องรายละเอียดกิจกรรม ── */}
      <div className="mt-3 mb-3.5 rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-[12px] grid grid-cols-2 gap-x-5 gap-y-1">
        <div className="col-span-2">
          <span className="font-bold text-slate-800">กิจกรรม: </span>
          <span className="font-semibold text-slate-950">{event?.title || '-'}</span>
          {event?.event_categories?.name && (
            <span className="text-slate-600"> ({event.event_categories.name})</span>
          )}
        </div>
        <div>
          <span className="font-bold text-slate-800">วันที่จัดกิจกรรม: </span>
          <span>{dateRange}</span>
        </div>
        <div>
          <span className="font-bold text-slate-800">รูปแบบ: </span>
          <span>{typeLabel || '-'}</span>
        </div>
        <div>
          <span className="font-bold text-slate-800">ขอบเขตข้อมูล: </span>
          <span>ระดับ {levelLabel} · {deptLabel}</span>
        </div>
        <div>
          <span className="font-bold text-slate-800">จำนวนผู้ลงชื่อ: </span>
          <span className="font-bold text-slate-950 tabular-nums">{totalCount.toLocaleString()} คน</span>
          {teamCount > 0 && <span className="text-slate-600"> ({teamCount.toLocaleString()} ทีม)</span>}
        </div>
      </div>

      {/* ── ตารางรายชื่อ ── */}
      <table className="w-full border-collapse text-[11.5px] puatc-print-table">
        <thead>
          <tr className="bg-slate-100 text-slate-950">
            <th className="border border-slate-600 px-1.5 py-2 text-center font-bold w-9">ที่</th>
            <th className="border border-slate-600 px-2 py-2 text-center font-bold w-26 whitespace-nowrap">รหัสนักศึกษา</th>
            <th className="border border-slate-600 px-2.5 py-2 text-left font-bold">ชื่อ - นามสกุล</th>
            <th className="border border-slate-600 px-2 py-2 text-left font-bold">แผนกวิชา</th>
            <th className="border border-slate-600 px-1.5 py-2 text-center font-bold w-24 whitespace-nowrap">ระดับ / ห้อง</th>
            {showDetailFields ? (
              printableFields.map((f) => (
                <th key={f.id} className="border border-slate-600 px-2 py-2 text-left font-bold">
                  {f.label}
                </th>
              ))
            ) : isDetail ? (
              <th className="border border-slate-600 px-2 py-2 text-center font-bold w-28">หมายเหตุ</th>
            ) : (
              <th className="border border-slate-600 px-2 py-2 text-center font-bold w-34 whitespace-nowrap">ลายมือชื่อ</th>
            )}
          </tr>
        </thead>
        <tbody>
          {displayRows.map((r, i) => {
            const teamNo = r.team_id ? teamNoMap.get(r.team_id) : null;
            const isLeader = Boolean(r.team_id && r.registered_by === r.user_id);
            return (
              <tr key={r.id} className="puatc-print-row">
                <td className="border border-slate-500 px-1.5 py-2 text-center tabular-nums align-middle">
                  {i + 1}
                </td>
                <td className="border border-slate-500 px-2 py-2 text-center tabular-nums whitespace-nowrap align-middle">
                  {r.student_code || '-'}
                </td>
                <td className="border border-slate-500 px-2.5 py-2 align-middle">
                  <span className="font-medium text-slate-950">{fullName(r)}</span>
                  {teamNo && (
                    <span className="ml-1.5 text-[10px] text-slate-600 whitespace-nowrap">
                      (ทีม {teamNo}{isLeader ? ' · หัวหน้า' : ''})
                    </span>
                  )}
                </td>
                <td className="border border-slate-500 px-2 py-2 align-middle">
                  {r.department_name || '-'}
                </td>
                <td className="border border-slate-500 px-1.5 py-2 text-center whitespace-nowrap align-middle">
                  {r.level}{r.class_room ? ` ${r.class_room}` : ''}
                </td>
                {showDetailFields ? (
                  printableFields.map((f) => (
                    <td key={f.id} className="border border-slate-500 px-2 py-2 align-middle break-words [overflow-wrap:anywhere]">
                      {formatAnswer(f, r.answers?.[f.id]) || '-'}
                    </td>
                  ))
                ) : isDetail ? (
                  <td className="border border-slate-500 px-2 py-2 align-middle" />
                ) : (
                  <td className="border border-slate-500 px-2 py-2.5 align-bottom text-center">
                    <span className="block border-b border-dotted border-slate-300 h-4" aria-hidden />
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>

      {isPreview && rows.length > PREVIEW_ROW_LIMIT && (
        <div className="mt-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-[11.5px] text-amber-900 font-medium text-center">
          ตัวอย่างหน้าจอแสดง {PREVIEW_ROW_LIMIT} รายการแรก — เมื่อกดพิมพ์ / บันทึกเป็น PDF จะออกครบทั้งหมด {rows.length.toLocaleString()} รายการ
        </div>
      )}

      {/* ── แถบสรุปยอดท้ายตาราง ── */}
      <div className="mt-3 flex items-center justify-between gap-2 flex-wrap text-[11.5px] text-slate-700 border-t border-slate-300 pt-2">
        <p className="font-semibold text-slate-900 tabular-nums">
          สรุปยอดรวมทั้งหมด {totalCount.toLocaleString()} คน
          {levelSummary.length > 0 && (
            <span className="font-normal text-slate-700">
              {' '}({levelSummary.map(([lv, cnt]) => `${lv} ${cnt.toLocaleString()} คน`).join(' · ')})
            </span>
          )}
        </p>
        <p className="text-[10.5px] text-slate-500">เอกสารจากระบบ Puatc Ground · วิทยาลัยเทคนิคปัว</p>
      </div>

      {/* ── ช่องลงนามผู้รับรองท้ายเอกสาร ── */}
      {showSignatures && (
        <div className="puatc-print-avoid-break mt-7 pt-2 grid grid-cols-2 gap-8 text-[11.5px] text-slate-800">
          <div className="text-center space-y-1.5">
            <p>ลงชื่อ ...............................................................</p>
            <p>( ............................................................... )</p>
            <p className="font-semibold text-slate-900">ผู้รับผิดชอบกิจกรรม</p>
            <p className="text-slate-600">วันที่ ......... / ....................... / ...............</p>
          </div>
          <div className="text-center space-y-1.5">
            <p>ลงชื่อ ...............................................................</p>
            <p>( ............................................................... )</p>
            <p className="font-semibold text-slate-900">หัวหน้างานกิจกรรมนักเรียน นักศึกษา</p>
            <p className="text-slate-600">วันที่ ......... / ....................... / ...............</p>
          </div>
        </div>
      )}
    </div>
  );
}

export default function RosterPrintModal({
  open,
  onClose,
  event,
  levelLabel = 'ทุกระดับ',
  deptLabel = 'ทุกแผนก',
  rows = [],
  fields = [],
}) {
  const [mode, setMode] = useState('signin'); // 'signin' | 'detail'
  const [orientation, setOrientation] = useState('portrait'); // 'portrait' | 'landscape'
  const [sortBy, setSortBy] = useState('dept'); // 'dept' | 'order'
  const [showSignatures, setShowSignatures] = useState(true);

  const printableFields = useMemo(
    () => (fields ?? []).filter((f) => f.field_type !== 'image'),
    [fields],
  );

  // รีเซ็ตค่าตั้งต้นทุกครั้งที่เปิดหน้าต่างใหม่
  useEffect(() => {
    if (!open) return;
    setMode('signin');
    setOrientation('portrait');
    setSortBy('dept');
    setShowSignatures(true);
  }, [open, event?.id]);

  // คืนค่า title หลังพิมพ์เสร็จ
  useEffect(() => {
    if (!open) return undefined;
    const prevTitle = document.title;
    const restore = () => {
      document.title = prevTitle;
    };
    window.addEventListener('afterprint', restore);
    return () => {
      window.removeEventListener('afterprint', restore);
      document.title = prevTitle;
    };
  }, [open]);

  const { sortedRows, teamNoMap, teamCount } = useMemo(
    () => prepareRows(rows, sortBy),
    [rows, sortBy],
  );

  const printedAt = useMemo(
    () => (open ? fmtDateTime(new Date()) : ''),
    [open],
  );

  const switchMode = (nextMode) => {
    setMode(nextMode);
    if (nextMode === 'detail' && printableFields.length >= 2) {
      setOrientation('landscape');
    } else if (nextMode === 'signin') {
      setOrientation('portrait');
    }
  };

  const handlePrint = () => {
    const prefix = mode === 'detail' ? 'บัญชีรายชื่อ' : 'ใบลงชื่อ';
    const safeTitle = sanitizeFilenamePart(event?.title || 'กิจกรรม');
    const safeLevel = sanitizeFilenamePart(levelLabel);
    document.title = `${prefix}_${safeTitle}_${safeLevel}`;
    // รอ 1 เฟรมให้ @page style และ document.title อัปเดตเรียบร้อยก่อนเปิดหน้าต่างพิมพ์
    requestAnimationFrame(() => {
      window.print();
    });
  };

  const isOpen = open && Boolean(event);

  const pageCss = orientation === 'landscape'
    ? '@page { size: A4 landscape; margin: 10mm 11mm 12mm 11mm; }'
    : '@page { size: A4 portrait; margin: 12mm 12mm 14mm 12mm; }';

  return (
    <>
      <Modal open={isOpen} onClose={onClose} title="พิมพ์ใบรายชื่อ / บันทึกเป็น PDF" wide>
        {event && (
          <div className="space-y-4">
          {/* ── แถบตั้งค่ารูปแบบเอกสาร ── */}
          <div className="rounded-2xl bg-bg/70 border border-line/85 p-3.5 space-y-3">
            <div className="grid sm:grid-cols-2 gap-3">
              {/* รูปแบบ */}
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-ink/70">รูปแบบเอกสาร</p>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => switchMode('signin')}
                    className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-semibold border transition-all btn-press ${
                      mode === 'signin'
                        ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white border-transparent shadow-xs'
                        : 'bg-white text-ink/75 border-line hover:border-cobalt/40 hover:text-cobalt'
                    }`}
                  >
                    <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">ใบเซ็นชื่อ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode('detail')}
                    className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-semibold border transition-all btn-press ${
                      mode === 'detail'
                        ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white border-transparent shadow-xs'
                        : 'bg-white text-ink/75 border-line hover:border-cobalt/40 hover:text-cobalt'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">รวมรายละเอียด</span>
                  </button>
                </div>
              </div>

              {/* แนวกระดาษ */}
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-ink/70">แนวกระดาษ (A4)</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    ['portrait', 'แนวตั้ง (Portrait)'],
                    ['landscape', 'แนวนอน (Landscape)'],
                  ].map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setOrientation(val)}
                      className={`px-2.5 py-2 rounded-xl text-xs font-semibold border transition-all btn-press ${
                        orientation === val
                          ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white border-transparent shadow-xs'
                          : 'bg-white text-ink/75 border-line hover:border-cobalt/40 hover:text-cobalt'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-line/70">
              {/* จัดเรียง */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-bold text-ink/70 mr-1">เรียงตาม:</span>
                <button
                  type="button"
                  onClick={() => setSortBy('dept')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                    sortBy === 'dept'
                      ? 'bg-cobalt/10 text-cobalt border-cobalt/35'
                      : 'bg-white text-ink/70 border-line hover:text-cobalt'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5" /> แผนกวิชา
                </button>
                <button
                  type="button"
                  onClick={() => setSortBy('order')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                    sortBy === 'order'
                      ? 'bg-cobalt/10 text-cobalt border-cobalt/35'
                      : 'bg-white text-ink/70 border-line hover:text-cobalt'
                  }`}
                >
                  <ListOrdered className="w-3.5 h-3.5" /> ลำดับลงชื่อ
                </button>
              </div>

              {/* ช่องลงนามท้ายเอกสาร */}
              <button
                type="button"
                role="checkbox"
                aria-checked={showSignatures}
                onClick={() => setShowSignatures((v) => !v)}
                className="inline-flex items-center gap-2 text-xs font-semibold text-ink/80 hover:text-cobalt cursor-pointer select-none"
              >
                <span
                  className={`w-4.5 h-4.5 rounded-md border flex items-center justify-center transition-colors ${
                    showSignatures
                      ? 'bg-cobalt border-cobalt text-white'
                      : 'bg-white border-slate-300'
                  }`}
                >
                  {showSignatures && <Check className="w-3 h-3 stroke-[3]" />}
                </span>
                <span>แสดงช่องลงนามผู้รับรองท้ายเอกสาร</span>
              </button>
            </div>
          </div>

          {/* ── ตัวอย่างหน้ากระดาษ A4 ── */}
          <div className="rounded-2xl bg-slate-100/90 border border-line p-3 sm:p-4 overflow-x-auto">
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 sm:p-6 min-w-[600px]">
              <RosterSheet
                event={event}
                levelLabel={levelLabel}
                deptLabel={deptLabel}
                rows={sortedRows}
                teamNoMap={teamNoMap}
                teamCount={teamCount}
                printableFields={printableFields}
                mode={mode}
                showSignatures={showSignatures}
                printedAt={printedAt}
                totalCount={sortedRows.length}
                isPreview
              />
            </div>
          </div>

          {/* ── ปุ่มสั่งพิมพ์ / บันทึก PDF ── */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
            <p className="text-xs text-ink/60">
              กดปุ่มแล้วเลือกเครื่องพิมพ์ หรือเลือก <strong className="text-ink/85">บันทึกเป็น PDF (Save as PDF)</strong>
            </p>
            <div className="flex items-center gap-2 justify-end shrink-0">
              <Button variant="secondary" onClick={onClose}>ปิด</Button>
              <Button onClick={handlePrint} disabled={sortedRows.length === 0}>
                <Printer className="w-4 h-4" />
                พิมพ์ / บันทึกเป็น PDF ({sortedRows.length.toLocaleString()})
              </Button>
            </div>
          </div>
          </div>
        )}
      </Modal>

      {/* ── เอกสารฉบับเต็มสำหรับพิมพ์ / Save as PDF (ซ่อนบนหน้าจอ แสดงเฉพาะตอนพิมพ์) ── */}
      {isOpen && createPortal(
        <div className="puatc-print-only" aria-hidden>
          <style>{pageCss}</style>
          <RosterSheet
            event={event}
            levelLabel={levelLabel}
            deptLabel={deptLabel}
            rows={sortedRows}
            teamNoMap={teamNoMap}
            teamCount={teamCount}
            printableFields={printableFields}
            mode={mode}
            showSignatures={showSignatures}
            printedAt={printedAt}
            totalCount={sortedRows.length}
            isPreview={false}
          />
        </div>,
        document.body,
      )}
    </>
  );
}
