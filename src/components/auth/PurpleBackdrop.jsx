/**
 * พื้นหลังสีม่วง-น้ำเงินซ้อนภาพมุมสูงวิทยาลัยเทคนิคปัวเต็มหน้าจอ
 * ใช้ร่วมกันระหว่างหน้าปฏิทินกิจกรรมสาธารณะ (/) และหน้าเข้าสู่ระบบ/สมัครสมาชิก/ลืมรหัสผ่าน
 */
export default function PurpleBackdrop() {
  return (
    <div className="fixed inset-0 pointer-events-none select-none overflow-hidden" aria-hidden>
      <img
        src="/college-aerial.jpg"
        alt=""
        decoding="async"
        className="w-full h-full object-cover object-center opacity-28 mix-blend-luminosity scale-[1.02]"
      />
      <div className="absolute inset-0 bg-gradient-to-br from-blue-700/55 via-indigo-800/50 to-violet-950/75" />
      <div className="absolute -top-24 -left-16 w-80 h-80 rounded-full bg-sky-400/25 blur-3xl animate-float" />
      <div className="absolute -bottom-24 -right-20 w-96 h-96 rounded-full bg-fuchsia-400/20 blur-3xl animate-float-slow" />
      <div
        className="absolute inset-0 opacity-15"
        style={{
          backgroundImage: 'radial-gradient(circle at 20% 20%, white 1px, transparent 1px), radial-gradient(circle at 80% 80%, white 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />
    </div>
  );
}
