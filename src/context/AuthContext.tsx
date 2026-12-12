import React, { createContext, useContext, useState, useEffect } from 'react';
import { Profile, UserRole } from '../types/database';
import { db } from '../services/db';
import { supabase, isLiveSupabaseConfigured } from '../lib/supabase';

export interface StaffSession {
  user: Profile;
  role: UserRole;
  loginType: 'ADMIN' | 'POS';
  sessionToken: string;
  loginTime: string;
}

interface AuthContextType {
  currentProfile: Profile;
  currentRole: UserRole;
  staffSession: StaffSession | null;
  isStaffAuthenticated: boolean;
  switchRole: (role: UserRole) => void;
  loginAsAdmin: (identifier: string, pass: string) => Promise<{ success: boolean; error?: string }>;
  loginAsEmployee: (identifier: string, pass: string) => Promise<{ success: boolean; error?: string }>;
  logoutStaff: () => Promise<void>;
  canAccessPath: (path: string) => { allowed: boolean; redirectPath?: string; reason?: string };
  isAuthenticated: boolean;
  isStaff: boolean;
  isOwnerOrAdmin: boolean;
  canAccessPOS: boolean;
  canAccessInventory: boolean;
  canAccessProcurement: boolean;
  canAccessAnalytics: boolean;
  signInWithPassword: (email: string, pass: string) => Promise<{ error: any }>;
  signUp: (email: string, pass: string, fullName: string, role?: UserRole) => Promise<{ error: any }>;
  signOut: () => Promise<void>;
  isLiveAuth: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const AUTH_STAFF_SESSION_KEY = 'sns_staff_session_v2';
const AUTH_ROLE_STORAGE_KEY = 'sns_auth_role_v1';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [profiles, setProfiles] = useState<Profile[]>(() => db.getState().profiles);
  const [sessionUser, setSessionUser] = useState<any>(null);

