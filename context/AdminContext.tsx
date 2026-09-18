import React, { createContext, useContext, useState, useCallback, useEffect, useMemo } from 'react';
import type { AuditLogEntry, User } from '../types';
import { apiBackendService as backendService, ApiError } from '../services/apiBackend';
import { useTranslation } from '../i18n';
import { useAppContext } from './AppContext';
import { useLibrary } from './LibraryContext';

interface AdminContextType {
  users: User[];
  auditLog: AuditLogEntry[];
  isLoading: boolean;
  approveUser: (userId: string) => Promise<void>;
  rejectUser: (userId: string) => Promise<void>;
  promoteUser: (userId: string) => Promise<void>;
  demoteUser: (userId: string) => Promise<void>;
  updateUserAccess: (userId: string, allowedClasses: string[], hasEventAccess: boolean) => Promise<void>;
  deleteRejectedUsers: () => Promise<void>;
  renameTag: (tagType: 'dance' | 'move', oldName: string, newName: string) => Promise<void>;
  mergeTags: (tagType: 'dance' | 'move', sourceName: string, targetName: string) => Promise<void>;
  deleteTag: (tagType: 'dance' | 'move', name: string) => Promise<void>;
  renameCategory: (categoryType: 'class' | 'event', oldName: string, newName: string) => Promise<void>;
  mergeCategory: (categoryType: 'class' | 'event', sourceName: string, targetName: string) => Promise<void>;
  deleteCategory: (categoryType: 'class' | 'event', name: string) => Promise<void>;
}

const AdminContext = createContext<AdminContextType | undefined>(undefined);

export const AdminProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { t } = useTranslation();
  const { showToast } = useAppContext();
  const { refresh: refreshLibrary, reloadTaxonomy } = useLibrary();
  const [users, setUsers] = useState<User[]>([]);
  const [auditLog, setAuditLog] = useState<AuditLogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const reload = useCallback(async () => {
    try {
      const [userList, log] = await Promise.all([backendService.getUsers(), backendService.getAuditLog()]);
      setUsers(userList.data);
      setAuditLog(log.data);
    } catch (error) {
      console.error('Failed to load the admin data:', error);
      showToast(t('toasts.admin.loadFailed'), 'error');
    } finally {
      setIsLoading(false);
    }
  }, [showToast, t]);

  useEffect(() => {
    reload();
  }, [reload]);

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

  const value = useMemo<AdminContextType>(() => ({
    users,
    auditLog,
    isLoading,
    approveUser: userId => run(() => backendService.approveUser(userId), 'toasts.user.updated', 'toasts.user.update_failed'),
    rejectUser: userId => run(() => backendService.rejectUser(userId), 'toasts.user.updated', 'toasts.user.update_failed'),
    promoteUser: userId => run(() => backendService.promoteUser(userId), 'toasts.user.role_updated', 'toasts.user.role_update_failed'),
    demoteUser: userId => run(() => backendService.demoteUser(userId), 'toasts.user.role_updated', 'toasts.user.role_update_failed'),
    updateUserAccess: (userId, allowedClasses, hasEventAccess) =>
      run(() => backendService.updateUserAccess(userId, allowedClasses, hasEventAccess), 'toasts.user.access_updated', 'toasts.user.access_update_failed'),
    deleteRejectedUsers,
    renameTag: (tagType, oldName, newName) =>
      run(() => backendService.renameTag(tagType, oldName, newName), 'toasts.tags.updated', 'toasts.tags.update_failed', true),
    mergeTags: (tagType, sourceName, targetName) =>
      run(() => backendService.mergeTags(tagType, sourceName, targetName), 'toasts.tags.updated', 'toasts.tags.update_failed', true),
    deleteTag: (tagType, name) =>
      run(() => backendService.deleteTag(tagType, name), 'toasts.tags.updated', 'toasts.tags.update_failed', true),
    renameCategory: (categoryType, oldName, newName) =>
      run(() => backendService.renameCategory(categoryType, oldName, newName), 'toasts.categories.updated', 'toasts.categories.update_failed', true),
    mergeCategory: (categoryType, sourceName, targetName) =>
      run(() => backendService.mergeCategory(categoryType, sourceName, targetName), 'toasts.categories.updated', 'toasts.categories.update_failed', true),
    deleteCategory: (categoryType, name) =>
      run(() => backendService.deleteCategory(categoryType, name), 'toasts.categories.updated', 'toasts.categories.update_failed', true),
  }), [users, auditLog, isLoading, run, deleteRejectedUsers]);

  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
};

export const useAdmin = (): AdminContextType => {
  const context = useContext(AdminContext);
  if (!context) {
    throw new Error('useAdmin must be used within an AdminProvider');
  }
  return context;
};
