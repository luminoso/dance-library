import React, { useState, useEffect, useRef, useMemo } from 'react';
import type { DanceVideo } from '../types';
import BackIcon from './icons/BackIcon';
import EditIcon from './icons/EditIcon';
import DeleteIcon from './icons/DeleteIcon';
import InfoIcon from './icons/InfoIcon';
import SearchIcon from './icons/SearchIcon';
import Button from './common/Button';
import Modal from './common/Modal';
import VideoDraftFields from './common/VideoDraftFields';
import { useTranslation } from '../i18n';
import { DEFAULT_PLAYBACK_RATES, INITIAL_FILTERS } from '../services/constants';
import { draftFromVideo, emptyDraft, formatTimestamp, videoFromDraft } from '../services/videoDraft';
import { useAppContext } from '../context/AppContext';
import { useLibrary } from '../context/LibraryContext';
import { apiBackendService as backendService } from '../services/apiBackend';
import { useVideoDraft } from '../hooks/useVideoDraft';
import { useYouTubeApi } from '../hooks/useYouTubeApi';
import { useNavigate } from '../hooks/useRouter';

interface VideoPlayerProps {
  videoId: string;
}

const PANEL_CLASS = 'bg-surface border border-hairline rounded-control p-6';
const READ_ONLY_FIELD_CLASS = 'mt-1 block w-full bg-base border border-hairline rounded-control py-2 px-4 text-ink-muted text-small';
const EDIT_LABEL_CLASS = 'block text-small font-medium text-ink-muted';
// Below lg the moves panel follows the player; from lg it spans both rows of the right column,
// and the 1fr row takes its extra height so the info panel stays under the player.
const LAYOUT_CLASS = 'grid gap-4 lg:grid-cols-[2fr_1fr] lg:grid-rows-[auto_1fr] lg:gap-x-8';

