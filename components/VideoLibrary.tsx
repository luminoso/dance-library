import React from 'react';
import type { DanceVideo } from '../types';
import UploadIcon from './icons/UploadIcon';
import { useTranslation } from '../i18n';
import Pagination from './common/Pagination';
import { VIDEOS_PER_PAGE } from '../services/constants';
import { useAppContext } from '../context/AppContext';
import { useNavigate } from '../hooks/useRouter';

const VideoCard: React.FC<{ video: DanceVideo; onSelect: () => void }> = ({ video, onSelect }) => {
  const { language, t } = useTranslation();
  const { user } = useAppContext().state;
  const hasValidVideoId = video.youtubeVideoId && video.youtubeVideoId.length === 11;
  const thumbnailUrl = hasValidVideoId
    ? `https://img.youtube.com/vi/${video.youtubeVideoId}/mqdefault.jpg`
    : '';

  return (
    <div
      onClick={onSelect}
      className="bg-slate-800 rounded-lg overflow-hidden shadow-lg hover:shadow-indigo-500/30 transform hover:-translate-y-1 transition-all duration-300 cursor-pointer group flex flex-col"
    >
      <div className="relative aspect-video bg-black">
        {hasValidVideoId ? (
          <>
            <img
              src={thumbnailUrl}
              alt={`Thumbnail for ${video.danceName}`}
              className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"></div>
          </>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-900 to-slate-800">
            <svg className="w-16 h-16 text-red-500 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <p className="text-red-400 text-sm font-semibold text-center px-4">Missing Video ID</p>
            {user?.role === 'admin' && (
              <p className="text-slate-400 text-xs text-center px-4 mt-1">Click to edit and fix</p>
            )}
          </div>
        )}
        {(video.classLevel || video.event) && (
          <div className="absolute top-2 right-2 bg-pink-500 text-white text-xs font-bold px-2 py-1 rounded-full shadow-lg">
            {video.classLevel || video.event}
          </div>
        )}
        {!hasValidVideoId && user?.role === 'admin' && (
          <div className="absolute top-2 left-2 bg-red-600 text-white text-xs font-bold px-2 py-1 rounded-full shadow-lg flex items-center gap-1">
            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
            Needs Fix
          </div>
        )}
        <div className="absolute bottom-0 left-0 p-4">
          <h3 className="text-xl font-bold text-white">{video.danceName}</h3>
          <p className="text-sm text-slate-300">{new Date(video.date).toLocaleDateString(language)}</p>
        </div>
      </div>
      <div className="p-4 flex-grow flex flex-col">
        {video.description && (
          <p className="text-sm text-slate-400 mb-4 line-clamp-2">
            {video.description}
          </p>
        )}
        <div className="mt-auto">
          {video.moves.length > 0 ? (
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">{t('library.moves')}</h4>
              <div className="flex flex-wrap gap-1.5">
                {video.moves.map(move => (
                  <span key={move.id} className="bg-slate-700 text-indigo-300 text-xs font-medium px-2 py-1 rounded-full">
                    {move.name}
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-500 italic">{t('library.noMovesRecorded')}</p>
          )}
        </div>
      </div>
    </div>
  );
};

const VideoLibrary: React.FC = () => {
  const { t } = useTranslation();
  const { state, dispatch } = useAppContext();
  const navigate = useNavigate();
  const { videos, videoPagination, user, isLoading } = state;
  const totalVideos = videoPagination.total;

  const handlePageChange = (page: number) => {
    dispatch({ type: 'SET_VIDEO_PAGE', payload: page });
  };

  const handleSelectVideo = (video: DanceVideo) => {
    navigate(`/video/${video.id}`);
  };

  const handleShowUploadForm = () => {
    if (user?.role !== 'admin') return;
    navigate('/admin/upload');
  };

  if (isLoading) {
    return <div className="text-center p-20 text-slate-400">{t('app.loading')}</div>;
  }

  return (
    <div className="container mx-auto px-4 py-8">
      {videos.length > 0 ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {videos.map(video => (
              <VideoCard key={video.id} video={video} onSelect={() => handleSelectVideo(video)} />
            ))}
          </div>
          <Pagination
            currentPage={videoPagination.page}
            totalItems={totalVideos}
            itemsPerPage={VIDEOS_PER_PAGE}
            onPageChange={handlePageChange}
          />
        </>
      ) : (
        <div className="text-center py-20 bg-slate-800/50 rounded-lg">
          <h3 className="text-2xl font-semibold text-slate-300">{t('library.noVideosFound')}</h3>
          <p className="text-slate-500 mt-2">
            {totalVideos === 0
              ? user?.role === 'admin'
                ? t('library.emptyAdmin')
                : t('library.emptyPublic')
              : t('library.adjustFilters')}
          </p>
          {totalVideos === 0 && user?.role === 'admin' && (
            <button
              onClick={handleShowUploadForm}
              className="mt-6 flex items-center gap-2 mx-auto px-5 py-2.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 shadow-md transition-colors"
            >
              <UploadIcon />
              {t('library.addFirstVideo')}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default VideoLibrary;
