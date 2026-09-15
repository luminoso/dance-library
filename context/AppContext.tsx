import React, { createContext, useReducer, useContext, useMemo, useCallback, useEffect } from 'react';
import type { DanceVideo, AuditLogEntry, User, Filters, Toast, PaginatedResponse, FilterOptions } from '../types';
import { INITIAL_FILTERS, VIDEOS_PER_PAGE, USERS_PER_PAGE, LOGS_PER_PAGE } from '../services/constants';
import { apiBackendService as backendService, ApiError } from '../services/apiBackend';
import { getDanceStyleInfo } from '../services/geminiService';
import { useTranslation } from '../i18n';
import { loginBackendService } from '../services/login_backend';

// 1. STATE SHAPE
export interface AppState {
  videos: DanceVideo[];
  users: User[];
  auditLog: AuditLogEntry[];
  videoPagination: { page: number; total: number };
  userPagination: { page: number; total: number };
  auditLogPagination: { page: number; total: number };
  filters: Filters;
  filterOptions: FilterOptions;
  user: User | null;
  isLoading: boolean;
  toasts: Toast[];
  geminiInfo: {
    isOpen: boolean;
    title: string;
    content: string;
    isLoading: boolean;
  };
  taxonomy: {
    danceTypes: { name: string; count: number }[];
    moves: { name: string; dance: string; count: number }[];
    classLevels: { name: string; count: number }[];
    events: { name: string; count: number }[];
  }
}

// 2. INITIAL STATE
const initialState: AppState = {
  videos: [],
  users: [],
  auditLog: [],
  videoPagination: { page: 1, total: 0 },
  userPagination: { page: 1, total: 0 },
  auditLogPagination: { page: 1, total: 0 },
  filters: INITIAL_FILTERS,
  filterOptions: { dances: [], moves: [], classLevels: [], events: [] },
  user: null,
  isLoading: true,
  toasts: [],
  geminiInfo: { isOpen: false, title: '', content: '', isLoading: false },
  taxonomy: { danceTypes: [], moves: [], classLevels: [], events: [] },
};

// 3. ACTIONS
export type AppAction =
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_FILTERED_DATA'; payload: { videos: DanceVideo[]; total: number; page: number; filterOptions: FilterOptions } }
  | { type: 'SET_USERS'; payload: User[] }
  | { type: 'SET_AUDITLOG'; payload: AuditLogEntry[] }
  | { type: 'SET_VIDEO_PAGE'; payload: number }
  | { type: 'SET_FILTERS'; payload: Filters }
  | { type: 'SET_USER'; payload: User | null }
  | { type: 'UPDATE_USER'; payload: User }
  | { type: 'ADD_AUDIT_LOGS'; payload: AuditLogEntry[] }
  | { type: 'ADD_TOAST'; payload: Toast }
  | { type: 'REMOVE_TOAST'; payload: string }
  | { type: 'SHOW_GEMINI_MODAL'; payload: { title: string } }
  | { type: 'SET_GEMINI_MODAL_CONTENT'; payload: { content: string } }
  | { type: 'CLOSE_GEMINI_MODAL' }
  | { type: 'SET_TAXONOMY_DATA'; payload: AppState['taxonomy'] };

