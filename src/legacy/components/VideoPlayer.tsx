import React, { useState, useEffect, useLayoutEffect, useRef, useMemo, useId } from 'react';
import type { DanceVideo } from '../types';
import BackIcon from './icons/BackIcon';
import EditIcon from './icons/EditIcon';
import DeleteIcon from './icons/DeleteIcon';
import SearchIcon from './icons/SearchIcon';
import Button from './common/Button';
import Modal from './common/Modal';
import MissingFields from './common/MissingFields';
import VideoDraftFields from './common/VideoDraftFields';
import { useTranslation } from '../i18n';
import { DEFAULT_PLAYBACK_RATES, INITIAL_FILTERS } from '../services/constants';
import { draftFromVideo, emptyDraft, formatTimestamp, missingInDraft, moveLoopBounds, videoFromDraft } from '../services/videoDraft';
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
const LAYOUT_CLASS = 'grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_1fr] lg:gap-x-8';
// 185px = header 73 + py-8 top 32 + back row 24 + mb-6 24 + bottom 32; 24rem = 22rem moves column + 2rem gap; 48px = wide's side padding
const PAGE_CLASS = 'wide py-8 lg:max-w-[min(1536px,calc((100svh-185px)*16/9+24rem+48px))]';
// A library card's thumbnail morphs into this frame (view-transition-name: player). Below lg it runs edge to edge and
// sticks to the top in portrait, and in landscape it is centred and capped to the screen height.
const FRAME_CLASS = 'aspect-video rounded-control overflow-hidden transition [view-transition-name:player] z-10 -mx-4 md:-mx-6 lg:mx-0 lg:col-start-1 max-lg:portrait:rounded-none max-lg:portrait:sticky max-lg:portrait:top-0 max-lg:landscape:w-full max-lg:landscape:mx-auto max-lg:landscape:max-w-[calc(100svh*16/9)]';
const tabClass = (selected: boolean) =>
  `min-h-11 lg:min-h-0 px-4 py-2 border-b-2 text-small font-semibold transition ${selected ? 'border-signal text-signal' : 'border-transparent text-ink-muted hover:text-ink'}`;

const SkeletonPanels: React.FC = () => (
  <>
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
  </>
);

