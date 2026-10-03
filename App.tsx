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
import PlusIcon from './components/icons/PlusIcon';
import { useTranslation } from './i18n';
import LanguageSwitcher from './components/LanguageSwitcher';
import { useAppContext } from './context/AppContext';
import { LibraryProvider } from './context/LibraryContext';
import { AdminProvider, useAdmin } from './context/AdminContext';
import ToastContainer from './components/common/ToastContainer';
import PageHeader from './components/common/PageHeader';
import Button from './components/common/Button';
import DropdownMenu from './components/common/DropdownMenu';
import GeminiInfoModal from './components/common/GeminiInfoModal';
import { useRouteMatch } from './hooks/useRouteMatch';
import Link from './components/routing/Link';
import { useNavigate, useRouter } from './hooks/useRouter';

// server/src/routes/pages.ts declares the same key and writes it before bouncing to / (ADR-0001).
const PENDING_VIDEO_PATH_KEY = 'pendingVideoPath';

const navPill = (isActive: boolean) =>
  `inline-flex items-center justify-center gap-2 px-4 py-2 -mb-px border-b-2 text-small font-semibold transition ${isActive ? 'border-signal text-signal' : 'border-transparent text-ink-muted hover:text-ink'}`;

// Neutral like the sidebar's count, so the header keeps amber for the current tab.
const PendingUsersCount: React.FC = () => {
  const { t } = useTranslation();
  const { users } = useAdmin();
  const count = users.filter(u => u.status === 'pending').length;
  return count > 0 ? (
    <span className="relative text-micro font-semibold tabular-nums w-5 h-5 flex items-center justify-center rounded-full bg-raised text-ink">
      {count}<span className="sr-only"> {t('admin.waitingForApproval')}</span>
    </span>
  ) : null;
};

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
      return <AdminDashboard />;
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
  const isAdmin = user.role === 'admin';

  const page = (
    <main className="min-h-screen">
      <PageHeader>
        <div className="flex items-center gap-2 md:gap-4">
          {isAdmin && (
            <Button
              variant="secondary"
              size="sm"
              className="min-h-11 md:min-h-0"
              icon={<PlusIcon />}
              onClick={handleShowUploadForm}
              title={t('app.uploadVideo')}
              aria-label={t('app.uploadVideo')}
            >
              <span className="hidden sm:inline">{t('app.uploadVideo')}</span>
            </Button>
          )}

          <DropdownMenu
            className="md:hidden"
            label={t('app.accountMenu')}
            icon={<UserIcon />}
            items={[{ label: t('app.logout'), icon: <LogoutIcon />, onClick: logout }]}
          >
            <div className="flex flex-col gap-2 px-3 pt-2 pb-3 mb-1 border-b border-hairline whitespace-nowrap">
              <p className="text-small font-semibold text-ink">{user.name}</p>
              <p className="text-micro text-ink-muted">{user.email}</p>
              <LanguageSwitcher />
            </div>
          </DropdownMenu>

          <div className="hidden md:flex items-center gap-4">
            <div className="flex items-center gap-2 text-ink-muted" title={user.email}>
              <UserIcon />
              <span className="text-ink font-semibold">{user.name}</span>
            </div>
            {isAdmin && (
              <div className="flex items-center gap-2 border-b border-hairline">
                <Link to="/" className={navPill(isLibraryView)}>{t('app.public')}</Link>
                <Link to="/admin" className={navPill(!isLibraryView)}>{t('app.admin')}<PendingUsersCount /></Link>
              </div>
            )}
            <LanguageSwitcher />
            <button onClick={logout} className="p-2 text-ink-muted hover:text-ink hover:bg-raised rounded-control transition" title={t('app.logout')} aria-label={t('app.logout')}>
              <LogoutIcon />
            </button>
          </div>
        </div>
      </PageHeader>

      {isAdmin && (
        <nav aria-label={t('app.title')} className="md:hidden bg-surface border-b border-hairline">
          <div className="wide flex">
            <Link to="/" className={`w-1/2 min-h-11 ${navPill(isLibraryView)}`}>{t('app.publicView')}</Link>
            <Link to="/admin" className={`w-1/2 min-h-11 ${navPill(!isLibraryView)}`}>{t('app.adminDashboard')}<PendingUsersCount /></Link>
          </div>
        </nav>
      )}

      {renderPage()}
      <Footer />
    </main>
  );

  // The admin tree loads the users once per session, which the header's pending count needs too.
  return (
    <LibraryProvider>
      <ToastContainer />
      {geminiInfo.isOpen && <GeminiInfoModal />}
      {isAdmin ? <AdminProvider>{page}</AdminProvider> : page}
    </LibraryProvider>
  );
};

export default App;