// 4. REDUCER
const appReducer = (state: AppState, action: AppAction): AppState => {
  switch (action.type) {
    case 'SET_LOADING':
      return { ...state, isLoading: action.payload };
    case 'SET_FILTERED_DATA':
      return {
        ...state,
        videos: action.payload.videos,
        videoPagination: { page: action.payload.page, total: action.payload.total },
        filterOptions: action.payload.filterOptions
      };
    case 'SET_USERS':
      return { ...state, users: action.payload };
    case 'SET_AUDITLOG':
      return { ...state, auditLog: action.payload };
    case 'SET_VIDEO_PAGE':
      return { ...state, videoPagination: { ...state.videoPagination, page: action.payload } };
    case 'SET_FILTERS':
      return { ...state, filters: action.payload, videoPagination: { ...state.videoPagination, page: 1 } };
    case 'SET_USER':
      return { ...state, user: action.payload };
    case 'UPDATE_USER':
      return { ...state, users: state.users.map(u => u.id === action.payload.id ? action.payload : u) };
    case 'ADD_AUDIT_LOGS':
      return { ...state, auditLog: [...action.payload, ...state.auditLog] };
    case 'ADD_TOAST':
      return { ...state, toasts: [...state.toasts, action.payload] };
    case 'REMOVE_TOAST':
      return { ...state, toasts: state.toasts.filter(t => t.id !== action.payload) };
    case 'SHOW_GEMINI_MODAL':
      return { ...state, geminiInfo: { isOpen: true, title: action.payload.title, content: '', isLoading: true } };
    case 'SET_GEMINI_MODAL_CONTENT':
      return { ...state, geminiInfo: { ...state.geminiInfo, content: action.payload.content, isLoading: false } };
    case 'CLOSE_GEMINI_MODAL':
      return { ...state, geminiInfo: { ...initialState.geminiInfo } };
    case 'SET_TAXONOMY_DATA':
      return { ...state, taxonomy: action.payload };
    default:
      return state;
  }
};

// 5. CONTEXT & PROVIDER
interface AppContextType {
  state: AppState;
  dispatch: React.Dispatch<AppAction>;
  uniqueDanceTypes: string[];
  uniqueMoves: { name: string; dance: string; }[];
  uniqueClassLevels: string[];
  uniqueEvents: string[];
  // Async Actions
  fetchVideo: (id: string) => Promise<DanceVideo | null>;
  login: (provider: 'google' | 'facebook' | 'outlook') => Promise<void>;
  logout: () => Promise<void>;
  addVideo: (videoData: Omit<DanceVideo, 'id' | 'dateAdded' | 'numberOfMoves' | 'uploadedBy' | 'createdAt' | 'updatedAt'>) => Promise<{ success: boolean; error?: string }>;
  updateVideo: (updatedVideo: DanceVideo) => Promise<{ success: boolean; error?: string }>;
  deleteVideo: (videoId: string) => Promise<{ success: boolean; error?: string }>;
  approveUser: (user: User) => Promise<void>;
  rejectUser: (user: User) => Promise<void>;
  promoteUser: (user: User) => Promise<void>;
  demoteUser: (user: User) => Promise<void>;
  deleteAllRejectedUsers: () => Promise<void>;
  renameTag: (tagType: 'dance' | 'move', oldName: string, newName: string) => Promise<void>;
  mergeTags: (tagType: 'dance' | 'move', sourceName: string, targetName: string) => Promise<void>;
  deleteTag: (tagType: 'dance' | 'move', name: string) => Promise<void>;
  renameCategory: (categoryType: 'class' | 'event', oldName: string, newName: string) => Promise<void>;
  mergeCategory: (categoryType: 'class' | 'event', sourceName: string, targetName: string) => Promise<void>;
  deleteCategory: (categoryType: 'class' | 'event', name: string) => Promise<void>;
  updateUserAccess: (user: User, allowedClasses: string[], hasEventAccess: boolean) => Promise<void>;
  fetchAndShowDanceInfo: (danceName: string) => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(appReducer, initialState);
  const { t } = useTranslation();

  const showToast = useCallback((message: string, type: Toast['type'] = 'info', duration: number = 4000) => {
    const id = crypto.randomUUID();
    dispatch({ type: 'ADD_TOAST', payload: { id, message, type } });
    setTimeout(() => {
      dispatch({ type: 'REMOVE_TOAST', payload: id });
    }, duration);
  }, []);

  // Only an approved user is signed in; everyone else stays on the login screen with a toast.
  const rejectUnapproved = useCallback((status: string) => {
    dispatch({ type: 'SET_USER', payload: null });
    if (status === 'pending') showToast(t('toasts.login.pending'), 'info');
    else if (status === 'new_pending') showToast(t('toasts.login.newUser'), 'info');
    else showToast(t('toasts.login.rejected'), 'error');
  }, [showToast, t]);

