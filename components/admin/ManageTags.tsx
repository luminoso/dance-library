import React, { useState, useMemo } from 'react';
import Modal from '../common/Modal';
import ActionButton from '../common/ActionButton';
import Button from '../common/Button';
import EditIcon from '../icons/EditIcon';
import DeleteIcon from '../icons/DeleteIcon';
import MergeIcon from '../icons/MergeIcon';
import { useTranslation } from '../../i18n';
import { useLibrary } from '../../context/LibraryContext';
import { useAdmin } from '../../context/AdminContext';

interface ManageTagsProps {
  tagType: 'dance' | 'move';
}

interface TagItem {
  name: string;
  count: number;
  /** Set on moves: the same name in two dances is two rows, and a change stays in its dance. */
  dance?: string;
}

const ManageTags: React.FC<ManageTagsProps> = ({ tagType }) => {
  const { t } = useTranslation();
  const { taxonomy, isTaxonomyLoading } = useLibrary();
  const { renameTag, mergeTags, deleteTag } = useAdmin();

  const [modalState, setModalState] = useState<{
    action: 'rename' | 'merge' | 'delete' | null;
    tag: string | null;
    dance?: string;
  }>({ action: null, tag: null });

  const [textFilter, setTextFilter] = useState('');
  const [danceFilter, setDanceFilter] = useState('');
  const [isPending, setIsPending] = useState(false);

  const closeModal = () => setModalState({ action: null, tag: null });

  const runCommand = async (command: Promise<void>) => {
    setIsPending(true);
    await command;
    setIsPending(false);
    closeModal();
  };

  const uniqueTags: TagItem[] = tagType === 'dance'
    ? taxonomy.dances
    : taxonomy.moves.filter(move => !danceFilter || move.dance === danceFilter);

  const mergeTargets = (tagType === 'dance' ? taxonomy.dances : taxonomy.moves.filter(move => move.dance === modalState.dance))
    .map(({ name }) => name)
    .filter(name => name !== modalState.tag);

  const uniqueDanceNamesForFilter = useMemo(() => {
    return Array.from(new Set(taxonomy.moves.map(m => m.dance))).sort();
  }, [taxonomy.moves]);

  const filteredTags = uniqueTags.filter((tag: TagItem) => tag.name.toLowerCase().includes(textFilter.toLowerCase()));

  const handleRename = (newName: string) => {
    if (modalState.tag && newName) runCommand(renameTag(tagType, modalState.tag, newName, modalState.dance));
    else closeModal();
  };

  const handleMerge = (targetName: string) => {
    if (modalState.tag && targetName && modalState.tag !== targetName) runCommand(mergeTags(tagType, modalState.tag, targetName, modalState.dance));
    else closeModal();
  };

  const handleDelete = () => {
    if (modalState.tag) runCommand(deleteTag(tagType, modalState.tag, modalState.dance));
  };

  // Deleting a dance deletes its videos, so one still in use asks for its name to be typed.
  const deletesVideos = tagType === 'dance' && taxonomy.dances.some(d => d.name === modalState.tag && d.count > 0);

  const danceScope = modalState.dance && (
    <p className="mt-2 text-small text-ink-muted">{t('manageTags.danceScope', { dance: modalState.dance })}</p>
  );

  const title = tagType === 'dance' ? t('manageTags.title_dance') : t('manageTags.title_move');
  const tagTypeName = tagType === 'dance' ? t('manageTags.tagType_dance') : t('manageTags.tagType_move');

  return (
    <div className="bg-surface border border-hairline rounded-control p-6">
      <h1 className="text-display mb-6">{title}</h1>

      <div className={`grid grid-cols-1 ${tagType === 'move' ? 'md:grid-cols-2' : ''} gap-4 mb-6`}>
        <input
          type="text"
          placeholder={t('manageTags.filterPlaceholder', { tagType: tagTypeName })}
          aria-label={t('manageTags.filterPlaceholder', { tagType: tagTypeName })}
          value={textFilter}
          onChange={(e) => setTextFilter(e.target.value)}
          className="w-full min-h-11 md:min-h-0 bg-base border border-hairline rounded-control py-2 px-4 text-body"
        />
        {tagType === 'move' && (
          <select
            value={danceFilter}
            aria-label={t('manageTags.filterByDance')}
            onChange={(e) => setDanceFilter(e.target.value)}
            className="w-full min-h-11 md:min-h-0 bg-base border border-hairline rounded-control py-2 px-4 text-body"
          >
            <option value="">{t('manageTags.filterByDance')}</option>
            {uniqueDanceNamesForFilter.map(dance => <option key={dance} value={dance}>{dance}</option>)}
          </select>
        )}
      </div>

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
        ) : filteredTags.length > 0 ? (
          <div className="transition duration-entrance starting:opacity-0">
            {filteredTags.map(tag => (
              <div key={`${tag.name}|${tag.dance ?? ''}`} className="flex items-center justify-between gap-4 border-t border-hairline first:border-t-0 py-2">
                <div className="flex items-center gap-4 min-w-0">
                  <span className="text-body text-ink truncate">{tag.name}</span>
                  {tag.dance && <span className="text-small text-ink-muted truncate">{tag.dance}</span>}
                  <span className="text-micro bg-raised text-ink-muted tabular-nums px-3 py-1 rounded-full">
                    {tag.count}
                  </span>
                </div>
                <div className="flex items-center md:gap-2">
                  <ActionButton icon={<EditIcon />} title={t('common.rename')} onClick={() => setModalState({ action: 'rename', tag: tag.name, dance: tag.dance })} />
                  <ActionButton icon={<MergeIcon />} title={t('common.merge')} onClick={() => setModalState({ action: 'merge', tag: tag.name, dance: tag.dance })} />
                  <span className="ml-4 flex">
                    <ActionButton icon={<DeleteIcon />} title={t('common.delete')} onClick={() => setModalState({ action: 'delete', tag: tag.name, dance: tag.dance })} isDestructive />
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-body text-ink-muted py-4">{t('manageTags.noTags')}</p>
        )}
      </div>

      {modalState.action === 'rename' && (
        <Modal
          title={t('manageTags.renameModal.title', { tag: modalState.tag })}
          onClose={closeModal}
          onConfirm={handleRename}
          confirmLabel={t('common.rename')}
          pending={isPending}
          inputType="text"
          inputLabel={t('manageTags.renameModal.inputLabel', { tagType: tagTypeName })}
        >
          {danceScope}
        </Modal>
      )}

      {modalState.action === 'merge' && (
        <Modal
          title={t('manageTags.mergeModal.title', { tag: modalState.tag })}
          onClose={closeModal}
          onConfirm={handleMerge}
          confirmLabel={t('common.merge')}
          pending={isPending}
          inputType="select"
          inputLabel={t('manageTags.mergeModal.inputLabel', { tagType: tagTypeName })}
          selectOptions={mergeTargets}
        >
          <p className="text-small text-ink-muted mb-4">
            {t('manageTags.mergeModal.description', { tag: modalState.tag })}
          </p>
          {danceScope}
        </Modal>
      )}

      {modalState.action === 'delete' && (
        <Modal
          title={t('manageTags.deleteModal.title', { tag: modalState.tag })}
          onClose={closeModal}
          onConfirm={handleDelete}
          confirmLabel={t('common.delete')}
          isDestructive
          pending={isPending}
          inputType={deletesVideos ? 'text' : undefined}
          inputLabel={t('manageTags.deleteModal.typeToConfirm', { tag: modalState.tag ?? '' })}
          requiredInput={deletesVideos ? modalState.tag ?? '' : undefined}
        >
          <p className="text-body text-ink-muted">
            {tagType === 'dance'
              ? t('manageTags.deleteModal.description_dance', { tag: modalState.tag })
              : t('manageTags.deleteModal.description_move', { tag: modalState.tag })
            }
          </p>
          {danceScope}
          <p className="mt-2 text-body font-semibold text-error">{t('common.undoneWarning')}</p>
          {deletesVideos && (
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
              <p className="text-small text-ink-muted">{t('manageTags.deleteModal.mergeHint')}</p>
              <Button variant="secondary" size="sm" className="min-h-11 md:min-h-0" icon={<MergeIcon />} onClick={() => setModalState({ action: 'merge', tag: modalState.tag })}>
                {t('manageTags.deleteModal.mergeInstead')}
              </Button>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
};

export default ManageTags;