import type { DanceVideo, FilterOptions, Filters } from '../types.ts';
import { INITIAL_FILTERS } from '../../lib/constants.ts';

export interface LibraryState {
  videos: DanceVideo[];
  page: number;
  total: number;
  filters: Filters;
  filterOptions: FilterOptions;
  taxonomy: FilterOptions;
  isLoading: boolean;
}

export type LibraryAction =
  | { type: 'SET_FILTERS'; payload: Filters }
  | { type: 'SET_PAGE'; payload: number }
  | { type: 'SET_VIDEOS'; payload: { videos: DanceVideo[]; total: number; filterOptions: FilterOptions } }
  | { type: 'SET_TAXONOMY'; payload: FilterOptions }
  | { type: 'FINISH_LOADING' };

export const initialLibraryState: LibraryState = {
  videos: [],
  page: 1,
  total: 0,
  filters: INITIAL_FILTERS,
  filterOptions: { dances: [], moves: [], classLevels: [], events: [] },
  taxonomy: { dances: [], moves: [], classLevels: [], events: [] },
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
