import { useEffect, useRef } from 'react';

const PARTICLES = [
  { left: '10%', top: '22%', size: 6, delay: '0s', duration: '6.5s' },
  { left: '24%', top: '74%', size: 8, delay: '1.2s', duration: '7.5s' },
  { left: '38%', top: '16%', size: 5, delay: '2.4s', duration: '5.8s' },
  { left: '54%', top: '82%', size: 7, delay: '0.8s', duration: '7.2s' },
  { left: '72%', top: '26%', size: 6, delay: '1.9s', duration: '6.2s' },
  { left: '84%', top: '62%', size: 8, delay: '3.1s', duration: '8s' },
  { left: '91%', top: '18%', size: 5, delay: '0.4s', duration: '6.8s' },
  { left: '16%', top: '48%', size: 4, delay: '2.7s', duration: '6s' },
];

/**
 * พื้นหลังสีม่วง-น้ำเงินซ้อนภาพมุมสูงวิทยาลัยเทคนิคปัวเต็มหน้าจอ
 * เพิ่มแสงออโรร่าติดตามเมาส์อย่างนุ่มนวล (เฉพาะอุปกรณ์ที่มีเมาส์, ไม่ trigger React re-render)
 * และละอองแสงลอยเบา ๆ ที่รันด้วย GPU เต็ม 60fps
 */
export default function PurpleBackdrop() {
  const glowRef = useRef(null);

  useEffect(() => {
    const el = glowRef.current;
    if (!el || typeof window === 'undefined') return undefined;
    const finePointer = window.matchMedia?.('(hover: hover) and (pointer: fine)')?.matches;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (!finePointer || reduceMotion) return undefined;

    let targetX = window.innerWidth * 0.5;
    let targetY = window.innerHeight * 0.38;
    let currentX = targetX;
    let currentY = targetY;
    let rafId = 0;

    const tick = () => {
      currentX += (targetX - currentX) * 0.085;
      currentY += (targetY - currentY) * 0.085;
      el.style.transform = `translate3d(${currentX - 260}px, ${currentY - 260}px, 0)`;
      if (Math.abs(targetX - currentX) > 0.4 || Math.abs(targetY - currentY) > 0.4) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const onMove = (e) => {
      targetX = e.clientX;
      targetY = e.clientY;
      el.style.opacity = '1';
      if (!rafId) rafId = requestAnimationFrame(tick);
    };

    const onLeave = () => {
      el.style.opacity = '0.45';
    };

    el.style.transform = `translate3d(${currentX - 260}px, ${currentY - 260}px, 0)`;
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);

    return () => {
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div className="fixed inset-0 pointer-events-none select-none overflow-hidden" aria-hidden>
      <img
        src="/college-aerial.jpg"
        alt=""
        decoding="async"
        className="w-full h-full object-cover object-center opacity-28 mix-blend-luminosity scale-[1.03]"
      />
      <div className="absolute inset-0 bg-gradient-to-br from-blue-700/55 via-indigo-800/50 to-violet-950/75" />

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

      {/* แสงออโรร่าติดตามเมาส์อย่างนุ่มนวล */}
      <div
        ref={glowRef}
        className="hidden lg:block absolute top-0 left-0 w-[520px] h-[520px] rounded-full opacity-45 transition-opacity duration-500 will-change-transform"
        style={{
          background:
            'radial-gradient(circle, rgba(56, 189, 248, 0.28) 0%, rgba(168, 85, 247, 0.16) 45%, rgba(99, 102, 241, 0) 72%)',
        }}
      />

      {/* ลูกแสงฟุ้งลอยนุ่มนวล 3 จุด */}
      <div className="absolute -top-24 -left-16 w-80 h-80 rounded-full bg-sky-400/25 blur-3xl animate-float" />
      <div className="absolute -bottom-24 -right-20 w-96 h-96 rounded-full bg-fuchsia-400/22 blur-3xl animate-float-slow" />
      <div
        className="absolute top-1/3 right-1/4 w-64 h-64 rounded-full bg-indigo-400/20 blur-3xl animate-float"
        style={{ animationDelay: '-4s' }}
      />

      {/* ละอองแสงระยิบระยับเบา ๆ */}
      {PARTICLES.map((p, idx) => (
        <span
          key={idx}
          className="absolute rounded-full bg-white/80 blur-[0.5px] animate-twinkle"
          style={{
            left: p.left,
            top: p.top,
            width: p.size,
            height: p.size,
            animationDelay: p.delay,
            animationDuration: p.duration,
          }}
        />
      ))}

      {/* ลายจุดเรขาคณิตอ่อน ๆ */}
      <div
        className="absolute inset-0 opacity-15"
        style={{
          backgroundImage:
            'radial-gradient(circle at 20% 20%, white 1px, transparent 1px), radial-gradient(circle at 80% 80%, white 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />
    </div>
  );
}
