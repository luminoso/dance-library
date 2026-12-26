import React from 'react';
import { useTranslation } from '../../i18n';
import { moveProblem, type MissingField } from '../../services/videoDraft';
import type { VideoDraftControls } from '../../hooks/useVideoDraft';

/** Names what still blocks saving; each name moves focus to its field in VideoDraftFields. */
const MissingFields: React.FC<{ idPrefix: string; controls: VideoDraftControls; missing: MissingField[] }> = ({ idPrefix, controls, missing }) => {
  const { t } = useTranslation();

  const fieldId = (field: MissingField): string => {
    switch (field) {
      case 'youtubeLink': return 'youtubeUrl';
      case 'durationLoading':
      case 'duration': return `${idPrefix}-duration`;
      case 'dance': return `${idPrefix}-dance${controls.isAddingNewDance ? '-new' : ''}`;
      case 'date': return `${idPrefix}-date`;
      case 'classLevel': return `${idPrefix}-class-new`;
      case 'event': return `${idPrefix}-event-new`;
      case 'moveName':
      case 'moveTime': {
        const index = controls.draft.moves.findIndex(move => moveProblem(move) === field);
        return `${idPrefix}-move-${index}-${field === 'moveName' ? 'new' : 'time'}`;
      }
    }
  };

  return (
    <div aria-live="polite">
      {missing.length > 0 && (
        <p className="text-small text-ink-muted">
          {t('uploadForm.missing.label')}{' '}
          {missing.map((field, index) => (
            <React.Fragment key={field}>
              {index > 0 && <span aria-hidden="true"> · </span>}
              <button
                type="button"
                onClick={() => document.getElementById(fieldId(field))?.focus()}
                className="text-ink hover:underline"
              >
                {t(`uploadForm.missing.${field}`)}
              </button>
            </React.Fragment>
          ))}
        </p>
      )}
    </div>
  );
};

export default MissingFields;
