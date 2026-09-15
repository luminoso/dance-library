import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import type { AuditLogEntry, Toast, User } from '../types';
import { apiBackendService as backendService, ApiError } from '../services/apiBackend';
import { useTranslation } from '../i18n';
import { useAppContext } from './AppContext';
import { useLibrary } from './LibraryContext';

export type UserCommand =
  | { kind: 'approve' | 'reject' | 'promote' | 'demote'; user: User }
  | { kind: 'access'; user: User; allowedClasses: string[]; hasEventAccess: boolean }
  | { kind: 'deleteRejected' };

const USER_COMMAND_FAILURE: Record<UserCommand['kind'], string> = {
  approve: 'toasts.user.update_failed',
  reject: 'toasts.user.update_failed',
  promote: 'toasts.user.role_update_failed',
  demote: 'toasts.user.role_update_failed',
  access: 'toasts.user.access_update_failed',
  deleteRejected: 'toasts.user.delete_failed',
};

interface AdminContextType {
  users: User[];
  auditLog: AuditLogEntry[];
  runUserCommand: (command: UserCommand) => Promise<void>;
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
  const { refresh: refreshLibrary } = useLibrary();
  const [users, setUsers] = useState<User[]>([]);
  const [auditLog, setAuditLog] = useState<AuditLogEntry[]>([]);

  const reload = useCallback(async () => {
    try {
      const [userList, log] = await Promise.all([backendService.getUsers(), backendService.getAuditLog()]);
      setUsers(userList.data);
      setAuditLog(log.data);
    } catch (error) {
      console.error('Failed to load the admin data:', error);
      showToast(t('toasts.admin.loadFailed'), 'error');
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

  const runUserCommand = useCallback(async (command: UserCommand) => {
    try {
      let message: string;
      let type: Toast['type'] = 'success';
      switch (command.kind) {
        case 'approve':
          await backendService.approveUser(command.user.id);
          message = t('toasts.user.updated');
          break;
        case 'reject':
          await backendService.rejectUser(command.user.id);
          message = t('toasts.user.updated');
          break;
        case 'promote':
          await backendService.promoteUser(command.user.id);
          message = t('toasts.user.role_updated');
          break;
        case 'demote':
          await backendService.demoteUser(command.user.id);
          message = t('toasts.user.role_updated');
          break;
        case 'access':
          await backendService.updateUserAccess(command.user.id, command.allowedClasses, command.hasEventAccess);
          message = t('toasts.user.access_updated');
          break;
        case 'deleteRejected': {
          const { deletedCount } = await backendService.deleteAllRejectedUsers();
          message = deletedCount === 0 ? t('toasts.user.noRejectedUsers') : t('toasts.user.rejectedDeleted', { count: deletedCount });
          if (deletedCount === 0) type = 'info';
          break;
        }
      }
      await reload();
      showToast(message, type);
    } catch (error) {
      showCommandError(error, USER_COMMAND_FAILURE[command.kind]);
    }
  }, [t, reload, showToast, showCommandError]);

  // Tag and category writes change every Video that carried the name, so the Library reloads too.
  const runTaxonomyCommand = useCallback(async (write: () => Promise<void>, successKey: string, failureKey: string) => {
    try {
      await write();
      await Promise.all([reload(), refreshLibrary()]);
      showToast(t(successKey), 'success');
    } catch (error) {
      showCommandError(error, failureKey);
    }
  }, [t, reload, refreshLibrary, showToast, showCommandError]);

  const value: AdminContextType = {
    users,
    auditLog,
    runUserCommand,
    renameTag: (tagType, oldName, newName) =>
      runTaxonomyCommand(() => backendService.renameTag(tagType, oldName, newName), 'toasts.tags.updated', 'toasts.tags.update_failed'),
    mergeTags: (tagType, sourceName, targetName) =>
      runTaxonomyCommand(() => backendService.mergeTags(tagType, sourceName, targetName), 'toasts.tags.updated', 'toasts.tags.update_failed'),
    deleteTag: (tagType, name) =>
      runTaxonomyCommand(() => backendService.deleteTag(tagType, name), 'toasts.tags.updated', 'toasts.tags.update_failed'),
    renameCategory: (categoryType, oldName, newName) =>
      runTaxonomyCommand(() => backendService.renameCategory(categoryType, oldName, newName), 'toasts.categories.updated', 'toasts.categories.update_failed'),
    mergeCategory: (categoryType, sourceName, targetName) =>
      runTaxonomyCommand(() => backendService.mergeCategory(categoryType, sourceName, targetName), 'toasts.categories.updated', 'toasts.categories.update_failed'),
    deleteCategory: (categoryType, name) =>
      runTaxonomyCommand(() => backendService.deleteCategory(categoryType, name), 'toasts.categories.updated', 'toasts.categories.update_failed'),
  };

  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
};

export const useAdmin = (): AdminContextType => {
  const context = useContext(AdminContext);
  if (!context) {
    throw new Error('useAdmin must be used within an AdminProvider');
  }
  return context;
};
