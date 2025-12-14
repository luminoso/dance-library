import React, { useState, useEffect, useRef, useMemo } from 'react';
import type { DanceVideo, DanceMove } from '../types';
import BackIcon from './icons/BackIcon';
import EditIcon from './icons/EditIcon';
import DeleteIcon from './icons/DeleteIcon';
import PlusIcon from './icons/PlusIcon';
import InfoIcon from './icons/InfoIcon';
import Modal from './common/Modal';
import { useTranslation } from '../i18n';
import { ADD_NEW_TAG_VALUE, DEFAULT_PLAYBACK_RATES } from '../services/constants';
import { useAppContext } from '../context/AppContext';
import { INITIAL_FILTERS } from '../services/constants';
import { useNavigate } from '../hooks/useRouter';

interface VideoPlayerProps {
  videoId: string;
}

const formatTime = (seconds: number): string => {
  const hours = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
};

const parseTimestampToSeconds = (timestamp: string): number => {
  const parts = timestamp.split(':').map(Number);
  if (parts.length === 3 && parts.every(p => !isNaN(p))) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  if (parts.length === 2 && parts.every(p => !isNaN(p))) {
    return parts[0] * 60 + parts[1];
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
    <input id={id} name={name} type="radio" checked={checked} onChange={onChange} className="h-4 w-4 text-blue-600 border-slate-500 focus:ring-blue-500" />
    <label htmlFor={id} className="ml-2 block text-sm text-slate-300">{label}</label>
  </div>
);

type EditableMoveState = {
  id: string;
  selectedMove: string;
  newMoveName: string;
  timestamp: string;
};

const VideoPlayer: React.FC<VideoPlayerProps> = ({ videoId }) => {
  const { t, language } = useTranslation();
  const { state, dispatch, uniqueDanceTypes, uniqueMoves, updateVideo, deleteVideo, fetchAndShowDanceInfo, uniqueClassLevels, uniqueEvents, fetchVideo } = useAppContext();
  const { user } = state;
  const navigate = useNavigate();

  const [video, setVideo] = useState<DanceVideo | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const playerRef = useRef<HTMLDivElement>(null);
  const [player, setPlayer] = useState<any>(null);
  const [currentSpeed, setCurrentSpeed] = useState<number>(1);
  const playbackRates = DEFAULT_PLAYBACK_RATES;

  const [isEditing, setIsEditing] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [editableYoutubeUrl, setEditableYoutubeUrl] = useState('');
  const [editableYoutubeVideoId, setEditableYoutubeVideoId] = useState<string | null>(null);
  const [editableSelectedDanceType, setEditableSelectedDanceType] = useState('');
  const [editableDanceName, setEditableDanceName] = useState('');
  const [editableDuration, setEditableDuration] = useState('00:00');
  const [editableDate, setEditableDate] = useState('');
  const [editableDateAdded, setEditableDateAdded] = useState('');
  const [editableMoves, setEditableMoves] = useState<EditableMoveState[]>([]);
  const [editableDescription, setEditableDescription] = useState('');
  const [editableCategory, setEditableCategory] = useState<'class' | 'event' | null>(null);
  const [editableSelectedClassLevel, setEditableSelectedClassLevel] = useState('');
  const [editableNewClassLevel, setEditableNewClassLevel] = useState('');
  const [editableSelectedEvent, setEditableSelectedEvent] = useState('');
  const [editableNewEvent, setEditableNewEvent] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const isAddingNewDanceType = editableSelectedDanceType === ADD_NEW_TAG_VALUE;
  const isAddingNewClassLevel = editableSelectedClassLevel === ADD_NEW_TAG_VALUE;
  const isAddingNewEvent = editableSelectedEvent === ADD_NEW_TAG_VALUE;

  const movesForSelectedDance = useMemo(() => {
    const danceToUse = isEditing ? editableDanceName : video?.danceName;
    if (!danceToUse) return [];
    return uniqueMoves.filter(m => m.dance === danceToUse).map(m => m.name).sort();
  }, [uniqueMoves, video?.danceName, isEditing, editableDanceName]);

  const sortedMoves = useMemo(() => {
    if (!video?.moves) return [];
    return [...video.moves].sort((a, b) => a.timestamp - b.timestamp);
  }, [video?.moves]);

  useEffect(() => {
    const loadVideo = async () => {
      setIsLoading(true);
      const fetchedVideo = await fetchVideo(videoId);
      setVideo(fetchedVideo);
      setIsLoading(false);
    };
    loadVideo();
  }, [videoId, fetchVideo]);

  useEffect(() => {
    if (!video || !video.youtubeVideoId) return;
    let playerInstance: any = null;

    const createPlayer = () => {
      if (playerRef.current && (window as any).YT) {
        playerInstance = new (window as any).YT.Player(playerRef.current, {
          height: '100%',
          width: '100%',
          videoId: video.youtubeVideoId,
          playerVars: { playsinline: 1, autoplay: 0, controls: 1, rel: 0 },
          events: { 'onReady': (event: any) => setPlayer(event.target) },
        });
      }
    };

    if (!(window as any).YT || !(window as any).YT.Player) {
      const tag = document.createElement('script');
      tag.src = "https://www.youtube.com/iframe_api";
      const firstScriptTag = document.getElementsByTagName('script')[0];
      firstScriptTag.parentNode?.insertBefore(tag, firstScriptTag);
      (window as any).onYouTubeIframeAPIReady = createPlayer;
    } else {
      createPlayer();
    }

    return () => {
      playerInstance?.destroy();
      setPlayer(null);
    };
  }, [video?.youtubeVideoId]);

  useEffect(() => {
    setIsEditing(false);
    setShowDeleteModal(false);
  }, [video]);

  if (isLoading) {
    return <div className="text-center p-20 text-slate-400">Loading video...</div>;
  }

  if (!video) {
    return <div className="text-center p-20 text-slate-400">Video not found.</div>;
  }

  const seekTo = (seconds: number) => {
    if (player?.seekTo) {
      player.seekTo(seconds, true);
      player.playVideo();
    }
  };

  const setSpeed = (rate: number) => {
    if (player?.setPlaybackRate) {
      player.setPlaybackRate(rate);
      setCurrentSpeed(rate);
    }
  };

  const handleBackToLibrary = () => {
    navigate('/');
  };

  const handleSearchByMove = (moveName: string) => {
    dispatch({ type: 'SET_FILTERS', payload: { ...INITIAL_FILTERS, move: moveName } });
    navigate('/');
  };

  const handleToggleEdit = () => {
    if (!isEditing) {
      // Construct YouTube URL from video ID
      const youtubeUrl = video.youtubeVideoId
        ? `https://www.youtube.com/watch?v=${video.youtubeVideoId}`
        : '';
      setEditableYoutubeUrl(youtubeUrl);
      setEditableYoutubeVideoId(video.youtubeVideoId || null);
      setEditableSelectedDanceType(video.danceName);
      setEditableDanceName(video.danceName);
      setEditableDuration(formatTime(video.videoLength || 0));

      // Parse date (class/event date) safely
      let dateValue = '';
      if (video.date) {
        try {
          const parsedDate = new Date(video.date);
          if (!isNaN(parsedDate.getTime())) {
            dateValue = parsedDate.toISOString().split('T')[0];
          }
        } catch (error) {
          console.error('Error parsing date:', error);
        }
      }
      setEditableDate(dateValue);

      // Parse dateAdded safely with error handling
      let dateAddedValue = '';
      if (video.dateAdded) {
        try {
          const parsedDate = new Date(video.dateAdded);
          if (!isNaN(parsedDate.getTime())) {
            dateAddedValue = parsedDate.toISOString().split('T')[0];
          }
        } catch (error) {
          console.error('Error parsing dateAdded:', error);
          // Fall back to current date if parsing fails
          dateAddedValue = new Date().toISOString().split('T')[0];
        }
      }
      setEditableDateAdded(dateAddedValue);

      setEditableMoves(
        [...video.moves]
          .sort((a, b) => a.timestamp - b.timestamp)
          .map(m => ({
            id: m.id,
            selectedMove: m.name,
            newMoveName: '',
            timestamp: formatTime(m.timestamp)
          }))
      );
      setEditableDescription(video.description || '');
      const categoryType = video.classLevel ? 'class' : video.event ? 'event' : null;
      setEditableCategory(categoryType);
      setEditableSelectedClassLevel(video.classLevel || '');
      setEditableSelectedEvent(video.event || '');
      setEditableNewClassLevel('');
      setEditableNewEvent('');
      setEditError(null);
    }
    setIsEditing(!isEditing);
  };

  const handleSaveChanges = async () => {
    setEditError(null);

    // Validate dance name
    const finalDanceName = editableSelectedDanceType === ADD_NEW_TAG_VALUE
      ? editableDanceName.trim()
      : editableSelectedDanceType;

    if (!finalDanceName) {
      setEditError(t('uploadForm.errors.requiredFields'));
      return;
    }

    const updatedMoves: DanceMove[] = editableMoves
      .map(m => {
        const name = m.selectedMove === ADD_NEW_TAG_VALUE ? m.newMoveName.trim() : m.selectedMove;
        return { id: m.id, name: name, timestamp: parseTimestampToSeconds(m.timestamp) };
      })
      .filter(m => m.name !== '')
      .sort((a, b) => a.timestamp - b.timestamp);

    const updatedVideoData: DanceVideo = {
      ...video,
      danceName: finalDanceName,
      date: editableDate ? new Date(editableDate).toISOString() : video.date,
      dateAdded: editableDateAdded ? new Date(editableDateAdded).toISOString() : video.dateAdded,
      moves: updatedMoves,
      description: editableDescription.trim() || undefined,
      classLevel: editableCategory === 'class' ? (isAddingNewClassLevel ? editableNewClassLevel.trim() : editableSelectedClassLevel) : undefined,
      event: editableCategory === 'event' ? (isAddingNewEvent ? editableNewEvent.trim() : editableSelectedEvent) : undefined,
    };

    const result = await updateVideo(updatedVideoData);
    if (result.success) {
      // Re-fetch the video data to ensure it's fresh after update
      const refreshedVideo = await fetchVideo(videoId);
      setVideo(refreshedVideo);
      setIsEditing(false);
    } else {
      setEditError(result.error || t('toasts.video.update_failed'));
    }
  };

  const handleDeleteConfirm = async () => {
    setDeleteError(null);
    const result = await deleteVideo(video.id);
    if (result.success) {
      setShowDeleteModal(false);
      navigate('/');
    } else {
      setDeleteError(result.error || t('toasts.video.delete_failed'));
    }
  };

  const handleMoveChange = (index: number, field: keyof EditableMoveState, value: string) => {
    const newMoves = [...editableMoves];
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
    setEditableMoves(newMoves);
  };

  const handleRemoveMove = (index: number) => {
    setEditableMoves(editableMoves.filter((_, i) => i !== index));
  };

  const handleDanceTypeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value;
    setEditableSelectedDanceType(value);
    if (value !== ADD_NEW_TAG_VALUE) {
      setEditableDanceName(value);
    } else {
      setEditableDanceName('');
    }
    // Reset moves when dance type changes
    setEditableMoves([{ id: crypto.randomUUID(), selectedMove: '', newMoveName: '', timestamp: '00:00:00' }]);
  };

  const handleAddMove = () => {
    setEditableMoves([...editableMoves, { id: crypto.randomUUID(), selectedMove: '', newMoveName: '', timestamp: '00:00:00' }]);
  };

  return (
    <>
      <div className="container mx-auto p-4 md:p-8">
        <button onClick={handleBackToLibrary} className="flex items-center gap-2 mb-6 text-slate-300 hover:text-white transition-colors">
          <BackIcon />
          {t('videoPlayer.backToLibrary')}
        </button>

        <div className="flex flex-col lg:flex-row gap-8">
          <div className="flex-grow lg:w-2/3">
            <div className="aspect-video bg-black rounded-lg overflow-hidden shadow-2xl">
              <div ref={playerRef} className="w-full h-full" />
            </div>
            <div className="mt-4 p-4 bg-slate-800 rounded-lg">
              <div className="flex items-center gap-4">
                <h2 className="text-3xl font-bold text-white">{video.danceName}</h2>
                <button
                  onClick={() => fetchAndShowDanceInfo(video.danceName)}
                  className="text-blue-400 hover:text-blue-300 transition-colors"
                  title={t('videoPlayer.getDanceInfo')}
                >
                  <InfoIcon />
                </button>
              </div>
              {(video.classLevel || video.event) && (
                <p className="text-blue-400 font-semibold mt-1">
                  {video.classLevel ? `${t('videoPlayer.classLevel')}: ${video.classLevel}` : `${t('videoPlayer.event')}: ${video.event}`}
                </p>
              )}
              <p className="text-slate-400">{new Date(video.date).toLocaleDateString(language, { year: 'numeric', month: 'long', day: 'numeric' })}</p>

              {video.description && !isEditing && (
                <p className="text-slate-300 mt-3 whitespace-pre-wrap">{video.description}</p>
              )}

              <div className="mt-4">
                <label className="block text-sm font-medium text-slate-400 mb-2">{t('videoPlayer.playbackSpeed')}</label>
                <div className="flex items-center gap-2 flex-wrap">
                  {playbackRates.map(rate => (
                    <button key={rate} onClick={() => setSpeed(rate)} className={`px-4 py-2 rounded-full text-sm font-semibold transition-colors ${currentSpeed === rate ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`}>
                      {rate}x
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="lg:w-1/3">
            <div className="bg-slate-800 rounded-lg shadow-lg p-6 h-full">
              <div className="flex justify-between items-start gap-4 border-b-2 border-slate-700 pb-2 mb-4">
                <h3 className="text-2xl font-bold text-blue-400">{isEditing ? t('videoPlayer.editingTitle') : t('videoPlayer.movesTitle')}</h3>
                {user?.role === 'admin' && !isEditing && (
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button onClick={handleToggleEdit} title={t('videoPlayer.editVideo')} className="flex items-center gap-2 px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-md text-sm text-slate-300 transition-colors">
                      <EditIcon /> <span className="hidden sm:inline">{t('common.edit')}</span>
                    </button>
                    <button onClick={() => setShowDeleteModal(true)} title={t('videoPlayer.deleteVideo')} className="flex items-center gap-2 px-4 py-2 bg-red-900/50 hover:bg-red-900/80 rounded-md text-sm text-red-400 transition-colors">
                      <DeleteIcon /> <span className="hidden sm:inline">{t('common.delete')}</span>
                    </button>
                  </div>
                )}
              </div>

              {isEditing ? (
                <div className="space-y-4 max-h-[55vh] overflow-y-auto pr-2">
                  <div>
                    <label className="block text-sm font-medium text-slate-300">{t('uploadForm.youtubeUrlLabel')}</label>
                    <div className="mt-1 block w-full bg-slate-700/50 border border-slate-600 rounded-md shadow-sm py-2 px-4 text-slate-400 text-sm">
                      {editableYoutubeUrl}
                    </div>
                    {editableYoutubeVideoId && (
                      <div className="mt-2 aspect-video bg-black rounded-lg overflow-hidden">
                        <iframe
                          key={editableYoutubeVideoId}
                          className="w-full h-full"
                          src={`https://www.youtube.com/embed/${editableYoutubeVideoId}`}
                          title="YouTube Preview"
                          frameBorder="0"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen>
                        </iframe>
                      </div>
                    )}
                  </div>
                  <div className="border-t border-slate-700 pt-4">
                    <label htmlFor="editableDanceName" className="block text-sm font-medium text-slate-300">{t('uploadForm.danceNameLabel')}</label>
                    <select
                      id="editableDanceName"
                      value={editableSelectedDanceType}
                      onChange={handleDanceTypeChange}
                      className="mt-1 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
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
                        value={editableDanceName}
                        onChange={(e) => setEditableDanceName(e.target.value)}
                        className="mt-2 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                        required
                        autoFocus
                      />
                    )}
                  </div>
                  <div className="border-t border-slate-700 pt-4">
                    <label htmlFor="editableDate" className="block text-sm font-medium text-slate-300">{t('uploadForm.dateLabel')}</label>
                    <input
                      type="date"
                      id="editableDate"
                      value={editableDate}
                      onChange={(e) => setEditableDate(e.target.value)}
                      className="mt-1 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                      required
                    />
                  </div>
                  <div className="border-t border-slate-700 pt-4">
                    <label className="block text-sm font-medium text-slate-300">{t('uploadForm.durationLabel')}</label>
                    <div className="mt-1 block w-full bg-slate-700/50 border border-slate-600 rounded-md shadow-sm py-2 px-4 text-slate-400 text-sm">
                      {editableDuration}
                    </div>
                  </div>
                  <div className="border-t border-slate-700 pt-4">
                    <label htmlFor="editableDateAdded" className="block text-sm font-medium text-slate-300">Date Added</label>
                    <input
                      type="date"
                      id="editableDateAdded"
                      value={editableDateAdded}
                      onChange={(e) => setEditableDateAdded(e.target.value)}
                      className="mt-1 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                    />
                  </div>
                  <div className="border-t border-slate-700 pt-4">
                    <label htmlFor="editableDescription" className="block text-sm font-medium text-slate-300">{t('videoPlayer.descriptionLabel')}</label>
                    <textarea
                      id="editableDescription"
                      value={editableDescription}
                      onChange={(e) => setEditableDescription(e.target.value)}
                      rows={4}
                      className="mt-1 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                      placeholder={t('videoPlayer.descriptionPlaceholder')}
                    />
                  </div>
                  <div className="border-t border-slate-700 pt-4">
                    <label className="block text-sm font-medium text-slate-300 mb-2">{t('uploadForm.categoryLabel')}</label>
                    <div className="flex items-center gap-4 mb-2 bg-slate-700/50 p-2 rounded-md">
                      <RadioOption id="edit-cat-none" name="edit-category" label={t('common.none')} checked={editableCategory === null} onChange={() => setEditableCategory(null)} />
                      <RadioOption id="edit-cat-class" name="edit-category" label={t('uploadForm.categoryClass')} checked={editableCategory === 'class'} onChange={() => setEditableCategory('class')} />
                      <RadioOption id="edit-cat-event" name="edit-category" label={t('uploadForm.categoryEvent')} checked={editableCategory === 'event'} onChange={() => setEditableCategory('event')} />
                    </div>
                    {editableCategory === 'class' && (
                      <div>
                        <select
                          value={editableSelectedClassLevel}
                          onChange={(e) => setEditableSelectedClassLevel(e.target.value)}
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
                            value={editableNewClassLevel}
                            onChange={(e) => setEditableNewClassLevel(e.target.value)}
                            className="mt-2 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                            required autoFocus
                          />
                        )}
                      </div>
                    )}
                    {editableCategory === 'event' && (
                      <div>
                        <select
                          value={editableSelectedEvent}
                          onChange={(e) => setEditableSelectedEvent(e.target.value)}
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
                            value={editableNewEvent}
                            onChange={(e) => setEditableNewEvent(e.target.value)}
                            className="mt-2 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                            required autoFocus
                          />
                        )}
                      </div>
                    )}
                  </div>

                  <div className="border-t border-slate-700 pt-4 space-y-3">
                    {editableMoves.map((move, index) => (
                      <div key={move.id} className="flex items-start gap-2 bg-slate-700/50 p-2 rounded-md">
                        <div className="flex-grow min-w-0">
                          <select
                            value={move.selectedMove}
                            onChange={(e) => handleMoveChange(index, 'selectedMove', e.target.value)}
                            className="w-full bg-slate-700 border border-slate-600 rounded-md py-2 px-2 text-sm focus:ring-blue-500 focus:border-blue-500"
                          >
                            <option value="" disabled>{t('videoPlayer.selectMove')}</option>
                            {movesForSelectedDance.map(mName => <option key={mName} value={mName}>{mName}</option>)}
                            <option value={ADD_NEW_TAG_VALUE}>{t('videoPlayer.addNewMove')}</option>
                          </select>
                          {move.selectedMove === ADD_NEW_TAG_VALUE && (
                            <input
                              type="text"
                              placeholder={t('videoPlayer.newMoveNamePlaceholder')}
                              value={move.newMoveName}
                              onChange={(e) => handleMoveChange(index, 'newMoveName', e.target.value)}
                              className="mt-2 block w-full bg-slate-700 border border-slate-600 rounded-md py-2 px-2 text-sm focus:ring-blue-500 focus:border-blue-500"
                              required autoFocus
                            />
                          )}
                        </div>
                        <input type="text" value={move.timestamp} onChange={(e) => handleMoveChange(index, 'timestamp', e.target.value)} placeholder="HH:mm:ss" className="w-24 bg-slate-700 border border-slate-600 rounded-md py-2 px-2 text-sm focus:ring-blue-500 focus:border-blue-500" />
                        <button type="button" onClick={() => handleRemoveMove(index)} className="p-2 text-red-400 hover:bg-red-500/20 rounded-full transition-colors" title={t('videoPlayer.removeMove')}><DeleteIcon /></button>
                      </div>
                    ))}
                    <button onClick={handleAddMove} className="w-full mt-2 flex items-center justify-center gap-2 text-sm text-blue-400 hover:text-blue-300 font-semibold p-2 rounded-md hover:bg-slate-700 transition-colors">
                      <PlusIcon /> {t('videoPlayer.addMove')}
                    </button>
                  </div>
                  {editError && (
                    <div className="mt-3 p-3 bg-red-900/20 border border-red-500/50 rounded-md">
                      <p className="text-red-400 text-sm">{editError}</p>
                    </div>
                  )}
                  <div className="flex justify-end gap-2 pt-4 sticky bottom-0 bg-slate-800 py-2">
                    <button onClick={handleToggleEdit} className="px-4 py-2 border border-slate-600 rounded-md text-sm font-medium text-slate-300 hover:bg-slate-700">{t('common.cancel')}</button>
                    <button onClick={handleSaveChanges} className="px-4 py-2 border border-transparent rounded-md text-sm font-medium text-white bg-blue-600 hover:bg-blue-700">{t('videoPlayer.saveChanges')}</button>
                  </div>
                </div>
              ) : (
                <>
                  {sortedMoves.length > 0 ? (
                    <ul className="space-y-2 max-h-[60vh] overflow-y-auto pr-2">
                      {sortedMoves.map(move => (
                        <li key={move.id} className="group flex items-center gap-4 p-3 rounded-md hover:bg-slate-700/50 transition-colors">
                          <button onClick={() => seekTo(move.timestamp)} className="flex-shrink-0 px-4 py-2 bg-slate-700 text-blue-300 text-sm font-mono rounded-full group-hover:bg-blue-600 group-hover:text-white transition-colors">
                            {formatTime(move.timestamp)}
                          </button>
                          <button onClick={() => handleSearchByMove(move.name)} className="text-left text-lg font-semibold text-slate-200 hover:text-blue-400 transition-colors truncate">
                            {move.name}
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-center text-slate-500 pt-8">{t('videoPlayer.noMoves')}</p>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
      {showDeleteModal && (
        <Modal
          title={t('videoPlayer.deleteModal.title', { videoName: video.danceName })}
          onClose={() => setShowDeleteModal(false)}
          onConfirm={handleDeleteConfirm}
          confirmLabel={t('common.delete')}
          isDestructive
        >
          <p className="text-slate-400">{t('videoPlayer.deleteModal.description')}</p>
          <p className="mt-2 font-semibold text-red-400">{t('common.undoneWarning')}</p>
          {deleteError && (
            <div className="mt-3 p-3 bg-red-900/20 border border-red-500/50 rounded-md">
              <p className="text-red-400 text-sm">{deleteError}</p>
            </div>
          )}
        </Modal>
      )}
    </>
  );
};

export default VideoPlayer;
