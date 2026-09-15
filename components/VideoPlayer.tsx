import React, { useState, useEffect, useRef, useMemo } from 'react';
import type { DanceVideo } from '../types';
import BackIcon from './icons/BackIcon';
import EditIcon from './icons/EditIcon';
import DeleteIcon from './icons/DeleteIcon';
import PlusIcon from './icons/PlusIcon';
import InfoIcon from './icons/InfoIcon';
import Modal from './common/Modal';
import RadioOption from './common/RadioOption';
import { useTranslation } from '../i18n';
import { ADD_NEW_TAG_VALUE, DEFAULT_PLAYBACK_RATES, INITIAL_FILTERS } from '../services/constants';
import { draftFromVideo, formatTimestamp, newDraftMove, videoFromDraft, type DraftMove, type VideoDraft } from '../services/videoDraft';
import { useAppContext } from '../context/AppContext';
import { useLibrary } from '../context/LibraryContext';
import { apiBackendService as backendService } from '../services/apiBackend';
import { useYouTubeApi } from '../hooks/useYouTubeApi';
import { useNavigate } from '../hooks/useRouter';

interface VideoPlayerProps {
  videoId: string;
}

const VideoPlayer: React.FC<VideoPlayerProps> = ({ videoId }) => {
  const { t, language } = useTranslation();
  const { user, fetchAndShowDanceInfo } = useAppContext();
  const { taxonomy, updateVideo, deleteVideo, setFilters } = useLibrary();
  const navigate = useNavigate();
  const isApiReady = useYouTubeApi();

  const [video, setVideo] = useState<DanceVideo | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const playerRef = useRef<HTMLDivElement>(null);
  const [player, setPlayer] = useState<any>(null);
  const [currentSpeed, setCurrentSpeed] = useState<number>(1);
  const playbackRates = DEFAULT_PLAYBACK_RATES;

  const [draft, setDraft] = useState<VideoDraft | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const isAddingNewDanceType = draft?.selectedDanceType === ADD_NEW_TAG_VALUE;
  const isAddingNewClassLevel = draft?.selectedClassLevel === ADD_NEW_TAG_VALUE;
  const isAddingNewEvent = draft?.selectedEvent === ADD_NEW_TAG_VALUE;

  const updateDraft = (patch: Partial<VideoDraft>) => setDraft(current => current && { ...current, ...patch });

  const updateMove = (index: number, patch: Partial<DraftMove>) => setDraft(current => current && {
    ...current,
    moves: current.moves.map((move, i) => (i === index ? { ...move, ...patch } : move)),
  });

  const movesForSelectedDance = useMemo(() => {
    const danceToUse = draft ? draft.danceName : video?.danceName;
    if (!danceToUse) return [];
    return taxonomy.moves.filter(m => m.dance === danceToUse).map(m => m.name).sort();
  }, [taxonomy.moves, video?.danceName, draft?.danceName]);

  const sortedMoves = useMemo(() => {
    if (!video?.moves) return [];
    return [...video.moves].sort((a, b) => a.timestamp - b.timestamp);
  }, [video?.moves]);

  useEffect(() => {
    const loadVideo = async () => {
      setIsLoading(true);
      const fetchedVideo = await backendService.getVideo(videoId);
      setVideo(fetchedVideo);
      setIsLoading(false);
    };
    loadVideo();
  }, [videoId]);

  useEffect(() => {
    if (!isApiReady || !playerRef.current || !video?.youtubeVideoId) return;

    const instance = new (window as any).YT.Player(playerRef.current, {
      height: '100%',
      width: '100%',
      videoId: video.youtubeVideoId,
      playerVars: { playsinline: 1, autoplay: 0, controls: 1, rel: 0 },
      events: { onReady: (event: any) => setPlayer(event.target) },
    });

    return () => {
      instance.destroy();
      setPlayer(null);
    };
  }, [video?.youtubeVideoId, isApiReady]);

  useEffect(() => {
    setDraft(null);
    setShowDeleteModal(false);
  }, [video]);

  if (isLoading) {
    return <div className="text-center p-20 text-slate-400">{t('videoPlayer.loading')}</div>;
  }

  if (!video) {
    return <div className="text-center p-20 text-slate-400">{t('videoPlayer.notFound')}</div>;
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
    setFilters({ ...INITIAL_FILTERS, move: moveName });
    navigate('/');
  };

  const handleToggleEdit = () => {
    setEditError(null);
    setDraft(draft ? null : draftFromVideo(video));
  };

  const handleSaveChanges = async () => {
    if (!draft) return;
    setEditError(null);

    const edited = videoFromDraft(draft);
    if (!edited.danceName) {
      setEditError(t('uploadForm.errors.requiredFields'));
      return;
    }

    const result = await updateVideo({
      ...video,
      ...edited,
      date: draft.date ? new Date(draft.date).toISOString() : video.date,
      dateAdded: draft.dateAdded ? new Date(draft.dateAdded).toISOString() : video.dateAdded,
    });
    if (result.success) {
      setVideo(await backendService.getVideo(videoId));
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

  const handleRemoveMove = (index: number) => setDraft(current => current && {
    ...current,
    moves: current.moves.filter((_, i) => i !== index),
  });

  const handleDanceTypeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value;
    updateDraft({
      selectedDanceType: value,
      danceName: value === ADD_NEW_TAG_VALUE ? '' : value,
      moves: [newDraftMove()],
    });
  };

  const handleAddMove = () => setDraft(current => current && { ...current, moves: [...current.moves, newDraftMove()] });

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
              {video.date && <p className="text-slate-400">{new Date(video.date).toLocaleDateString(language, { year: 'numeric', month: 'long', day: 'numeric' })}</p>}

              {video.description && !draft && (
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
                <h3 className="text-2xl font-bold text-blue-400">{draft ? t('videoPlayer.editingTitle') : t('videoPlayer.movesTitle')}</h3>
                {user?.role === 'admin' && !draft && (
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

              {draft ? (
                <div className="space-y-4 max-h-[55vh] overflow-y-auto pr-2">
                  <div>
                    <label className="block text-sm font-medium text-slate-300">{t('uploadForm.youtubeUrlLabel')}</label>
                    <div className="mt-1 block w-full bg-slate-700/50 border border-slate-600 rounded-md shadow-sm py-2 px-4 text-slate-400 text-sm">
                      {video.youtubeVideoId ? `https://www.youtube.com/watch?v=${video.youtubeVideoId}` : ''}
                    </div>
                    {video.youtubeVideoId && (
                      <div className="mt-2 aspect-video bg-black rounded-lg overflow-hidden">
                        <iframe
                          key={video.youtubeVideoId}
                          className="w-full h-full"
                          src={`https://www.youtube.com/embed/${video.youtubeVideoId}`}
                          title={t('uploadForm.youtubePlayerTitle')}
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
                      value={draft.selectedDanceType}
                      onChange={handleDanceTypeChange}
                      className="mt-1 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                      required={!isAddingNewDanceType}
                    >
                      <option value="" disabled>{t('uploadForm.selectDanceStyle')}</option>
                      {taxonomy.dances.map(({ name }) => (
                        <option key={name} value={name}>{name}</option>
                      ))}
                      <option value={ADD_NEW_TAG_VALUE}>{t('uploadForm.addNewDance')}</option>
                    </select>

                    {isAddingNewDanceType && (
                      <input
                        type="text"
                        placeholder={t('uploadForm.newDanceNamePlaceholder')}
                        value={draft.danceName}
                        onChange={(e) => updateDraft({ danceName: e.target.value })}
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
                      value={draft.date}
                      onChange={(e) => updateDraft({ date: e.target.value })}
                      className="mt-1 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                      required
                    />
                  </div>
                  <div className="border-t border-slate-700 pt-4">
                    <label className="block text-sm font-medium text-slate-300">{t('uploadForm.durationLabel')}</label>
                    <div className="mt-1 block w-full bg-slate-700/50 border border-slate-600 rounded-md shadow-sm py-2 px-4 text-slate-400 text-sm">
                      {formatTimestamp(video.videoLength || 0)}
                    </div>
                  </div>
                  <div className="border-t border-slate-700 pt-4">
                    <label htmlFor="editableDateAdded" className="block text-sm font-medium text-slate-300">{t('videoPlayer.dateAddedLabel')}</label>
                    <input
                      type="date"
                      id="editableDateAdded"
                      value={draft.dateAdded}
                      onChange={(e) => updateDraft({ dateAdded: e.target.value })}
                      className="mt-1 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                    />
                  </div>
                  <div className="border-t border-slate-700 pt-4">
                    <label htmlFor="editableDescription" className="block text-sm font-medium text-slate-300">{t('videoPlayer.descriptionLabel')}</label>
                    <textarea
                      id="editableDescription"
                      value={draft.description}
                      onChange={(e) => updateDraft({ description: e.target.value })}
                      rows={4}
                      className="mt-1 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                      placeholder={t('videoPlayer.descriptionPlaceholder')}
                    />
                  </div>
                  <div className="border-t border-slate-700 pt-4">
                    <label className="block text-sm font-medium text-slate-300 mb-2">{t('uploadForm.categoryLabel')}</label>
                    <div className="flex items-center gap-4 mb-2 bg-slate-700/50 p-2 rounded-md">
                      <RadioOption id="edit-cat-none" name="edit-category" label={t('common.none')} checked={draft.category === null} onChange={() => updateDraft({ category: null })} />
                      <RadioOption id="edit-cat-class" name="edit-category" label={t('uploadForm.categoryClass')} checked={draft.category === 'class'} onChange={() => updateDraft({ category: 'class' })} />
                      <RadioOption id="edit-cat-event" name="edit-category" label={t('uploadForm.categoryEvent')} checked={draft.category === 'event'} onChange={() => updateDraft({ category: 'event' })} />
                    </div>
                    {draft.category === 'class' && (
                      <div>
                        <select
                          value={draft.selectedClassLevel}
                          onChange={(e) => updateDraft({ selectedClassLevel: e.target.value })}
                          className="mt-1 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm py-2 px-4 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                        >
                          <option value="" disabled>{t('uploadForm.selectClassLevel')}</option>
                          {taxonomy.classLevels.map(({ name }) => <option key={name} value={name}>{name}</option>)}
                          <option value={ADD_NEW_TAG_VALUE}>{t('uploadForm.addNewClassLevel')}</option>
                        </select>
                        {isAddingNewClassLevel && (
                          <input
                            type="text"
                            placeholder={t('uploadForm.newClassLevelPlaceholder')}
                            value={draft.newClassLevel}
                            onChange={(e) => updateDraft({ newClassLevel: e.target.value })}
                            className="mt-2 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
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
                          {taxonomy.events.map(({ name }) => <option key={name} value={name}>{name}</option>)}
                          <option value={ADD_NEW_TAG_VALUE}>{t('uploadForm.addNewEvent')}</option>
                        </select>
                        {isAddingNewEvent && (
                          <input
                            type="text"
                            placeholder={t('uploadForm.newEventPlaceholder')}
                            value={draft.newEvent}
                            onChange={(e) => updateDraft({ newEvent: e.target.value })}
                            className="mt-2 block w-full bg-slate-700 border border-slate-600 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                            required autoFocus
                          />
                        )}
                      </div>
                    )}
                  </div>

                  <div className="border-t border-slate-700 pt-4 space-y-3">
                    {draft.moves.map((move, index) => (
                      <div key={move.id} className="flex items-start gap-2 bg-slate-700/50 p-2 rounded-md">
                        <div className="flex-grow min-w-0">
                          <select
                            value={move.selectedMove}
                            onChange={(e) => updateMove(index, { selectedMove: e.target.value, newMoveName: '' })}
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
                              onChange={(e) => updateMove(index, { newMoveName: e.target.value })}
                              className="mt-2 block w-full bg-slate-700 border border-slate-600 rounded-md py-2 px-2 text-sm focus:ring-blue-500 focus:border-blue-500"
                              required autoFocus
                            />
                          )}
                        </div>
                        <input type="text" value={move.timestamp} onChange={(e) => updateMove(index, { timestamp: e.target.value })} placeholder="MM:SS" className="w-24 bg-slate-700 border border-slate-600 rounded-md py-2 px-2 text-sm focus:ring-blue-500 focus:border-blue-500" />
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
                            {formatTimestamp(move.timestamp)}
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
