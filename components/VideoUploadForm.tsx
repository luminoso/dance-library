import React, { useState, useEffect, useMemo } from 'react';
import type { DanceVideo, DanceMove } from '../types';
import UploadIcon from './icons/UploadIcon';
import { useTranslation } from '../i18n';
import { ADD_NEW_TAG_VALUE } from '../services/constants';
import { useAppContext } from '../context/AppContext';
import { useNavigate } from '../hooks/useRouter';

interface VideoUploadFormProps {
  onUploadComplete: () => void;
}

const parseTimestampToSeconds = (timestamp: string): number => {
  const parts = timestamp.split(':').map(Number);
  if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
    return parts[0] * 60 + parts[1];
  }
  if (parts.length === 1 && !isNaN(parts[0])) {
    return parts[0];
  }
  return 0;
};

const getYoutubeVideoId = (url: string): string | null => {
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
  const match = url.match(regExp);
  return (match && match[2].length === 11) ? match[2] : null;
};

const RadioOption: React.FC<{ id: string, name: string, label: string, checked: boolean, onChange: () => void }> = ({ id, name, label, checked, onChange }) => (
  <div className="flex items-center">
    <input id={id} name={name} type="radio" checked={checked} onChange={onChange} className="h-4 w-4 text-indigo-600 border-slate-500 focus:ring-indigo-500" />
    <label htmlFor={id} className="ml-2 block text-sm text-slate-300">{label}</label>
  </div>
);

type FormMove = {
  key: string;
  selectedMove: string; // Can be an existing move name or the ADD_NEW_TAG_VALUE
  newMoveName: string;
  timestamp: string;
};


