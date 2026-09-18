import React, { useState, useMemo } from 'react';
import Modal from '../common/Modal';
import EditIcon from '../icons/EditIcon';
import DeleteIcon from '../icons/DeleteIcon';
import MergeIcon from '../icons/MergeIcon';
import { useTranslation } from '../../i18n';
import { useLibrary } from '../../context/LibraryContext';
import { useAdmin } from '../../context/AdminContext';

type CategoryType = 'class' | 'event';

const ManageCategories: React.FC = () => {
  const { t } = useTranslation();
  const { taxonomy } = useLibrary();
  const { renameCategory, mergeCategory, deleteCategory } = useAdmin();

  const [modalState, setModalState] = useState<{
    action: 'rename' | 'merge' | 'delete' | null;
    category: string | null;
  }>({ action: null, category: null });

  const [textFilter, setTextFilter] = useState('');
  const [activeTab, setActiveTab] = useState<CategoryType>('class');
  const [isPending, setIsPending] = useState(false);

  const closeModal = () => setModalState({ action: null, category: null });

  const runCommand = async (command: Promise<void>) => {
    setIsPending(true);
    await command;
    setIsPending(false);
    closeModal();
  };

  const categoriesWithCounts = useMemo(() => {
    return activeTab === 'class' ? taxonomy.classLevels : taxonomy.events;
  }, [activeTab, taxonomy]);

  const filteredCategories = categoriesWithCounts.filter(cat => cat.name.toLowerCase().includes(textFilter.toLowerCase()));

  const handleRename = (newName: string) => {
    if (modalState.category && newName) runCommand(renameCategory(activeTab, modalState.category, newName));
    else closeModal();
  };

  const handleMerge = (targetName: string) => {
    if (modalState.category && targetName && modalState.category !== targetName) runCommand(mergeCategory(activeTab, modalState.category, targetName));
    else closeModal();
  };

  const handleDelete = () => {
    if (modalState.category) runCommand(deleteCategory(activeTab, modalState.category));
  };

  const categoryTypeName = activeTab === 'class' ? t('manageCategories.categoryType_class') : t('manageCategories.categoryType_event');

  return (
    <div className="max-w-narrow bg-surface border border-hairline rounded-control p-4 md:p-8">
      <h2 className="text-h1 mb-6">{t('manageCategories.title')}</h2>

      <div className="flex items-center gap-2 mb-6 border-b border-hairline">
        <TabButton label={t('manageCategories.classLevelsTab')} isActive={activeTab === 'class'} onClick={() => setActiveTab('class')} />
        <TabButton label={t('manageCategories.eventsTab')} isActive={activeTab === 'event'} onClick={() => setActiveTab('event')} />
      </div>

      <input
        type="text"
        placeholder={t('manageCategories.filterPlaceholder', { categoryType: categoryTypeName })}
        value={textFilter}
        onChange={(e) => setTextFilter(e.target.value)}
        className="w-full bg-base border border-hairline rounded-control py-2 px-4 text-body mb-6"
      />

      <div className="max-h-[60vh] overflow-y-auto pr-2">
        {filteredCategories.length > 0 ? filteredCategories.map(category => (
          <div key={category.name} className="flex items-center justify-between gap-4 border-t border-hairline first:border-t-0 py-2">
            <div className="flex items-center gap-4 min-w-0">
              <span className="text-body text-ink truncate">{category.name}</span>
              <span className="text-micro bg-raised text-ink-muted tabular-nums px-3 py-1 rounded-full">
                {category.count}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <ActionButton icon={<EditIcon />} title={t('common.rename')} onClick={() => setModalState({ action: 'rename', category: category.name })} />
              <ActionButton icon={<MergeIcon />} title={t('common.merge')} onClick={() => setModalState({ action: 'merge', category: category.name })} />
              <ActionButton icon={<DeleteIcon />} title={t('common.delete')} onClick={() => setModalState({ action: 'delete', category: category.name })} isDestructive />
            </div>
          </div>
        )) : (
          <p className="text-body text-ink-muted py-4">{t('manageCategories.noCategories')}</p>
        )}
      </div>

      {modalState.action === 'rename' && (
        <Modal
          title={t('manageCategories.renameModal.title', { category: modalState.category })}
          onClose={closeModal}
          onConfirm={handleRename}
          confirmLabel={t('common.rename')}
          pending={isPending}
          inputType="text"
          inputLabel={t('manageCategories.renameModal.inputLabel', { categoryType: categoryTypeName })}
        />
      )}

      {modalState.action === 'merge' && (
        <Modal
          title={t('manageCategories.mergeModal.title', { category: modalState.category })}
          onClose={closeModal}
          onConfirm={handleMerge}
          confirmLabel={t('common.merge')}
          pending={isPending}
          inputType="select"
          inputLabel={t('manageCategories.mergeModal.inputLabel', { categoryType: categoryTypeName })}
          selectOptions={categoriesWithCounts.map(c => c.name).filter(c => c !== modalState.category)}
        >
          <p className="text-small text-ink-muted mb-4">
            {t('manageCategories.mergeModal.description', { category: modalState.category })}
          </p>
        </Modal>
      )}

      {modalState.action === 'delete' && (
        <Modal
          title={t('manageCategories.deleteModal.title', { category: modalState.category })}
          onClose={closeModal}
          onConfirm={handleDelete}
          confirmLabel={t('common.delete')}
          isDestructive
          pending={isPending}
        >
          <p className="text-body text-ink-muted">
            {t('manageCategories.deleteModal.description', { category: modalState.category })}
          </p>
          <p className="mt-2 text-body font-semibold text-error">{t('common.undoneWarning')}</p>
        </Modal>
      )}
    </div>
  );
};

const TabButton: React.FC<{ label: string, isActive: boolean, onClick: () => void }> = ({ label, isActive, onClick }) => (
  <button
    onClick={onClick}
    className={`px-4 py-2 -mb-px border-b-2 text-small font-semibold transition ${isActive
      ? 'border-signal text-signal'
      : 'border-transparent text-ink-muted hover:text-ink'
      }`}
  >
    {label}
  </button>
);

const ActionButton: React.FC<{ icon: React.ReactNode, title: string, onClick: () => void, isDestructive?: boolean }> = ({ icon, title, onClick, isDestructive }) => (
  <button
    onClick={onClick}
    title={title}
    className={`p-2 rounded-control transition ${isDestructive ? 'text-error hover:bg-error/15' : 'text-ink-muted hover:text-ink hover:bg-raised'}`}
  >
    {icon}
  </button>
)

export default ManageCategories;