  // Session restoration using Firebase Auth listener
  useEffect(() => {
    const unsubscribe = loginBackendService.onAuthStateChanged(async (firebaseUser) => {
      console.log('[AppContext] Auth state changed:', firebaseUser ? firebaseUser.email : 'No user');

      if (firebaseUser) {
        // User is logged in with Firebase, now sync with our backend
        try {
          const { user } = await backendService.checkSession();
          if (user && user.status === 'approved') {
            console.log('[AppContext] Session restored/synced for:', user.email);
            dispatch({ type: 'SET_USER', payload: user });
          } else if (user) {
            rejectUnapproved(user.status);
          } else {
            // Firebase user exists but backend user doesn't?
            // This might happen if registration failed or user was deleted.
            console.warn('[AppContext] Firebase user exists but backend session check failed.');
            dispatch({ type: 'SET_USER', payload: null });
          }
        } catch (error) {
          console.error('[AppContext] Failed to sync session:', error);
          dispatch({ type: 'SET_USER', payload: null });
        }
      } else {
        // No Firebase user
        dispatch({ type: 'SET_USER', payload: null });
      }

      // Session check complete (for this initial load or update)
      dispatch({ type: 'SET_LOADING', payload: false });
    });

    // Cleanup subscription on unmount
    return () => unsubscribe();
  }, [rejectUnapproved]);

  // Central data fetching effect
  useEffect(() => {
    // Every /api route below /api/auth now requires an approved user, so a signed-out
    // visitor has nothing to load and must not be shown a failure toast.
    if (!state.user) {
      dispatch({ type: 'SET_FILTERED_DATA', payload: { videos: [], total: 0, page: 1, filterOptions: initialState.filterOptions } });
      dispatch({ type: 'SET_TAXONOMY_DATA', payload: initialState.taxonomy });
      dispatch({ type: 'SET_USERS', payload: [] });
      dispatch({ type: 'SET_AUDITLOG', payload: [] });
      dispatch({ type: 'SET_LOADING', payload: false });
      return;
    }

    const loadData = async () => {
      // Don't set loading to true if it's not the initial load, to avoid flicker
      if (state.videos.length === 0) {
        dispatch({ type: 'SET_LOADING', payload: true });
      }

      try {
        console.log('[AppContext] Starting data load...');

        // Fetch all data concurrently with individual error tracking
        const filteredDataPromise = backendService.getFilteredData(state.filters, state.videoPagination.page, VIDEOS_PER_PAGE)
          .catch(error => {
            console.error('[AppContext] Failed to fetch filtered data:', error);
            throw new Error(`Failed to load videos: ${error.message}`);
          });

        const taxonomyPromise = backendService.getTaxonomyData()
          .catch(error => {
            console.error('[AppContext] Failed to fetch taxonomy data:', error);
            throw new Error(`Failed to load taxonomy: ${error.message}`);
          });

        let usersPromise: Promise<PaginatedResponse<User>> = Promise.resolve({ data: [], total: 0 });
        let auditLogPromise: Promise<PaginatedResponse<AuditLogEntry>> = Promise.resolve({ data: [], total: 0 });

        if (state.user) {
          usersPromise = backendService.getUsers({ status: 'all' }, 1, USERS_PER_PAGE * 10)
            .catch(error => {
              console.error('[AppContext] Failed to fetch users:', error);
              throw new Error(`Failed to load users: ${error.message}`);
            });
          auditLogPromise = backendService.getAuditLog(1, LOGS_PER_PAGE * 10)
            .catch(error => {
              console.error('[AppContext] Failed to fetch audit log:', error);
              throw new Error(`Failed to load audit log: ${error.message}`);
            });
        }

        const [filteredData, taxonomyData, usersResponse, logResponse] = await Promise.all([
          filteredDataPromise,
          taxonomyPromise,
          usersPromise,
          auditLogPromise,
        ]);

        console.log('[AppContext] 🔍 Data loaded:', {
          videosCount: filteredData.paginatedVideos.data.length,
          totalVideos: filteredData.paginatedVideos.total,
          filters: state.filters,
          page: state.videoPagination.page,
          firstVideo: filteredData.paginatedVideos.data[0] || 'none'
        });

        console.log('[AppContext] Data load successful');

        dispatch({
          type: 'SET_FILTERED_DATA', payload: {
            videos: filteredData.paginatedVideos.data,
            total: filteredData.paginatedVideos.total,
            page: state.videoPagination.page,
            filterOptions: filteredData.filterOptions
          }
        });
        dispatch({ type: 'SET_TAXONOMY_DATA', payload: taxonomyData });

        if (state.user) {
          dispatch({ type: 'SET_USERS', payload: usersResponse.data });
          dispatch({ type: 'SET_AUDITLOG', payload: logResponse.data });
        } else {
          // Clear admin data on logout
          dispatch({ type: 'SET_USERS', payload: [] });
          dispatch({ type: 'SET_AUDITLOG', payload: [] });
        }

      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        console.error("[AppContext] Failed to load application data:", {
          error: errorMessage,
          stack: error instanceof Error ? error.stack : undefined,
          user: state.user ? `Logged in as ${state.user.email}` : 'Not logged in',
          filters: state.filters,
          page: state.videoPagination.page
        });

        // In development mode, show more detailed error
        const isDev = import.meta.env?.DEV ?? false;
        const toastMessage = isDev
          ? `Error loading database: ${errorMessage}`
          : "Error loading database. Please refresh the page.";

        showToast(toastMessage, 'error', 10000);
      } finally {
        dispatch({ type: 'SET_LOADING', payload: false });
      }
    };

    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.user, state.filters, state.videoPagination.page]);


