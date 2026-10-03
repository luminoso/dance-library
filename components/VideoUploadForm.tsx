import React, { useState, useEffect } from 'react';
import UploadIcon from './icons/UploadIcon';
import ApproveIcon from './icons/ApproveIcon';
import Button from './common/Button';
import VideoDraftFields from './common/VideoDraftFields';
import { useTranslation } from '../i18n';
import {
  TIMESTAMP_PATTERN, emptyDraft, formatTimestamp, getYoutubeVideoId, missingForUpload, moveProblem, uploadLength,
  videoFromDraft, type MissingField,
} from '../services/videoDraft';
import { useLibrary } from '../context/LibraryContext';
import { useVideoDraft } from '../hooks/useVideoDraft';
import { useYouTubeApi } from '../hooks/useYouTubeApi';
import { useNavigate } from '../hooks/useRouter';

const UPLOAD_ID_PREFIX = 'upload';
const DURATION_TIMEOUT_MS = 8000;

interface VideoUploadFormProps {
  onUploadComplete: () => void;
}

const VideoUploadForm: React.FC<VideoUploadFormProps> = ({ onUploadComplete }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { taxonomy, addVideo } = useLibrary();
  const isApiReady = useYouTubeApi();

  const [youtubeUrl, setYoutubeUrl] = useState('');
  // Keyed by video id so a new link never shows the previous video's length, not even for one render.
  const [reported, setReported] = useState<{ id: string; seconds: number } | null>(null);
  const [manualLength, setManualLength] = useState('');
  const draftControls = useVideoDraft(emptyDraft());
  const { draft } = draftControls;

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const youtubeVideoId = getYoutubeVideoId(youtubeUrl);
  const urlError = youtubeUrl && !youtubeVideoId ? t('uploadForm.errors.invalidUrl') : null;
  const isLoadingDuration = !!youtubeVideoId && reported?.id !== youtubeVideoId;
  const videoDuration = reported?.id === youtubeVideoId ? reported.seconds : 0;

  const handleUrlChange = (url: string) => {
    if (getYoutubeVideoId(url) !== youtubeVideoId) setManualLength('');
    setYoutubeUrl(url);
    setError(null);
  };

  // The hidden player exists only to read the duration YouTube does not expose any other way.
  useEffect(() => {
    if (!youtubeVideoId) return;
    // Gives up after the timeout, also when the IFrame API never loads, so the hint asks for a typed length.
    const settle = (seconds: number) => setReported({ id: youtubeVideoId, seconds });
    const timer = setTimeout(() => settle(0), DURATION_TIMEOUT_MS);
    if (!isApiReady) return () => clearTimeout(timer);

    const host = document.createElement('div');
    document.body.appendChild(host);
    const player = new (window as any).YT.Player(host, {
      height: '1',
      width: '1',
      videoId: youtubeVideoId,
      events: {
        onReady: (event: any) => {
          clearTimeout(timer);
          settle(Math.floor(event.target.getDuration()));
        },
        onError: (event: any) => {
          console.error('YouTube player error:', event);
          clearTimeout(timer);
          settle(0);
        },
      },
    });

    return () => {
      clearTimeout(timer);
      player.destroy();
      host.remove();
    };
  }, [youtubeVideoId, isApiReady]);

  const videoLength = uploadLength(videoDuration, manualLength);
  const missing = missingForUpload({ draft, youtubeVideoId, durationLoading: isLoadingDuration, videoLength });

  const fieldId = (field: MissingField): string => {
    switch (field) {
      case 'youtubeLink': return 'youtubeUrl';
      case 'durationLoading':
      case 'duration': return `${UPLOAD_ID_PREFIX}-duration`;
      case 'dance': return `${UPLOAD_ID_PREFIX}-dance${draftControls.isAddingNewDance ? '-new' : ''}`;
      case 'date': return `${UPLOAD_ID_PREFIX}-date`;
      case 'classLevel': return `${UPLOAD_ID_PREFIX}-class${draftControls.isAddingNewClassLevel ? '-new' : ''}`;
      case 'event': return `${UPLOAD_ID_PREFIX}-event${draftControls.isAddingNewEvent ? '-new' : ''}`;
      case 'moveName':
      case 'moveTime': {
        const index = draft.moves.findIndex(move => moveProblem(move) === field);
        return `${UPLOAD_ID_PREFIX}-move-${index}-${field === 'moveName' ? 'new' : 'time'}`;
      }
    }
  };

  const handleCancel = () => {
    navigate('/');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (missing.length > 0 || !youtubeVideoId) return;

    setIsSubmitting(true);
    setError(null);

    const result = await addVideo({
      ...videoFromDraft(draft),
      youtubeVideoId,
      date: draft.date,
      videoLength,
    });
    if (result.success) {
      onUploadComplete();
    } else {
      setError(result.error || t('uploadForm.errors.uploadFailed'));
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-surface border border-hairline rounded-control p-6">
      <h1 className="text-display mb-6">{t('uploadForm.title')}</h1>
      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        <fieldset disabled={isSubmitting} className="space-y-6">
          <div>
            <label htmlFor="youtubeUrl" className="block text-small font-medium text-ink-muted">{t('uploadForm.youtubeUrlLabel')}</label>
            <input
              type="url"
              id="youtubeUrl"
              value={youtubeUrl}
              onChange={(e) => handleUrlChange(e.target.value)}
              className="mt-1 block w-full bg-base border border-hairline rounded-control py-2 px-4 text-body"
              placeholder={t('uploadForm.youtubeUrlPlaceholder')}
              required
            />
          </div>

          {youtubeVideoId && (
            <div className="aspect-video bg-base rounded-control overflow-hidden">
              <iframe
                key={youtubeVideoId}
                className="w-full h-full"
                src={`https://www.youtube.com/embed/${youtubeVideoId}`}
                title={t('uploadForm.youtubePlayerTitle')}
                frameBorder="0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen>
              </iframe>
            </div>
          )}

          <VideoDraftFields
            idPrefix={UPLOAD_ID_PREFIX}
            controls={draftControls}
            taxonomy={taxonomy}
            descriptionLabel={t('uploadForm.descriptionLabel')}
            descriptionPlaceholder={t('uploadForm.descriptionPlaceholder')}
            descriptionRows={3}
            danceDateClass="grid grid-cols-1 md:grid-cols-2 gap-8"
            movesTitle={t('uploadForm.movesTitle')}
            movesListClass="max-h-60 overflow-y-auto pr-2"
            requireDanceForMoves
            afterDate={
              <>
                {youtubeVideoId && videoDuration === 0 && (
                  <>
                    <label htmlFor={`${UPLOAD_ID_PREFIX}-duration`} className="mt-4 block text-small font-medium text-ink-muted">{t('uploadForm.durationLabel')}</label>
                    <input
                      type="text"
                      id={`${UPLOAD_ID_PREFIX}-duration`}
                      value={manualLength}
                      onChange={(e) => setManualLength(e.target.value)}
                      placeholder="MM:SS"
                      pattern={TIMESTAMP_PATTERN}
                      aria-describedby={`${UPLOAD_ID_PREFIX}-duration-hint`}
                      className="mt-1 block w-full bg-base border border-hairline rounded-control py-2 px-4 text-body tabular-nums"
                    />
                    <p id={`${UPLOAD_ID_PREFIX}-duration-hint`} className="mt-2 text-small text-ink-muted">
                      {isLoadingDuration ? t('uploadForm.loadingDuration') : t('uploadForm.durationNotReported')}
                    </p>
                  </>
                )}
                {videoDuration > 0 && (
                  <p className="mt-2 flex items-center gap-2 text-small text-ok tabular-nums">
                    <ApproveIcon /> {t('uploadForm.durationLabel')}: {formatTimestamp(videoDuration)}
                  </p>
                )}
              </>
            }
          />
        </fieldset>

        {(urlError || error) && <p className="text-small text-error">{urlError || error}</p>}

        <div>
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
          <div className="flex justify-end gap-4 pt-4">
            <Button variant="secondary" onClick={handleCancel} disabled={isSubmitting}>{t('common.cancel')}</Button>
            <Button
              type="submit"
              icon={<UploadIcon />}
              pending={isSubmitting}
              disabled={isSubmitting || missing.length > 0}
            >
              {isSubmitting ? t('uploadForm.submitting') : t('uploadForm.submitButton')}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
};

export default VideoUploadForm;
