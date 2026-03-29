import React, { createContext, useContext, useState, useEffect } from 'react';
import { deriveKey } from '../services/cryptoService.ts';

interface AuthContextType {
  user: string | null;
  sessionToken: string | null;
  encryptionKey: CryptoKey | null;
  isRestoringSession: boolean;
  login: (username: string, key: CryptoKey, sessionToken: string) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<string | null>(localStorage.getItem('biovault_user'));
  const [sessionToken, setSessionToken] = useState<string | null>(localStorage.getItem('biovault_session'));
  const [encryptionKey, setEncryptionKey] = useState<CryptoKey | null>(null);
  const [isRestoringSession, setIsRestoringSession] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function restoreSession() {
      if (!user) {
        if (!cancelled) {
          setEncryptionKey(null);
          setIsRestoringSession(false);
        }
        return;
      }

      try {
        const salt = new TextEncoder().encode(user.padEnd(16, '0'));
        const key = await deriveKey('biovault-default-passphrase', salt);

        if (!cancelled) {
          setEncryptionKey(key);
        }
      } catch (error) {
        console.error('Failed to restore BioVault session:', error);
        if (!cancelled) {
          setUser(null);
          setEncryptionKey(null);
          localStorage.removeItem('biovault_user');
        }
      } finally {
        if (!cancelled) {
          setIsRestoringSession(false);
        }
      }
    }

    restoreSession();

    return () => {
      cancelled = true;
    };
  }, [user]);

  const login = (username: string, key: CryptoKey, nextSessionToken: string) => {
    setUser(username);
    setSessionToken(nextSessionToken);
    setEncryptionKey(key);
    setIsRestoringSession(false);
    localStorage.setItem('biovault_user', username);
    localStorage.setItem('biovault_session', nextSessionToken);
  };

  const logout = () => {
    setUser(null);
    setSessionToken(null);
    setEncryptionKey(null);
    setIsRestoringSession(false);
    localStorage.removeItem('biovault_user');
    localStorage.removeItem('biovault_session');
  };

  return (
    <AuthContext.Provider value={{ user, sessionToken, encryptionKey, isRestoringSession, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