  const getFreshData = useCallback(async () => {
    try {
      const [filteredData, taxonomyData] = await Promise.all([
        backendService.getFilteredData(state.filters, 1, VIDEOS_PER_PAGE), // Reset to page 1
        backendService.getTaxonomyData(),
      ]);
      dispatch({
        type: 'SET_FILTERED_DATA', payload: {
          videos: filteredData.paginatedVideos.data,
          total: filteredData.paginatedVideos.total,
          page: 1,
          filterOptions: filteredData.filterOptions
        }
      });
      dispatch({ type: 'SET_TAXONOMY_DATA', payload: taxonomyData });
    } catch (error) {
      console.error("Failed to refresh core data:", error);
      showToast("Failed to refresh data. Please try again.", 'error');
    }
  }, [state.filters, showToast]);

  const fetchVideo = useCallback(async (id: string) => {
    try {
      return await backendService.getVideo(id);
    } catch (error) {
      console.error(`Failed to fetch video ${id}:`, error);
      showToast('Error fetching video details.', 'error');
      return null;
    }
  }, [showToast]);

  // ASYNC ACTIONS
  const login = useCallback(async (provider: 'google' | 'facebook' | 'outlook') => {
    let authUser = null;
    try {
      switch (provider) {
        case 'google':
          authUser = await loginBackendService.signInWithGoogle();
          break;
        case 'facebook':
          authUser = await loginBackendService.signInWithFacebook();
          break;

        case 'outlook':
          authUser = await loginBackendService.signInWithOutlook();
          break;
      }
    } catch (error) {
      console.error(`Sign in with ${provider} failed`, error);
      showToast('Login failed. Please try again.', 'error');
      return;
    }

    if (authUser && authUser.email && authUser.displayName) {
      const credentials = { name: authUser.displayName, email: authUser.email };
      const result = await backendService.login(credentials);

      if (result.user && result.status === 'approved') {
        dispatch({ type: 'SET_USER', payload: result.user });
        showToast(t('toasts.login.success', { name: result.user.name }), 'success');
      } else {
        if (result.newAuditLogEntry) dispatch({ type: 'ADD_AUDIT_LOGS', payload: [result.newAuditLogEntry] });
        rejectUnapproved(result.status);
      }
    } else {
      showToast('Login was cancelled or failed to retrieve user information.', 'error');
    }
  }, [showToast, t, rejectUnapproved]);

