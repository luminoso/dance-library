import React, { useState, useMemo } from 'react';
import Modal from '../common/Modal';
import EditIcon from '../icons/EditIcon';
import DeleteIcon from '../icons/DeleteIcon';
import MergeIcon from '../icons/MergeIcon';
import { useTranslation } from '../../i18n';
import { useAppContext } from '../../context/AppContext';

type CategoryType = 'class' | 'event';

const ManageCategories: React.FC = () => {
  const { t } = useTranslation();
  const { state, renameCategory, mergeCategory, deleteCategory } = useAppContext();
  const { taxonomy } = state;
  
  const [modalState, setModalState] = useState<{
    action: 'rename' | 'merge' | 'delete' | null;
    category: string | null;
  }>({ action: null, category: null });
  
  const [textFilter, setTextFilter] = useState('');
  const [activeTab, setActiveTab] = useState<CategoryType>('class');
  
  const categoriesWithCounts = useMemo(() => {
    return activeTab === 'class' ? taxonomy.classLevels : taxonomy.events;
  }, [activeTab, taxonomy]);

  const filteredCategories = categoriesWithCounts.filter(cat => cat.name.toLowerCase().includes(textFilter.toLowerCase()));

  const handleRename = (newName: string) => {
    if (modalState.category && newName) {
      renameCategory(activeTab, modalState.category, newName);
    }
    setModalState({ action: null, category: null });
  };
  
  const handleMerge = (targetName: string) => {
    if (modalState.category && targetName && modalState.category !== targetName) {
      mergeCategory(activeTab, modalState.category, targetName);
    }
    setModalState({ action: null, category: null });
  };
  
  const handleDelete = () => {
    if (modalState.category) {
      deleteCategory(activeTab, modalState.category);
    }
    setModalState({ action: null, category: null });
  };
  
  const categoryTypeName = activeTab === 'class' ? t('manageCategories.categoryType_class') : t('manageCategories.categoryType_event');

  return (
    <div className="max-w-4xl mx-auto p-4 md:p-8 bg-slate-800 rounded-lg shadow-2xl">
      <h2 className="text-3xl font-bold mb-6 text-indigo-400">{t('manageCategories.title')}</h2>

      <div className="flex items-center gap-2 mb-6 border-b border-slate-700">
        <TabButton label={t('manageCategories.classLevelsTab')} isActive={activeTab === 'class'} onClick={() => setActiveTab('class')} />
        <TabButton label={t('manageCategories.eventsTab')} isActive={activeTab === 'event'} onClick={() => setActiveTab('event')} />
      </div>

      <input
        type="text"
        placeholder={t('manageCategories.filterPlaceholder', { categoryType: categoryTypeName })}
        value={textFilter}
        onChange={(e) => setTextFilter(e.target.value)}
        className="w-full bg-slate-700 border border-slate-600 rounded-md py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 mb-6"
      />

      <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-2">
        {filteredCategories.length > 0 ? filteredCategories.map(category => (
          <div key={category.name} className="flex items-center justify-between bg-slate-700/50 p-3 rounded-md">
            <div className="flex items-center gap-3">
              <span className="font-medium text-slate-200">{category.name}</span>
              <span className="text-xs bg-slate-600 text-slate-300 font-semibold px-2 py-0.5 rounded-full">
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
          <p className="text-slate-500 text-center py-4">{t('manageCategories.noCategories')}</p>
        )}
      </div>

      {modalState.action === 'rename' && (
        <Modal
          title={t('manageCategories.renameModal.title', { category: modalState.category })}
          onClose={() => setModalState({ action: null, category: null })}
          onConfirm={handleRename}
          confirmLabel={t('common.rename')}
          inputType="text"
          inputLabel={t('manageCategories.renameModal.inputLabel', { categoryType: categoryTypeName })}
        />
      )}
      
      {modalState.action === 'merge' && (
        <Modal
            title={t('manageCategories.mergeModal.title', { category: modalState.category })}
            onClose={() => setModalState({ action: null, category: null })}
            onConfirm={handleMerge}
            confirmLabel={t('common.merge')}
            inputType="select"
            inputLabel={t('manageCategories.mergeModal.inputLabel', { categoryType: categoryTypeName })}
            selectOptions={categoriesWithCounts.map(c => c.name).filter(c => c !== modalState.category)}
        >
          <p className="text-sm text-slate-400 mb-4">
            {t('manageCategories.mergeModal.description', { category: modalState.category })}
          </p>
        </Modal>
      )}

      {modalState.action === 'delete' && (
        <Modal
          title={t('manageCategories.deleteModal.title', { category: modalState.category })}
          onClose={() => setModalState({ action: null, category: null })}
          onConfirm={handleDelete}
          confirmLabel={t('common.delete')}
          isDestructive
        >
          <p className="text-slate-400">
            {t('manageCategories.deleteModal.description', { category: modalState.category })}
          </p>
          <p className="mt-2 font-semibold text-red-400">{t('common.undoneWarning')}</p>
        </Modal>
      )}
    </div>
  );
};

const TabButton: React.FC<{ label: string, isActive: boolean, onClick: () => void }> = ({ label, isActive, onClick }) => (
    <button
        onClick={onClick}
        className={`px-4 py-2 text-sm font-semibold rounded-t-md transition-colors ${
            isActive
                ? 'bg-slate-800 text-indigo-400 border-b-2 border-indigo-500'
                : 'text-slate-400 hover:text-white'
        }`}
    >
        {label}
    </button>
);

const ActionButton: React.FC<{ icon: React.ReactNode, title: string, onClick: () => void, isDestructive?: boolean }> = ({ icon, title, onClick, isDestructive }) => (
    <button
        onClick={onClick}
        title={title}
        className={`p-2 rounded-full transition-colors ${isDestructive ? 'text-red-400 hover:bg-red-500/20' : 'text-slate-400 hover:bg-slate-600'}`}
    >
        {icon}
    </button>
)

export default ManageCategories;