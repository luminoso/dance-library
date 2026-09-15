import type { DanceVideo, FilterOptions, Filters, Taxonomy } from '../types';
import { INITIAL_FILTERS } from '../services/constants';

export interface LibraryState {
  videos: DanceVideo[];
  page: number;
  total: number;
  filters: Filters;
  filterOptions: FilterOptions;
  taxonomy: Taxonomy;
  isLoading: boolean;
}

export type LibraryAction =
  | { type: 'SET_FILTERS'; payload: Filters }
  | { type: 'SET_PAGE'; payload: number }
  | { type: 'SET_VIDEOS'; payload: { videos: DanceVideo[]; total: number; filterOptions: FilterOptions } }
  | { type: 'SET_TAXONOMY'; payload: Taxonomy }
  | { type: 'FINISH_LOADING' };

export const initialLibraryState: LibraryState = {
  videos: [],
  page: 1,
  total: 0,
  filters: INITIAL_FILTERS,
  filterOptions: { dances: [], moves: [], classLevels: [], events: [] },
  taxonomy: { danceTypes: [], moves: [], classLevels: [], events: [] },
  isLoading: true,
};

export const libraryReducer = (state: LibraryState, action: LibraryAction): LibraryState => {
  switch (action.type) {
    case 'SET_FILTERS':
      return { ...state, filters: action.payload, page: 1 };
    case 'SET_PAGE':
      return { ...state, page: action.payload };
    case 'SET_VIDEOS':
      return {
        ...state,
        videos: action.payload.videos,
        total: action.payload.total,
        filterOptions: action.payload.filterOptions,
      };
    case 'SET_TAXONOMY':
      return { ...state, taxonomy: action.payload };
    case 'FINISH_LOADING':
      return { ...state, isLoading: false };
  }
};
