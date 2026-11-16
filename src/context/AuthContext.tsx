import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { AuthUser, UserRole } from '../models/user';

interface AuthContextValue {
  currentUser: AuthUser | null;
  currentUserRole: UserRole | null;
  ready: boolean;
  setSession: (user: AuthUser, role: UserRole) => void;
  updateCurrentUser: (user: AuthUser) => void;
  signOut: () => void;
}

const SESSION_KEY = 'campus-parking-session';
const AuthContext = createContext<AuthContextValue | null>(null);

function withoutPassword(user: AuthUser): AuthUser {
  const next = { ...user };
  delete next.password;
  return next;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [currentUserRole, setCurrentUserRole] = useState<UserRole | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(SESSION_KEY)
      .then((raw) => {
        if (!raw) return;
        const saved = JSON.parse(raw) as { user: AuthUser; role: UserRole };
        if (saved.user && saved.role) {
          setCurrentUser(withoutPassword(saved.user));
          setCurrentUserRole(saved.role);
        }
      })
      .catch(() => undefined)
      .finally(() => setReady(true));
  }, []);

  const persist = (user: AuthUser, role: UserRole) => {
    AsyncStorage.setItem(SESSION_KEY, JSON.stringify({ user: withoutPassword(user), role })).catch(() => undefined);
  };

  const setSession = (user: AuthUser, role: UserRole) => {
    const safe = withoutPassword(user);
    setCurrentUser(safe);
    setCurrentUserRole(role);
    persist(safe, role);
  };

  const updateCurrentUser = (user: AuthUser) => {
    const safe = withoutPassword(user);
    setCurrentUser(safe);
    setCurrentUserRole(user.user_type);
    persist(safe, user.user_type);
  };

  const signOut = () => {
    setCurrentUser(null);
    setCurrentUserRole(null);
    AsyncStorage.removeItem(SESSION_KEY).catch(() => undefined);
  };

  return (
    <AuthContext.Provider value={{ currentUser, currentUserRole, ready, setSession, updateCurrentUser, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return value;
}
