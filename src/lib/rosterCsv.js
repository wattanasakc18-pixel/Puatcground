import { exportCsv, excelText } from './csv.js';
import { formatAnswer } from './answers.js';
import { fullName } from './format.js';

// ส่งออกรายชื่อตัวแทนที่กรองอยู่ เป็น CSV UTF-8 มี BOM
export function exportRosterCsv({ event, levelLabel, rows, fields }) {
  const date = new Date().toLocaleDateString('th-TH', { timeZone: 'Asia/Bangkok' });
  const hasTeams = event?.registration_type === 'booth' || rows.some((r) => Boolean(r.team_id));
  const teamNoMap = new Map();
  if (hasTeams) {
    let nextNo = 1;
    for (const r of rows) {
      if (r.team_id && !teamNoMap.has(r.team_id)) {
        teamNoMap.set(r.team_id, nextNo++);
      }
    }
  }

  const headers = [
    'ลำดับ',
    'ชื่อ-สกุล',
    'รหัสนักศึกษา',
    'แผนก',
    'ระดับ',
    'ชั้นปี/ห้อง',
    ...(hasTeams ? ['ทีม', 'บทบาทในทีม'] : []),
    ...fields.map((f) => f.label),
  ];
  const data = rows.map((r, i) => [
    i + 1,
    fullName(r),
    excelText(r.student_code),
    r.department_name,
    r.level,
    excelText(r.class_room),
    ...(hasTeams
      ? [
          r.team_id ? `ทีมที่ ${teamNoMap.get(r.team_id)}` : '-',
          r.team_id ? (r.registered_by === r.user_id ? 'หัวหน้าทีม' : 'สมาชิกทีม') : '-',
        ]
      : []),
    ...fields.map((f) => {
      const formatted = formatAnswer(f, r.answers?.[f.id]);
      return f.field_type === 'textarea' || f.field_type === 'image' ? formatted : excelText(formatted);
    }),
  ]);
  const title = event?.title ?? 'รายชื่อตัวแทน';
  exportCsv(`${title}_${levelLabel}_${date}.csv`, headers, data);
}