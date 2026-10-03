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

const SIGN_IN = {
  google: () => loginBackendService.signInWithGoogle(),
  facebook: () => loginBackendService.signInWithFacebook(),
  outlook: () => loginBackendService.signInWithOutlook(),
};

export type SignInOutcome = 'pending' | 'rejected';

interface AppContextType {
  user: User | null;
  signInOutcome: SignInOutcome | null;
  login: (provider: 'google' | 'facebook' | 'outlook') => Promise<void>;
  checkAgain: () => Promise<void>;
  logout: () => Promise<void>;
  toasts: Toast[];
  showToast: (message: string, type?: Toast['type']) => void;
  removeToast: (id: string) => void;
  geminiInfo: GeminiInfo;
  fetchAndShowDanceInfo: (danceName: string) => Promise<void>;
  closeGeminiInfo: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { t } = useTranslation();
  const [user, setUser] = useState<User | null>(null);
  const [signInOutcome, setSignInOutcome] = useState<SignInOutcome | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [geminiInfo, setGeminiInfo] = useState<GeminiInfo>(CLOSED_GEMINI_INFO);

  const removeToast = useCallback((id: string) => {
    setToasts(current => current.filter(toast => toast.id !== id));
  }, []);

  const showToast = useCallback((message: string, type: Toast['type'] = 'info') => {
    const id = crypto.randomUUID();
    const duration = type === 'error' ? 10000 : 4000;
    setToasts(current => [...current, { id, message, type, duration }]);
    setTimeout(() => removeToast(id), duration);
  }, [removeToast]);

  // Only an approved user is signed in; everyone else stays on the login screen, which explains the outcome.
  const rejectUnapproved = useCallback((status: string) => {
    setUser(null);
    setSignInOutcome(status === 'rejected' ? 'rejected' : 'pending');
  }, []);

  const checkSession = useCallback(async () => {
    const { user: sessionUser } = await backendService.checkSession();
    if (sessionUser && sessionUser.status === 'approved') {
      setUser(sessionUser);
      setSignInOutcome(null);
    } else if (sessionUser) {
      rejectUnapproved(sessionUser.status);
    } else {
      setUser(null);
    }
    return sessionUser?.status;
  }, [rejectUnapproved]);

  useEffect(() => {
    return loginBackendService.onAuthStateChanged(async (firebaseUser) => {
      if (!firebaseUser) {
        setUser(null);
        return;
      }
      await checkSession();
    });
  }, [checkSession]);

  const checkAgain = useCallback(async () => {
    try {
      if (await checkSession() === 'pending') showToast(t('toasts.login.pending'), 'info');
    } catch (error) {
      console.error('Failed to check the sign-in status:', error);
      showToast(t('toasts.login.checkFailed'), 'error');
    }
  }, [checkSession, showToast, t]);

  const login = useCallback(async (provider: 'google' | 'facebook' | 'outlook') => {
    let authUser = null;
    try {
      authUser = await SIGN_IN[provider]();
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
      setSignInOutcome(null);
      showToast(t('toasts.login.success', { name: result.user.name }), 'success');
    } else {
      rejectUnapproved(result.status);
    }
  }, [showToast, t, rejectUnapproved]);

  const logout = useCallback(async () => {
    // The sign-out must not depend on the audit call: once Firebase signs out there is no
    // bearer token left to authenticate it with, so it goes first and its failure is ignored.
    // A pending or refused account never signed in to the app, so it has no logout to record.
    if (user) {
      try {
        await backendService.logout();
      } catch (error) {
        console.error('Failed to record the logout:', error);
      }
    }
    await loginBackendService.logout();
    setUser(null);
    setSignInOutcome(null);
  }, [user]);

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
    <AppContext.Provider value={{ user, signInOutcome, login, checkAgain, logout, toasts, showToast, removeToast, geminiInfo, fetchAndShowDanceInfo, closeGeminiInfo }}>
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
