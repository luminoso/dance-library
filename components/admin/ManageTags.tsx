import React, { useState, useMemo } from 'react';
import Modal from '../common/Modal';
import EditIcon from '../icons/EditIcon';
import DeleteIcon from '../icons/DeleteIcon';
import MergeIcon from '../icons/MergeIcon';
import { useTranslation } from '../../i18n';
import { useAppContext } from '../../context/AppContext';

interface ManageTagsProps {
  tagType: 'dance' | 'move';
}

// Fix: Define a consistent interface for tag objects to help with type inference.
interface TagItem {
  name: string;
  count: number;
}

const ManageTags: React.FC<ManageTagsProps> = ({ tagType }) => {
  const { t } = useTranslation();
  const { state, renameTag, mergeTags, deleteTag } = useAppContext();
  const { taxonomy } = state;
  
  const [modalState, setModalState] = useState<{
    action: 'rename' | 'merge' | 'delete' | null;
    tag: string | null;
  }>({ action: null, tag: null });
  
  const [textFilter, setTextFilter] = useState('');
  const [danceFilter, setDanceFilter] = useState('');

  const uniqueTags = useMemo((): TagItem[] => {
    if (tagType === 'dance') {
      return taxonomy.danceTypes;
    }
    
    // Handle moves
    const relevantMoves = danceFilter
      ? taxonomy.moves.filter(m => m.dance === danceFilter)
      : taxonomy.moves;

    // If a dance is selected, the moves are already unique for that dance.
    if (danceFilter) {
      return relevantMoves;
    }

    // If no dance is selected, aggregate move names across all dances.
    const aggregatedMoves: { [name: string]: number } = {};
    relevantMoves.forEach(move => {
      aggregatedMoves[move.name] = (aggregatedMoves[move.name] || 0) + move.count;
    });

    return Object.entries(aggregatedMoves)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [taxonomy, tagType, danceFilter]);
  
  const allTagNamesForMerge = useMemo(() => {
    if (tagType === 'dance') {
      return taxonomy.danceTypes.map(t => t.name).sort((a, b) => a.localeCompare(b));
    }
    // For moves, get a unique set of names across all dances
    const uniqueMoveNames = Array.from(new Set(taxonomy.moves.map(t => t.name)));
    return uniqueMoveNames.sort((a, b) => a.localeCompare(b));
  }, [taxonomy, tagType]);
  
  const uniqueDanceNamesForFilter = useMemo(() => {
      return Array.from(new Set(taxonomy.moves.map(m => m.dance))).sort();
  }, [taxonomy.moves]);

  // Fix: Add explicit type to `tag` parameter to resolve compiler error.
  const filteredTags = uniqueTags.filter((tag: TagItem) => tag.name.toLowerCase().includes(textFilter.toLowerCase()));

  const handleRename = (newName: string) => {
    if (modalState.tag && newName) {
      renameTag(tagType, modalState.tag, newName);
    }
    setModalState({ action: null, tag: null });
  };
  
  const handleMerge = (targetName: string) => {
    if (modalState.tag && targetName && modalState.tag !== targetName) {
      mergeTags(tagType, modalState.tag, targetName);
    }
    setModalState({ action: null, tag: null });
  };
  
  const handleDelete = () => {
    if (modalState.tag) {
      deleteTag(tagType, modalState.tag);
    }
    setModalState({ action: null, tag: null });
  };

  const title = tagType === 'dance' ? t('manageTags.title_dance') : t('manageTags.title_move');
  const tagTypeName = tagType === 'dance' ? t('manageTags.tagType_dance') : t('manageTags.tagType_move');

  return (
    <div className="max-w-4xl mx-auto p-4 md:p-8 bg-slate-800 rounded-lg shadow-2xl">
      <h2 className="text-3xl font-bold mb-6 text-indigo-400">{title}</h2>
      
      <div className={`grid grid-cols-1 ${tagType === 'move' ? 'md:grid-cols-2' : ''} gap-4 mb-6`}>
        <input
          type="text"
          placeholder={t('manageTags.filterPlaceholder', { tagType: tagTypeName })}
          value={textFilter}
          onChange={(e) => setTextFilter(e.target.value)}
          className="w-full bg-slate-700 border border-slate-600 rounded-md py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
        />
         {tagType === 'move' && (
            <select
                value={danceFilter}
                onChange={(e) => setDanceFilter(e.target.value)}
                className="w-full bg-slate-700 border border-slate-600 rounded-md py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
            >
                <option value="">{t('manageTags.filterByDance')}</option>
                {uniqueDanceNamesForFilter.map(dance => <option key={dance} value={dance}>{dance}</option>)}
            </select>
        )}
      </div>

      <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-2">
        {filteredTags.length > 0 ? filteredTags.map(tag => (
          <div key={tag.name} className="flex items-center justify-between bg-slate-700/50 p-3 rounded-md">
            <div className="flex items-center gap-3">
              <span className="font-medium text-slate-200">{tag.name}</span>
              <span className="text-xs bg-slate-600 text-slate-300 font-semibold px-2 py-0.5 rounded-full">
                {tag.count}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <ActionButton icon={<EditIcon />} title={t('common.rename')} onClick={() => setModalState({ action: 'rename', tag: tag.name })} />
              <ActionButton icon={<MergeIcon />} title={t('common.merge')} onClick={() => setModalState({ action: 'merge', tag: tag.name })} />
              <ActionButton icon={<DeleteIcon />} title={t('common.delete')} onClick={() => setModalState({ action: 'delete', tag: tag.name })} isDestructive />
            </div>
          </div>
        )) : (
          <p className="text-slate-500 text-center py-4">{t('manageTags.noTags')}</p>
        )}
      </div>

      {modalState.action === 'rename' && (
        <Modal
          title={t('manageTags.renameModal.title', { tag: modalState.tag })}
          onClose={() => setModalState({ action: null, tag: null })}
          onConfirm={handleRename}
          confirmLabel={t('common.rename')}
          inputType="text"
          inputLabel={t('manageTags.renameModal.inputLabel', { tagType: tagTypeName })}
        />
      )}
      
      {modalState.action === 'merge' && (
        <Modal
            title={t('manageTags.mergeModal.title', { tag: modalState.tag })}
            onClose={() => setModalState({ action: null, tag: null })}
            onConfirm={handleMerge}
            confirmLabel={t('common.merge')}
            inputType="select"
            inputLabel={t('manageTags.mergeModal.inputLabel', { tagType: tagTypeName })}
            selectOptions={allTagNamesForMerge.filter(t => t !== modalState.tag)}
        >
          <p className="text-sm text-slate-400 mb-4">
            {t('manageTags.mergeModal.description', { tag: modalState.tag })}
          </p>
        </Modal>
      )}

      {modalState.action === 'delete' && (
        <Modal
          title={t('manageTags.deleteModal.title', { tag: modalState.tag })}
          onClose={() => setModalState({ action: null, tag: null })}
          onConfirm={handleDelete}
          confirmLabel={t('common.delete')}
          isDestructive
        >
          <p className="text-slate-400">
            {tagType === 'dance'
              ? t('manageTags.deleteModal.description_dance', { tag: modalState.tag })
              : t('manageTags.deleteModal.description_move', { tag: modalState.tag })
            }
          </p>
          <p className="mt-2 font-semibold text-red-400">{t('common.undoneWarning')}</p>
        </Modal>
      )}
    </div>
  );
};

const ActionButton: React.FC<{ icon: React.ReactNode, title: string, onClick: () => void, isDestructive?: boolean }> = ({ icon, title, onClick, isDestructive }) => (
    <button
        onClick={onClick}
        title={title}
        className={`p-2 rounded-full transition-colors ${isDestructive ? 'text-red-400 hover:bg-red-500/20' : 'text-slate-400 hover:bg-slate-600'}`}
    >
        {icon}
    </button>
)

export default ManageTags;