  const logout = useCallback(async () => {
    if (!state.user) return;
    await loginBackendService.logout();
    const { newAuditLogEntry } = await backendService.logout(state.user);
    if (newAuditLogEntry) dispatch({ type: 'ADD_AUDIT_LOGS', payload: [newAuditLogEntry] });
    dispatch({ type: 'SET_USER', payload: null });
  }, [state.user]);

  const addVideo = useCallback(async (videoData: Omit<DanceVideo, 'id' | 'dateAdded' | 'numberOfMoves' | 'uploadedBy' | 'createdAt' | 'updatedAt'>): Promise<{ success: boolean; error?: string }> => {
    if (!state.user) {
      return { success: false, error: 'You must be logged in to add videos' };
    }

    try {
      const { newAuditLogEntry } = await backendService.addVideo(videoData, state.user);
      dispatch({ type: 'ADD_AUDIT_LOGS', payload: [newAuditLogEntry] });
      showToast(t('toasts.video.added'), 'success');
      await getFreshData(); // Refresh the video list immediately
      return { success: true };
    } catch (error: any) {
      console.error("Failed to add video:", error);
      const errorMessage = error.message || 'Unknown error occurred';

      // Don't show toast here - let the form handle displaying the error
      return { success: false, error: errorMessage };
    }
  }, [state.user, showToast, t, getFreshData]);

  const updateVideo = useCallback(async (updatedVideo: DanceVideo): Promise<{ success: boolean; error?: string }> => {
    if (!state.user) {
      return { success: false, error: 'You must be logged in to update videos' };
    }

    try {
      const { newAuditLogEntry } = await backendService.updateVideo(updatedVideo, state.user);
      dispatch({ type: 'ADD_AUDIT_LOGS', payload: [newAuditLogEntry] });
      showToast(t('toasts.video.updated'), 'success');
      await getFreshData();
      return { success: true };
    } catch (error: any) {
      console.error("Failed to update video:", error);
      const errorMessage = error.message || 'Unknown error occurred';

      // Show toast in development mode or for permission errors
      const isDev = import.meta.env?.DEV ?? false;
      if (isDev || (error instanceof ApiError && error.status === 403)) {
        showToast(isDev ? errorMessage : t('toasts.auth.permissionDenied'), 'error');
      }

      await getFreshData(); // Refresh data to show original state
      return { success: false, error: errorMessage };
    }
  }, [state.user, showToast, t, getFreshData]);

  const deleteVideo = useCallback(async (videoId: string): Promise<{ success: boolean; error?: string }> => {
    if (!state.user) {
      return { success: false, error: 'You must be logged in to delete videos' };
    }

    try {
      const { newAuditLogEntry } = await backendService.deleteVideo(videoId, state.user);
      dispatch({ type: 'ADD_AUDIT_LOGS', payload: [newAuditLogEntry] });
      showToast(t('toasts.video.deleted'), 'success');
      await getFreshData();
      return { success: true };
    } catch (error: any) {
      console.error("Failed to delete video:", error);
      const errorMessage = error.message || 'Unknown error occurred';

      // Show toast in development mode or for permission errors
      const isDev = import.meta.env?.DEV ?? false;
      if (isDev || (error instanceof ApiError && error.status === 403)) {
        showToast(isDev ? errorMessage : t('toasts.auth.permissionDenied'), 'error');
      }

      return { success: false, error: errorMessage };
    }
  }, [state.user, showToast, t, getFreshData]);

  const updateUserStatus = useCallback(async (userToUpdate: User, newStatus: User['status']) => {
    if (!state.user) return;

    const originalUser = state.users.find(u => u.id === userToUpdate.id);
    if (!originalUser) return;

    try {
      const backendCall = newStatus === 'approved'
        ? backendService.approveUser(userToUpdate.id, state.user)
        : backendService.rejectUser(userToUpdate.id, state.user);

      const { updatedUser, newAuditLogEntry } = await backendCall;
      dispatch({ type: 'UPDATE_USER', payload: updatedUser });
      dispatch({ type: 'ADD_AUDIT_LOGS', payload: [newAuditLogEntry] });
      showToast(t('toasts.user.updated'), 'success');
    } catch (error: any) {
      console.error(`Failed to change user status:`, error);
      if (error instanceof ApiError && error.status === 403) {
        showToast(t('toasts.auth.permissionDenied'), 'error');
      } else {
        showToast(t('toasts.user.update_failed'), 'error');
      }
    }
  }, [state.user, state.users, showToast, t]);

