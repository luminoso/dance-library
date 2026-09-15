import React, { createContext, useContext, useReducer, useCallback, useEffect, useMemo } from 'react';
import type { DanceVideo, FilterOptions, Filters, Taxonomy } from '../types';
import { VIDEOS_PER_PAGE } from '../services/constants';
import { apiBackendService as backendService, ApiError } from '../services/apiBackend';
import { useTranslation } from '../i18n';
import { useAppContext } from './AppContext';
import { initialLibraryState, libraryReducer } from './libraryReducer';

type VideoDraft = Omit<DanceVideo, 'id' | 'dateAdded' | 'numberOfMoves' | 'uploadedBy' | 'createdAt' | 'updatedAt'>;
type WriteOutcome = { success: boolean; error?: string };

interface LibraryContextType {
  videos: DanceVideo[];
  page: number;
  total: number;
  isLoading: boolean;
  filters: Filters;
  filterOptions: FilterOptions;
  taxonomy: Taxonomy;
  uniqueDanceTypes: string[];
  uniqueMoves: Taxonomy['moves'];
  uniqueClassLevels: string[];
  uniqueEvents: string[];
  setFilters: (filters: Filters) => void;
  setPage: (page: number) => void;
  refresh: () => Promise<void>;
  fetchVideo: (id: string) => Promise<DanceVideo | null>;
  addVideo: (video: VideoDraft) => Promise<WriteOutcome>;
  updateVideo: (video: DanceVideo) => Promise<WriteOutcome>;
  deleteVideo: (videoId: string) => Promise<WriteOutcome>;
}

const LibraryContext = createContext<LibraryContextType | undefined>(undefined);

// App.tsx mounts this only inside the signed-in tree, so every load runs as an approved Viewer.
export const LibraryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { t } = useTranslation();
  const { showToast } = useAppContext();
  const [state, dispatch] = useReducer(libraryReducer, initialLibraryState);
  const { filters, page } = state;

  const refresh = useCallback(async () => {
    try {
      const [filtered, taxonomy] = await Promise.all([
        backendService.getFilteredData(filters, page, VIDEOS_PER_PAGE),
        backendService.getTaxonomyData(),
      ]);
      dispatch({
        type: 'SET_VIDEOS',
        payload: {
          videos: filtered.paginatedVideos.data,
          total: filtered.paginatedVideos.total,
          filterOptions: filtered.filterOptions,
        },
      });
      dispatch({ type: 'SET_TAXONOMY', payload: taxonomy });
    } catch (error) {
      console.error('Failed to load the library:', error);
      showToast(t('toasts.library.loadFailed'), 'error', 10000);
    } finally {
      dispatch({ type: 'FINISH_LOADING' });
    }
  }, [filters, page, showToast, t]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const showWriteError = useCallback((error: unknown) => {
    const isDev = import.meta.env?.DEV ?? false;
    if (isDev) showToast(error instanceof Error ? error.message : String(error), 'error');
    else if (error instanceof ApiError && error.status === 403) showToast(t('toasts.auth.permissionDenied'), 'error');
  }, [showToast, t]);

  const addVideo = useCallback(async (video: VideoDraft): Promise<WriteOutcome> => {
    try {
      await backendService.addVideo(video);
      showToast(t('toasts.video.added'), 'success');
      await refresh();
      return { success: true };
    } catch (error) {
      console.error('Failed to add video:', error);
      return { success: false, error: error instanceof Error ? error.message : undefined };
    }
  }, [showToast, t, refresh]);

  const updateVideo = useCallback(async (video: DanceVideo): Promise<WriteOutcome> => {
    try {
      await backendService.updateVideo(video);
      showToast(t('toasts.video.updated'), 'success');
      await refresh();
      return { success: true };
    } catch (error) {
      console.error('Failed to update video:', error);
      showWriteError(error);
      await refresh();
      return { success: false, error: error instanceof Error ? error.message : undefined };
    }
  }, [showToast, t, refresh, showWriteError]);

  const deleteVideo = useCallback(async (videoId: string): Promise<WriteOutcome> => {
    try {
      await backendService.deleteVideo(videoId);
      showToast(t('toasts.video.deleted'), 'success');
      await refresh();
      return { success: true };
    } catch (error) {
      console.error('Failed to delete video:', error);
      showWriteError(error);
      return { success: false, error: error instanceof Error ? error.message : undefined };
    }
  }, [showToast, t, refresh, showWriteError]);

  const value: LibraryContextType = {
    ...state,
    uniqueDanceTypes: useMemo(() => state.taxonomy.danceTypes.map(d => d.name), [state.taxonomy.danceTypes]),
    uniqueMoves: state.taxonomy.moves,
    uniqueClassLevels: useMemo(() => state.taxonomy.classLevels.map(c => c.name), [state.taxonomy.classLevels]),
    uniqueEvents: useMemo(() => state.taxonomy.events.map(e => e.name), [state.taxonomy.events]),
    setFilters: useCallback((filters: Filters) => dispatch({ type: 'SET_FILTERS', payload: filters }), []),
    setPage: useCallback((page: number) => dispatch({ type: 'SET_PAGE', payload: page }), []),
    refresh,
    fetchVideo: useCallback((id: string) => backendService.getVideo(id), []),
    addVideo,
    updateVideo,
    deleteVideo,
  };

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
};

export const useLibrary = (): LibraryContextType => {
  const context = useContext(LibraryContext);
  if (!context) {
    throw new Error('useLibrary must be used within a LibraryProvider');
  }
  return context;
};
