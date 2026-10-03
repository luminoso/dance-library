import React, { useState, useEffect, useRef } from 'react';
import PlusIcon from './icons/PlusIcon';
import ApproveIcon from './icons/ApproveIcon';
import Button from './common/Button';
import Modal from './common/Modal';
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

const VideoUploadForm: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { taxonomy, addVideo } = useLibrary();
  const isApiReady = useYouTubeApi();

  const [youtubeUrl, setYoutubeUrl] = useState('');
  // Keyed by video id so a new link never shows the previous video's length, not even for one render.
  const [reported, setReported] = useState<{ id: string; seconds: number } | null>(null);
  const [manualLength, setManualLength] = useState('');
  const [initialDraft] = useState(emptyDraft);
  const draftControls = useVideoDraft(initialDraft);
  const { draft } = draftControls;
  const playerHostRef = useRef<HTMLDivElement>(null);
  const [player, setPlayer] = useState<any>(null);
  const [isConfirmingCancel, setIsConfirmingCancel] = useState(false);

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

  // The preview player also reports the duration, which YouTube does not expose any other way.
  useEffect(() => {
    if (!youtubeVideoId) return;
    // Gives up when the timeout passes without a player, also when the IFrame API never loads, so the
    // hint asks for a typed length. The wait starts again when the API arrives.
    const settle = (seconds: number) => setReported({ id: youtubeVideoId, seconds });
    const timer = setTimeout(() => settle(0), DURATION_TIMEOUT_MS);
    if (!isApiReady || !playerHostRef.current) return () => clearTimeout(timer);

    // The API replaces its target with the iframe, so it gets a node React does not own.
    const host = document.createElement('div');
    playerHostRef.current.appendChild(host);
    // A destroyed player can still call back, which would bring back the previous link's player and length.
    let active = true;
    const instance = new (window as any).YT.Player(host, {
      height: '100%',
      width: '100%',
      videoId: youtubeVideoId,
      playerVars: { playsinline: 1, rel: 0 },
      events: {
        onReady: (event: any) => {
          if (!active) return;
          clearTimeout(timer);
          setPlayer(event.target);
          settle(Math.floor(event.target.getDuration()));
        },
        onError: (event: any) => {
          if (!active) return;
          console.error('YouTube player error:', event);
          clearTimeout(timer);
          settle(0);
        },
      },
    });

    return () => {
      active = false;
      clearTimeout(timer);
      setPlayer(null);
      instance.destroy();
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
    if (youtubeUrl || draft !== initialDraft) setIsConfirmingCancel(true);
    else navigate('/');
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
      navigate(result.id ? `/video/${result.id}` : '/');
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
              className="mt-1 block w-full min-h-11 md:min-h-0 bg-base border border-hairline rounded-control py-2 px-4 text-body"
              placeholder={t('uploadForm.youtubeUrlPlaceholder')}
              required
            />
          </div>

          {youtubeVideoId && (
            <div ref={playerHostRef} className="aspect-video bg-black rounded-control overflow-hidden" />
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
            currentTime={player ? () => player.getCurrentTime() : undefined}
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
                      className="mt-1 block w-full min-h-11 md:min-h-0 bg-base border border-hairline rounded-control py-2 px-4 text-body tabular-nums"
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
              icon={<PlusIcon />}
              pending={isSubmitting}
              disabled={isSubmitting || missing.length > 0}
            >
              {isSubmitting ? t('uploadForm.submitting') : t('uploadForm.submitButton')}
            </Button>
          </div>
        </div>
      </form>
      {isConfirmingCancel && (
        <Modal
          title={t('uploadForm.discardModal.title')}
          onClose={() => setIsConfirmingCancel(false)}
          onConfirm={() => navigate('/')}
          confirmLabel={t('uploadForm.discardModal.confirm')}
          cancelLabel={t('uploadForm.discardModal.keepEditing')}
          isDestructive
        >
          <p className="text-body text-ink-muted">{t('uploadForm.discardModal.description')}</p>
        </Modal>
      )}
    </div>
  );
};

export default VideoUploadForm;