const VideoUploadForm: React.FC<VideoUploadFormProps> = ({ onUploadComplete }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { uniqueDanceTypes, uniqueMoves, addVideo, uniqueClassLevels, uniqueEvents } = useAppContext();

  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [youtubeVideoId, setYoutubeVideoId] = useState<string | null>(null);
  const [videoDuration, setVideoDuration] = useState<number>(0);
  const [isLoadingDuration, setIsLoadingDuration] = useState(false);
  const [danceName, setDanceName] = useState('');
  const [selectedDanceType, setSelectedDanceType] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [description, setDescription] = useState('');
  const [moves, setMoves] = useState<FormMove[]>([{ key: crypto.randomUUID(), selectedMove: '', newMoveName: '', timestamp: '00:00' }]);

  const [category, setCategory] = useState<'class' | 'event' | null>(null);
  const [selectedClassLevel, setSelectedClassLevel] = useState('');
  const [newClassLevel, setNewClassLevel] = useState('');
  const [selectedEvent, setSelectedEvent] = useState('');
  const [newEvent, setNewEvent] = useState('');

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
    // Reset duration when video changes
    if (!videoId) {
      setVideoDuration(0);
    }
  }, [youtubeUrl, t]);

  // Load YouTube IFrame API and get video duration
  useEffect(() => {
    if (!youtubeVideoId) {
      setIsLoadingDuration(false);
      return;
    }

    setIsLoadingDuration(true);
    let player: any = null;

    const onPlayerReady = (event: any) => {
      const duration = event.target.getDuration();
      setVideoDuration(Math.floor(duration));
      setIsLoadingDuration(false);
      // Clean up player after getting duration
      setTimeout(() => {
        player?.destroy();
      }, 100);
    };

    const onPlayerError = (event: any) => {
      console.error('YouTube player error:', event);
      setIsLoadingDuration(false);
      setError('Failed to load video duration from YouTube. Please check the video URL.');
    };

    const createPlayer = () => {
      if ((window as any).YT && (window as any).YT.Player) {
        const tempDiv = document.createElement('div');
        document.body.appendChild(tempDiv);

        player = new (window as any).YT.Player(tempDiv, {
          height: '1',
          width: '1',
          videoId: youtubeVideoId,
          events: {
            'onReady': onPlayerReady,
            'onError': onPlayerError,
          },
        });
      }
    };

    if (!(window as any).YT || !(window as any).YT.Player) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      const firstScriptTag = document.getElementsByTagName('script')[0];
      firstScriptTag.parentNode?.insertBefore(tag, firstScriptTag);
      (window as any).onYouTubeIframeAPIReady = createPlayer;
    } else {
      createPlayer();
    }

    return () => {
      if (player) {
        player.destroy();
      }
    };
  }, [youtubeVideoId]);

  const handleCancel = () => {
    navigate('/');
  };

  const movesForSelectedDance = useMemo(() => {
    if (!danceName) return [];
    return uniqueMoves.filter(m => m.dance === danceName).map(m => m.name).sort();
  }, [uniqueMoves, danceName]);

  const isAddingNewDanceType = selectedDanceType === ADD_NEW_TAG_VALUE;
  const isAddingNewClassLevel = selectedClassLevel === ADD_NEW_TAG_VALUE;
  const isAddingNewEvent = selectedEvent === ADD_NEW_TAG_VALUE;

  const handleDanceTypeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value;
    setSelectedDanceType(value);
    if (value !== ADD_NEW_TAG_VALUE) {
      setDanceName(value);
    } else {
      setDanceName('');
    }
    setMoves([{ key: crypto.randomUUID(), selectedMove: '', newMoveName: '', timestamp: '00:00' }]);
  };

  const handleAddMove = () => {
    setMoves([...moves, { key: crypto.randomUUID(), selectedMove: '', newMoveName: '', timestamp: '00:00' }]);
  };

  const handleMoveChange = (index: number, field: 'selectedMove' | 'newMoveName' | 'timestamp', value: string) => {
    const newMoves = [...moves];
    const currentMove = { ...newMoves[index] };

    if (field === 'selectedMove') {
      currentMove.selectedMove = value;
      if (value !== ADD_NEW_TAG_VALUE) currentMove.newMoveName = '';
    } else if (field === 'newMoveName') {
      currentMove.newMoveName = value;
    } else {
      currentMove.timestamp = value;
    }
    newMoves[index] = currentMove;
    setMoves(newMoves);
  };

  const handleRemoveMove = (index: number) => {
    const newMoves = moves.filter((_, i) => i !== index);
    setMoves(newMoves);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    console.log('[VideoUploadForm] Form submission - current state:', {
      youtubeUrl,
      youtubeVideoId,
      videoDuration,
      danceName,
      date
    });

    if (!youtubeVideoId || !danceName || !date) {
      setError(t('uploadForm.errors.requiredFields'));
      return;
    }

    const finalMoves = moves
      .map(move => {
        const name = move.selectedMove === ADD_NEW_TAG_VALUE ? move.newMoveName.trim() : move.selectedMove;
        return { name, timestamp: move.timestamp };
      })
      .filter(move => move.name !== '')
      .map((move): DanceMove => ({
        id: crypto.randomUUID(),
        name: move.name,
        timestamp: parseTimestampToSeconds(move.timestamp),
      }))
      .sort((a, b) => a.timestamp - b.timestamp);

    const newVideoData: Omit<DanceVideo, 'id' | 'dateAdded' | 'numberOfMoves' | 'uploadedBy' | 'createdAt' | 'updatedAt'> = {
      youtubeVideoId,
      danceName,
      date,
      videoLength: videoDuration,
      moves: finalMoves,
      description: description.trim() || undefined,
      classLevel: category === 'class' && selectedClassLevel ? (isAddingNewClassLevel ? newClassLevel.trim() : selectedClassLevel) : undefined,
      event: category === 'event' && selectedEvent ? (isAddingNewEvent ? newEvent.trim() : selectedEvent) : undefined,
    };

    setIsSubmitting(true);
    setError(null);

    const result = await addVideo(newVideoData);
    if (result.success) {
      onUploadComplete();
    } else {
      // Display the specific error message from backend, or fallback to generic message
      const errorMessage = result.error || t('uploadForm.errors.uploadFailed');
      setError(errorMessage);
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative max-w-4xl mx-auto p-4 md:p-8 bg-slate-800 rounded-md shadow-2xl">
      <h2 className="text-3xl font-bold mb-6 text-indigo-400">{t('uploadForm.title')}</h2>
      <form onSubmit={handleSubmit} className="space-y-6">
        <fieldset disabled={isSubmitting}>
          <div>
            <label htmlFor="youtubeUrl" className="block text-sm font-medium text-slate-300">{t('uploadForm.youtubeUrlLabel')}</label>
            <input
              type="url"
              id="youtubeUrl"
              value={youtubeUrl}
              onChange={(e) => setYoutubeUrl(e.target.value)}
              className="mt-1 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm py-2 px-4 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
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
                value={selectedDanceType}
                onChange={handleDanceTypeChange}
                className="mt-1 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm py-2 px-4 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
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
                  value={danceName}
                  onChange={(e) => setDanceName(e.target.value)}
                  className="mt-1 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm py-2 px-4 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                  required
                  autoFocus
                />
              )}
            </div>
            <div>
              <label htmlFor="date" className="block text-sm font-medium text-slate-300">{t('uploadForm.dateLabel')}</label>
              <input type="date" id="date" value={date} onChange={(e) => setDate(e.target.value)} className="mt-1 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm py-2 px-4 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm" required />
              {isLoadingDuration && (
                <p className="mt-1 text-sm text-indigo-400 animate-pulse">
                  Loading video duration...
                </p>
              )}
              {!isLoadingDuration && videoDuration > 0 && (
                <p className="mt-1 text-sm text-green-400">
                  ✓ {t('uploadForm.durationLabel')}: {Math.floor(videoDuration / 60)}:{String(videoDuration % 60).padStart(2, '0')}
                </p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="description" className="block text-sm font-medium text-slate-300">{t('uploadForm.descriptionLabel')}</label>
            <textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="mt-1 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm py-2 px-4 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
              placeholder={t('uploadForm.descriptionPlaceholder')}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">{t('uploadForm.categoryLabel')}</label>
            <div className="flex items-center gap-4 mb-2 bg-slate-700/50 py-2 px-4 rounded-md">
              <RadioOption id="cat-none" name="category" label={t('common.none')} checked={category === null} onChange={() => setCategory(null)} />
              <RadioOption id="cat-class" name="category" label={t('uploadForm.categoryClass')} checked={category === 'class'} onChange={() => setCategory('class')} />
              <RadioOption id="cat-event" name="category" label={t('uploadForm.categoryEvent')} checked={category === 'event'} onChange={() => setCategory('event')} />
            </div>
            {category === 'class' && (
              <div>
                <select
                  value={selectedClassLevel}
                  onChange={(e) => setSelectedClassLevel(e.target.value)}
                  className="mt-1 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm py-2 px-4 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                >
                  <option value="" disabled>{t('uploadForm.selectClassLevel')}</option>
                  {uniqueClassLevels.map(level => <option key={level} value={level}>{level}</option>)}
                  <option value={ADD_NEW_TAG_VALUE}>{t('uploadForm.addNewClassLevel')}</option>
                </select>
                {isAddingNewClassLevel && (
                  <input
                    type="text"
                    placeholder={t('uploadForm.newClassLevelPlaceholder')}
                    value={newClassLevel}
                    onChange={(e) => setNewClassLevel(e.target.value)}
                    className="mt-1 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm py-2 px-4 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                    required autoFocus
                  />
                )}
              </div>
            )}
            {category === 'event' && (
              <div>
                <select
                  value={selectedEvent}
                  onChange={(e) => setSelectedEvent(e.target.value)}
                  className="mt-1 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm py-2 px-4 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                >
                  <option value="" disabled>{t('uploadForm.selectEvent')}</option>
                  {uniqueEvents.map(event => <option key={event} value={event}>{event}</option>)}
                  <option value={ADD_NEW_TAG_VALUE}>{t('uploadForm.addNewEvent')}</option>
                </select>
                {isAddingNewEvent && (
                  <input
                    type="text"
                    placeholder={t('uploadForm.newEventPlaceholder')}
                    value={newEvent}
                    onChange={(e) => setNewEvent(e.target.value)}
                    className="mt-1 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm py-2 px-4 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                    required autoFocus
                  />
                )}
              </div>
            )}
          </div>

          <div>
            <h3 className="text-lg font-medium text-slate-300 mb-2">{t('uploadForm.movesTitle')}</h3>
            <div className="space-y-4 max-h-60 overflow-y-auto pr-2">
              {moves.map((move, index) => (
                <div key={move.key} className="flex items-start gap-4 bg-slate-700/50 py-2 px-4 rounded-md">
                  <div className="flex-grow">
                    <select
                      value={move.selectedMove}
                      onChange={(e) => handleMoveChange(index, 'selectedMove', e.target.value)}
                      className="w-full bg-slate-700 border border-slate-600 rounded-md py-2 px-4 text-sm focus:ring-indigo-500 focus:border-indigo-500"
                      disabled={!danceName}
                    >
                      <option value="" disabled>{danceName ? t('uploadForm.selectMove') : t('uploadForm.selectDanceFirst')}</option>
                      {movesForSelectedDance.map(mName => <option key={mName} value={mName}>{mName}</option>)}
                      <option value={ADD_NEW_TAG_VALUE}>{t('uploadForm.addNewMove')}</option>
                    </select>
                    {move.selectedMove === ADD_NEW_TAG_VALUE && (
                      <input
                        type="text"
                        placeholder={t('uploadForm.newMoveNamePlaceholder')}
                        value={move.newMoveName}
                        onChange={(e) => handleMoveChange(index, 'newMoveName', e.target.value)}
                        className="mt-2 block w-full bg-slate-700 border border-slate-600 rounded-md py-2 px-4 text-sm focus:ring-indigo-500 focus:border-indigo-500"
                        required
                        autoFocus
                      />
                    )}
                  </div>
                  <input type="text" value={move.timestamp} onChange={(e) => handleMoveChange(index, 'timestamp', e.target.value)} placeholder="MM:SS" pattern="[0-5]?\d:[0-5]\d" className="w-24 bg-slate-700 border border-slate-600 rounded-md py-2 px-4 text-sm focus:ring-indigo-500 focus:border-indigo-500" />
                  <button type="button" onClick={() => handleRemoveMove(index)} className="text-red-400 hover:text-red-300 font-bold text-2xl leading-none mt-1">&times;</button>
                </div>
              ))}
            </div>
            <button type="button" onClick={handleAddMove} className="mt-4 text-sm text-indigo-400 hover:text-indigo-300 font-semibold">{t('uploadForm.addAnotherMove')}</button>
          </div>
        </fieldset>

        {error && <p className="text-red-400 text-sm">{error}</p>}

        <div className="flex justify-end gap-4 pt-4">
          <button type="button" onClick={handleCancel} className="px-6 py-2 border border-slate-600 rounded-md text-sm font-medium text-slate-300 hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-slate-500 focus:ring-offset-slate-800" disabled={isSubmitting}>{t('common.cancel')}</button>
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-6 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 focus:ring-offset-slate-800 disabled:bg-indigo-400 disabled:cursor-not-allowed"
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