  const approveUser = (user: User) => updateUserStatus(user, 'approved');
  const rejectUser = (user: User) => updateUserStatus(user, 'rejected');

  const promoteUser = useCallback(async (userToUpdate: User) => {
    if (!state.user) return;
    try {
      const { updatedUser, newAuditLogEntry } = await backendService.promoteUser(userToUpdate.id, state.user);
      dispatch({ type: 'UPDATE_USER', payload: updatedUser });
      dispatch({ type: 'ADD_AUDIT_LOGS', payload: [newAuditLogEntry] });
      showToast(t('toasts.user.role_updated'), 'success');
    } catch (error: any) {
      console.error('Failed to promote user:', error);
      if (error instanceof ApiError && error.status === 403) {
        showToast(t('toasts.auth.permissionDenied'), 'error');
      } else {
        showToast(t('toasts.user.role_update_failed'), 'error');
      }
    }
  }, [state.user, showToast, t]);

  const demoteUser = useCallback(async (userToUpdate: User) => {
    if (!state.user || state.user.id === userToUpdate.id) {
      showToast("You cannot demote yourself.", 'error');
      return;
    }

    try {
      const { updatedUser, newAuditLogEntry } = await backendService.demoteUser(userToUpdate.id, state.user);
      dispatch({ type: 'UPDATE_USER', payload: updatedUser });
      dispatch({ type: 'ADD_AUDIT_LOGS', payload: [newAuditLogEntry] });
      showToast(t('toasts.user.role_updated'), 'success');
    } catch (error: any) {
      console.error('Failed to demote user:', error);
      if (error instanceof ApiError && error.status === 403) {
        showToast(t('toasts.auth.permissionDenied'), 'error');
      } else {
        showToast(t('toasts.user.role_update_failed'), 'error');
      }
    }
  }, [state.user, showToast, t]);

  const updateUserAccess = useCallback(async (userToUpdate: User, allowedClasses: string[], hasEventAccess: boolean) => {
    if (!state.user) return;
    try {
      const { updatedUser, newAuditLogEntry } = await backendService.updateUserAccess(userToUpdate.id, allowedClasses, hasEventAccess, state.user);
      dispatch({ type: 'UPDATE_USER', payload: updatedUser });
      dispatch({ type: 'ADD_AUDIT_LOGS', payload: [newAuditLogEntry] });
      showToast(t('toasts.user.access_updated'), 'success');
    } catch (error: any) {
      console.error('Failed to update user access:', error);
      if (error instanceof ApiError && error.status === 403) {
        showToast(t('toasts.auth.permissionDenied'), 'error');
      } else {
        showToast(t('toasts.user.access_update_failed'), 'error');
      }
    }
  }, [state.user, showToast, t]);

  const deleteAllRejectedUsers = useCallback(async () => {
    if (!state.user) return;

    try {
      const { deletedCount, newAuditLogEntry } = await backendService.deleteAllRejectedUsers(state.user);

      if (deletedCount === 0) {
        showToast(t('toasts.user.noRejectedUsers'), 'info');
        return;
      }

      // Remove deleted users from state
      dispatch({ type: 'SET_USERS', payload: state.users.filter(u => u.status !== 'rejected') });

      if (newAuditLogEntry) {
        dispatch({ type: 'ADD_AUDIT_LOGS', payload: [newAuditLogEntry] });
      }

      showToast(t('toasts.user.rejectedDeleted', { count: deletedCount }), 'success');
    } catch (error: any) {
      console.error('Failed to delete rejected users:', error);
      if (error instanceof ApiError && error.status === 403) {
        showToast(t('toasts.auth.permissionDenied'), 'error');
      } else {
        showToast(t('toasts.user.delete_failed'), 'error');
      }
    }
  }, [state.user, state.users, showToast, t]);

