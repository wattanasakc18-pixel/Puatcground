import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase.js';
import { getProfile } from '../api/profiles.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);
  const mountedRef = useRef(true);
  const activeUserIdRef = useRef(null);
  const loadedUserIdRef = useRef(null);
  const loadingUserIdRef = useRef(null);
  const requestIdRef = useRef(0);
  const lastSilentRefreshRef = useRef(0);

  const loadProfile = useCallback(async (userId, { silent = false } = {}) => {
    const reqId = ++requestIdRef.current;
    if (!userId) {
      activeUserIdRef.current = null;
      loadedUserIdRef.current = null;
      loadingUserIdRef.current = null;
      if (mountedRef.current) {
        setProfile(null);
        setProfileLoading(false);
      }
      return null;
    }
    activeUserIdRef.current = userId;
    loadingUserIdRef.current = userId;
    if (mountedRef.current && !silent) setProfileLoading(true);
    try {
      let p = null;
      try {
        p = await getProfile(userId);
      } catch {
        // กรณีเพิ่งสมัครหรือเชื่อมต่อสะดุด ลองซ้ำสั้นๆ อีก 1 ครั้งก่อนแจ้ง error
        await new Promise((r) => setTimeout(r, 350));
        if (!mountedRef.current || activeUserIdRef.current !== userId || requestIdRef.current !== reqId) {
          return null;
        }
        p = await getProfile(userId);
      }
      if (mountedRef.current && activeUserIdRef.current === userId && requestIdRef.current === reqId) {
        setProfile(p);
        loadedUserIdRef.current = p?.id ?? null;
        lastSilentRefreshRef.current = Date.now();
      }
      return p;
    } catch {
      // ถ้าเป็นการรีเฟรชเงียบในเบื้องหลังและเน็ตสะดุด ให้คงข้อมูลเดิมไว้ไม่เด้งหน้า error
      if (mountedRef.current && !silent && activeUserIdRef.current === userId && requestIdRef.current === reqId) {
        setProfile(null);
        loadedUserIdRef.current = null;
      }
      return null;
    } finally {
      if (loadingUserIdRef.current === userId && requestIdRef.current === reqId) {
        loadingUserIdRef.current = null;
      }
      if (mountedRef.current && requestIdRef.current === reqId) {
        setProfileLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    let cancelled = false;
    if (!supabase) {
      setInitialLoading(false);
      return undefined;
    }

    supabase.auth.getSession()
      .then(({ data }) => {
        if (cancelled || !mountedRef.current) return;
        const s = data?.session ?? null;
        setSession(s);
        if (s) {
          if (loadedUserIdRef.current !== s.user.id && loadingUserIdRef.current !== s.user.id) {
            loadProfile(s.user.id).finally(() => {
              if (!cancelled && mountedRef.current) setInitialLoading(false);
            });
          } else {
            setInitialLoading(false);
          }
        } else {
          setInitialLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled && mountedRef.current) setInitialLoading(false);
      });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => {
      if (cancelled || !mountedRef.current) return;
      const prevUserId = activeUserIdRef.current ?? loadedUserIdRef.current;
      const nextUserId = s?.user?.id ?? null;

      // ล้างแคช React Query ทันทีเมื่อออกจากระบบหรือเปลี่ยนบัญชี เพื่อไม่ให้ข้อมูล/badge ของบัญชีเก่ารั่วข้ามบัญชี
      if (!nextUserId || (prevUserId && prevUserId !== nextUserId)) {
        queryClient.clear();
      }

      // ตั้งสถานะโหลดทันทีเมื่อเปลี่ยนผู้ใช้ เพื่อไม่ให้กระพริบหน้า "โหลดโปรไฟล์ไม่สำเร็จ"
      if (s && loadedUserIdRef.current !== s.user.id) {
        activeUserIdRef.current = s.user.id;
        setProfileLoading(true);
      } else if (!s) {
        activeUserIdRef.current = null;
      }
      setSession(s);

      // แยกการเรียกฐานข้อมูลใน setTimeout เพื่อป้องกัน Supabase auth lock deadlock
      setTimeout(async () => {
        if (cancelled || !mountedRef.current) return;
        if (s) {
          if (loadedUserIdRef.current !== s.user.id && loadingUserIdRef.current !== s.user.id) {
            await loadProfile(s.user.id);
          }
        } else {
          requestIdRef.current += 1;
          setProfile(null);
          loadedUserIdRef.current = null;
          loadingUserIdRef.current = null;
          setProfileLoading(false);
        }
        if (!cancelled && mountedRef.current) setInitialLoading(false);
      }, 0);
    });

    return () => {
      cancelled = true;
      mountedRef.current = false;
      subscription.unsubscribe();
    };
  }, [loadProfile, queryClient]);

  // ซิงก์โปรไฟล์เงียบๆ เมื่อผู้ใช้สลับกลับมาเปิดแท็บ (เช่น Admin เพิ่งเปลี่ยนบทบาทให้) สูงสุดทุก 60 วินาที
  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId) return undefined;
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      if (loadingUserIdRef.current === userId) return;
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
