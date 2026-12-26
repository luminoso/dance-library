import React, { createContext, useContext, useState, useCallback, useEffect, useMemo } from 'react';
import type { User } from '../types';
import { apiBackendService as backendService, ApiError } from '../services/apiBackend';
import { useTranslation } from '../i18n';
import { useAppContext } from './AppContext';
import { useLibrary } from './LibraryContext';

interface AdminContextType {
  users: User[];
  isLoading: boolean;
  reload: () => Promise<void>;
  approveUser: (userId: string) => Promise<void>;
  rejectUser: (userId: string) => Promise<void>;
  promoteUser: (userId: string) => Promise<void>;
  demoteUser: (userId: string) => Promise<void>;
  updateUserAccess: (userId: string, allowedClasses: string[], hasEventAccess: boolean) => Promise<void>;
  deleteRejectedUsers: () => Promise<void>;
  renameTag: (tagType: 'dance' | 'move', oldName: string, newName: string, dance?: string) => Promise<void>;
  mergeTags: (tagType: 'dance' | 'move', sourceName: string, targetName: string, dance?: string) => Promise<void>;
  deleteTag: (tagType: 'dance' | 'move', name: string, dance?: string) => Promise<void>;
  renameCategory: (categoryType: 'class' | 'event', oldName: string, newName: string) => Promise<void>;
  mergeCategory: (categoryType: 'class' | 'event', sourceName: string, targetName: string) => Promise<void>;
  /** Resolves to how many videos the delete would make public when it needs makePublic first, else to 0. */
  deleteCategory: (categoryType: 'class' | 'event', name: string, makePublic: boolean) => Promise<number>;
}

const AdminContext = createContext<AdminContextType | undefined>(undefined);

export const AdminProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { t } = useTranslation();
  const { showToast } = useAppContext();
  const { refresh: refreshLibrary, reloadTaxonomy } = useLibrary();
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const reload = useCallback(async () => {
    try {
      setUsers((await backendService.getUsers()).data);
    } catch (error) {
      console.error('Failed to load the users:', error);
      showToast(t('toasts.admin.loadFailed'), 'error');
    } finally {
      setIsLoading(false);
    }
  }, [showToast, t]);

  // Once per session, for the pending count; Manage users reloads when it opens. Not keyed on
  // reload, which changes with the language.
  useEffect(() => {
    reload();
  }, []);

  const showCommandError = useCallback((error: unknown, failureKey: string) => {
    console.error('Admin command failed:', error);
    const denied = error instanceof ApiError && error.status === 403;
    showToast(t(denied ? 'toasts.auth.permissionDenied' : failureKey), 'error');
  }, [showToast, t]);

  // A tag or category write changes every Video that carried the name, so the Library reloads too.
  const run = useCallback(async (
    write: () => Promise<void>,
    successKey: string,
    failureKey: string,
    touchesLibrary = false
  ) => {
    try {
      await write();
      await Promise.all(touchesLibrary ? [reload(), refreshLibrary(), reloadTaxonomy()] : [reload()]);
      showToast(t(successKey), 'success');
    } catch (error) {
      showCommandError(error, failureKey);
    }
  }, [t, reload, refreshLibrary, reloadTaxonomy, showToast, showCommandError]);

  const deleteRejectedUsers = useCallback(async () => {
    try {
      const { deletedCount } = await backendService.deleteAllRejectedUsers();
      await reload();
      if (deletedCount === 0) showToast(t('toasts.user.noRejectedUsers'), 'info');
      else showToast(t('toasts.user.rejectedDeleted', { count: deletedCount }), 'success');
    } catch (error) {
      showCommandError(error, 'toasts.user.delete_failed');
    }
  }, [t, reload, showToast, showCommandError]);

  const deleteCategory = useCallback(async (categoryType: 'class' | 'event', name: string, makePublic: boolean) => {
    try {
      const becomesPublic = await backendService.deleteCategory(categoryType, name, makePublic);
      if (becomesPublic > 0) return becomesPublic;
      await Promise.all([reload(), refreshLibrary(), reloadTaxonomy()]);
      showToast(t('toasts.categories.updated'), 'success');
    } catch (error) {
      showCommandError(error, 'toasts.categories.update_failed');
    }
    return 0;
  }, [t, reload, refreshLibrary, reloadTaxonomy, showToast, showCommandError]);

  const value = useMemo<AdminContextType>(() => ({
    users,
    isLoading,
    reload,
    approveUser: userId => run(() => backendService.approveUser(userId), 'toasts.user.updated', 'toasts.user.update_failed'),
    rejectUser: userId => run(() => backendService.rejectUser(userId), 'toasts.user.updated', 'toasts.user.update_failed'),
    promoteUser: userId => run(() => backendService.promoteUser(userId), 'toasts.user.role_updated', 'toasts.user.role_update_failed'),
    demoteUser: userId => run(() => backendService.demoteUser(userId), 'toasts.user.role_updated', 'toasts.user.role_update_failed'),
    updateUserAccess: (userId, allowedClasses, hasEventAccess) =>
      run(() => backendService.updateUserAccess(userId, allowedClasses, hasEventAccess), 'toasts.user.access_updated', 'toasts.user.access_update_failed'),
    deleteRejectedUsers,
    renameTag: (tagType, oldName, newName, dance) =>
      run(() => backendService.renameTag(tagType, oldName, newName, dance), 'toasts.tags.updated', 'toasts.tags.update_failed', true),
    mergeTags: (tagType, sourceName, targetName, dance) =>
      run(() => backendService.mergeTags(tagType, sourceName, targetName, dance), 'toasts.tags.updated', 'toasts.tags.update_failed', true),
    deleteTag: (tagType, name, dance) =>
      run(() => backendService.deleteTag(tagType, name, dance), 'toasts.tags.updated', 'toasts.tags.update_failed', true),
    renameCategory: (categoryType, oldName, newName) =>
      run(() => backendService.renameCategory(categoryType, oldName, newName), 'toasts.categories.updated', 'toasts.categories.update_failed', true),
    mergeCategory: (categoryType, sourceName, targetName) =>
      run(() => backendService.mergeCategory(categoryType, sourceName, targetName), 'toasts.categories.updated', 'toasts.categories.update_failed', true),
    deleteCategory,
  }), [users, isLoading, reload, run, deleteRejectedUsers, deleteCategory]);

  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
};

export const useAdmin = (): AdminContextType => {
  const context = useContext(AdminContext);
  if (!context) {
    throw new Error('useAdmin must be used within an AdminProvider');
  }
  return context;
};
