import { supabase } from '../lib/supabase.js';

function withDeptName(row) {
  return { ...row, department_name: row.departments?.name ?? '' };
}

export async function getProfile(userId) {
  const { data, error } = await supabase
    .from('profiles')
    .select('*, departments(name)')
    .eq('id', userId)
    .single();
  if (error) throw error;
  return withDeptName(data);
}

export async function updateProfile(userId, patch) {
  const { data, error } = await supabase
    .from('profiles')
    .update(patch)
    .eq('id', userId)
    .select('*, departments(name)')
    .single();
  if (error) throw error;
  return withDeptName(data);
}

// สำหรับ Admin — รองรับ pagination ฝั่งเซิร์ฟเวอร์ (ไม่ติดลิมิต 1,000 แถวของ Supabase)
export async function listUsers({
  search = '',
  departmentId = '',
  level = '',
  role = '',
  page = 1,
  pageSize = 30,
} = {}) {
  const safePage = Math.max(1, page);
  const from = (safePage - 1) * pageSize;
  const to = from + pageSize - 1;

  let q = supabase
    .from('profiles')
    .select('*, departments(name)', { count: 'exact' })
    // เรียงตามบทบาท: admin ('a') → organizer ('o') → student ('s') จากนั้นเรียงใหม่สุดขึ้นก่อน
    .order('role', { ascending: true })
    .order('created_at', { ascending: false })
    .order('id', { ascending: true });

  if (search.trim()) {
    const s = search.trim().replace(/[,()%]/g, ' ');
    q = q.or(`student_code.ilike.%${s}%,first_name.ilike.%${s}%,last_name.ilike.%${s}%`);
  }
  if (departmentId) q = q.eq('department_id', departmentId);
  if (level) q = q.eq('level', level);
  if (role) q = q.eq('role', role);

  const { data, count, error } = await q.range(from, to);
  if (error) throw error;
  return {
    items: (data ?? []).map(withDeptName),
    total: count ?? 0,
    page: safePage,
    pageSize,
  };
}

export async function setUserRole(userId, role) {
  const { error } = await supabase.from('profiles').update({ role }).eq('id', userId);
  if (error) throw error;
}

export async function resetUserPassword(userId, newPassword) {
  const { error } = await supabase.rpc('admin_reset_password', {
    p_user_id: userId,
    p_new_password: newPassword,
  });
  if (error) throw error;
}

export async function deleteUser(userId) {
  const { error } = await supabase.rpc('admin_delete_user', { p_user_id: userId });
  if (error) throw error;
}