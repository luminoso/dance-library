import React, { useMemo } from 'react';
import type { FilterOptions } from '../../types';
import DeleteIcon from '../icons/DeleteIcon';
import PlusIcon from '../icons/PlusIcon';
import Button from './Button';
import RadioOption from './RadioOption';
import { useTranslation } from '../../i18n';
import { ADD_NEW_TAG_VALUE } from '../../services/constants';
import { TIMESTAMP_PATTERN, formatTimestamp } from '../../services/videoDraft';
import type { VideoDraftControls } from '../../hooks/useVideoDraft';

const FIELD_CLASS = 'mt-1 block w-full min-h-11 md:min-h-0 bg-base border border-hairline rounded-control py-2 px-4 text-body';
const NEW_NAME_CLASS = FIELD_CLASS.replace('mt-1 ', 'mt-2 ');
const LABEL_CLASS = 'block text-small font-medium text-ink-muted';
const MOVE_FIELD_CLASS = 'min-h-11 md:min-h-0 bg-base border border-hairline rounded-control py-2 px-2 text-small';
const ADD_MOVE_CLASS = 'grow min-h-11 md:min-h-0 flex items-center justify-center gap-2 text-small text-ink-muted hover:text-ink p-2 rounded-control transition';

interface VideoDraftFieldsProps {
  /** Keeps ids and the category radio group unique when both screens render on one page. */
  idPrefix: string;
  controls: VideoDraftControls;
  taxonomy: FilterOptions;
  descriptionLabel: string;
  descriptionPlaceholder: string;
  descriptionRows: number;
  /** Wraps the dance and date fields; the upload form puts them side by side. */
  danceDateClass: string;
  /** Applied to each field block; the edit panel rules a line between them. */
  sectionClass?: string;
  /** Rendered under the date field: the duration hint on upload, the duration on edit. */
  afterDate?: React.ReactNode;
  movesTitle?: string;
  /** Reads the player's clock, so a move's time can be taken from the video instead of typed. */
  currentTime?: () => number;
  /** The upload form cannot offer moves before a dance is chosen. */
  requireDanceForMoves?: boolean;
}