  // Initialize staff session from storage
  const [staffSession, setStaffSession] = useState<StaffSession | null>(() => {
    try {
      const saved = localStorage.getItem(AUTH_STAFF_SESSION_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.role && parsed.user) {
          return parsed as StaffSession;
        }
      }
    } catch (e) {
      console.warn('Error reading staff session from localStorage', e);
    }
    return null;
  });

  const [currentRole, setCurrentRole] = useState<UserRole>(() => {
    if (staffSession) return staffSession.role;
    try {
      const savedRole = localStorage.getItem(AUTH_ROLE_STORAGE_KEY);
      if (savedRole && savedRole !== 'CUSTOMER') return savedRole as UserRole;
    } catch {
      // ignore
    }
    // Default to OWNER in demo mode if no explicit session has been logged out
    return 'OWNER';
  });

  // Sync profiles with db state
  useEffect(() => {
    const unsub = db.subscribe(() => {
      setProfiles(db.getState().profiles);
    });
    return () => unsub();
  }, []);

  // Supabase Auth listener (if real cloud auth is configured)
  useEffect(() => {
    if (!isLiveSupabaseConfigured) return;

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        setSessionUser(session.user);
        supabase
          .from('profiles')
          .select('*')
          .eq('id', session.user.id)
          .single()
          .then(({ data }) => {
            if (data?.role) {
              setCurrentRole(data.role as UserRole);
            }
          });
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSessionUser(session?.user || null);
      if (session?.user) {
        supabase
          .from('profiles')
          .select('*')
          .eq('id', session.user.id)
          .single()
          .then(({ data }) => {
            if (data?.role) {
              setCurrentRole(data.role as UserRole);
            }
          });
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const switchRole = (role: UserRole) => {
    setCurrentRole(role);
    try {
      localStorage.setItem(AUTH_ROLE_STORAGE_KEY, role);
    } catch (e) {
      console.warn(e);
    }
  };

  /**
   * Dedicated Admin Login
   * Accepts Admin or Owner credentials.
   * Prohibits Sales Staff from logging into Admin Management OS.
   */
  const loginAsAdmin = async (identifier: string, pass: string): Promise<{ success: boolean; error?: string }> => {
    const id = identifier.trim().toLowerCase();
    const cleanPass = pass.trim();

    if (!id) {
      return { success: false, error: 'Please enter your Admin username or email.' };
    }
    if (!cleanPass) {
      return { success: false, error: 'Please enter your password.' };
    }
    if (cleanPass.length < 4) {
      return { success: false, error: 'Password must be at least 4 characters long.' };
    }

    if (isLiveSupabaseConfigured) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: id,
        password: cleanPass,
      });
      if (error || !data.user) {
        return { success: false, error: error?.message || 'Authentication failed' };
      }
      return { success: true };
    }

    // Local / Demo Authentication Provider Boundary
    const currentProfiles = db.getState().profiles;
    const found = currentProfiles.find(
      (p) =>
        (p.email && p.email.toLowerCase() === id) ||
        p.full_name.toLowerCase().includes(id) ||
        (id === 'admin' && p.role === 'ADMIN') ||
        (id === 'suresh' && p.role === 'OWNER') ||
        (id === 'praveen' && p.role === 'ADMIN')
    );

    if (!found) {
      return {
        success: false,
        error: 'Invalid credentials. User not found with that email or username.',
      };
    }

    // Role Guard: POS Staff cannot use Admin Login
    if (found.role === 'SALES_STAFF') {
      return {
        success: false,
        error: 'Access Denied: POS counter staff cannot access the Admin Management OS. Please use the Employee POS Login at /pos/login.',
      };
    }

    if (found.role === 'CUSTOMER') {
      return {
        success: false,
        error: 'Access Denied: Customer accounts cannot access the staff Admin OS.',
      };
    }

    const newSession: StaffSession = {
      user: found,
      role: found.role,
      loginType: 'ADMIN',
      sessionToken: `demo_adm_token_${Date.now()}`,
      loginTime: new Date().toISOString(),
    };

    try {
      localStorage.setItem(AUTH_STAFF_SESSION_KEY, JSON.stringify(newSession));
      localStorage.setItem(AUTH_ROLE_STORAGE_KEY, found.role);
    } catch (e) {
      console.warn(e);
    }

    setStaffSession(newSession);
    setCurrentRole(found.role);
    return { success: true };
  };

  /**
   * Dedicated Employee POS Login
   * Counter-oriented sign in for sales staff.
   */
  const loginAsEmployee = async (identifier: string, pass: string): Promise<{ success: boolean; error?: string }> => {
    const id = identifier.trim().toLowerCase();
    const cleanPass = pass.trim();

    if (!id) {
      return { success: false, error: 'Please enter your Employee ID or counter username.' };
    }
    if (!cleanPass) {
      return { success: false, error: 'Please enter your PIN or password.' };
    }

    if (isLiveSupabaseConfigured) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: id,
        password: cleanPass,
      });
      if (error || !data.user) {
        return { success: false, error: error?.message || 'Authentication failed' };
      }
      return { success: true };
    }

    // Local / Demo Authentication Provider Boundary
    const currentProfiles = db.getState().profiles;
    const found = currentProfiles.find(
      (p) =>
        (p.email && p.email.toLowerCase() === id) ||
        p.full_name.toLowerCase().includes(id) ||
        id === 'ramesh' ||
        id === 'emp-pos-003' ||
        id === 'pos' ||
        (id === 'pos.ramesh@snsrice.com' && p.role === 'SALES_STAFF') ||
        (p.role === 'SALES_STAFF')
    );

    if (!found) {
      return {
        success: false,
        error: 'Employee account not found. Please check your Employee ID or counter login.',
      };
    }

    const newSession: StaffSession = {
      user: found,
      role: 'SALES_STAFF',
      loginType: 'POS',
      sessionToken: `demo_pos_token_${Date.now()}`,
      loginTime: new Date().toISOString(),
    };

    try {
      localStorage.setItem(AUTH_STAFF_SESSION_KEY, JSON.stringify(newSession));
      localStorage.setItem(AUTH_ROLE_STORAGE_KEY, 'SALES_STAFF');
    } catch (e) {
      console.warn(e);
    }

    setStaffSession(newSession);
    setCurrentRole('SALES_STAFF');
    return { success: true };
  };

  /**
   * Logout Staff Session
   */
  const logoutStaff = async (): Promise<void> => {
    if (isLiveSupabaseConfigured) {
      await supabase.auth.signOut();
    }
    try {
      localStorage.removeItem(AUTH_STAFF_SESSION_KEY);
      localStorage.setItem(AUTH_ROLE_STORAGE_KEY, 'CUSTOMER');
    } catch (e) {
      console.warn(e);
    }
    setStaffSession(null);
    setCurrentRole('CUSTOMER');
    setSessionUser(null);
  };

  /**
   * Route Authorization Evaluator
   */
  const canAccessPath = (path: string): { allowed: boolean; redirectPath?: string; reason?: string } => {
    // Public routes
    if (path === '/admin/login' || path === '/pos/login' || path === '/login') {
      return { allowed: true };
    }

    // Customer storefront routes
    if (!path.startsWith('/admin')) {
      return { allowed: true };
    }

    // POS Terminal route
    if (path === '/admin/pos') {
      if (!staffSession && currentRole === 'CUSTOMER') {
        return {
          allowed: false,
          redirectPath: `/pos/login?redirect=${encodeURIComponent(path)}`,
          reason: 'Please log in with your Employee ID to access the POS Terminal.',
        };
      }
      return { allowed: true };
    }

    // Admin OS management routes (/admin, /admin/sales, /admin/products, etc.)
    if (!staffSession && currentRole === 'CUSTOMER') {
      return {
        allowed: false,
        redirectPath: `/admin/login?redirect=${encodeURIComponent(path)}`,
        reason: 'Please log in with Admin credentials to access the Management OS.',
      };
    }

    // If logged in as POS Staff, block from Admin Management routes!
    if (currentRole === 'SALES_STAFF' || (staffSession && staffSession.role === 'SALES_STAFF')) {
      return {
        allowed: false,
        redirectPath: '/admin/pos',
        reason: 'Access Restricted: POS counter staff cannot access administrative management pages.',
      };
    }

    // Owner, Admin, Manager have access
    return { allowed: true };
  };

  const signInWithPassword = async (email: string, pass: string) => {
    return loginAsAdmin(email, pass).then((res) => ({ error: res.success ? null : { message: res.error } }));
  };

  const signUp = async (email: string, pass: string, fullName: string, role: UserRole = 'CUSTOMER') => {
    if (!isLiveSupabaseConfigured) {
      return { error: null };
    }
    const { data, error } = await supabase.auth.signUp({
      email,
      password: pass,
      options: {
        data: { full_name: fullName, role },
      },
    });
    if (!error && data.user) {
      await supabase.from('profiles').insert({
        id: data.user.id,
        role,
        full_name: fullName,
        email,
      });
    }
    return { error };
  };

  const signOut = async () => {
    await logoutStaff();
  };

  // Find matching profile
  const currentProfile: Profile =
    staffSession?.user ||
    profiles.find((p) => p.role === currentRole) || {
      id: sessionUser?.id || `usr-${currentRole.toLowerCase()}`,
      role: currentRole,
      full_name: sessionUser?.user_metadata?.full_name || `${currentRole.replace('_', ' ')} Staff User`,
      email: sessionUser?.email || `${currentRole.toLowerCase()}@snsrice.com`,
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

  const isStaff = currentRole !== 'CUSTOMER';
  const isOwnerOrAdmin = currentRole === 'OWNER' || currentRole === 'ADMIN';
  const canAccessPOS = isOwnerOrAdmin || currentRole === 'MANAGER' || currentRole === 'SALES_STAFF';
  const canAccessInventory = isOwnerOrAdmin || currentRole === 'MANAGER' || currentRole === 'WAREHOUSE_STAFF';
  const canAccessProcurement = isOwnerOrAdmin || currentRole === 'MANAGER' || currentRole === 'WAREHOUSE_STAFF';
  const canAccessAnalytics = isOwnerOrAdmin || currentRole === 'MANAGER';

  return (
    <AuthContext.Provider
      value={{
        currentProfile,
        currentRole,
        staffSession,
        isStaffAuthenticated: Boolean(staffSession),
        switchRole,
        loginAsAdmin,
        loginAsEmployee,
        logoutStaff,
        canAccessPath,
        isAuthenticated: Boolean(staffSession || sessionUser || currentRole !== 'CUSTOMER'),
        isStaff,
        isOwnerOrAdmin,
        canAccessPOS,
        canAccessInventory,
        canAccessProcurement,
        canAccessAnalytics,
        signInWithPassword,
        signUp,
        signOut,
        isLiveAuth: isLiveSupabaseConfigured,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
