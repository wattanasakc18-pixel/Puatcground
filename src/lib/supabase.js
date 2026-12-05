import { createClient } from '@supabase/supabase-js';
import { safeStorage } from './safeBrowser.js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const isSupabaseConfigured = Boolean(url && key);

const DEFAULT_TIMEOUT_MS = 25_000;
const UPLOAD_TIMEOUT_MS = 60_000;
const RETRYABLE_STATUSES = new Set([502, 503, 504]);

function isNetworkFailure(err) {
  if (!err) return false;
  if (err.name === 'AbortError') return true;
  const msg = String(err.message || '');
  return /Failed to fetch|Load failed|NetworkError|network|The Internet connection appears to be offline|fetch failed/i.test(msg);
}

// fetch แบบมี timeout และลองใหม่อัตโนมัติเฉพาะ GET/HEAD เมื่อเน็ตสะดุด (เช่น สลับ Wi-Fi วิทยาลัย <-> 4G/5G)
async function resilientFetch(input, init = {}) {
  const reqUrl = typeof input === 'string' ? input : (input?.url ?? '');
  const method = String(init.method || (typeof input === 'object' && input?.method) || 'GET').toUpperCase();
  const isSafeRetryable = method === 'GET' || method === 'HEAD';
  const isStorageUpload = reqUrl.includes('/storage/v1/') && method !== 'GET' && method !== 'HEAD';
  const timeoutMs = isStorageUpload ? UPLOAD_TIMEOUT_MS : DEFAULT_TIMEOUT_MS;
  const maxAttempts = isSafeRetryable ? 3 : 1;

  let lastError;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    // ใช้ AbortController แทน AbortSignal.any เพื่อรองรับ iOS < 17.4 และ Android รุ่นเก่า
    const controller = new AbortController();
    const externalSignal = init.signal;
    const onExternalAbort = () => controller.abort(externalSignal.reason);

    if (externalSignal) {
      if (externalSignal.aborted) {
        controller.abort(externalSignal.reason);
      } else {
        externalSignal.addEventListener('abort', onExternalAbort, { once: true });
      }
    }

    const timer = setTimeout(() => controller.abort(new Error('Request timeout')), timeoutMs);
    try {
      const res = await fetch(input, { ...init, signal: controller.signal });
      clearTimeout(timer);
      externalSignal?.removeEventListener('abort', onExternalAbort);

      if (isSafeRetryable && RETRYABLE_STATUSES.has(res.status) && attempt < maxAttempts - 1) {
        const delay = 600 * (attempt + 1) + Math.floor(Math.random() * 400);
        await new Promise((r) => setTimeout(r, delay));
        continue;
      }
      return res;
    } catch (err) {
      clearTimeout(timer);
      externalSignal?.removeEventListener('abort', onExternalAbort);
      lastError = err;

      // ถ้ายกเลิกโดย caller เอง (เช่น unmount) ให้หยุดทันทีไม่ต้อง retry
      if (externalSignal?.aborted) throw err;

      if (isSafeRetryable && isNetworkFailure(err) && attempt < maxAttempts - 1) {
        const delay = 600 * (attempt + 1) + Math.floor(Math.random() * 400);
        await new Promise((r) => setTimeout(r, delay));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

export const supabase = isSupabaseConfigured
  ? createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storage: safeStorage,
      },
      global: {
        fetch: resilientFetch,
      },
    })
  : null;
