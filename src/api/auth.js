import { supabase } from '../lib/supabase.js';

// รหัสนักศึกษา → อีเมลภายในสำหรับ Supabase Auth
function toAuthEmail(studentCode) {
  return `${studentCode.trim().toLowerCase()}@puatc.local`;
}

function isRateLimitError(err) {
  if (!err) return false;
  if (err.status === 429) return true;
  return /rate limit|too many requests|429/i.test(String(err.message || ''));
}

function isTransientNetworkError(err) {
  if (!err) return false;
  const msg = String(err.message || '');
  return err.name === 'AbortError'
    || /Failed to fetch|Load failed|NetworkError|network|offline|timeout/i.test(msg);
}

// ลองใหม่อัตโนมัติพร้อมสุ่มระยะหน่วง (jitter) สำหรับกรณีนักศึกษาหลายสิบคนกดพร้อมกันบน Wi-Fi วิทยาลัย (IP เดียวกัน)
async function withAuthRetry(fn, { retryOnNetwork = false } = {}) {
  const baseDelays = [1400, 2800, 4500];
  for (let attempt = 0; attempt <= baseDelays.length; attempt++) {
    try {
      const result = await fn();
      if (!result?.error) return result;
      const err = result.error;
      const canRetry = (isRateLimitError(err) || (retryOnNetwork && isTransientNetworkError(err)))
        && attempt < baseDelays.length;
      if (!canRetry) throw err;
      const jitter = Math.floor(Math.random() * 900);
      await new Promise((r) => setTimeout(r, baseDelays[attempt] + jitter));
    } catch (err) {
      const canRetry = (isRateLimitError(err) || (retryOnNetwork && isTransientNetworkError(err)))
        && attempt < baseDelays.length;
      if (!canRetry) throw err;
      const jitter = Math.floor(Math.random() * 900);
      await new Promise((r) => setTimeout(r, baseDelays[attempt] + jitter));
    }
  }
  return fn();
}

export async function signIn(studentCode, password) {
  const { data, error } = await withAuthRetry(
    () => supabase.auth.signInWithPassword({
      email: toAuthEmail(studentCode),
      password,
    }),
    { retryOnNetwork: true },
  );
  if (error) throw error;
  return data;
}

export async function signUp(studentCode, password, meta) {
  // สำหรับ signUp จะลองใหม่อัตโนมัติเฉพาะกรณีติด 429 rate limit เท่านั้น (ไม่ลองซ้ำบน network error เพื่อกันสร้างบัญชีซ้ำ)
  const { data, error } = await withAuthRetry(
    () => supabase.auth.signUp({
      email: toAuthEmail(studentCode),
      password,
      options: { data: meta },
    }),
    { retryOnNetwork: false },
  );
  if (error) throw error;
  return data;
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function updatePassword(password) {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
}

export async function requestPasswordResetOtp(studentCode, email) {
  const { data, error } = await supabase.rpc('request_password_reset_otp', {
    p_student_code: studentCode.trim(),
    p_email: email.trim(),
  });
  if (error) throw error;
  if (!data?.ok) {
    throw new Error(data?.error || 'ส่งรหัส OTP ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
  }
  return data;
}

export async function resetPasswordWithOtp({ studentCode, email, otp, newPassword }) {
  const { data, error } = await supabase.rpc('reset_password_with_otp', {
    p_student_code: studentCode.trim(),
    p_email: email.trim(),
    p_otp: otp.trim(),
    p_new_password: newPassword,
  });
  if (error) throw error;
  if (!data?.ok) {
    throw new Error(data?.error || 'รีเซ็ตรหัสผ่านไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
  }
  return data;
}
