import React, { useRef } from 'react';
import type { DanceVideo } from '../types';
import PlusIcon from './icons/PlusIcon';
import ClearIcon from './icons/ClearIcon';
import { useTranslation } from '../i18n';
import Button from './common/Button';
import Pagination from './common/Pagination';
import { INITIAL_FILTERS, VIDEOS_PER_PAGE } from '../services/constants';
import { formatTimestamp } from '../services/videoDraft';
import { useAppContext } from '../context/AppContext';
import { useLibrary } from '../context/LibraryContext';
import { useNavigate } from '../hooks/useRouter';
import Link from './routing/Link';

const GRID_CLASS = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8';
const BADGE_CLASS = 'rounded-full px-3 py-1 text-micro';
const MAX_MOVE_CHIPS = 4;

const VideoCard: React.FC<{ video: DanceVideo }> = ({ video }) => {
  const { language, t } = useTranslation();
  const { user } = useAppContext();
  const isAdmin = user?.role === 'admin';
  const imgRef = useRef<HTMLImageElement>(null);
  const hasValidVideoId = video.youtubeVideoId && video.youtubeVideoId.length === 11;
  const thumbnailUrl = hasValidVideoId
    ? `https://img.youtube.com/vi/${video.youtubeVideoId}/hqdefault.jpg`
    : '';
  const date = video.date ? new Date(video.date).toLocaleDateString(language) : '';
  const videoName = video.title || video.danceName;
  const hiddenMoves = video.moves.length - MAX_MOVE_CHIPS;
  const meta = [
    video.title ? video.danceName : '',
    date,
    video.videoLength > 0 ? formatTimestamp(video.videoLength) : '',
  ].filter(Boolean).join(' · ');

  // The card takes the link's focus ring.
  return (
    <article className="relative flex flex-col bg-surface border border-hairline rounded-control overflow-hidden transition hover:border-ink-muted has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-signal">
      <div className="relative w-full aspect-video bg-base">
        {hasValidVideoId ? (
          <img
            ref={imgRef}
            src={thumbnailUrl}
            alt=""
            className="absolute inset-0 w-full h-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-4 bg-raised">
            <svg className="w-12 h-12 text-ink-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <p className="text-small text-ink-muted text-center">{t(isAdmin ? 'library.missingVideoId' : 'library.videoUnavailable')}</p>
            {isAdmin && (
              <p className="text-micro text-ink-muted text-center">{t('library.clickToFix')}</p>
            )}
          </div>
        )}
        {(video.classLevel || video.event) && (
          <span className={`absolute top-2 right-2 bg-raised text-ink-muted ${BADGE_CLASS}`}>
            {video.classLevel || video.event}
          </span>
        )}
        {!hasValidVideoId && isAdmin && (
          <span className={`absolute top-2 left-2 flex items-center gap-2 bg-error/15 text-error ${BADGE_CLASS}`}>
            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
            {t('library.needsFix')}
          </span>
        )}
      </div>
      <div className="p-4 flex flex-col gap-2">
        <h2 className="text-h2 text-ink line-clamp-2">
          <Link
            to={`/video/${video.id}`}
            transition
            // Named on click only: the player frame takes the same name, and a name must be unique on the page.
            onClick={() => imgRef.current?.style.setProperty('view-transition-name', 'player')}
            className="after:absolute after:inset-0 focus-visible:outline-hidden"
          >
            {videoName}
          </Link>
        </h2>
        {meta && <p className="text-small text-ink-muted tabular-nums">{meta}</p>}
        {video.description && (
          <p className="text-small text-ink-muted line-clamp-2">
            {video.description}
          </p>
        )}
        {video.moves.length > 0 ? (
          <div className="flex flex-col gap-2">
            <p className="text-micro text-ink-muted">{t('library.moves')}</p>
            <div className="flex flex-wrap gap-2">
              {video.moves.slice(0, MAX_MOVE_CHIPS).map(move => (
                <span key={move.id} className={`bg-raised text-ink ${BADGE_CLASS}`}>
                  {move.name}
                </span>
              ))}
              {hiddenMoves > 0 && (
                <span className={`bg-raised text-ink-muted tabular-nums ${BADGE_CLASS}`}>
                  {t('library.moreMoves', { count: hiddenMoves })}
                </span>
              )}
            </div>
          </div>
        ) : (
          <p className="text-small text-ink-muted">{t('library.noMovesRecorded')}</p>
        )}
      </div>
    </article>
  );
};

const CardSkeleton: React.FC = () => (
  <div className="bg-surface border border-hairline rounded-control overflow-hidden">
    <div className="w-full aspect-video bg-skeleton"></div>
    {/* Two title bars because a YouTube title can wrap to two lines; the rest match the card body. */}
    <div className="p-4 flex flex-col gap-2">
      <div className="h-6 w-full bg-skeleton rounded-control"></div>
      <div className="h-6 w-2/3 bg-skeleton rounded-control"></div>
      <div className="h-5 w-1/2 bg-skeleton rounded-control"></div>
      <div className="h-9 w-full bg-skeleton rounded-control"></div>
      <div className="h-4 w-1/4 bg-skeleton rounded-control"></div>
      <div className="h-6 w-3/4 bg-skeleton rounded-control"></div>
    </div>
  </div>
);

const VideoLibrary: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useAppContext();
  const { videos, page, total, isLoading, filters, setFilters, setPage } = useLibrary();
  const navigate = useNavigate();
  const isFiltered = Boolean(filters.generalSearch || filters.danceType || filters.move || filters.context);

  const handleShowUploadForm = () => {
    if (user?.role !== 'admin') return;
    navigate('/admin/upload');
  };

  if (isLoading) {
    return (
      <div className="wide py-8" role="status">
        <span className="sr-only">{t('common.loading')}</span>
        <div className={GRID_CLASS}>
          {Array.from({ length: 8 }, (_, index) => <CardSkeleton key={index} />)}
        </div>
      </div>
    );
  }

  return (
    <div className="wide py-8">
      {videos.length > 0 ? (
        <>
          <div className={`${GRID_CLASS} transition duration-entrance starting:opacity-0`}>
            {videos.map(video => (
              <VideoCard key={video.id} video={video} />
            ))}
          </div>
          <Pagination
            currentPage={page}
            totalItems={total}
            itemsPerPage={VIDEOS_PER_PAGE}
            onPageChange={setPage}
          />
        </>
      ) : (
        <div className="bg-surface border border-hairline rounded-control p-8">
          <h2 className="text-h2 text-ink">{t('library.noVideosFound')}</h2>
          <p className="text-body text-ink-muted mt-2">
            {isFiltered
              ? t('library.adjustFilters')
              : user?.role === 'admin'
                ? t('library.emptyAdmin')
                : t('library.emptyPublic')}
          </p>
          {isFiltered && (
            <div className="mt-6">
              <Button variant="secondary" icon={<ClearIcon />} onClick={() => setFilters(INITIAL_FILTERS)}>
                {t('filter.reset')}
              </Button>
            </div>
          )}
          {!isFiltered && user?.role === 'admin' && (
            <div className="mt-6">
              <Button icon={<PlusIcon />} onClick={handleShowUploadForm}>
                {t('library.addFirstVideo')}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default VideoLibrary;
