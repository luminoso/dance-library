import React, { useState, useMemo } from 'react';
import Modal from '../common/Modal';
import ActionButton from '../common/ActionButton';
import Button from '../common/Button';
import TabButton from '../common/TabButton';
import EditIcon from '../icons/EditIcon';
import DeleteIcon from '../icons/DeleteIcon';
import MergeIcon from '../icons/MergeIcon';
import { useTranslation } from '../../i18n';
import { useLibrary } from '../../context/LibraryContext';
import { useAdmin } from '../../context/AdminContext';

type CategoryType = 'class' | 'event';

const ManageCategories: React.FC = () => {
  const { t } = useTranslation();
  const { taxonomy, isTaxonomyLoading } = useLibrary();
  const { renameCategory, mergeCategory, deleteCategory } = useAdmin();

  const [modalState, setModalState] = useState<{
    action: 'rename' | 'merge' | 'delete' | null;
    category: string | null;
    /** How many videos a delete would make public, once the server has refused it for that. */
    becomesPublic?: number;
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

  const handleDelete = async () => {
    const { category, becomesPublic: confirmed } = modalState;
    if (!category) return;
    setIsPending(true);
    const becomesPublic = await deleteCategory(activeTab, category, confirmed !== undefined);
    setIsPending(false);
    if (becomesPublic > 0) setModalState(current => (current.category === category ? { ...current, becomesPublic } : current));
    else closeModal();
  };

  const categoryTypeName = activeTab === 'class' ? t('manageCategories.categoryType_class') : t('manageCategories.categoryType_event');

  return (
    <div className="bg-surface border border-hairline rounded-control p-6">
      <h1 className="text-display mb-6">{t('manageCategories.title')}</h1>

      <div role="tablist" className="flex items-center gap-2 mb-6 shadow-[inset_0_-1px_0_var(--color-hairline)] overflow-x-auto">
        <TabButton label={t('manageCategories.classLevelsTab')} isActive={activeTab === 'class'} onClick={() => setActiveTab('class')} />
        <TabButton label={t('manageCategories.eventsTab')} isActive={activeTab === 'event'} onClick={() => setActiveTab('event')} />
      </div>

      <input
        type="text"
        placeholder={t('manageCategories.filterPlaceholder', { categoryType: categoryTypeName })}
        aria-label={t('manageCategories.filterPlaceholder', { categoryType: categoryTypeName })}
        value={textFilter}
        onChange={(e) => setTextFilter(e.target.value)}
        className="w-full min-h-11 md:min-h-0 bg-base border border-hairline rounded-control py-2 px-4 text-body mb-6"
      />

      <div className="max-h-[60vh] overflow-y-auto pr-2">
        {isTaxonomyLoading ? (
          <div role="status">
            <span className="sr-only">{t('common.loading')}</span>
            {Array.from({ length: 3 }, (_, index) => (
              <div key={index} className="flex items-center justify-between gap-4 border-t border-hairline first:border-t-0 py-2">
                <div className="h-6 w-40 bg-skeleton rounded-control"></div>
                <div className="h-6 w-24 bg-skeleton rounded-control"></div>
              </div>
            ))}
          </div>
        ) : filteredCategories.length > 0 ? (
          <div className="transition duration-entrance starting:opacity-0">
            {filteredCategories.map(category => (
              <div key={category.name} className="flex items-center justify-between gap-4 border-t border-hairline first:border-t-0 py-2">
                <div className="flex items-center gap-4 min-w-0">
                  <span className="text-body text-ink truncate">{category.name}</span>
                  <span className="text-micro bg-raised text-ink-muted tabular-nums px-3 py-1 rounded-full">
                    {category.count}
                  </span>
                </div>
                <div className="flex items-center md:gap-2">
                  <ActionButton icon={<EditIcon />} title={t('common.rename')} onClick={() => setModalState({ action: 'rename', category: category.name })} />
                  <ActionButton icon={<MergeIcon />} title={t('common.merge')} onClick={() => setModalState({ action: 'merge', category: category.name })} />
                  <span className="ml-4 flex">
                    <ActionButton icon={<DeleteIcon />} title={t('common.delete')} onClick={() => setModalState({ action: 'delete', category: category.name })} isDestructive />
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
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
        >
          {activeTab === 'class' && (
            <p className="text-small text-ink-muted mb-4">{t('manageCategories.renameModal.access')}</p>
          )}
        </Modal>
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
          {activeTab === 'class' && (
            <p className="text-small text-ink mb-4">{t('manageCategories.mergeModal.access', { category: modalState.category })}</p>
          )}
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
          inputType={modalState.becomesPublic ? 'text' : undefined}
          inputLabel={t('manageCategories.deleteModal.typeToConfirm', { category: modalState.category ?? '' })}
          requiredInput={modalState.becomesPublic ? modalState.category ?? '' : undefined}
        >
          <p className="text-body text-ink-muted">
            {t('manageCategories.deleteModal.description', { category: modalState.category })}
            {activeTab === 'class' && ` ${t('manageCategories.deleteModal.access')}`}
          </p>
          {modalState.becomesPublic && (
            <p role="alert" className="mt-2 text-body text-ink">
              {t(`manageCategories.deleteModal.${modalState.becomesPublic === 1 ? 'becomesPublicOne' : 'becomesPublic'}`, { count: modalState.becomesPublic })}
            </p>
          )}
          <p className="mt-2 text-body font-semibold text-error">{t('common.undoneWarning')}</p>
          {modalState.becomesPublic && categoriesWithCounts.length > 1 && (
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
              <p className="text-small text-ink-muted">{t('manageCategories.deleteModal.mergeHint', { categoryType: categoryTypeName })}</p>
              <Button variant="secondary" size="sm" className="min-h-11 md:min-h-0" icon={<MergeIcon />} onClick={() => setModalState({ action: 'merge', category: modalState.category })}>
                {t('manageCategories.deleteModal.mergeInstead')}
              </Button>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
};

export default ManageCategories;