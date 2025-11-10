export const UPLOAD_SUCCESS_COUNTDOWN_SECONDS = 5;
export const DEFAULT_LANGUAGE = 'en-US';
export const LIBRARY_VERSION = '1.0.0';

// App-wide constants
export const ADD_NEW_TAG_VALUE = '__ADD_NEW__';
export const MOCK_API_DELAY_MS = 200;

// Pagination constants
export const VIDEOS_PER_PAGE = 8;
export const USERS_PER_PAGE = 10;
export const LOGS_PER_PAGE = 15;

// Session constants
export const SESSION_DURATION_DAYS = 30;
export const SESSION_COOKIE_NAME = 'connect.sid';
export const SESSION_SECRET_DEFAULT = 'dance-gallery-secret-key-change-in-production';

// Component-specific constants
export const DEFAULT_PLAYBACK_RATES = [0.25, 0.75, 1, 1.25];
export const INITIAL_FILTERS = {
  generalSearch: '',
  danceType: '',
  move: '',
  dateRange: '',
  customDate: '',
  context: '',
  sortBy: 'dateAdded_desc',
};
