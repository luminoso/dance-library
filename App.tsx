import React from 'react';
import VideoLibrary from './components/VideoLibrary';
import VideoPlayer from './components/VideoPlayer';
import LoginPage from './components/LoginPage';
import AdminDashboard from './components/AdminDashboard';
import PrivacyPolicy from './components/PrivacyPolicy';
import TermsOfService from './components/TermsOfService';
import Footer from './components/Footer';
import LogoutIcon from './components/icons/LogoutIcon';
import UserIcon from './components/icons/UserIcon';
import FilterBar from './components/FilterBar';
import UploadIcon from './components/icons/UploadIcon';
import { useTranslation } from './i18n';
import LanguageSwitcher from './components/LanguageSwitcher';
import { useAppContext } from './context/AppContext';
import { LibraryProvider } from './context/LibraryContext';
import { AdminProvider } from './context/AdminContext';
import ToastContainer from './components/common/ToastContainer';
import GeminiInfoModal from './components/common/GeminiInfoModal';
import { useRouteMatch } from './hooks/useRouteMatch';
import Link from './components/routing/Link';
import { useNavigate, useRouter } from './hooks/useRouter';

// server/src/routes/pages.ts declares the same key and writes it before bouncing to / (ADR-0001).
const PENDING_VIDEO_PATH_KEY = 'pendingVideoPath';

const LibraryPage = () => (
  <>
    <FilterBar />
    <VideoLibrary />
  </>
);

const App: React.FC = () => {
  const { t } = useTranslation();
  const { user, logout, geminiInfo } = useAppContext();
  const { path } = useRouter();
  const navigate = useNavigate();

  React.useEffect(() => {
    const pendingPath = sessionStorage.getItem(PENDING_VIDEO_PATH_KEY);
    if (pendingPath) {
      sessionStorage.removeItem(PENDING_VIDEO_PATH_KEY);
      navigate(pendingPath);
    }
  }, [navigate]);

  const videoMatch = useRouteMatch('/video/:videoId');
  const isAdminRoute = path === '/admin' || path.startsWith('/admin/');
  const privacyMatch = useRouteMatch('/privacy');
  const termsMatch = useRouteMatch('/terms');

  const handleShowUploadForm = () => {
    if (user?.role !== 'admin') return;
    navigate('/admin/upload');
  };

  const renderPage = () => {
    if (videoMatch) {
      return <VideoPlayer videoId={videoMatch.params.videoId} />;
    }
    if (isAdminRoute && user?.role === 'admin') {
      return <AdminProvider><AdminDashboard /></AdminProvider>;
    }
    return <LibraryPage />;
  };

  // Privacy policy and terms are accessible without login
  if (privacyMatch) {
    return (
      <>
        <ToastContainer />
        <PrivacyPolicy />
        <Footer />
      </>
    );
  }

  if (termsMatch) {
    return (
      <>
        <ToastContainer />
        <TermsOfService />
        <Footer />
      </>
    );
  }

  if (!user) {
    return (
      <>
        <ToastContainer />
        <div className="min-h-screen flex flex-col">
          <div className="flex-1 flex items-center justify-center">
            <LoginPage />
          </div>
          <Footer />
        </div>
      </>
    );
  }

  const isLibraryView = !isAdminRoute;

  return (
    <LibraryProvider>
      <ToastContainer />
      {geminiInfo.isOpen && <GeminiInfoModal />}
      <main className="min-h-screen bg-slate-900 text-slate-100 font-sans">
        <div className="w-full h-1 bg-gradient-to-r from-blue-500 via-cyan-500 to-teal-500"></div>

        <header className="bg-slate-800 p-4 shadow-md border-b border-slate-700">
          <div className="container mx-auto flex justify-between items-center gap-4">
            <h1 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight whitespace-nowrap">
              <Link to="/" className="hover:text-blue-400 transition-colors">{t('app.title')}</Link>
            </h1>

            <div className="flex items-center gap-2 md:gap-4">
              {user.role === 'admin' && (
                <button
                  onClick={handleShowUploadForm}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 shadow-sm transition-colors text-sm font-semibold"
                >
                  <UploadIcon />
                  <span className="hidden sm:inline">{t('app.uploadVideo')}</span>
                </button>
              )}

              <div className="hidden md:flex items-center gap-4">
                <div className="flex items-center gap-2 text-blue-400">
                  <UserIcon />
                  <div className="flex flex-col">
                    <span className="font-semibold">{user.name}</span>
                    <span className="text-xs text-slate-400">{user.email}</span>
                  </div>
                </div>
                {user.role === 'admin' && (
                  <div className="flex items-center bg-slate-700 rounded-full p-1">
                    <Link to="/" className={`px-4 py-2 text-sm rounded-full transition-colors ${isLibraryView ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-600'}`}>{t('app.public')}</Link>
                    <Link to="/admin" className={`px-4 py-2 text-sm rounded-full transition-colors ${!isLibraryView ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-600'}`}>{t('app.admin')}</Link>
                  </div>
                )}
              </div>
              <LanguageSwitcher />
              <button onClick={logout} className="p-2 text-slate-400 hover:text-white hover:bg-slate-700 rounded-full transition-colors" title={t('app.logout')}>
                <LogoutIcon />
              </button>
            </div>
          </div>
          {user.role === 'admin' && (
            <div className="md:hidden flex items-center bg-slate-700 rounded-full p-1 mt-4">
              <Link to="/" className={`w-1/2 text-center px-4 py-2 text-sm rounded-full transition-colors ${isLibraryView ? 'bg-blue-600 text-white' : 'text-slate-300'}`}>{t('app.publicView')}</Link>
              <Link to="/admin" className={`w-1/2 text-center px-4 py-2 text-sm rounded-full transition-colors ${!isLibraryView ? 'bg-blue-600 text-white' : 'text-slate-300'}`}>{t('app.adminDashboard')}</Link>
            </div>
          )}
        </header>

        {renderPage()}
        <Footer />
      </main>
    </LibraryProvider>
  );
};

export default App;
