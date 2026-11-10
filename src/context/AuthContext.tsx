import { createContext, ReactNode, useContext, useState } from 'react';
import { AuthUser, UserRole } from '../models/user';

interface AuthContextValue {
  currentUser: AuthUser | null;
  currentUserRole: UserRole | null;
  setSession: (user: AuthUser, role: UserRole) => void;
  updateCurrentUser: (user: AuthUser) => void;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [currentUserRole, setCurrentUserRole] = useState<UserRole | null>(null);

  const setSession = (user: AuthUser, role: UserRole) => {
    setCurrentUser(user);
    setCurrentUserRole(role);
  };

  const updateCurrentUser = (user: AuthUser) => {
    setCurrentUser(user);
  };

  const signOut = () => {
    setCurrentUser(null);
    setCurrentUserRole(null);
  };

  return (
    <AuthContext.Provider value={{ currentUser, currentUserRole, setSession, updateCurrentUser, signOut }}>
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
