import React, { useState, useEffect } from 'react';
import UploadIcon from './icons/UploadIcon';
import VideoDraftFields from './common/VideoDraftFields';
import { useTranslation } from '../i18n';
import { emptyDraft, formatTimestamp, getYoutubeVideoId, videoFromDraft } from '../services/videoDraft';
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
    if (!videoId) {
      setVideoDuration(0);
    }
  }, [youtubeUrl, t]);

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
          setError(t('uploadForm.errors.durationFailed'));
        },
      },
    });

    return () => {
      player.destroy();
      host.remove();
    };
  }, [youtubeVideoId, isApiReady, t]);

  const handleCancel = () => {
    navigate('/');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const newVideoData = videoFromDraft(draft);
    if (!youtubeVideoId || !newVideoData.danceName || !draft.date) {
      setError(t('uploadForm.errors.requiredFields'));
      return;
    }

    setIsSubmitting(true);
    setError(null);

    const result = await addVideo({
      ...newVideoData,
      youtubeVideoId,
      date: draft.date,
      videoLength: videoDuration,
    });
    if (result.success) {
      onUploadComplete();
    } else {
      setError(result.error || t('uploadForm.errors.uploadFailed'));
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative max-w-4xl mx-auto p-4 md:p-8 bg-slate-800 rounded-md shadow-2xl">
      <h2 className="text-3xl font-bold mb-6 text-blue-400">{t('uploadForm.title')}</h2>
      <form onSubmit={handleSubmit} className="space-y-6">
        <fieldset disabled={isSubmitting}>
          <div>
            <label htmlFor="youtubeUrl" className="block text-sm font-medium text-slate-300">{t('uploadForm.youtubeUrlLabel')}</label>
            <input
              type="url"
              id="youtubeUrl"
              value={youtubeUrl}
              onChange={(e) => setYoutubeUrl(e.target.value)}
              className="mt-1 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm py-2 px-4 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
              placeholder={t('uploadForm.youtubeUrlPlaceholder')}
              required
            />
          </div>

          {youtubeVideoId && (
            <div className="aspect-video bg-black rounded-md overflow-hidden">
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
                {isLoadingDuration && (
                  <p className="mt-1 text-sm text-blue-400 animate-pulse">
                    {t('uploadForm.loadingDuration')}
                  </p>
                )}
                {!isLoadingDuration && videoDuration > 0 && (
                  <p className="mt-1 text-sm text-green-400">
                    ✓ {t('uploadForm.durationLabel')}: {formatTimestamp(videoDuration)}
                  </p>
                )}
              </>
            }
          />
        </fieldset>

        {error && <p className="text-red-400 text-sm">{error}</p>}

        <div className="flex justify-end gap-4 pt-4">
          <button type="button" onClick={handleCancel} className="px-6 py-2 border border-slate-600 rounded-md text-sm font-medium text-slate-300 hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-slate-500 focus:ring-offset-slate-800" disabled={isSubmitting}>{t('common.cancel')}</button>
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-6 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 focus:ring-offset-slate-800 disabled:bg-blue-400 disabled:cursor-not-allowed"
            disabled={isSubmitting || !youtubeVideoId || isLoadingDuration || videoDuration === 0}
          >
            {isSubmitting ? (
              <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
            ) : (
              <UploadIcon />
            )}
            {isSubmitting ? t('uploadForm.submitting') : t('uploadForm.submitButton')}
          </button>
        </div>
      </form>
    </div>
  );
};

export default VideoUploadForm;