  const handleGenericUpdate = useCallback(async (updateFn: () => Promise<{ newAuditLogEntry: AuditLogEntry }>, successToast: string, errorToast: string) => {
    if (!state.user) return;
    try {
      const { newAuditLogEntry } = await updateFn();
      dispatch({ type: 'ADD_AUDIT_LOGS', payload: [newAuditLogEntry] });
      showToast(successToast, 'success');
      await getFreshData();
    } catch (error: any) {
      console.error("Failed to update:", error);
      if (error instanceof ApiError && error.status === 403) {
        showToast(t('toasts.auth.permissionDenied'), 'error');
      } else {
        showToast(errorToast, 'error');
      }
    }
  }, [state.user, showToast, getFreshData, t]);

  const renameTag = (tagType: 'dance' | 'move', oldName: string, newName: string) =>
    handleGenericUpdate(() => backendService.renameTag(tagType, oldName, newName, state.user!), t('toasts.tags.updated'), t('toasts.tags.update_failed'));

  const mergeTags = (tagType: 'dance' | 'move', sourceName: string, targetName: string) =>
    handleGenericUpdate(() => backendService.mergeTags(tagType, sourceName, targetName, state.user!), t('toasts.tags.updated'), t('toasts.tags.update_failed'));

  const deleteTag = (tagType: 'dance' | 'move', name: string) =>
    handleGenericUpdate(() => backendService.deleteTag(tagType, name, state.user!), t('toasts.tags.updated'), t('toasts.tags.update_failed'));

  const renameCategory = (categoryType: 'class' | 'event', oldName: string, newName: string) =>
    handleGenericUpdate(() => backendService.renameCategory(categoryType, oldName, newName, state.user!), t('toasts.categories.updated'), t('toasts.categories.update_failed'));

  const mergeCategory = (categoryType: 'class' | 'event', sourceName: string, targetName: string) =>
    handleGenericUpdate(() => backendService.mergeCategory(categoryType, sourceName, targetName, state.user!), t('toasts.categories.updated'), t('toasts.categories.update_failed'));

  const deleteCategory = (categoryType: 'class' | 'event', name: string) =>
    handleGenericUpdate(() => backendService.deleteCategory(categoryType, name, state.user!), t('toasts.categories.updated'), t('toasts.categories.update_failed'));

  const fetchAndShowDanceInfo = useCallback(async (danceName: string) => {
    dispatch({ type: 'SHOW_GEMINI_MODAL', payload: { title: t('geminiModal.title', { danceName }) } });
    try {
      const info = await getDanceStyleInfo(danceName);
      dispatch({ type: 'SET_GEMINI_MODAL_CONTENT', payload: { content: info } });
    } catch (error) {
      console.error("Gemini fetch failed:", error);
      dispatch({ type: 'SET_GEMINI_MODAL_CONTENT', payload: { content: t('toasts.gemini.error') } });
    }
  }, [t]);

  const value = {
    state,
    dispatch,
    uniqueDanceTypes: useMemo(() => state.taxonomy.danceTypes.map(d => d.name), [state.taxonomy.danceTypes]),
    uniqueMoves: useMemo(() => state.taxonomy.moves, [state.taxonomy.moves]),
    uniqueClassLevels: useMemo(() => state.taxonomy.classLevels.map(c => c.name), [state.taxonomy.classLevels]),
    uniqueEvents: useMemo(() => state.taxonomy.events.map(e => e.name), [state.taxonomy.events]),
    fetchVideo,
    login,
    logout,
    addVideo,
    updateVideo,
    deleteVideo,
    approveUser,
    rejectUser,
    promoteUser,
    demoteUser,
    deleteAllRejectedUsers,
    renameTag,
    mergeTags,
    deleteTag,
    renameCategory,
    mergeCategory,
    deleteCategory,
    updateUserAccess,
    fetchAndShowDanceInfo
  };

  return (
    <AppContext.Provider value={value}>
      {children}
    </AppContext.Provider>
  );
};

// 6. CUSTOM HOOK
export const useAppContext = (): AppContextType => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useAppContext must be used within an AppProvider');
  }
  return context;
};
