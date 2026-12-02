import { supabase } from '../lib/supabase.js';

// รหัสนักศึกษา → อีเมลภายในสำหรับ Supabase Auth
function toAuthEmail(studentCode) {
  return `${studentCode.trim().toLowerCase()}@puatc.local`;
}

export async function signIn(studentCode, password) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: toAuthEmail(studentCode),
    password,
  });
  if (error) throw error;
  return data;
}

export async function signUp(studentCode, password, meta) {
  const { data, error } = await supabase.auth.signUp({
    email: toAuthEmail(studentCode),
    password,
    options: { data: meta },
  });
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