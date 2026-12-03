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
  const lastSilentRefreshRef = useRef(0);

  const loadProfile = useCallback(async (userId, { silent = false } = {}) => {
    if (!userId) {
      if (mountedRef.current) {
        setProfile(null);
        loadedUserIdRef.current = null;
      }
      return null;
    }
    if (mountedRef.current && !silent) setProfileLoading(true);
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
        lastSilentRefreshRef.current = Date.now();
      }
      return p;
    } catch {
      // ถ้าเป็นการรีเฟรชเงียบในเบื้องหลังและเน็ตสะดุด ให้คงข้อมูลเดิมไว้ไม่เด้งหน้า error
      if (mountedRef.current && !silent) {
        setProfile(null);
        loadedUserIdRef.current = null;
      }
      return null;
    } finally {
      if (mountedRef.current && !silent) setProfileLoading(false);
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

  // ซิงก์โปรไฟล์เงียบๆ เมื่อผู้ใช้สลับกลับมาเปิดแท็บ (เช่น Admin เพิ่งเปลี่ยนบทบาทให้) สูงสุดทุก 60 วินาที
  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId) return undefined;
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - lastSilentRefreshRef.current < 60_000) return;
      loadProfile(userId, { silent: true });
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [session?.user?.id, loadProfile]);

  const refreshProfile = useCallback(
    (userId) => {
      const targetId = userId ?? session?.user?.id;
      const isSameLoaded = Boolean(targetId) && loadedUserIdRef.current === targetId;
      return loadProfile(targetId, { silent: isSameLoaded });
    },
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
