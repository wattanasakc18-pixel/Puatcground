import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { WifiOff, Wifi } from 'lucide-react';
import { supabase } from '../lib/supabase.js';

/**
 * แจ้งเตือนสถานะอินเทอร์เน็ตเมื่อผู้ใช้งานสลับเครือข่าย (เช่น เดินออกจาก Wi-Fi วิทยาลัยไป 4G/5G)
 * และรีเฟรชข้อมูลที่กำลังแสดง + รีสตาร์ท auto-refresh token อัตโนมัติเมื่อกลับมาออนไลน์
 */
export default function NetworkStatusBanner() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState(() => (
    typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'online'
  ));
  const timerRef = useRef(null);

  useEffect(() => {
    const onOffline = () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      setStatus('offline');
    };
    const onOnline = () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      setStatus('reconnected');
      supabase?.auth?.startAutoRefresh?.();
      queryClient.invalidateQueries({ refetchType: 'active' });
      timerRef.current = setTimeout(() => setStatus('online'), 2600);
    };
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [queryClient]);

  if (status === 'online') return null;

  const isOffline = status === 'offline';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-3 top-[calc(0.75rem+env(safe-area-inset-top))] z-[85] flex justify-center pointer-events-none"
    >
      <div
        className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-xl backdrop-blur-md border animate-toast-in ${
          isOffline
            ? 'bg-slate-900/92 border-white/15'
            : 'bg-emerald-600/95 border-emerald-300/40'
        }`}
      >
        {isOffline
          ? <WifiOff className="w-4 h-4 text-amber-300 shrink-0" aria-hidden />
          : <Wifi className="w-4 h-4 text-white shrink-0" aria-hidden />}
        <span>
          {isOffline
            ? 'ไม่มีสัญญาณอินเทอร์เน็ต กำลังรอเชื่อมต่อใหม่...'
            : 'กลับมาเชื่อมต่ออินเทอร์เน็ตแล้ว'}
        </span>
      </div>
    </div>
  );
}
