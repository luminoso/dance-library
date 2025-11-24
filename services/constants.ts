export const UPLOAD_SUCCESS_COUNTDOWN_SECONDS = 5;
export const DEFAULT_LANGUAGE = 'pt-PT';
export const LIBRARY_VERSION = '1.0.0';

// App-wide constants
export const ADD_NEW_TAG_VALUE = '__ADD_NEW__';
export const MOCK_API_DELAY_MS = 200;

// Pagination constants
export const VIDEOS_PER_PAGE = 8;
export const USERS_PER_PAGE = 10;
export const LOGS_PER_PAGE = 15;

// API Configuration
export const DEFAULT_API_PORT = 3001;
// Use production backend URL when in production, localhost in development
// TODO: Update this URL after deploying to Cloud Run
// Format: https://SERVICE-NAME-PROJECT-ID.REGION.run.app/api
export const API_BASE_URL = import.meta.env.PROD
  ? 'https://dance-gallery-backend-XXXXX-uc.a.run.app/api'
  : 'http://localhost:3001/api';
export const DEFAULT_API_BASE_URL = 'http://localhost:3001/api';

// Gemini AI Configuration
export const GEMINI_MODEL_NAME = 'gemini-2.5-flash';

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