const VideoDraftFields: React.FC<VideoDraftFieldsProps> = ({
  idPrefix,
  controls,
  taxonomy,
  descriptionLabel,
  descriptionPlaceholder,
  descriptionRows,
  danceDateClass,
  sectionClass = '',
  afterDate,
  movesTitle,
  currentTime,
  requireDanceForMoves = false,
}) => {
  const { t } = useTranslation();
  const {
    draft, updateDraft, updateMove, addMove, removeMove, changeDance,
    isAddingNewDance, isAddingNewClassLevel, isAddingNewEvent,
  } = controls;

  const movesForSelectedDance = useMemo(() => {
    if (!draft.danceName) return [];
    return taxonomy.moves.filter(move => move.dance === draft.danceName).map(move => move.name).sort();
  }, [taxonomy.moves, draft.danceName]);

  const movesDisabled = requireDanceForMoves && !draft.danceName;
  const timeNow = currentTime && (() => formatTimestamp(Math.floor(currentTime())));

  return (
    <>
      <div className={danceDateClass}>
        <div className={sectionClass}>
          <label htmlFor={`${idPrefix}-dance`} className={LABEL_CLASS}>{t('uploadForm.danceNameLabel')}</label>
          <select
            id={`${idPrefix}-dance`}
            value={draft.selectedDanceType}
            onChange={(e) => changeDance(e.target.value)}
            className={FIELD_CLASS}
            required={!isAddingNewDance}
          >
            <option value="" disabled>{t('uploadForm.selectDanceStyle')}</option>
            {taxonomy.dances.map(({ name }) => (
              <option key={name} value={name}>{name}</option>
            ))}
            <option value={ADD_NEW_TAG_VALUE}>{t('uploadForm.addNewDance')}</option>
          </select>

          {isAddingNewDance && (
            <input
              type="text"
              id={`${idPrefix}-dance-new`}
              placeholder={t('uploadForm.newDanceNamePlaceholder')}
              value={draft.danceName}
              onChange={(e) => updateDraft({ danceName: e.target.value })}
              className={NEW_NAME_CLASS}
              required
              autoFocus
            />
          )}
        </div>

        <div className={sectionClass}>
          <label htmlFor={`${idPrefix}-date`} className={LABEL_CLASS}>{t('uploadForm.dateLabel')}</label>
          <input
            type="date"
            id={`${idPrefix}-date`}
            value={draft.date}
            onChange={(e) => updateDraft({ date: e.target.value })}
            className={FIELD_CLASS}
            required
          />
          {afterDate}
        </div>
      </div>

      <div className={sectionClass}>
        <label htmlFor={`${idPrefix}-description`} className={LABEL_CLASS}>{descriptionLabel}</label>
        <textarea
          id={`${idPrefix}-description`}
          value={draft.description}
          onChange={(e) => updateDraft({ description: e.target.value })}
          rows={descriptionRows}
          className={`${FIELD_CLASS} resize-y`}
          placeholder={descriptionPlaceholder}
        />
      </div>

      <div className={sectionClass}>
        <label className={`${LABEL_CLASS} mb-2`}>{t('uploadForm.categoryLabel')}</label>
        <div className="flex items-center gap-4 mb-2 border border-hairline md:py-2 px-4 rounded-control">
          <RadioOption id={`${idPrefix}-cat-none`} name={`${idPrefix}-category`} label={t('common.none')} checked={draft.category === null} onChange={() => updateDraft({ category: null })} />
          <RadioOption id={`${idPrefix}-cat-class`} name={`${idPrefix}-category`} label={t('uploadForm.categoryClass')} checked={draft.category === 'class'} onChange={() => updateDraft({ category: 'class' })} />
          <RadioOption id={`${idPrefix}-cat-event`} name={`${idPrefix}-category`} label={t('uploadForm.categoryEvent')} checked={draft.category === 'event'} onChange={() => updateDraft({ category: 'event' })} />
        </div>
        {draft.category === 'class' && (
          <div>
            <select
              id={`${idPrefix}-class`}
              value={draft.selectedClassLevel}
              onChange={(e) => updateDraft({ selectedClassLevel: e.target.value })}
              className={FIELD_CLASS}
            >
              <option value="" disabled>{t('uploadForm.selectClassLevel')}</option>
              {taxonomy.classLevels.map(({ name }) => <option key={name} value={name}>{name}</option>)}
              <option value={ADD_NEW_TAG_VALUE}>{t('uploadForm.addNewClassLevel')}</option>
            </select>
            {isAddingNewClassLevel && (
              <input
                type="text"
                id={`${idPrefix}-class-new`}
                placeholder={t('uploadForm.newClassLevelPlaceholder')}
                value={draft.newClassLevel}
                onChange={(e) => updateDraft({ newClassLevel: e.target.value })}
                className={NEW_NAME_CLASS}
                required autoFocus
              />
            )}
          </div>
        )}
        {draft.category === 'event' && (
          <div>
            <select
              id={`${idPrefix}-event`}
              value={draft.selectedEvent}
              onChange={(e) => updateDraft({ selectedEvent: e.target.value })}
              className={FIELD_CLASS}
            >
              <option value="" disabled>{t('uploadForm.selectEvent')}</option>
              {taxonomy.events.map(({ name }) => <option key={name} value={name}>{name}</option>)}
              <option value={ADD_NEW_TAG_VALUE}>{t('uploadForm.addNewEvent')}</option>
            </select>
            {isAddingNewEvent && (
              <input
                type="text"
                id={`${idPrefix}-event-new`}
                placeholder={t('uploadForm.newEventPlaceholder')}
                value={draft.newEvent}
                onChange={(e) => updateDraft({ newEvent: e.target.value })}
                className={NEW_NAME_CLASS}
                required autoFocus
              />
            )}
          </div>
        )}
      </div>

      <div className={sectionClass}>
        {movesTitle && <h3 className="text-h3 mb-2">{movesTitle}</h3>}
        <div className="@container space-y-3">
          {draft.moves.map((move, index) => (
            <div key={move.id} className="flex flex-wrap items-start gap-2 border border-hairline p-2 rounded-control">
              <div className="grow basis-full @md:basis-0 min-w-0">
                <select
                  id={`${idPrefix}-move-${index}`}
                  value={move.selectedMove}
                  onChange={(e) => updateMove(index, { selectedMove: e.target.value, newMoveName: '' })}
                  className={`w-full ${MOVE_FIELD_CLASS}`}
                  disabled={movesDisabled}
                >
                  <option value="" disabled>{movesDisabled ? t('uploadForm.selectDanceFirst') : t('uploadForm.selectMove')}</option>
                  {movesForSelectedDance.map(name => <option key={name} value={name}>{name}</option>)}
                  <option value={ADD_NEW_TAG_VALUE}>{t('uploadForm.addNewMove')}</option>
                </select>
                {move.selectedMove === ADD_NEW_TAG_VALUE && (
                  <input
                    type="text"
                    id={`${idPrefix}-move-${index}-new`}
                    placeholder={t('uploadForm.newMoveNamePlaceholder')}
                    value={move.newMoveName}
                    onChange={(e) => updateMove(index, { newMoveName: e.target.value })}
                    className={`mt-2 block w-full ${MOVE_FIELD_CLASS}`}
                    required
                    autoFocus
                  />
                )}
              </div>
              <input
                type="text"
                id={`${idPrefix}-move-${index}-time`}
                value={move.timestamp}
                onChange={(e) => updateMove(index, { timestamp: e.target.value })}
                placeholder="MM:SS"
                pattern={TIMESTAMP_PATTERN}
                aria-label={t('uploadForm.moveTimeLabel')}
                className={`w-24 tabular-nums ${MOVE_FIELD_CLASS}`}
              />
              {timeNow && (
                <Button
                  variant="secondary"
                  size="sm"
                  className="min-h-11 md:min-h-0"
                  onClick={() => {
                    updateMove(index, { timestamp: timeNow() });
                    // Hairline, not raised, which barely differs from the field's fill; fades back over --duration-entrance on the shared easing.
                    document.getElementById(`${idPrefix}-move-${index}-time`)?.animate(
                      [{ backgroundColor: getComputedStyle(document.documentElement).getPropertyValue('--color-hairline'), offset: 0 }],
                      { duration: 180, easing: 'cubic-bezier(.2, 0, 0, 1)' },
                    );
                  }}
                  aria-label={t('uploadForm.moveTimeNow')}
                  title={t('uploadForm.moveTimeNow')}
                >
                  {t('uploadForm.now')}
                </Button>
              )}
              <button type="button" onClick={() => removeMove(index)} className="ml-auto @md:ml-0 min-h-11 min-w-11 md:min-h-0 md:min-w-0 flex items-center justify-center p-2 text-error hover:bg-error/10 rounded-control transition" title={t('videoPlayer.removeMove')} aria-label={t('videoPlayer.removeMove')}>
                <DeleteIcon />
              </button>
            </div>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" onClick={() => addMove()} className={ADD_MOVE_CLASS}>
            <PlusIcon /> {t('videoPlayer.addMove')}
          </button>
          {timeNow && (
            <button type="button" onClick={() => addMove(timeNow())} className={ADD_MOVE_CLASS}>
              <PlusIcon /> {t('uploadForm.addMoveNow')}
            </button>
          )}
        </div>
      </div>
    </>
  );
};

export default VideoDraftFields;
