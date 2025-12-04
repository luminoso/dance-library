import React, { useState, useMemo } from 'react';
import type { User } from '../../types';
import ApproveIcon from '../icons/ApproveIcon';
import RejectIcon from '../icons/RejectIcon';
import PromoteIcon from '../icons/PromoteIcon';
import DemoteIcon from '../icons/DemoteIcon';
import DeleteIcon from '../icons/DeleteIcon';
import EditIcon from '../icons/EditIcon';
import Modal from '../common/Modal';
import { useTranslation } from '../../i18n';
import { useAppContext } from '../../context/AppContext';

type StatusFilter = 'all' | 'pending' | 'approved' | 'rejected';

const ManageUsers: React.FC = () => {
  const { t } = useTranslation();
  const { state, approveUser, rejectUser, promoteUser, demoteUser, deleteAllRejectedUsers, updateUserAccess, uniqueClassLevels } = useAppContext();
  const { user: currentUser, users } = state;
  const [filter, setFilter] = useState<StatusFilter>('pending');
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
    const sorted = [...users].sort((a, b) => a.name.localeCompare(b.name));
    if (filter === 'all') {
      return sorted;
    }
    return sorted.filter(user => user.status === filter);
  }, [users, filter]);

  const StatusBadge: React.FC<{ status: User['status'] }> = ({ status }) => {
    const statusMap = {
      pending: 'bg-yellow-500/20 text-yellow-300',
      approved: 'bg-green-500/20 text-green-300',
      rejected: 'bg-red-500/20 text-red-300',
    };
    return (
      <span className={`px-2 py-2 text-xs font-semibold rounded-full ${statusMap[status]}`}>
        {t(`manageUsers.status.${status}`)}
      </span>
    );
  };

  const RoleBadge: React.FC<{ role: User['role'] }> = ({ role }) => {
    if (role === 'admin') {
      return (
        <span className="px-2 py-2 text-xs font-semibold rounded-full bg-blue-500/20 text-blue-300">
          {t('manageUsers.role.admin')}
        </span>
      );
    }
    return null;
  };

  return (
    <>
      <div className="max-w-4xl mx-auto p-4 md:p-8 bg-slate-800 rounded-lg shadow-2xl">
        <h2 className="text-3xl font-bold mb-6 text-blue-400">{t('manageUsers.title')}</h2>

        <div className="flex items-center justify-between gap-2 mb-6 border-b border-slate-700">
          <div className="flex items-center gap-2">
            <FilterButton label={t('manageUsers.filters.pending')} filter="pending" activeFilter={filter} onClick={setFilter} />
            <FilterButton label={t('manageUsers.filters.approved')} filter="approved" activeFilter={filter} onClick={setFilter} />
            <FilterButton label={t('manageUsers.filters.rejected')} filter="rejected" activeFilter={filter} onClick={setFilter} />
            <FilterButton label={t('manageUsers.filters.all')} filter="all" activeFilter={filter} onClick={setFilter} />
          </div>
          {users.filter(u => u.status === 'rejected').length > 0 && (
            <button
              onClick={() => setModalState({ action: 'deleteAllRejected', user: null })}
              className="px-4 py-2 bg-red-500/20 text-red-300 hover:bg-red-500/30 rounded-md text-sm font-semibold transition-colors flex items-center gap-2"
            >
              <DeleteIcon />
              <span className="hidden sm:inline">{t('manageUsers.deleteAllRejected')}</span>
            </button>
          )}
        </div>

        <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-2">
          {filteredUsers.length > 0 ? filteredUsers.map(user => (
            <div key={user.id} className="flex flex-col sm:flex-row items-start sm:items-center justify-between bg-slate-700/50 p-3 rounded-md gap-4">
              <div>
                <p className="font-semibold text-slate-200">{user.name}</p>
                <p className="text-sm text-slate-400">{user.email}</p>
              </div>
              <div className="flex items-center gap-2 sm:gap-4 w-full sm:w-auto">
                <StatusBadge status={user.status} />
                <RoleBadge role={user.role} />
                <div className="flex-grow" />
                {user.status === 'pending' && (
                  <>
                    <ActionButton icon={<ApproveIcon />} label={t('manageUsers.approve')} onClick={() => approveUser(user)} />
                    <ActionButton icon={<RejectIcon />} label={t('manageUsers.reject')} onClick={() => rejectUser(user)} isDestructive />
                  </>
                )}
                {user.status === 'rejected' && (
                  <ActionButton icon={<ApproveIcon />} label={t('manageUsers.approve')} onClick={() => approveUser(user)} />
                )}
                {user.status === 'approved' && currentUser && user.id !== currentUser.id && (
                  <>
                    <ActionButton icon={<EditIcon />} label={t('manageUsers.access')} onClick={() => openAccessModal(user)} />
                    {user.role === 'user' && (
                      <ActionButton icon={<PromoteIcon />} label={t('manageUsers.promote')} onClick={() => setModalState({ action: 'promote', user })} isPromote />
                    )}
                    {user.role === 'admin' && (
                      <ActionButton icon={<DemoteIcon />} label={t('manageUsers.demote')} onClick={() => setModalState({ action: 'demote', user })} isDestructive />
                    )}
                    <ActionButton icon={<RejectIcon />} label={t('manageUsers.revoke')} onClick={() => rejectUser(user)} isDestructive />
                  </>
                )}
              </div>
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
            if (modalState.user) promoteUser(modalState.user);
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
            if (modalState.user) demoteUser(modalState.user);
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
            deleteAllRejectedUsers();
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
              updateUserAccess(modalState.user, accessForm.allowedClasses, accessForm.hasEventAccess);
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

const ActionButton: React.FC<{ icon: React.ReactNode, label: string, onClick: () => void, isDestructive?: boolean, isPromote?: boolean }> = ({ icon, label, onClick, isDestructive, isPromote }) => (
  <button
    onClick={onClick}
    title={label}
    className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-semibold transition-colors ${isDestructive
      ? 'bg-red-500/20 text-red-300 hover:bg-red-500/30'
      : isPromote
        ? 'bg-blue-500/20 text-blue-300 hover:bg-blue-500/30'
        : 'bg-green-500/20 text-green-300 hover:bg-green-500/30'
      }`}
  >
    {icon}
    <span className="hidden sm:inline">{label}</span>
  </button>
);

export default ManageUsers;
