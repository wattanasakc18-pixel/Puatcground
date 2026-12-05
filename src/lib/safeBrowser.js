// ยูทิลิตีปลอดภัยสำหรับเบราว์เซอร์ทุกแพลตฟอร์ม (Android, iOS Safari, Private Mode, LINE/Facebook WebView)

const memoryStorage = new Map();

export const safeStorage = {
  getItem(key) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return memoryStorage.has(key) ? memoryStorage.get(key) : null;
    }
  },
  setItem(key, value) {
    const str = String(value);
    try {
      window.localStorage.setItem(key, str);
    } catch {
      memoryStorage.set(key, str);
    }
  },
  removeItem(key) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // ignore
    }
    memoryStorage.delete(key);
  },
};

// รองรับ iOS < 15.4 / Android WebView รุ่นเก่า / HTTP ภายในเครือข่ายที่ไม่มี crypto.randomUUID()
export function safeUUID() {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(16);
      crypto.getRandomValues(bytes);
      bytes[6] = (bytes[6] & 0x0f) | 0x40;
      bytes[8] = (bytes[8] & 0x3f) | 0x80;
      const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    }
  } catch {
    // fallback ด้านล่าง
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}-${Math.random().toString(36).slice(2, 10)}`;
}
