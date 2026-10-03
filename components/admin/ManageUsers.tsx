import React, { useState, useMemo, useEffect } from 'react';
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
import { CELL_CLASS, ROW_CLASS, SORT_BUTTON_CLASS, TH_CLASS } from '../common/table';
import { fold } from '../../services/fold';

type StatusFilter = 'all' | 'pending' | 'approved' | 'rejected';
type PermissionFilter = 'all' | 'admin' | 'events' | string;
type SortKey = 'name' | 'email' | 'status' | 'joined';

const STATUS_ORDER: User['status'][] = ['pending', 'approved', 'rejected'];

const compareUsers = (a: User, b: User, key: SortKey, language: string): number => {
  if (key === 'status') return STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status);
  if (key === 'joined') return a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0;
  return a[key].localeCompare(b[key], language);
};

const FIELD_CLASS = 'w-full min-h-11 md:min-h-0 bg-base border border-hairline rounded-control py-2 px-4 text-body';
const BADGE_CLASS = 'px-3 py-1 text-micro rounded-full';
const NEUTRAL_BADGE_CLASS = `bg-raised text-ink-muted ${BADGE_CLASS}`;
// Below lg the table scrolls sideways, so the actions column stays pinned to the right edge. Each
// pinned cell stacks over the rows above it, so the one with an open menu is lifted above the rest.
const STICKY_ACTIONS_CLASS = 'sticky right-0 has-[[aria-expanded=true]]:z-10 bg-surface pl-2 shadow-[inset_1px_0_0_var(--color-hairline)] lg:static lg:pl-0 lg:shadow-none';
const CHECKBOX_CLASS = 'w-4 h-4 rounded-control border border-hairline bg-base accent-signal';

const STATUS_BADGE_CLASS: Record<User['status'], string> = {
  pending: NEUTRAL_BADGE_CLASS,
  approved: `bg-ok/15 text-ok ${BADGE_CLASS}`,
  rejected: `bg-error/15 text-error ${BADGE_CLASS}`,
};

// The status keys stay lower case because the audit log uses them mid-sentence.
const StatusBadge: React.FC<{ status: User['status'] }> = ({ status }) => {
  const { t } = useTranslation();
  return <span className={`${STATUS_BADGE_CLASS[status]} capitalize`}>{t(`manageUsers.status.${status}`)}</span>;
};

const MAX_VISIBLE_CLASSES = 2;

const AccessTags: React.FC<{ user: User }> = ({ user }) => {
  const { t } = useTranslation();
  const classes = user.allowedClasses || [];
  const remainingCount = classes.length - MAX_VISIBLE_CLASSES;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {user.hasEventAccess && (
        <span className={NEUTRAL_BADGE_CLASS}>{t('manageUsers.tags.events')}</span>
      )}
      {classes.slice(0, MAX_VISIBLE_CLASSES).map(cls => (
        <span key={cls} className={`${NEUTRAL_BADGE_CLASS} whitespace-nowrap`}>{cls}</span>
      ))}
      {remainingCount > 0 && (
        <span className={`${NEUTRAL_BADGE_CLASS} tabular-nums`}>
          {t('manageUsers.tags.moreClasses', { count: remainingCount })}
        </span>
      )}
    </div>
  );
};

