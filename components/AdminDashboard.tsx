import React, { useMemo } from 'react';
import VideoUploadForm from './VideoUploadForm';
import ManageTags from './admin/ManageTags';
import ManageUsers from './admin/ManageUsers';
import AuditLogView from './admin/AuditLogView';
import ManageCategories from './admin/ManageCategories';
import UploadIcon from './icons/UploadIcon';
import SparklesIcon from './icons/SparklesIcon';
import FolderIcon from './icons/FolderIcon';
import LogIcon from './icons/LogIcon';
import UserCheckIcon from './icons/UserCheckIcon';
import { useTranslation } from '../i18n';
import { LIBRARY_VERSION } from '../services/constants';
import { useAppContext } from '../context/AppContext';
import { useRouteMatch } from '../hooks/useRouteMatch';
import { useNavigate } from '../hooks/useRouter';
import Link from './routing/Link';

type AdminView = 'upload' | 'manage-dances' | 'manage-moves' | 'manage-categories' | 'manage-users' | 'audit-log';

const AdminDashboard: React.FC = () => {
  const { t } = useTranslation();
  const { state } = useAppContext();
  const navigate = useNavigate();

  const match = useRouteMatch('/admin/:view');
  const activeView = (match?.params.view || 'upload') as AdminView;

  const pendingUsersCount = useMemo(() => state.users.filter(u => u.status === 'pending').length, [state.users]);
  
  const handleUploadComplete = () => {
    navigate('/');
  };

  const renderActiveView = () => {
    switch (activeView) {
      case 'upload':
        return <VideoUploadForm onUploadComplete={handleUploadComplete} />;
      case 'manage-dances':
        return <ManageTags tagType='dance' />;
      case 'manage-moves':
        return <ManageTags tagType='move' />;
      case 'manage-categories':
        return <ManageCategories />;
      case 'manage-users':
        return <ManageUsers />;
      case 'audit-log':
        return <AuditLogView />;
      default:
        return <VideoUploadForm onUploadComplete={handleUploadComplete} />;
    }
  }

  return (
    <>
      <div className="container mx-auto p-4 md:p-8 flex flex-col md:flex-row gap-8">
        <aside className="md:w-1/4 lg:w-1/5">
          <nav className="flex flex-col gap-2 bg-slate-800 p-4 rounded-lg">
            <NavItem
              to="/admin/upload"
              label={t('admin.nav.upload')}
              icon={<UploadIcon />}
              isActive={activeView === 'upload'}
            />
            <NavItem
              to="/admin/manage-dances"
              label={t('admin.nav.manageDances')}
              icon={<SparklesIcon className="h-6 w-6" />}
              isActive={activeView === 'manage-dances'}
            />
            <NavItem
              to="/admin/manage-moves"
              label={t('admin.nav.manageMoves')}
              icon={<SparklesIcon className="h-6 w-6" />}
              isActive={activeView === 'manage-moves'}
            />
            <NavItem
              to="/admin/manage-categories"
              label={t('admin.nav.manageCategories')}
              icon={<FolderIcon />}
              isActive={activeView === 'manage-categories'}
            />
            <NavItem
              to="/admin/manage-users"
              label={t('admin.nav.manageUsers')}
              icon={<UserCheckIcon />}
              isActive={activeView === 'manage-users'}
              badgeCount={pendingUsersCount}
            />
            <NavItem
              to="/admin/audit-log"
              label={t('admin.nav.auditLog')}
              icon={<LogIcon />}
              isActive={activeView === 'audit-log'}
            />
          </nav>
        </aside>

        <main className="flex-grow">
          {renderActiveView()}
        </main>
      </div>
      <footer className="text-center text-xs text-slate-500 py-4 container mx-auto mt-4">
        {t('admin.footer.version', { version: LIBRARY_VERSION })}
      </footer>
    </>
  );
};

const NavItem: React.FC<{ to: string, label: string, icon: React.ReactNode, isActive: boolean, badgeCount?: number }> = ({ to, label, icon, isActive, badgeCount = 0 }) => (
  <Link
    to={to}
    className={`w-full flex items-center gap-3 p-3 rounded-md text-left transition-colors relative ${
      isActive
        ? 'bg-indigo-600 text-white font-semibold'
        : 'text-slate-300 hover:bg-slate-700'
    }`}
  >
    {icon}
    <span className="flex-grow">{label}</span>
    {badgeCount > 0 && (
      <span className="bg-pink-500 text-white text-xs font-bold w-5 h-5 flex items-center justify-center rounded-full">
        {badgeCount}
      </span>
    )}
  </Link>
);

export default AdminDashboard;