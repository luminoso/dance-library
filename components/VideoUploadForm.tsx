import React, { useState, useEffect, useMemo } from 'react';
import UploadIcon from './icons/UploadIcon';
import RadioOption from './common/RadioOption';
import { useTranslation } from '../i18n';
import { ADD_NEW_TAG_VALUE } from '../services/constants';
import { formatTimestamp, getYoutubeVideoId, newDraftMove, videoFromDraft, type DraftMove, type VideoDraft } from '../services/videoDraft';
import { useLibrary } from '../context/LibraryContext';
import { useYouTubeApi } from '../hooks/useYouTubeApi';
import { useNavigate } from '../hooks/useRouter';

interface VideoUploadFormProps {
  onUploadComplete: () => void;
}

const VideoUploadForm: React.FC<VideoUploadFormProps> = ({ onUploadComplete }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { uniqueDanceTypes, uniqueMoves, addVideo, uniqueClassLevels, uniqueEvents } = useLibrary();
  const isApiReady = useYouTubeApi();

  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [youtubeVideoId, setYoutubeVideoId] = useState<string | null>(null);
  const [videoDuration, setVideoDuration] = useState<number>(0);
  const [isLoadingDuration, setIsLoadingDuration] = useState(false);
  const [draft, setDraft] = useState<VideoDraft>({
    selectedDanceType: '',
    danceName: '',
    date: new Date().toISOString().split('T')[0],
    dateAdded: '',
    description: '',
    category: null,
    selectedClassLevel: '',
    newClassLevel: '',
    selectedEvent: '',
    newEvent: '',
    moves: [newDraftMove()],
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateDraft = (patch: Partial<VideoDraft>) => setDraft(current => ({ ...current, ...patch }));

  const updateMove = (index: number, patch: Partial<DraftMove>) => setDraft(current => ({
    ...current,
    moves: current.moves.map((move, i) => (i === index ? { ...move, ...patch } : move)),
  }));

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
          setError('Failed to load video duration from YouTube. Please check the video URL.');
        },
      },
    });

    return () => {
      player.destroy();
      host.remove();
    };
  }, [youtubeVideoId, isApiReady]);

  const handleCancel = () => {
    navigate('/');
  };

  const movesForSelectedDance = useMemo(() => {
    if (!draft.danceName) return [];
    return uniqueMoves.filter(m => m.dance === draft.danceName).map(m => m.name).sort();
  }, [uniqueMoves, draft.danceName]);

  const isAddingNewDanceType = draft.selectedDanceType === ADD_NEW_TAG_VALUE;
  const isAddingNewClassLevel = draft.selectedClassLevel === ADD_NEW_TAG_VALUE;
  const isAddingNewEvent = draft.selectedEvent === ADD_NEW_TAG_VALUE;

  const handleDanceTypeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value;
    updateDraft({
      selectedDanceType: value,
      danceName: value === ADD_NEW_TAG_VALUE ? '' : value,
      moves: [newDraftMove()],
    });
  };

  const handleAddMove = () => setDraft(current => ({ ...current, moves: [...current.moves, newDraftMove()] }));

  const handleRemoveMove = (index: number) => setDraft(current => ({
    ...current,
    moves: current.moves.filter((_, i) => i !== index),
  }));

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

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div>
              <label htmlFor="danceName" className="block text-sm font-medium text-slate-300">{t('uploadForm.danceNameLabel')}</label>
              <select
                id="danceName"
                value={draft.selectedDanceType}
                onChange={handleDanceTypeChange}
                className="mt-1 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm py-2 px-4 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                required={!isAddingNewDanceType}
              >
                <option value="" disabled>{t('uploadForm.selectDanceStyle')}</option>
                {uniqueDanceTypes.map(type => (
                  <option key={type} value={type}>{type}</option>
                ))}
                <option value={ADD_NEW_TAG_VALUE}>{t('uploadForm.addNewDance')}</option>
              </select>

              {isAddingNewDanceType && (
                <input
                  type="text"
                  placeholder={t('uploadForm.newDanceNamePlaceholder')}
                  value={draft.danceName}
                  onChange={(e) => updateDraft({ danceName: e.target.value })}
                  className="mt-1 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm py-2 px-4 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                  required
                  autoFocus
                />
              )}
            </div>
            <div>
              <label htmlFor="date" className="block text-sm font-medium text-slate-300">{t('uploadForm.dateLabel')}</label>
              <input type="date" id="date" value={draft.date} onChange={(e) => updateDraft({ date: e.target.value })} className="mt-1 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm py-2 px-4 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm" required />
              {isLoadingDuration && (
                <p className="mt-1 text-sm text-blue-400 animate-pulse">
                  Loading video duration...
                </p>
              )}
              {!isLoadingDuration && videoDuration > 0 && (
                <p className="mt-1 text-sm text-green-400">
                  ✓ {t('uploadForm.durationLabel')}: {formatTimestamp(videoDuration)}
                </p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="description" className="block text-sm font-medium text-slate-300">{t('uploadForm.descriptionLabel')}</label>
            <textarea
              id="description"
              value={draft.description}
              onChange={(e) => updateDraft({ description: e.target.value })}
              rows={3}
              className="mt-1 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm py-2 px-4 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
              placeholder={t('uploadForm.descriptionPlaceholder')}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">{t('uploadForm.categoryLabel')}</label>
            <div className="flex items-center gap-4 mb-2 bg-slate-700/50 py-2 px-4 rounded-md">
              <RadioOption id="cat-none" name="category" label={t('common.none')} checked={draft.category === null} onChange={() => updateDraft({ category: null })} />
              <RadioOption id="cat-class" name="category" label={t('uploadForm.categoryClass')} checked={draft.category === 'class'} onChange={() => updateDraft({ category: 'class' })} />
              <RadioOption id="cat-event" name="category" label={t('uploadForm.categoryEvent')} checked={draft.category === 'event'} onChange={() => updateDraft({ category: 'event' })} />
            </div>
            {draft.category === 'class' && (
              <div>
                <select
                  value={draft.selectedClassLevel}
                  onChange={(e) => updateDraft({ selectedClassLevel: e.target.value })}
                  className="mt-1 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm py-2 px-4 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                >
                  <option value="" disabled>{t('uploadForm.selectClassLevel')}</option>
                  {uniqueClassLevels.map(level => <option key={level} value={level}>{level}</option>)}
                  <option value={ADD_NEW_TAG_VALUE}>{t('uploadForm.addNewClassLevel')}</option>
                </select>
                {isAddingNewClassLevel && (
                  <input
                    type="text"
                    placeholder={t('uploadForm.newClassLevelPlaceholder')}
                    value={draft.newClassLevel}
                    onChange={(e) => updateDraft({ newClassLevel: e.target.value })}
                    className="mt-1 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm py-2 px-4 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                    required autoFocus
                  />
                )}
              </div>
            )}
            {draft.category === 'event' && (
              <div>
                <select
                  value={draft.selectedEvent}
                  onChange={(e) => updateDraft({ selectedEvent: e.target.value })}
                  className="mt-1 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm py-2 px-4 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                >
                  <option value="" disabled>{t('uploadForm.selectEvent')}</option>
                  {uniqueEvents.map(event => <option key={event} value={event}>{event}</option>)}
                  <option value={ADD_NEW_TAG_VALUE}>{t('uploadForm.addNewEvent')}</option>
                </select>
                {isAddingNewEvent && (
                  <input
                    type="text"
                    placeholder={t('uploadForm.newEventPlaceholder')}
                    value={draft.newEvent}
                    onChange={(e) => updateDraft({ newEvent: e.target.value })}
                    className="mt-1 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm py-2 px-4 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                    required autoFocus
                  />
                )}
              </div>
            )}
          </div>

          <div>
            <h3 className="text-lg font-medium text-slate-300 mb-2">{t('uploadForm.movesTitle')}</h3>
            <div className="space-y-4 max-h-60 overflow-y-auto pr-2">
              {draft.moves.map((move, index) => (
                <div key={move.id} className="flex items-start gap-4 bg-slate-700/50 py-2 px-4 rounded-md">
                  <div className="flex-grow">
                    <select
                      value={move.selectedMove}
                      onChange={(e) => updateMove(index, { selectedMove: e.target.value, newMoveName: '' })}
                      className="w-full bg-slate-700 border border-slate-600 rounded-md py-2 px-4 text-sm focus:ring-blue-500 focus:border-blue-500"
                      disabled={!draft.danceName}
                    >
                      <option value="" disabled>{draft.danceName ? t('uploadForm.selectMove') : t('uploadForm.selectDanceFirst')}</option>
                      {movesForSelectedDance.map(mName => <option key={mName} value={mName}>{mName}</option>)}
                      <option value={ADD_NEW_TAG_VALUE}>{t('uploadForm.addNewMove')}</option>
                    </select>
                    {move.selectedMove === ADD_NEW_TAG_VALUE && (
                      <input
                        type="text"
                        placeholder={t('uploadForm.newMoveNamePlaceholder')}
                        value={move.newMoveName}
                        onChange={(e) => updateMove(index, { newMoveName: e.target.value })}
                        className="mt-2 block w-full bg-slate-700 border border-slate-600 rounded-md py-2 px-4 text-sm focus:ring-blue-500 focus:border-blue-500"
                        required
                        autoFocus
                      />
                    )}
                  </div>
                  <input type="text" value={move.timestamp} onChange={(e) => updateMove(index, { timestamp: e.target.value })} placeholder="MM:SS" pattern="(\d+:)?\d{1,2}:\d{1,2}|\d+" className="w-24 bg-slate-700 border border-slate-600 rounded-md py-2 px-4 text-sm focus:ring-blue-500 focus:border-blue-500" />
                  <button type="button" onClick={() => handleRemoveMove(index)} className="text-red-400 hover:text-red-300 font-bold text-2xl leading-none mt-1">&times;</button>
                </div>
              ))}
            </div>
            <button type="button" onClick={handleAddMove} className="mt-4 text-sm text-blue-400 hover:text-blue-300 font-semibold">{t('uploadForm.addAnotherMove')}</button>
          </div>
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
