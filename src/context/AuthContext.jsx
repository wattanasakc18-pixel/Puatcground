import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase.js';
import { getProfile } from '../api/profiles.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);
  const mountedRef = useRef(true);
  const loadedUserIdRef = useRef(null);

  const loadProfile = useCallback(async (userId) => {
    if (!userId) {
      if (mountedRef.current) {
        setProfile(null);
        loadedUserIdRef.current = null;
      }
      return null;
    }
    if (mountedRef.current) setProfileLoading(true);
    try {
      let p = null;
      try {
        p = await getProfile(userId);
      } catch {
        // กรณีเพิ่งสมัครหรือเชื่อมต่อสะดุด ลองซ้ำสั้นๆ อีก 1 ครั้งก่อนแจ้ง error
        await new Promise((r) => setTimeout(r, 350));
        p = await getProfile(userId);
      }
      if (mountedRef.current) {
        setProfile(p);
        loadedUserIdRef.current = p?.id ?? null;
      }
      return p;
    } catch {
      if (mountedRef.current) {
        setProfile(null);
        loadedUserIdRef.current = null;
      }
      return null;
    } finally {
      if (mountedRef.current) setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    if (!supabase) {
      setInitialLoading(false);
      return undefined;
    }

    supabase.auth.getSession().then(({ data }) => {
      if (!mountedRef.current) return;
      const s = data.session;
      setSession(s);
      if (s) {
        loadProfile(s.user.id).finally(() => {
          if (mountedRef.current) setInitialLoading(false);
        });
      } else {
        setInitialLoading(false);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => {
      if (!mountedRef.current) return;
      // ตั้งสถานะโหลดทันทีเมื่อเปลี่ยนผู้ใช้ เพื่อไม่ให้กระพริบหน้า "โหลดโปรไฟล์ไม่สำเร็จ"
      if (s && loadedUserIdRef.current !== s.user.id) {
        setProfileLoading(true);
      }
      setSession(s);

      // แยกการเรียกฐานข้อมูลใน setTimeout เพื่อป้องกัน Supabase auth lock deadlock
      setTimeout(async () => {
        if (!mountedRef.current) return;
        if (s) {
          if (loadedUserIdRef.current !== s.user.id) {
            await loadProfile(s.user.id);
          }
        } else {
          setProfile(null);
          loadedUserIdRef.current = null;
          setProfileLoading(false);
        }
        if (mountedRef.current) setInitialLoading(false);
      }, 0);
    });

    return () => {
      mountedRef.current = false;
      subscription.unsubscribe();
    };
  }, [loadProfile]);

  const refreshProfile = useCallback(
    (userId) => loadProfile(userId ?? session?.user?.id),
    [loadProfile, session],
  );

  const loading = initialLoading || (Boolean(session) && profileLoading);
  const value = { session, profile, loading, refreshProfile, user: session?.user ?? null };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