const VideoPlayer: React.FC<VideoPlayerProps> = ({ videoId }) => {
  const { t, language } = useTranslation();
  const { user } = useAppContext();
  const { taxonomy, updateVideo, deleteVideo, setFilters } = useLibrary();
  const navigate = useNavigate();
  const isApiReady = useYouTubeApi();

  const [video, setVideo] = useState<DanceVideo | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const playerRef = useRef<HTMLDivElement>(null);
  const [player, setPlayer] = useState<any>(null);
  const [currentSpeed, setCurrentSpeed] = useState<number>(1);
  const [playbackTime, setPlaybackTime] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);
  const [marker, setMarker] = useState<{ top: number; height: number } | null>(null);
  const [looping, setLooping] = useState(false);
  // Latched when the loop starts, on a rail tap, or at the first tick past the first Move; never re-latched
  // from the clock, so the loop stays on its Move.
  const loopRef = useRef<{ start: number; end: number } | null>(null);
  const [loopBounds, setLoopBounds] = useState<{ start: number; end: number } | null>(null);
  const latch = (bounds: { start: number; end: number } | null) => {
    loopRef.current = bounds;
    setLoopBounds(bounds);
  };
  const loopRangeId = useId();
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

  // The player has no time event, so the rail reads the clock once a second, and four times a second
  // while looping so the seek back lands close to the end of the Move.
  // Looping turns off whenever the video changes, so the moves read here are never stale.
  useEffect(() => {
    if (!player?.getCurrentTime) return;
    const tick = () => {
      let time = player.getCurrentTime();
      if (looping) {
        if (!loopRef.current) latch(moveLoopBounds(sortedMoves, time, player.getDuration() || video?.videoLength || 0));
        const bounds = loopRef.current;
        const state = player.getPlayerState();
        // 1 is playing and 0 is ended; a paused player is never resumed. A faster rate covers more
        // video between ticks, so the margin before the end grows with it.
        if (bounds && ((state === 1 && time >= bounds.end - 0.25 * player.getPlaybackRate()) || state === 0)) {
          player.seekTo(bounds.start, true);
          player.playVideo();
          // The start, not the time read, so the rail never lights the next Move for a tick.
          time = bounds.start;
        } else if (bounds && time > bounds.start - 1 && time < bounds.start) {
          // A seek lands on a keyframe, often just before the start, so the rail stays on the looped Move.
          time = bounds.start;
        }
      }
      setPlaybackTime(time);
    };
    const timer = setInterval(tick, looping ? 250 : 1000);
    return () => clearInterval(timer);
  }, [player, looping]);

  useEffect(() => {
    setIsEditing(false);
    setShowDeleteModal(false);
    setLooping(false);
    latch(null);
  }, [video]);

  // Rows change height at lg, when the font loads and when a name wraps, so an observer on each row
  // measures again, but never scrolls.
  // Only the rail's own scroll box from lg moves to the playing row; the page never does.
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list || playingMoveId === null) {
      setMarker(null);
      return;
    }
    const playingRow = () => list.querySelector('[aria-current="true"]')?.closest('li');
    const measure = () => {
      const row = playingRow();
      setMarker(row ? { top: row.offsetTop, height: row.offsetHeight } : null);
    };
    measure();
    const row = playingRow();
    if (row && list.scrollHeight > list.clientHeight) {
      if (row.offsetTop < list.scrollTop) list.scrollTop = row.offsetTop;
      else if (row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = row.offsetTop + row.offsetHeight - list.clientHeight;
    }
    const observer = new ResizeObserver(measure);
    for (const li of list.children) observer.observe(li);
    return () => observer.disconnect();
  }, [playingMoveId, sortedMoves, isEditing]);

  const backButton = (
    <button onClick={() => navigate('/', { transition: true })} className="flex min-h-11 lg:min-h-0 items-center gap-2 mb-6 text-small text-ink-muted hover:text-ink transition">
      <BackIcon />
      {t('videoPlayer.backToLibrary')}
    </button>
  );

  // The same shape as the loaded page down to the frame, so React keeps the frame element when the
  // video arrives: a view transition is skipped if its named element leaves the page mid-morph.
  if (isLoading) {
    return (
      <div className={PAGE_CLASS}>
        {backButton}
        <p role="status" className="sr-only">{t('videoPlayer.loading')}</p>
        <div className={LAYOUT_CLASS}>
          <div className={`${FRAME_CLASS} bg-skeleton`}></div>
          <SkeletonPanels />
        </div>
      </div>
    );
  }

  if (!video) {
    return (
      <div className={PAGE_CLASS}>
        {backButton}
        <p className="text-body text-ink-muted">{t('videoPlayer.notFound')}</p>
      </div>
    );
  }

  const latchLoop = (seconds: number) => {
    latch(moveLoopBounds(sortedMoves, seconds, player?.getDuration?.() || video.videoLength || 0));
  };

  const toggleLoop = () => {
    if (looping) latch(null);
    else if (player?.getCurrentTime) latchLoop(player.getCurrentTime());
    setLooping(!looping);
  };

  const seekTo = (seconds: number) => {
    if (looping) latchLoop(seconds);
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

  const handleSearchByMove = (moveName: string) => {
    setFilters({ ...INITIAL_FILTERS, move: moveName });
    navigate('/');
  };

  const handleToggleEdit = () => {
    setEditError(null);
    if (!isEditing) {
      draftControls.reset(draftFromVideo(video));
      setLooping(false);
      latch(null);
    }
    setIsEditing(!isEditing);
  };

  const missing = missingInDraft(draft);

  const handleSaveChanges = async () => {
    setEditError(null);
    setIsSaving(true);
    const result = await updateVideo({
      ...video,
      ...videoFromDraft(draft),
      date: new Date(draft.date).toISOString(),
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
    video.classLevel ? `${t('videoPlayer.classLevel')}: ${video.classLevel}` : '',
    video.event ? `${t('videoPlayer.event')}: ${video.event}` : '',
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
      <div className={PAGE_CLASS}>
        {backButton}
        {/* On a phone the moves panel precedes the title, so the heading sits here and the visible title is hidden from screen readers. */}
        <h1 className="sr-only">{name}</h1>

        <div className={LAYOUT_CLASS}>
          <div className={`${FRAME_CLASS} bg-black`}>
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
                </div>
                <VideoDraftFields
                  idPrefix="edit"
                  controls={draftControls}
                  taxonomy={taxonomy}
                  descriptionLabel={t('videoPlayer.descriptionLabel')}
                  descriptionPlaceholder={t('videoPlayer.descriptionPlaceholder')}
                  descriptionRows={4}
                  pairClass="space-y-4"
                  sectionClass="border-t border-hairline pt-4"
                  currentTime={player ? () => player.getCurrentTime() : undefined}
                  afterDate={
                    <>
                      <label className={`${EDIT_LABEL_CLASS} mt-4`}>{t('uploadForm.durationLabel')}</label>
                      <div className={`${READ_ONLY_FIELD_CLASS} tabular-nums`}>
                        {formatTimestamp(video.videoLength || 0)}
                      </div>
                    </>
                  }
                />
                <div className="pt-4 sticky bottom-0 bg-surface py-2">
                  <MissingFields idPrefix="edit" controls={draftControls} missing={missing} />
                  {editError && (
                    <p className="text-small text-error">{editError}</p>
                  )}
                  <div className="flex justify-end gap-4 pt-2">
                    <Button variant="secondary" size="sm" onClick={handleToggleEdit}>{t('common.cancel')}</Button>
                    <Button size="sm" onClick={handleSaveChanges} pending={isSaving} disabled={missing.length > 0}>{t('videoPlayer.saveChanges')}</Button>
                  </div>
                </div>
              </div>
            ) : (
              <>
                {sortedMoves.length > 0 ? (
                  <ul ref={listRef} className="relative max-lg:portrait:**:scroll-mt-[calc(56.25vw+1rem)] lg:max-h-[60vh] lg:overflow-y-auto lg:pr-2 motion-safe:scroll-smooth transition duration-entrance starting:opacity-0">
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
                            className={`group flex grow min-w-0 items-baseline gap-4 py-3 text-left transition lg:focus-visible:-outline-offset-2 ${isPlaying ? 'text-signal font-semibold' : ''}`}
                          >
                            <span className={`w-12 shrink-0 text-right text-small tabular-nums transition ${isPlaying ? '' : 'text-ink-muted group-hover:text-ink'}`}>
                              {time}
                            </span>
                            <span className={`text-body truncate transition ${isPlaying ? '' : 'text-ink'}`}>{move.name}</span>
                          </button>
                          <button
                            onClick={() => handleSearchByMove(move.name)}
                            aria-label={showVideos}
                            title={showVideos}
                            className="shrink-0 p-3 lg:p-2 rounded-control text-ink-muted hover:text-ink hover:bg-raised transition"
                          >
                            <SearchIcon />
                          </button>
                        </li>
                      );
                    })}
                    {marker && (
                      // Not `motion-safe:transition-transform`: it resets the duration, since `duration-layout` does not set `--tw-duration`.
                      <li
                        aria-hidden="true"
                        className="absolute left-0 top-0 w-0.5 bg-signal transition-opacity duration-layout motion-safe:[transition-property:opacity,transform] starting:opacity-0"
                        style={{ height: marker.height, transform: `translateY(${marker.top}px)` }}
                      />
                    )}
                  </ul>
                ) : (
                  <p className="text-body text-ink-muted">{t('videoPlayer.noMoves')}</p>
                )}
              </>
            )}
          </div>

          <div className={`max-lg:portrait:**:scroll-mt-[calc(56.25vw+1rem)] lg:self-start ${PANEL_CLASS}`}>
            <p aria-hidden="true" className="break-words text-h1 lg:text-display text-ink">{name}</p>
            {context && <p className="text-small text-ink-muted mt-1">{context}</p>}
            {video.date && (
              <p className="text-small text-ink-muted tabular-nums mt-1">
                {new Date(video.date).toLocaleDateString(language, { year: 'numeric', month: 'long', day: 'numeric' })}
              </p>
            )}

            {video.description && !isEditing && (
              <p className="max-w-[65ch] text-body text-ink-muted mt-4 whitespace-pre-wrap">{video.description}</p>
            )}

            <div className="mt-6">
              <p className="text-micro text-ink-muted mb-2">{t('videoPlayer.playbackSpeed')}</p>
              <div className="flex items-center gap-2 flex-wrap">
                {playbackRates.map(rate => (
                  <button
                    key={rate}
                    onClick={() => setSpeed(rate)}
                    aria-pressed={currentSpeed === rate}
                    className={`${tabClass(currentSpeed === rate)} tabular-nums`}
                  >
                    {rate}x
                  </button>
                ))}
              </div>
              {sortedMoves.length > 0 && !isEditing && (
                <div className="mt-4 flex items-center gap-3 flex-wrap">
                  <button onClick={toggleLoop} aria-pressed={looping} aria-describedby={loopBounds ? loopRangeId : undefined} className={tabClass(looping)}>
                    {t('videoPlayer.loopMove')}
                  </button>
                  {loopBounds && (
                    <span id={loopRangeId} className="text-small text-ink-muted tabular-nums">
                      {t('videoPlayer.loopRange', { start: formatTimestamp(loopBounds.start), end: formatTimestamp(loopBounds.end) })}
                    </span>
                  )}
                </div>
              )}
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
