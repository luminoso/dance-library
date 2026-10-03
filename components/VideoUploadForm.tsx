import React, { useState, useEffect } from 'react';
import UploadIcon from './icons/UploadIcon';
import ApproveIcon from './icons/ApproveIcon';
import Button from './common/Button';
import VideoDraftFields from './common/VideoDraftFields';
import { useTranslation } from '../i18n';
import {
  TIMESTAMP_PATTERN, emptyDraft, formatTimestamp, getYoutubeVideoId, isTimestamp, missingForUpload, moveProblem,
  parseTimestamp, videoFromDraft, type MissingField,
} from '../services/videoDraft';
import { useLibrary } from '../context/LibraryContext';
import { useVideoDraft } from '../hooks/useVideoDraft';
import { useYouTubeApi } from '../hooks/useYouTubeApi';
import { useNavigate } from '../hooks/useRouter';

interface VideoUploadFormProps {
  onUploadComplete: () => void;
}

const VideoUploadForm: React.FC<VideoUploadFormProps> = ({ onUploadComplete }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { taxonomy, addVideo } = useLibrary();
  const isApiReady = useYouTubeApi();

  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [youtubeVideoId, setYoutubeVideoId] = useState<string | null>(null);
  const [videoDuration, setVideoDuration] = useState<number>(0);
  const [isLoadingDuration, setIsLoadingDuration] = useState(false);
  const [manualLength, setManualLength] = useState('');
  const draftControls = useVideoDraft(emptyDraft());
  const { draft } = draftControls;

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const videoId = getYoutubeVideoId(youtubeUrl);
    setYoutubeVideoId(videoId);
    if (youtubeUrl && !videoId) {
      setError(t('uploadForm.errors.invalidUrl'));
    } else {
      setError(null);
    }
  }, [youtubeUrl, t]);

  useEffect(() => {
    setVideoDuration(0);
    setManualLength('');
  }, [youtubeVideoId]);

  // The hidden player exists only to read the duration YouTube does not expose any other way.
  useEffect(() => {
    if (!youtubeVideoId) {
      setIsLoadingDuration(false);
      return;
    }
    setIsLoadingDuration(true);
    if (!isApiReady) return;

    const host = document.createElement('div');
    document.body.appendChild(host);
    const player = new (window as any).YT.Player(host, {
      height: '1',
      width: '1',
      videoId: youtubeVideoId,
      events: {
        onReady: (event: any) => {
          setVideoDuration(Math.floor(event.target.getDuration()));
          setIsLoadingDuration(false);
        },
        onError: (event: any) => {
          console.error('YouTube player error:', event);
          setIsLoadingDuration(false);
        },
      },
    });

    return () => {
      player.destroy();
      host.remove();
    };
  }, [youtubeVideoId, isApiReady]);

  const videoLength = videoDuration > 0 ? videoDuration : isTimestamp(manualLength) ? parseTimestamp(manualLength) : 0;
  const missing = missingForUpload({ draft, youtubeVideoId, durationLoading: isLoadingDuration, videoLength });

  const fieldId = (field: MissingField): string => {
    switch (field) {
      case 'youtubeLink': return 'youtubeUrl';
      case 'durationLoading':
      case 'duration': return 'upload-duration';
      case 'dance': return draftControls.isAddingNewDance ? 'upload-dance-new' : 'upload-dance';
      case 'date': return 'upload-date';
      case 'classLevel': return draftControls.isAddingNewClassLevel ? 'upload-class-new' : 'upload-class';
      case 'event': return draftControls.isAddingNewEvent ? 'upload-event-new' : 'upload-event';
      case 'moveName':
      case 'moveTime': {
        const index = draft.moves.findIndex(move => moveProblem(move) === field);
        return `upload-move-${index}-${field === 'moveName' ? 'new' : 'time'}`;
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
      <form onSubmit={handleSubmit} className="space-y-6">
        <fieldset disabled={isSubmitting} className="space-y-6">
          <div>
            <label htmlFor="youtubeUrl" className="block text-small font-medium text-ink-muted">{t('uploadForm.youtubeUrlLabel')}</label>
            <input
              type="url"
              id="youtubeUrl"
              value={youtubeUrl}
              onChange={(e) => setYoutubeUrl(e.target.value)}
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
            idPrefix="upload"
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
                    <label htmlFor="upload-duration" className="mt-4 block text-small font-medium text-ink-muted">{t('uploadForm.durationLabel')}</label>
                    <input
                      type="text"
                      id="upload-duration"
                      value={manualLength}
                      onChange={(e) => setManualLength(e.target.value)}
                      placeholder="MM:SS"
                      pattern={TIMESTAMP_PATTERN}
                      aria-describedby="upload-duration-hint"
                      className="mt-1 block w-full bg-base border border-hairline rounded-control py-2 px-4 text-body tabular-nums"
                    />
                    <p id="upload-duration-hint" className="mt-2 text-small text-ink-muted">
                      {isLoadingDuration ? t('uploadForm.loadingDuration') : t('uploadForm.durationNotReported')}
                    </p>
                  </>
                )}
                {!isLoadingDuration && videoDuration > 0 && (
                  <p className="mt-2 flex items-center gap-2 text-small text-ok tabular-nums">
                    <ApproveIcon /> {t('uploadForm.durationLabel')}: {formatTimestamp(videoDuration)}
                  </p>
                )}
              </>
            }
          />
        </fieldset>

        {error && <p className="text-small text-error">{error}</p>}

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