const ManageUsers: React.FC = () => {
  const { t, language } = useTranslation();
  const { user: currentUser } = useAppContext();
  const { taxonomy } = useLibrary();
  const { users, isLoading, reload, approveUser, rejectUser, promoteUser, demoteUser, updateUserAccess, deleteRejectedUsers } = useAdmin();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('pending');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<{ key: SortKey; ascending: boolean }>({ key: 'name', ascending: true });
  const [permissionFilter, setPermissionFilter] = useState<PermissionFilter>('all');
  const [isPending, setIsPending] = useState(false);
  const [modalState, setModalState] = useState<{
    action: 'promote' | 'demote' | 'reject' | 'revoke' | 'deleteAllRejected' | 'manageAccess' | null;
    user: User | null;
  }>({ action: null, user: null });

  // The admin tree loaded the users when the session began, so opening the view fetches them fresh.
  useEffect(() => {
    reload();
  }, []);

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

  const statusCounts = {
    pending: users.filter(u => u.status === 'pending').length,
    approved: users.filter(u => u.status === 'approved').length,
    rejected: users.filter(u => u.status === 'rejected').length,
    all: users.length,
  };
  const rejectedCount = statusCounts.rejected;

  const filteredUsers = useMemo(() => {
    let result = [...users].sort((a, b) =>
      (sort.ascending ? 1 : -1) * compareUsers(a, b, sort.key, language) || compareUsers(a, b, 'name', language));

    // Filter by status
    if (statusFilter !== 'all') {
      result = result.filter(user => user.status === statusFilter);
    }

    const folded = fold(search.trim());
    if (folded) {
      result = result.filter(user => fold(user.name).includes(folded) || fold(user.email).includes(folded));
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
  }, [users, statusFilter, search, permissionFilter, sort, language]);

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
        onClick: () => setModalState({ action: 'reject', user }),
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
        onClick: () => setModalState({ action: 'revoke', user }),
        isDestructive: true,
      });
    }

    return actions;
  };

  const sortHeader = (key: SortKey, label: string) => {
    const isActive = sort.key === key;
    return (
      <th scope="col" aria-sort={isActive ? (sort.ascending ? 'ascending' : 'descending') : undefined} className={TH_CLASS}>
        <button
          type="button"
          onClick={() => setSort(current => ({ key, ascending: current.key === key ? !current.ascending : true }))}
          className={SORT_BUTTON_CLASS}
        >
          {label}
          {isActive && <span aria-hidden="true">{sort.ascending ? '↑' : '↓'}</span>}
        </button>
      </th>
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
              id="userSearch"
              aria-label={t('manageUsers.filters.searchNameEmail')}
              placeholder={t('manageUsers.filters.searchNameEmail')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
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

        <div className="flex items-end justify-between gap-4 mb-6 shadow-[inset_0_-1px_0_var(--color-hairline)]">
          <div role="tablist" className="flex items-center gap-2 overflow-x-auto">
            {(['pending', 'approved', 'rejected', 'all'] as const).map(status => (
              <TabButton
                key={status}
                label={`${t(`manageUsers.filters.${status}`)} (${statusCounts[status]})`}
                isActive={statusFilter === status}
                onClick={() => setStatusFilter(status)}
              />
            ))}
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

        {/* relative keeps the sr-only header inside the scroll box. */}
        <div className="relative overflow-x-auto">
          {(isLoading || filteredUsers.length > 0) && (
            <table className="w-full">
              <thead>
                <tr>
                  {sortHeader('name', t('manageUsers.columns.name'))}
                  {sortHeader('email', t('manageUsers.columns.email'))}
                  {sortHeader('status', t('manageUsers.columns.status'))}
                  <th scope="col" className={`${TH_CLASS} ${CELL_CLASS}`}>{t('manageUsers.columns.role')}</th>
                  <th scope="col" className={`${TH_CLASS} ${CELL_CLASS}`}>{t('manageUsers.columns.access')}</th>
                  {sortHeader('joined', t('manageUsers.columns.joined'))}
                  <th scope="col" className={`${TH_CLASS} py-2 ${STICKY_ACTIONS_CLASS}`}><span className="sr-only">{t('manageUsers.actions')}</span></th>
                </tr>
              </thead>
              {isLoading ? (
                <tbody aria-hidden="true">
                  {Array.from({ length: 3 }, (_, index) => (
                    <tr key={index} className="border-t border-hairline">
                      {['w-24', 'w-40', 'w-20', 'w-16', 'w-24', 'w-20', 'w-6'].map((width, cell) => (
                        <td key={cell} className={CELL_CLASS}>
                          <div className={`h-4 ${width} max-w-full bg-skeleton rounded-control`}></div>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              ) : (
                <tbody key="rows" className="transition duration-entrance starting:opacity-0">
                  {filteredUsers.map(user => (
                    <tr key={user.id} className={ROW_CLASS}>
                      <td className={`${CELL_CLASS} text-small text-ink`}>{user.name}</td>
                      <td className={`${CELL_CLASS} text-small text-ink-muted whitespace-nowrap lg:whitespace-normal wrap-anywhere`}>{user.email}</td>
                      <td className={CELL_CLASS}><StatusBadge status={user.status} /></td>
                      <td className={`${CELL_CLASS} text-small text-ink-muted`}>{user.status === 'approved' && t(`manageUsers.role.${user.role}`)}</td>
                      <td className={CELL_CLASS}><AccessTags user={user} /></td>
                      <td className={`${CELL_CLASS} text-small text-ink-muted tabular-nums whitespace-nowrap`}>
                        {user.createdAt ? new Date(user.createdAt).toLocaleDateString(language) : ''}
                      </td>
                      <td className={`py-2 ${STICKY_ACTIONS_CLASS}`}><DropdownMenu items={getActionsForUser(user)} /></td>
                    </tr>
                  ))}
                </tbody>
              )}
            </table>
          )}
        </div>
        <p role="status" className={isLoading ? 'sr-only' : filteredUsers.length === 0 ? 'text-body text-ink-muted py-4' : undefined}>
          {isLoading ? t('common.loading') : filteredUsers.length === 0 ? t('manageUsers.noUsers') : ''}
        </p>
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

      {(modalState.action === 'reject' || modalState.action === 'revoke') && modalState.user && (
        <Modal
          title={t(`manageUsers.${modalState.action}Modal.title`, { userName: modalState.user.name })}
          onClose={closeModal}
          onConfirm={() => modalState.user && runCommand(rejectUser(modalState.user.id))}
          confirmLabel={t(`manageUsers.${modalState.action}`)}
          isDestructive
          pending={isPending}
        >
          <p className="text-body text-ink-muted">{t(`manageUsers.${modalState.action}Modal.description`)}</p>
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
