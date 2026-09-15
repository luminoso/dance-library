import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import type { Toast, User } from '../types';
import { apiBackendService as backendService } from '../services/apiBackend';
import { getDanceStyleInfo } from '../services/geminiService';
import { useTranslation } from '../i18n';
import { loginBackendService } from '../services/login_backend';

interface GeminiInfo {
  isOpen: boolean;
  title: string;
  content: string;
  isLoading: boolean;
}

const CLOSED_GEMINI_INFO: GeminiInfo = { isOpen: false, title: '', content: '', isLoading: false };

interface AppContextType {
  user: User | null;
  login: (provider: 'google' | 'facebook' | 'outlook') => Promise<void>;
  logout: () => Promise<void>;
  toasts: Toast[];
  showToast: (message: string, type?: Toast['type'], duration?: number) => void;
  removeToast: (id: string) => void;
  geminiInfo: GeminiInfo;
  fetchAndShowDanceInfo: (danceName: string) => Promise<void>;
  closeGeminiInfo: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { t } = useTranslation();
  const [user, setUser] = useState<User | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [geminiInfo, setGeminiInfo] = useState<GeminiInfo>(CLOSED_GEMINI_INFO);

  const removeToast = useCallback((id: string) => {
    setToasts(current => current.filter(toast => toast.id !== id));
  }, []);

  const showToast = useCallback((message: string, type: Toast['type'] = 'info', duration: number = 4000) => {
    const id = crypto.randomUUID();
    setToasts(current => [...current, { id, message, type }]);
    setTimeout(() => removeToast(id), duration);
  }, [removeToast]);

  // Only an approved user is signed in; everyone else stays on the login screen with a toast.
  const rejectUnapproved = useCallback((status: string) => {
    setUser(null);
    if (status === 'pending') showToast(t('toasts.login.pending'), 'info');
    else if (status === 'new_pending') showToast(t('toasts.login.newUser'), 'info');
    else showToast(t('toasts.login.rejected'), 'error');
  }, [showToast, t]);

  useEffect(() => {
    return loginBackendService.onAuthStateChanged(async (firebaseUser) => {
      if (!firebaseUser) {
        setUser(null);
        return;
      }
      const { user: sessionUser } = await backendService.checkSession();
      if (sessionUser && sessionUser.status === 'approved') setUser(sessionUser);
      else if (sessionUser) rejectUnapproved(sessionUser.status);
      else setUser(null);
    });
  }, [rejectUnapproved]);

  const login = useCallback(async (provider: 'google' | 'facebook' | 'outlook') => {
    let authUser = null;
    try {
      switch (provider) {
        case 'google':
          authUser = await loginBackendService.signInWithGoogle();
          break;
        case 'facebook':
          authUser = await loginBackendService.signInWithFacebook();
          break;
        case 'outlook':
          authUser = await loginBackendService.signInWithOutlook();
          break;
      }
    } catch (error) {
      console.error(`Sign in with ${provider} failed`, error);
      showToast(t('toasts.login.failed'), 'error');
      return;
    }

    if (!authUser?.email || !authUser.displayName) {
      showToast(t('toasts.login.cancelled'), 'error');
      return;
    }

    const result = await backendService.login({ name: authUser.displayName, email: authUser.email });
    if (result.user && result.status === 'approved') {
      setUser(result.user);
      showToast(t('toasts.login.success', { name: result.user.name }), 'success');
    } else {
      rejectUnapproved(result.status);
    }
  }, [showToast, t, rejectUnapproved]);

  const logout = useCallback(async () => {
    // The sign-out must not depend on the audit call: once Firebase signs out there is no
    // bearer token left to authenticate it with, so it goes first and its failure is ignored.
    try {
      await backendService.logout();
    } catch (error) {
      console.error('Failed to record the logout:', error);
    }
    await loginBackendService.logout();
    setUser(null);
  }, []);

  const fetchAndShowDanceInfo = useCallback(async (danceName: string) => {
    setGeminiInfo({ isOpen: true, title: t('geminiModal.title', { danceName }), content: '', isLoading: true });
    let content: string;
    try {
      content = await getDanceStyleInfo(danceName);
    } catch (error) {
      console.error('Gemini fetch failed:', error);
      content = t('toasts.gemini.error');
    }
    setGeminiInfo(current => ({ ...current, content, isLoading: false }));
  }, [t]);

  const closeGeminiInfo = useCallback(() => setGeminiInfo(CLOSED_GEMINI_INFO), []);

  return (
    <AppContext.Provider value={{ user, login, logout, toasts, showToast, removeToast, geminiInfo, fetchAndShowDanceInfo, closeGeminiInfo }}>
      {children}
    </AppContext.Provider>
  );
};

export const useAppContext = (): AppContextType => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useAppContext must be used within an AppProvider');
  }
  return context;
};