const PlayerSkeleton: React.FC<{ label: string }> = ({ label }) => (
  <div className="max-w-reading mx-auto px-4 py-8" role="status">
    <span className="sr-only">{label}</span>
    <div className={LAYOUT_CLASS}>
      <div className="aspect-video bg-skeleton rounded-control lg:col-start-1"></div>
      <div className={`lg:col-start-2 lg:row-span-2 lg:row-start-1 ${PANEL_CLASS}`}>
        <div className="h-5 w-2/3 bg-skeleton rounded-control mb-4"></div>
        <div className="flex flex-col gap-3">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="flex items-center gap-4">
              <div className="h-4 w-12 bg-skeleton rounded-control shrink-0"></div>
              <div className="h-4 grow bg-skeleton rounded-control"></div>
            </div>
          ))}
        </div>
      </div>
      <div className={`flex flex-col gap-2 lg:self-start ${PANEL_CLASS}`}>
        <div className="h-6 w-1/2 bg-skeleton rounded-control"></div>
        <div className="h-4 w-1/3 bg-skeleton rounded-control"></div>
      </div>
    </div>
  </div>
);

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
  const [playbackTime, setPlaybackTime] = useState(0);
  const playbackRates = DEFAULT_PLAYBACK_RATES;

  const draftControls = useVideoDraft(emptyDraft());
  const { draft } = draftControls;
  const [isEditing, setIsEditing] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const sortedMoves = useMemo(() => {
    if (!video?.moves) return [];
    return [...video.moves].sort((a, b) => a.timestamp - b.timestamp);
  }, [video?.moves]);

  // The Move being taught right now: the last one whose timestamp has passed.
  const playingMoveId = useMemo(() => {
    const passed = sortedMoves.filter(move => move.timestamp <= playbackTime);
    return passed.length > 0 ? passed[passed.length - 1].id : null;
  }, [sortedMoves, playbackTime]);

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

  // The player has no time event, so the rail reads the clock once a second.
  useEffect(() => {
    if (!player?.getCurrentTime) return;
    const timer = setInterval(() => setPlaybackTime(player.getCurrentTime()), 1000);
    return () => clearInterval(timer);
  }, [player]);

  useEffect(() => {
    setIsEditing(false);
    setShowDeleteModal(false);
  }, [video]);

  if (isLoading) {
    return <PlayerSkeleton label={t('videoPlayer.loading')} />;
  }

  if (!video) {
    return <p className="max-w-reading mx-auto px-4 py-16 text-body text-ink-muted">{t('videoPlayer.notFound')}</p>;
  }

  const seekTo = (seconds: number) => {
    setPlaybackTime(seconds);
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
    if (!isEditing) draftControls.reset(draftFromVideo(video));
    setIsEditing(!isEditing);
  };

  const handleSaveChanges = async () => {
    setEditError(null);

    const edited = videoFromDraft(draft);
    if (!edited.danceName) {
      setEditError(t('uploadForm.errors.requiredFields'));
      return;
    }

    setIsSaving(true);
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
    setIsSaving(false);
  };

  const name = video.title || video.danceName;
  const context = [
    video.title ? video.danceName : '',
    video.classLevel ? `${t('videoPlayer.classLevel')}: ${video.classLevel}` : video.event ? `${t('videoPlayer.event')}: ${video.event}` : '',
  ].filter(Boolean).join(' · ');

  const handleDeleteConfirm = async () => {
    setDeleteError(null);
    setIsDeleting(true);
    const result = await deleteVideo(video.id);
    if (result.success) {
      setShowDeleteModal(false);
      navigate('/');
    } else {
      setDeleteError(result.error || t('toasts.video.delete_failed'));
    }
    setIsDeleting(false);
  };

  return (
    <>
      <div className="max-w-reading mx-auto px-4 py-8">
        <button onClick={handleBackToLibrary} className="flex min-h-11 lg:min-h-0 items-center gap-2 mb-6 text-small text-ink-muted hover:text-ink transition">
          <BackIcon />
          {t('videoPlayer.backToLibrary')}
        </button>

        <div className={LAYOUT_CLASS}>
          <div className="aspect-video bg-black rounded-control overflow-hidden transition duration-entrance starting:opacity-0 lg:col-start-1">
            <div ref={playerRef} className="w-full h-full" />
          </div>
          <div className={`lg:col-start-2 lg:row-span-2 lg:row-start-1 ${PANEL_CLASS}`}>
            <div className="flex flex-wrap justify-between items-center gap-4 border-b border-hairline pb-4 mb-4">
              <h2 className="text-h3 text-ink">{isEditing ? t('videoPlayer.editingTitle') : t('videoPlayer.movesTitle')}</h2>
              {user?.role === 'admin' && !isEditing && (
                <div className="flex items-center gap-2">
                  <Button variant="secondary" size="sm" className="min-h-11 lg:min-h-0" icon={<EditIcon />} onClick={handleToggleEdit} title={t('videoPlayer.editVideo')} aria-label={t('videoPlayer.editVideo')}>
                    <span className="hidden sm:inline">{t('common.edit')}</span>
                  </Button>
                  <Button variant="danger" size="sm" className="min-h-11 lg:min-h-0" icon={<DeleteIcon />} onClick={() => setShowDeleteModal(true)} title={t('videoPlayer.deleteVideo')} aria-label={t('videoPlayer.deleteVideo')}>
                    <span className="hidden sm:inline">{t('common.delete')}</span>
                  </Button>
                </div>
              )}
            </div>

            {isEditing ? (
              <div className="space-y-4 max-h-[55vh] overflow-y-auto pr-2">
                <div>
                  <label className={EDIT_LABEL_CLASS}>{t('uploadForm.youtubeUrlLabel')}</label>
                  <div className={READ_ONLY_FIELD_CLASS}>
                    {video.youtubeVideoId ? `https://www.youtube.com/watch?v=${video.youtubeVideoId}` : ''}
                  </div>
                  {video.youtubeVideoId && (
                    <div className="mt-2 aspect-video bg-black rounded-control overflow-hidden">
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
                <VideoDraftFields
                  idPrefix="edit"
                  controls={draftControls}
                  taxonomy={taxonomy}
                  descriptionLabel={t('videoPlayer.descriptionLabel')}
                  descriptionPlaceholder={t('videoPlayer.descriptionPlaceholder')}
                  descriptionRows={4}
                  danceDateClass="space-y-4"
                  sectionClass="border-t border-hairline pt-4"
                  afterDate={
                    <>
                      <label className={`${EDIT_LABEL_CLASS} mt-4`}>{t('uploadForm.durationLabel')}</label>
                      <div className={`${READ_ONLY_FIELD_CLASS} tabular-nums`}>
                        {formatTimestamp(video.videoLength || 0)}
                      </div>
                      <label htmlFor="edit-dateAdded" className={`${EDIT_LABEL_CLASS} mt-4`}>{t('videoPlayer.dateAddedLabel')}</label>
                      <input
                        type="date"
                        id="edit-dateAdded"
                        value={draft.dateAdded}
                        onChange={(e) => draftControls.updateDraft({ dateAdded: e.target.value })}
                        className="mt-1 block w-full bg-base border border-hairline rounded-control py-2 px-4 text-body tabular-nums"
                      />
                    </>
                  }
                />
                {editError && (
                  <p className="text-small text-error">{editError}</p>
                )}
                <div className="flex justify-end gap-4 pt-4 sticky bottom-0 bg-surface py-2">
                  <Button variant="secondary" size="sm" onClick={handleToggleEdit}>{t('common.cancel')}</Button>
                  <Button size="sm" onClick={handleSaveChanges} pending={isSaving}>{t('videoPlayer.saveChanges')}</Button>
                </div>
              </div>
            ) : (
              <>
                {sortedMoves.length > 0 ? (
                  <ul className="max-h-[60vh] overflow-y-auto pr-2 transition duration-entrance starting:opacity-0">
                    {sortedMoves.map(move => {
                      const isPlaying = move.id === playingMoveId;
                      const time = formatTimestamp(move.timestamp);
                      const showVideos = t('videoPlayer.showVideosWithMove', { move: move.name });
                      return (
                        <li key={move.id} className="flex items-center gap-2 border-t border-hairline first:border-t-0">
                          <button
                            onClick={() => seekTo(move.timestamp)}
                            aria-label={t('videoPlayer.goToMove', { time, move: move.name })}
                            aria-current={isPlaying ? 'true' : undefined}
                            className={`group flex grow min-w-0 items-baseline gap-4 py-3 text-left transition ${isPlaying ? 'text-signal font-semibold' : ''}`}
                          >
                            <span className={`w-12 shrink-0 text-right text-small tabular-nums transition ${isPlaying ? '' : 'text-ink-muted group-hover:text-ink'}`}>
                              {time}
                            </span>
                            <span className={`text-body truncate ${isPlaying ? '' : 'text-ink'}`}>{move.name}</span>
                          </button>
                          <button
                            onClick={() => handleSearchByMove(move.name)}
                            aria-label={showVideos}
                            title={showVideos}
                            className="shrink-0 p-2.5 lg:p-2 rounded-control text-ink-muted hover:text-ink hover:bg-raised transition"
                          >
                            <SearchIcon />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="text-body text-ink-muted">{t('videoPlayer.noMoves')}</p>
                )}
              </>
            )}
          </div>

          <div className={`lg:self-start ${PANEL_CLASS}`}>
            <div className="flex items-start gap-4">
              <h1 className="min-w-0 break-words text-h1 lg:text-display text-ink">{name}</h1>
              <button
                onClick={() => fetchAndShowDanceInfo(video.danceName)}
                className="shrink-0 p-2.5 lg:p-2 rounded-control text-ink-muted hover:text-ink hover:bg-raised transition"
                title={t('videoPlayer.getDanceInfo')}
                aria-label={t('videoPlayer.getDanceInfo')}
              >
                <InfoIcon />
              </button>
            </div>
            {context && <p className="text-small text-ink-muted mt-1">{context}</p>}
            {video.date && (
              <p className="text-small text-ink-muted tabular-nums mt-1">
                {new Date(video.date).toLocaleDateString(language, { year: 'numeric', month: 'long', day: 'numeric' })}
              </p>
            )}

            {video.description && !isEditing && (
              <p className="text-body text-ink-muted mt-4 whitespace-pre-wrap">{video.description}</p>
            )}

            <div className="mt-6">
              <p className="text-micro text-ink-muted mb-2">{t('videoPlayer.playbackSpeed')}</p>
              <div className="flex items-center gap-2 flex-wrap">
                {playbackRates.map(rate => (
                  <button
                    key={rate}
                    onClick={() => setSpeed(rate)}
                    aria-pressed={currentSpeed === rate}
                    className={`min-h-11 lg:min-h-0 px-4 py-2 -mb-px border-b-2 text-small font-semibold tabular-nums transition ${currentSpeed === rate ? 'border-signal text-signal' : 'border-transparent text-ink-muted hover:text-ink'}`}
                  >
                    {rate}x
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
      {showDeleteModal && (
        <Modal
          title={t('videoPlayer.deleteModal.title', { videoName: name })}
          onClose={() => setShowDeleteModal(false)}
          onConfirm={handleDeleteConfirm}
          confirmLabel={t('common.delete')}
          isDestructive
          pending={isDeleting}
        >
          <p className="text-body text-ink-muted">{t('videoPlayer.deleteModal.description')}</p>
          <p className="mt-2 text-body font-semibold text-error">{t('common.undoneWarning')}</p>
          {deleteError && (
            <p className="mt-4 text-small text-error">{deleteError}</p>
          )}
        </Modal>
      )}
    </>
  );
};

export default VideoPlayer;
