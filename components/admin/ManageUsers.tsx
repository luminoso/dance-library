import React, { useState, useMemo } from 'react';
import type { User } from '../../types';
import ApproveIcon from '../icons/ApproveIcon';
import RejectIcon from '../icons/RejectIcon';
import PromoteIcon from '../icons/PromoteIcon';
import DemoteIcon from '../icons/DemoteIcon';
import DeleteIcon from '../icons/DeleteIcon';
import EditIcon from '../icons/EditIcon';
import SearchIcon from '../icons/SearchIcon';
import Button from '../common/Button';
import Modal from '../common/Modal';
import TabButton from '../common/TabButton';
import DropdownMenu, { type DropdownMenuItem } from '../common/DropdownMenu';
import { useTranslation } from '../../i18n';
import { useAppContext } from '../../context/AppContext';
import { useLibrary } from '../../context/LibraryContext';
import { useAdmin } from '../../context/AdminContext';

type StatusFilter = 'all' | 'pending' | 'approved' | 'rejected';
type PermissionFilter = 'all' | 'admin' | 'events' | string;

const FIELD_CLASS = 'w-full bg-base border border-hairline rounded-control py-2 px-4 text-body';
const BADGE_CLASS = 'px-3 py-1 text-micro rounded-full';
const NEUTRAL_BADGE_CLASS = `bg-raised text-ink-muted ${BADGE_CLASS}`;
const CHECKBOX_CLASS = 'w-4 h-4 rounded-control border border-hairline bg-base accent-signal';

