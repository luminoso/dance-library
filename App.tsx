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
import PageHeader from './components/common/PageHeader';
import Button from './components/common/Button';
import GeminiInfoModal from './components/common/GeminiInfoModal';
import { useRouteMatch } from './hooks/useRouteMatch';
import Link from './components/routing/Link';
import { useNavigate, useRouter } from './hooks/useRouter';

// server/src/routes/pages.ts declares the same key and writes it before bouncing to / (ADR-0001).
const PENDING_VIDEO_PATH_KEY = 'pendingVideoPath';

const navPill = (isActive: boolean) =>
  `px-4 py-2 -mb-px border-b-2 text-small font-semibold transition ${isActive ? 'border-signal text-signal' : 'border-transparent text-ink-muted hover:text-ink'}`;

const LibraryPage = () => {
  const { t } = useTranslation();
  return (
    <>
      <h1 className="sr-only">{t('library.heading')}</h1>
      <FilterBar />
      <VideoLibrary />
    </>
  );
};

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
      <main className="min-h-screen">
        <PageHeader>
          <div className="flex items-center gap-2 md:gap-4">
            {user.role === 'admin' && (
              <Button
                variant="secondary"
                size="sm"
                icon={<UploadIcon />}
                onClick={handleShowUploadForm}
                title={t('app.uploadVideo')}
                aria-label={t('app.uploadVideo')}
              >
                <span className="hidden sm:inline">{t('app.uploadVideo')}</span>
              </Button>
            )}

            <div className="hidden md:flex items-center gap-4">
              <div className="flex items-center gap-2 text-ink-muted">
                <UserIcon />
                <div className="flex flex-col">
                  <span className="text-ink font-semibold">{user.name}</span>
                  <span className="text-micro">{user.email}</span>
                </div>
              </div>
              {user.role === 'admin' && (
                <div className="flex items-center gap-2 border-b border-hairline">
                  <Link to="/" className={navPill(isLibraryView)}>{t('app.public')}</Link>
                  <Link to="/admin" className={navPill(!isLibraryView)}>{t('app.admin')}</Link>
                </div>
              )}
              <LanguageSwitcher />
              <button onClick={logout} className="p-2 text-ink-muted hover:text-ink hover:bg-raised rounded-control transition" title={t('app.logout')} aria-label={t('app.logout')}>
                <LogoutIcon />
              </button>
            </div>
          </div>
        </PageHeader>

        <div className="md:hidden bg-surface border-b border-hairline">
          <div className="wide py-4 flex flex-col gap-4">
            {user.role === 'admin' && (
              <div className="flex items-center border-b border-hairline">
                <Link to="/" className={`w-1/2 text-center ${navPill(isLibraryView)}`}>{t('app.publicView')}</Link>
                <Link to="/admin" className={`w-1/2 text-center ${navPill(!isLibraryView)}`}>{t('app.adminDashboard')}</Link>
              </div>
            )}
            <div className="flex items-center justify-end gap-2">
              <LanguageSwitcher />
              <button onClick={logout} className="p-2 text-ink-muted hover:text-ink hover:bg-raised rounded-control transition" title={t('app.logout')} aria-label={t('app.logout')}>
                <LogoutIcon />
              </button>
            </div>
          </div>
        </div>

        {renderPage()}
        <Footer />
      </main>
    </LibraryProvider>
  );
};

export default App;
