import test from 'node:test';
import assert from 'node:assert/strict';
import type { DanceVideo, FilterOptions, Taxonomy } from '../types';
import { initialLibraryState, libraryReducer, type LibraryState } from '../context/libraryReducer';

const video = (id: string): DanceVideo => ({
  id,
  youtubeVideoId: 'abcdefghijk',
  danceName: 'Salsa',
  date: '2026-01-01T00:00:00.000Z',
  dateAdded: '2026-01-01T00:00:00.000Z',
  videoLength: 600,
  numberOfMoves: 0,
  moves: [],
  uploadedBy: 'Ana',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
});

const filterOptions = (dance: string): FilterOptions => ({
  dances: [{ name: dance, count: 1 }],
  moves: [],
  classLevels: [],
  events: [],
});

const taxonomy: Taxonomy = {
  danceTypes: [{ name: 'Salsa', count: 2 }],
  moves: [{ name: 'Cross body lead', dance: 'Salsa', count: 1 }],
  classLevels: [{ name: 'Beginner', count: 1 }],
  events: [],
};

test('a filter change replaces the filters and resets the page', () => {
  const state: LibraryState = { ...initialLibraryState, page: 4 };
  const next = libraryReducer(state, { type: 'SET_FILTERS', payload: { ...initialLibraryState.filters, move: 'Copa' } });
  assert.equal(next.page, 1);
  assert.equal(next.filters.move, 'Copa');
});

test('a page change keeps the filters', () => {
  const state: LibraryState = { ...initialLibraryState, filters: { ...initialLibraryState.filters, danceType: 'Salsa' } };
  const next = libraryReducer(state, { type: 'SET_PAGE', payload: 3 });
  assert.equal(next.page, 3);
  assert.equal(next.filters.danceType, 'Salsa');
});

test('setting videos replaces the page instead of appending to it', () => {
  const state: LibraryState = {
    ...initialLibraryState,
    videos: [video('old')],
    total: 1,
    filterOptions: filterOptions('Bachata'),
  };
  const next = libraryReducer(state, {
    type: 'SET_VIDEOS',
    payload: { videos: [video('new')], total: 12, filterOptions: filterOptions('Salsa') },
  });
  assert.deepEqual(next.videos.map(v => v.id), ['new']);
  assert.equal(next.total, 12);
  assert.deepEqual(next.filterOptions.dances, [{ name: 'Salsa', count: 1 }]);
});

test('setting videos keeps the current page and filters', () => {
  const state: LibraryState = { ...initialLibraryState, page: 2 };
  const next = libraryReducer(state, {
    type: 'SET_VIDEOS',
    payload: { videos: [], total: 0, filterOptions: initialLibraryState.filterOptions },
  });
  assert.equal(next.page, 2);
  assert.equal(next.filters, initialLibraryState.filters);
});

test('setting the taxonomy replaces it', () => {
  const next = libraryReducer(initialLibraryState, { type: 'SET_TAXONOMY', payload: taxonomy });
  assert.deepEqual(next.taxonomy, taxonomy);
});

test('finishing a load clears the loading flag', () => {
  assert.equal(initialLibraryState.isLoading, true);
  assert.equal(libraryReducer(initialLibraryState, { type: 'FINISH_LOADING' }).isLoading, false);
});