const ManageUsers: React.FC = () => {
  const { t } = useTranslation();
  const { user: currentUser } = useAppContext();
  const { taxonomy } = useLibrary();
  const { users, isLoading, approveUser, rejectUser, promoteUser, demoteUser, updateUserAccess, deleteRejectedUsers } = useAdmin();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('pending');
  const [emailSearch, setEmailSearch] = useState('');
  const [permissionFilter, setPermissionFilter] = useState<PermissionFilter>('all');
  const [isPending, setIsPending] = useState(false);
  const [modalState, setModalState] = useState<{
    action: 'promote' | 'demote' | 'deleteAllRejected' | 'manageAccess' | null;
    user: User | null;
  }>({ action: null, user: null });

  const [accessForm, setAccessForm] = useState<{ allowedClasses: string[], hasEventAccess: boolean }>({ allowedClasses: [], hasEventAccess: false });

  const closeModal = () => setModalState({ action: null, user: null });

  const runCommand = async (command: Promise<void>) => {
    setIsPending(true);
    await command;
    setIsPending(false);
    closeModal();
  };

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

  const rejectedCount = users.filter(u => u.status === 'rejected').length;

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
        onClick: () => approveUser(user.id),
      });
      actions.push({
        label: t('manageUsers.reject'),
        icon: <RejectIcon />,
        onClick: () => rejectUser(user.id),
        isDestructive: true,
      });
    }

    if (user.status === 'rejected') {
      actions.push({
        label: t('manageUsers.approve'),
        icon: <ApproveIcon />,
        onClick: () => approveUser(user.id),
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
        onClick: () => rejectUser(user.id),
        isDestructive: true,
      });
    }

    return actions;
  };

  const StatusBadge: React.FC<{ status: User['status'] }> = ({ status }) => {
    const statusMap = {
      pending: NEUTRAL_BADGE_CLASS,
      approved: `bg-ok/15 text-ok ${BADGE_CLASS}`,
      rejected: `bg-error/15 text-error ${BADGE_CLASS}`,
    };
    return (
      <span className={statusMap[status]}>
        {t(`manageUsers.status.${status}`)}
      </span>
    );
  };

  const UserTags: React.FC<{ user: User }> = ({ user }) => {
    const classes = user.allowedClasses || [];
    const maxVisibleClasses = 2;
    const visibleClasses = classes.slice(0, maxVisibleClasses);
    const remainingCount = classes.length - maxVisibleClasses;

    return (
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={user.status} />
        {user.role === 'admin' && (
          <span className={NEUTRAL_BADGE_CLASS}>{t('manageUsers.role.admin')}</span>
        )}
        {user.hasEventAccess && (
          <span className={NEUTRAL_BADGE_CLASS}>{t('manageUsers.tags.events')}</span>
        )}
        {visibleClasses.map(cls => (
          <span key={cls} className={NEUTRAL_BADGE_CLASS}>{cls}</span>
        ))}
        {remainingCount > 0 && (
          <span className={`${NEUTRAL_BADGE_CLASS} tabular-nums`}>
            {t('manageUsers.tags.moreClasses', { count: remainingCount })}
          </span>
        )}
      </div>
    );
  };

  return (
    <>
      <div className="bg-surface border border-hairline rounded-control p-6">
        <h1 className="text-display mb-6">{t('manageUsers.title')}</h1>

        <div className="flex flex-col sm:flex-row gap-4 mb-4">
          <div className="relative flex-1">
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-muted" />
            <input
              type="text"
              id="userEmailSearch"
              aria-label={t('manageUsers.filters.searchEmail')}
              placeholder={t('manageUsers.filters.searchEmail')}
              value={emailSearch}
              onChange={(e) => setEmailSearch(e.target.value)}
              className={`${FIELD_CLASS} pl-12`}
            />
          </div>
          <select
            value={permissionFilter}
            aria-label={t('manageUsers.filters.allPermissions')}
            onChange={(e) => setPermissionFilter(e.target.value)}
            className={`${FIELD_CLASS} sm:w-56 shrink-0`}
          >
            <option value="all">{t('manageUsers.filters.allPermissions')}</option>
            <option value="admin">{t('manageUsers.filters.adminOnly')}</option>
            <option value="events">{t('manageUsers.filters.hasEventAccess')}</option>
            {taxonomy.classLevels.map(({ name }) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between gap-4 mb-6 border-b border-hairline">
          <div role="tablist" className="flex items-center gap-2 overflow-x-auto">
            <TabButton label={t('manageUsers.filters.pending')} isActive={statusFilter === 'pending'} onClick={() => setStatusFilter('pending')} />
            <TabButton label={t('manageUsers.filters.approved')} isActive={statusFilter === 'approved'} onClick={() => setStatusFilter('approved')} />
            <TabButton label={t('manageUsers.filters.rejected')} isActive={statusFilter === 'rejected'} onClick={() => setStatusFilter('rejected')} />
            <TabButton label={t('manageUsers.filters.all')} isActive={statusFilter === 'all'} onClick={() => setStatusFilter('all')} />
          </div>
          {rejectedCount > 0 && (
            <Button
              variant="danger"
              size="sm"
              icon={<DeleteIcon />}
              className="mb-2 whitespace-nowrap"
              onClick={() => setModalState({ action: 'deleteAllRejected', user: null })}
            >
              <span className="hidden sm:inline">{t('manageUsers.deleteAllRejected')}</span>
            </Button>
          )}
        </div>

        <div className="max-h-[60vh] overflow-y-auto pr-2">
          {isLoading ? (
            <div role="status">
              <span className="sr-only">{t('common.loading')}</span>
              {Array.from({ length: 3 }, (_, index) => (
                <div key={index} className="border-t border-hairline first:border-t-0 py-4">
                  <div className="h-4 w-40 bg-skeleton rounded-control"></div>
                  <div className="h-3 w-56 bg-skeleton rounded-control mt-2"></div>
                  <div className="h-6 w-24 bg-skeleton rounded-full mt-2"></div>
                </div>
              ))}
            </div>
          ) : filteredUsers.length > 0 ? (
            <div className="transition duration-entrance starting:opacity-0">
              {filteredUsers.map(user => (
                <div key={user.id} className="flex items-center justify-between gap-4 border-t border-hairline first:border-t-0 py-4">
                  <div className="flex-1 min-w-0">
                    <p className="text-body text-ink truncate">{user.name}</p>
                    <p className="text-small text-ink-muted truncate">{user.email}</p>
                    <div className="mt-2">
                      <UserTags user={user} />
                    </div>
                  </div>
                  <DropdownMenu items={getActionsForUser(user)} />
                </div>
              ))}
            </div>
          ) : (
            <p className="text-body text-ink-muted py-4">{t('manageUsers.noUsers')}</p>
          )}
        </div>
      </div>

      {modalState.action === 'promote' && modalState.user && (
        <Modal
          title={t('manageUsers.promoteModal.title', { userName: modalState.user.name })}
          onClose={closeModal}
          onConfirm={() => modalState.user && runCommand(promoteUser(modalState.user.id))}
          confirmLabel={t('manageUsers.promote')}
          pending={isPending}
        >
          <p className="text-body text-ink-muted">{t('manageUsers.promoteModal.description')}</p>
        </Modal>
      )}

      {modalState.action === 'demote' && modalState.user && (
        <Modal
          title={t('manageUsers.demoteModal.title', { userName: modalState.user.name })}
          onClose={closeModal}
          onConfirm={() => modalState.user && runCommand(demoteUser(modalState.user.id))}
          confirmLabel={t('manageUsers.demote')}
          isDestructive
          pending={isPending}
        >
          <p className="text-body text-ink-muted">{t('manageUsers.demoteModal.description')}</p>
          <p className="mt-2 text-body font-semibold text-error">{t('common.undoneWarning')}</p>
        </Modal>
      )}

      {modalState.action === 'deleteAllRejected' && (
        <Modal
          title={t('manageUsers.deleteAllRejectedModal.title')}
          onClose={closeModal}
          onConfirm={() => runCommand(deleteRejectedUsers())}
          confirmLabel={t('common.delete')}
          isDestructive
          pending={isPending}
        >
          <p className="text-body text-ink-muted">{t('manageUsers.deleteAllRejectedModal.description')}</p>
          <p className="mt-2 text-body text-ink tabular-nums">{t('manageUsers.deleteAllRejectedModal.count', { count: rejectedCount })}</p>
          <p className="mt-2 text-body font-semibold text-error">{t('common.undoneWarning')}</p>
        </Modal>
      )}

      {modalState.action === 'manageAccess' && modalState.user && (
        <Modal
          title={t('manageUsers.accessModal.title', { userName: modalState.user.name })}
          onClose={closeModal}
          onConfirm={() => modalState.user && runCommand(
            updateUserAccess(modalState.user.id, accessForm.allowedClasses, accessForm.hasEventAccess)
          )}
          confirmLabel={t('common.save')}
          pending={isPending}
        >
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="eventAccess"
                checked={accessForm.hasEventAccess}
                onChange={(e) => handleAccessChange('hasEventAccess', e.target.checked)}
                className={CHECKBOX_CLASS}
              />
              <label htmlFor="eventAccess" className="text-body text-ink">{t('manageUsers.accessModal.hasEventAccess')}</label>
            </div>

            <div>
              <h4 className="text-small font-medium text-ink-muted mb-2">{t('manageUsers.accessModal.allowedClasses')}</h4>
              <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto p-4 bg-base rounded-control">
                {taxonomy.classLevels.map(({ name }) => (
                  <div key={name} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id={`class-${name}`}
                      checked={accessForm.allowedClasses.includes(name)}
                      onChange={() => handleClassToggle(name)}
                      className={CHECKBOX_CLASS}
                    />
                    <label htmlFor={`class-${name}`} className="text-small text-ink">{name}</label>
                  </div>
                ))}
                {taxonomy.classLevels.length === 0 && (
                  <p className="text-small text-ink-muted col-span-2">{t('manageUsers.accessModal.noClasses')}</p>
                )}
              </div>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
};

export default ManageUsers;
