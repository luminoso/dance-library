import test from 'node:test';
import assert from 'node:assert/strict';
import type { DanceVideo, FilterOptions } from '../types';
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

test('a filter change replaces the filters and resets the page', () => {
  const state: LibraryState = { ...initialLibraryState, page: 4 };
  const next = libraryReducer(state, { type: 'SET_FILTERS', payload: { ...initialLibraryState.filters, move: 'Copa' } });
  assert.equal(next.page, 1);
  assert.equal(next.filters.move, 'Copa');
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
    payload: { request: 0, videos: [video('new')], total: 12, filterOptions: filterOptions('Salsa') },
  });
  assert.deepEqual(next.videos.map(v => v.id), ['new']);
  assert.equal(next.total, 12);
  assert.deepEqual(next.filterOptions.dances, [{ name: 'Salsa', count: 1 }]);
});

test('a response to an older request is dropped once a newer one is out', () => {
  let state = libraryReducer(initialLibraryState, { type: 'REQUEST', payload: 1 });
  state = libraryReducer(state, { type: 'REQUEST', payload: 2 });
  const stale = libraryReducer(state, {
    type: 'SET_VIDEOS',
    payload: { request: 1, videos: [video('stale')], total: 1, filterOptions: filterOptions('Salsa') },
  });
  assert.equal(stale, state);
  assert.equal(libraryReducer(state, { type: 'FINISH_LOADING', payload: 1 }).isLoading, true);

  const fresh = libraryReducer(state, {
    type: 'SET_VIDEOS',
    payload: { request: 2, videos: [video('fresh')], total: 1, filterOptions: filterOptions('Salsa') },
  });
  assert.deepEqual(fresh.videos.map(v => v.id), ['fresh']);
});
