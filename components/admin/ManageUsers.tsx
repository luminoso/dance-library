import React, { useState, useMemo } from 'react';
import type { User } from '../../types';
import ApproveIcon from '../icons/ApproveIcon';
import RejectIcon from '../icons/RejectIcon';
import PromoteIcon from '../icons/PromoteIcon';
import DemoteIcon from '../icons/DemoteIcon';
import DeleteIcon from '../icons/DeleteIcon';
import EditIcon from '../icons/EditIcon';
import SearchIcon from '../icons/SearchIcon';
import Modal from '../common/Modal';
import DropdownMenu, { type DropdownMenuItem } from '../common/DropdownMenu';
import { useTranslation } from '../../i18n';
import { useAppContext } from '../../context/AppContext';
import { useLibrary } from '../../context/LibraryContext';
import { useAdmin } from '../../context/AdminContext';

type StatusFilter = 'all' | 'pending' | 'approved' | 'rejected';
type PermissionFilter = 'all' | 'admin' | 'events' | string;

const ManageUsers: React.FC = () => {
  const { t } = useTranslation();
  const { user: currentUser } = useAppContext();
  const { uniqueClassLevels } = useLibrary();
  const { users, runUserCommand } = useAdmin();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('pending');
  const [emailSearch, setEmailSearch] = useState('');
  const [permissionFilter, setPermissionFilter] = useState<PermissionFilter>('all');
  const [modalState, setModalState] = useState<{
    action: 'promote' | 'demote' | 'deleteAllRejected' | 'manageAccess' | null;
    user: User | null;
  }>({ action: null, user: null });

  const [accessForm, setAccessForm] = useState<{ allowedClasses: string[], hasEventAccess: boolean }>({ allowedClasses: [], hasEventAccess: false });

  const openAccessModal = (user: User) => {
    setAccessForm({
      allowedClasses: user.allowedClasses || [],
      hasEventAccess: user.hasEventAccess || false
    });
    setModalState({ action: 'manageAccess', user });
  };

  const handleAccessChange = (field: 'hasEventAccess', value: boolean) => {
    setAccessForm(prev => ({ ...prev, [field]: value }));
  };

  const handleClassToggle = (className: string) => {
    setAccessForm(prev => {
      const current = prev.allowedClasses;
      if (current.includes(className)) {
        return { ...prev, allowedClasses: current.filter(c => c !== className) };
      } else {
        return { ...prev, allowedClasses: [...current, className] };
      }
    });
  };

  const filteredUsers = useMemo(() => {
    let result = [...users].sort((a, b) => a.name.localeCompare(b.name));

    // Filter by status
    if (statusFilter !== 'all') {
      result = result.filter(user => user.status === statusFilter);
    }

    // Filter by email search
    if (emailSearch.trim()) {
      const searchLower = emailSearch.toLowerCase().trim();
      result = result.filter(user => user.email.toLowerCase().includes(searchLower));
    }

    // Filter by permission
    if (permissionFilter !== 'all') {
      if (permissionFilter === 'admin') {
        result = result.filter(user => user.role === 'admin');
      } else if (permissionFilter === 'events') {
        result = result.filter(user => user.hasEventAccess);
      } else {
        // Filter by specific class level
        result = result.filter(user => user.allowedClasses?.includes(permissionFilter));
      }
    }

    return result;
  }, [users, statusFilter, emailSearch, permissionFilter]);

  const getActionsForUser = (user: User): DropdownMenuItem[] => {
    const actions: DropdownMenuItem[] = [];

    if (user.status === 'pending') {
      actions.push({
        label: t('manageUsers.approve'),
        icon: <ApproveIcon />,
        onClick: () => runUserCommand({ kind: 'approve', user }),
      });
      actions.push({
        label: t('manageUsers.reject'),
        icon: <RejectIcon />,
        onClick: () => runUserCommand({ kind: 'reject', user }),
        isDestructive: true,
      });
    }

    if (user.status === 'rejected') {
      actions.push({
        label: t('manageUsers.approve'),
        icon: <ApproveIcon />,
        onClick: () => runUserCommand({ kind: 'approve', user }),
      });
    }

    if (user.status === 'approved' && currentUser && user.id !== currentUser.id) {
      actions.push({
        label: t('manageUsers.access'),
        icon: <EditIcon />,
        onClick: () => openAccessModal(user),
      });

      if (user.role === 'user') {
        actions.push({
          label: t('manageUsers.promote'),
          icon: <PromoteIcon />,
          onClick: () => setModalState({ action: 'promote', user }),
          isPromote: true,
        });
      }

      if (user.role === 'admin') {
        actions.push({
          label: t('manageUsers.demote'),
          icon: <DemoteIcon />,
          onClick: () => setModalState({ action: 'demote', user }),
          isDestructive: true,
        });
      }

      actions.push({
        label: t('manageUsers.revoke'),
        icon: <RejectIcon />,
        onClick: () => runUserCommand({ kind: 'reject', user }),
        isDestructive: true,
      });
    }

    return actions;
  };

  const StatusBadge: React.FC<{ status: User['status'] }> = ({ status }) => {
    const statusMap = {
      pending: 'bg-yellow-500/20 text-yellow-300',
      approved: 'bg-green-500/20 text-green-300',
      rejected: 'bg-red-500/20 text-red-300',
    };
    return (
      <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${statusMap[status]}`}>
        {t(`manageUsers.status.${status}`)}
      </span>
    );
  };

  const RoleBadge: React.FC<{ role: User['role'] }> = ({ role }) => {
    if (role === 'admin') {
      return (
        <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-blue-500/20 text-blue-300">
          {t('manageUsers.role.admin')}
        </span>
      );
    }
    return null;
  };

  const UserTags: React.FC<{ user: User }> = ({ user }) => {
    const classes = user.allowedClasses || [];
    const maxVisibleClasses = 2;
    const visibleClasses = classes.slice(0, maxVisibleClasses);
    const remainingCount = classes.length - maxVisibleClasses;

    return (
      <div className="flex flex-wrap items-center gap-1.5">
        <StatusBadge status={user.status} />
        <RoleBadge role={user.role} />
        {user.hasEventAccess && (
          <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-purple-500/20 text-purple-300">
            {t('manageUsers.tags.events')}
          </span>
        )}
        {visibleClasses.map(cls => (
          <span key={cls} className="px-2 py-0.5 text-xs font-medium rounded-full bg-slate-600 text-slate-300">
            {cls}
          </span>
        ))}
        {remainingCount > 0 && (
          <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-slate-700 text-slate-400">
            {t('manageUsers.tags.moreClasses', { count: remainingCount })}
          </span>
        )}
      </div>
    );
  };

  return (
    <>
      <div className="max-w-4xl mx-auto p-4 md:p-8 bg-slate-800 rounded-lg shadow-2xl">
        <h2 className="text-3xl font-bold mb-6 text-blue-400">{t('manageUsers.title')}</h2>

        {/* Search and Permission Filters */}
        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <div className="relative flex-1">
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder={t('manageUsers.filters.searchEmail')}
              value={emailSearch}
              onChange={(e) => setEmailSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-700/50 border border-slate-600 rounded-md text-slate-200 placeholder-slate-400 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            />
          </div>
          <select
            value={permissionFilter}
            onChange={(e) => setPermissionFilter(e.target.value)}
            className="px-3 py-2 bg-slate-700/50 border border-slate-600 rounded-md text-slate-200 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
          >
            <option value="all">{t('manageUsers.filters.allPermissions')}</option>
            <option value="admin">{t('manageUsers.filters.adminOnly')}</option>
            <option value="events">{t('manageUsers.filters.hasEventAccess')}</option>
            {uniqueClassLevels.map(cls => (
              <option key={cls} value={cls}>{cls}</option>
            ))}
          </select>
        </div>

        {/* Status Tabs */}
        <div className="flex items-center justify-between gap-2 mb-6 border-b border-slate-700">
          <div className="flex items-center gap-2">
            <FilterButton label={t('manageUsers.filters.pending')} filter="pending" activeFilter={statusFilter} onClick={setStatusFilter} />
            <FilterButton label={t('manageUsers.filters.approved')} filter="approved" activeFilter={statusFilter} onClick={setStatusFilter} />
            <FilterButton label={t('manageUsers.filters.rejected')} filter="rejected" activeFilter={statusFilter} onClick={setStatusFilter} />
            <FilterButton label={t('manageUsers.filters.all')} filter="all" activeFilter={statusFilter} onClick={setStatusFilter} />
          </div>
          {users.filter(u => u.status === 'rejected').length > 0 && (
            <button
              onClick={() => setModalState({ action: 'deleteAllRejected', user: null })}
              className="px-3 py-1.5 bg-red-500/20 text-red-300 hover:bg-red-500/30 rounded-md text-sm font-medium transition-colors flex items-center gap-2"
            >
              <DeleteIcon />
              <span className="hidden sm:inline">{t('manageUsers.deleteAllRejected')}</span>
            </button>
          )}
        </div>

        <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-2">
          {filteredUsers.length > 0 ? filteredUsers.map(user => (
            <div key={user.id} className="flex items-center justify-between bg-slate-700/50 p-3 rounded-md gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-shrink">
                    <p className="font-medium text-slate-200 truncate">{user.name}</p>
                    <p className="text-sm text-slate-400 truncate">{user.email}</p>
                  </div>
                </div>
                <div className="mt-2">
                  <UserTags user={user} />
                </div>
              </div>
              <DropdownMenu items={getActionsForUser(user)} />
            </div>
          )) : (
            <p className="text-slate-500 text-center py-8">{t('manageUsers.noUsers')}</p>
          )}
        </div>
      </div>

      {modalState.action === 'promote' && modalState.user && (
        <Modal
          title={t('manageUsers.promoteModal.title', { userName: modalState.user.name })}
          onClose={() => setModalState({ action: null, user: null })}
          onConfirm={() => {
            if (modalState.user) runUserCommand({ kind: 'promote', user: modalState.user });
            setModalState({ action: null, user: null });
          }}
          confirmLabel={t('manageUsers.promote')}
        >
          <p className="text-slate-400">{t('manageUsers.promoteModal.description')}</p>
        </Modal>
      )}

      {modalState.action === 'demote' && modalState.user && (
        <Modal
          title={t('manageUsers.demoteModal.title', { userName: modalState.user.name })}
          onClose={() => setModalState({ action: null, user: null })}
          onConfirm={() => {
            if (modalState.user) runUserCommand({ kind: 'demote', user: modalState.user });
            setModalState({ action: null, user: null });
          }}
          confirmLabel={t('manageUsers.demote')}
          isDestructive
        >
          <p className="text-slate-400">{t('manageUsers.demoteModal.description')}</p>
          <p className="mt-2 font-semibold text-red-400">{t('common.undoneWarning')}</p>
        </Modal>
      )}

      {modalState.action === 'deleteAllRejected' && (
        <Modal
          title={t('manageUsers.deleteAllRejectedModal.title')}
          onClose={() => setModalState({ action: null, user: null })}
          onConfirm={() => {
            runUserCommand({ kind: 'deleteRejected' });
            setModalState({ action: null, user: null });
          }}
          confirmLabel={t('common.delete')}
          isDestructive
        >
          <p className="text-slate-400">{t('manageUsers.deleteAllRejectedModal.description')}</p>
          <p className="mt-2 text-slate-300">{t('manageUsers.deleteAllRejectedModal.count', { count: users.filter(u => u.status === 'rejected').length })}</p>
          <p className="mt-2 font-semibold text-red-400">{t('common.undoneWarning')}</p>
        </Modal>
      )}

      {modalState.action === 'manageAccess' && modalState.user && (
        <Modal
          title={t('manageUsers.accessModal.title', { userName: modalState.user.name })}
          onClose={() => setModalState({ action: null, user: null })}
          onConfirm={() => {
            if (modalState.user) {
              runUserCommand({ kind: 'access', user: modalState.user, allowedClasses: accessForm.allowedClasses, hasEventAccess: accessForm.hasEventAccess });
            }
            setModalState({ action: null, user: null });
          }}
          confirmLabel={t('common.save')}
        >
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="eventAccess"
                checked={accessForm.hasEventAccess}
                onChange={(e) => handleAccessChange('hasEventAccess', e.target.checked)}
                className="w-4 h-4 rounded border-slate-600 bg-slate-700 text-blue-500 focus:ring-blue-500 focus:ring-offset-slate-800"
              />
              <label htmlFor="eventAccess" className="text-slate-200">{t('manageUsers.accessModal.hasEventAccess')}</label>
            </div>

            <div>
              <h4 className="text-sm font-semibold text-slate-400 mb-2">{t('manageUsers.accessModal.allowedClasses')}</h4>
              <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto p-2 bg-slate-900/50 rounded-md">
                {uniqueClassLevels.map(cls => (
                  <div key={cls} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id={`class-${cls}`}
                      checked={accessForm.allowedClasses.includes(cls)}
                      onChange={() => handleClassToggle(cls)}
                      className="w-4 h-4 rounded border-slate-600 bg-slate-700 text-blue-500 focus:ring-blue-500 focus:ring-offset-slate-800"
                    />
                    <label htmlFor={`class-${cls}`} className="text-sm text-slate-300">{cls}</label>
                  </div>
                ))}
                {uniqueClassLevels.length === 0 && (
                  <p className="text-xs text-slate-500 col-span-2">{t('manageUsers.accessModal.noClasses')}</p>
                )}
              </div>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
};

const FilterButton: React.FC<{ label: string, filter: StatusFilter, activeFilter: StatusFilter, onClick: (f: StatusFilter) => void }> = ({ label, filter, activeFilter, onClick }) => (
  <button
    onClick={() => onClick(filter)}
    className={`px-4 py-2 text-sm font-semibold rounded-t-md transition-colors ${activeFilter === filter
      ? 'bg-slate-800 text-blue-400 border-b-2 border-blue-500'
      : 'text-slate-400 hover:text-white'
      }`}
  >
    {label}
  </button>
);

export default ManageUsers;
