import React, { createContext, useContext, useReducer, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DanceVideo, FilterOptions, Filters } from '../types';
import { VIDEOS_PER_PAGE } from '../services/constants';
import { apiBackendService as backendService } from '../services/apiBackend';
import { useTranslation } from '../i18n';
import { useAppContext } from './AppContext';
import { initialLibraryState, libraryReducer } from './libraryReducer';

type NewVideo = Omit<DanceVideo, 'id' | 'dateAdded' | 'numberOfMoves' | 'uploadedBy' | 'createdAt' | 'updatedAt'>;
type WriteOutcome = { success: boolean; error?: string; id?: string };

const SEARCH_DEBOUNCE_MS = 300;

interface LibraryContextType {
  videos: DanceVideo[];
  page: number;
  total: number;
  isLoading: boolean;
  filters: Filters;
  filterOptions: FilterOptions;
  taxonomy: FilterOptions;
  isTaxonomyLoading: boolean;
  setFilters: (filters: Filters) => void;
  setPage: (page: number) => void;
  refresh: () => Promise<void>;
  reloadTaxonomy: () => Promise<void>;
  addVideo: (video: NewVideo) => Promise<WriteOutcome>;
  updateVideo: (video: DanceVideo) => Promise<WriteOutcome>;
  deleteVideo: (videoId: string) => Promise<WriteOutcome>;
}

const LibraryContext = createContext<LibraryContextType | undefined>(undefined);

// App.tsx mounts this only inside the signed-in tree, so every load runs as an approved Viewer.
export const LibraryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { t } = useTranslation();
  const { showToast } = useAppContext();
  const [state, dispatch] = useReducer(libraryReducer, initialLibraryState);
  const [isTaxonomyLoading, setIsTaxonomyLoading] = useState(true);
  const { filters, page } = state;
  const lastRequest = useRef(0);

  // Typing waits for a pause before it queries; clearing the search applies in the same render.
  const [debouncedSearch, setDebouncedSearch] = useState(filters.generalSearch);
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(filters.generalSearch), filters.generalSearch ? SEARCH_DEBOUNCE_MS : 0);
    return () => clearTimeout(timer);
  }, [filters.generalSearch]);
  // From page 2 on, the first keystroke resets the page, so the previous search loads once more on page 1.
  const generalSearch = filters.generalSearch ? debouncedSearch : '';
  const { danceType, move, context, sortBy } = filters;
  const query = useMemo(() => ({ generalSearch, danceType, move, context, sortBy }), [generalSearch, danceType, move, context, sortBy]);

  const refresh = useCallback(async () => {
    const request = ++lastRequest.current;
    try {
      const filtered = await backendService.getFilteredData(query, page, VIDEOS_PER_PAGE);
      // A newer request is out, so this answers a Filter the Viewer has left.
      if (request !== lastRequest.current) return;
      dispatch({
        type: 'SET_VIDEOS',
        payload: {
          videos: filtered.paginatedVideos.data,
          total: filtered.paginatedVideos.total,
          filterOptions: filtered.filterOptions,
        },
      });
    } catch (error) {
      if (request !== lastRequest.current) return;
      console.error('Failed to load the library:', error);
      showToast(t('toasts.library.loadFailed'), 'error');
    }
    dispatch({ type: 'FINISH_LOADING' });
  }, [query, page, showToast, t]);

  // The Taxonomy covers the whole Library, so only a write can change it.
  const reloadTaxonomy = useCallback(async () => {
    try {
      dispatch({ type: 'SET_TAXONOMY', payload: await backendService.getTaxonomyData() });
    } catch (error) {
      console.error('Failed to load the taxonomy:', error);
    } finally {
      setIsTaxonomyLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    reloadTaxonomy();
  }, [reloadTaxonomy]);

  const run = useCallback(async (
    write: () => Promise<string | void>,
    successKey: string,
    logLabel: string
  ): Promise<WriteOutcome> => {
    try {
      const id = await write();
      showToast(t(successKey), 'success');
      await Promise.all([refresh(), reloadTaxonomy()]);
      return { success: true, id: id || undefined };
    } catch (error) {
      console.error(logLabel, error);
      return { success: false, error: error instanceof Error ? error.message : undefined };
    }
  }, [showToast, t, refresh, reloadTaxonomy]);

  const addVideo = useCallback((video: NewVideo) =>
    run(() => backendService.addVideo(video), 'toasts.video.added', 'Failed to add video:'), [run]);

  const updateVideo = useCallback((video: DanceVideo) =>
    run(() => backendService.updateVideo(video), 'toasts.video.updated', 'Failed to update video:'), [run]);

  const deleteVideo = useCallback((videoId: string) =>
    run(() => backendService.deleteVideo(videoId), 'toasts.video.deleted', 'Failed to delete video:'), [run]);

  const setFilters = useCallback((filters: Filters) => dispatch({ type: 'SET_FILTERS', payload: filters }), []);
  const setPage = useCallback((page: number) => dispatch({ type: 'SET_PAGE', payload: page }), []);

  const value = useMemo<LibraryContextType>(() => ({
    ...state,
    isTaxonomyLoading,
    setFilters,
    setPage,
    refresh,
    reloadTaxonomy,
    addVideo,
    updateVideo,
    deleteVideo,
  }), [state, isTaxonomyLoading, setFilters, setPage, refresh, reloadTaxonomy, addVideo, updateVideo, deleteVideo]);

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
};

export const useLibrary = (): LibraryContextType => {
  const context = useContext(LibraryContext);
  if (!context) {
    throw new Error('useLibrary must be used within a LibraryProvider');
  }
  return context;
};
