/**
 * พื้นหลังสีม่วง-น้ำเงินซ้อนภาพมุมสูงวิทยาลัยเทคนิคปัวและลายน้ำตราวิทยาลัยเต็มหน้าจอ
 * โทนเรียบหรู สุขุม สะอาดตา ใช้ร่วมกันระหว่างหน้าปฏิทินสาธารณะและหน้าเข้าสู่ระบบ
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
      <div className="absolute inset-0 bg-gradient-to-br from-blue-700/58 via-indigo-800/52 to-violet-950/78" />

      {/* ตราสัญลักษณ์วิทยาลัยเทคนิคปัวซ้อนเป็น watermark กลางพื้นหลัง (สไตล์เดียวกับแบนเนอร์หน้า Profile) */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none">
        <div className="w-72 h-72 sm:w-[440px] sm:h-[440px] lg:w-[540px] lg:h-[540px] rounded-full border border-white/12 bg-white/[0.03] flex items-center justify-center">
          <div className="w-56 h-56 sm:w-[350px] sm:h-[350px] lg:w-[430px] lg:h-[430px] rounded-full border border-white/10 flex items-center justify-center">
            <img
              src="/logo.png"
              alt=""
              decoding="async"
              className="w-44 h-44 sm:w-72 sm:h-72 lg:w-88 lg:h-88 object-contain opacity-[0.18] mix-blend-luminosity brightness-115"
            />
          </div>
        </div>
      </div>

      {/* แสงฟุ้งนุ่ม ๆ บริเวณมุมภาพ */}
      <div className="absolute -top-24 -left-16 w-80 h-80 rounded-full bg-sky-400/20 blur-3xl animate-float" />
      <div className="absolute -bottom-24 -right-20 w-96 h-96 rounded-full bg-indigo-400/18 blur-3xl animate-float-slow" />
    </div>
  );
}
