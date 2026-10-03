import type { DanceVideo, FilterOptions, Filters } from '../types';
import { INITIAL_FILTERS } from '../services/constants';

export interface LibraryState {
  videos: DanceVideo[];
  page: number;
  total: number;
  filters: Filters;
  filterOptions: FilterOptions;
  taxonomy: FilterOptions;
  isLoading: boolean;
  // Only the response to the newest request may land; an older one answered a Filter the Viewer has left.
  latestRequest: number;
}

export type LibraryAction =
  | { type: 'SET_FILTERS'; payload: Filters }
  | { type: 'SET_PAGE'; payload: number }
  | { type: 'REQUEST'; payload: number }
  | { type: 'SET_VIDEOS'; payload: { request: number; videos: DanceVideo[]; total: number; filterOptions: FilterOptions } }
  | { type: 'SET_TAXONOMY'; payload: FilterOptions }
  | { type: 'FINISH_LOADING'; payload: number };

export const initialLibraryState: LibraryState = {
  videos: [],
  page: 1,
  total: 0,
  filters: INITIAL_FILTERS,
  filterOptions: { dances: [], moves: [], classLevels: [], events: [] },
  taxonomy: { dances: [], moves: [], classLevels: [], events: [] },
  isLoading: true,
  latestRequest: 0,
};

export const libraryReducer = (state: LibraryState, action: LibraryAction): LibraryState => {
  switch (action.type) {
    case 'SET_FILTERS':
      return { ...state, filters: action.payload, page: 1 };
    case 'SET_PAGE':
      return { ...state, page: action.payload };
    case 'REQUEST':
      return { ...state, latestRequest: action.payload };
    case 'SET_VIDEOS':
      if (action.payload.request !== state.latestRequest) return state;
      return {
        ...state,
        videos: action.payload.videos,
        total: action.payload.total,
        filterOptions: action.payload.filterOptions,
      };
    case 'SET_TAXONOMY':
      return { ...state, taxonomy: action.payload };
    case 'FINISH_LOADING':
      if (action.payload !== state.latestRequest) return state;
      return { ...state, isLoading: false };
  }
};
