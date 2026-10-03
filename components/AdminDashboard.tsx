import React, { useMemo } from 'react';
import VideoUploadForm from './VideoUploadForm';
import ManageTags from './admin/ManageTags';
import ManageUsers from './admin/ManageUsers';
import AuditLogView from './admin/AuditLogView';
import ManageCategories from './admin/ManageCategories';
import UploadIcon from './icons/UploadIcon';
import DanceIcon from './icons/DanceIcon';
import MoveIcon from './icons/MoveIcon';
import FolderIcon from './icons/FolderIcon';
import LogIcon from './icons/LogIcon';
import UserCheckIcon from './icons/UserCheckIcon';
import { useTranslation } from '../i18n';
import { useAdmin } from '../context/AdminContext';
import { useRouteMatch } from '../hooks/useRouteMatch';
import { useNavigate } from '../hooks/useRouter';
import Link from './routing/Link';

type AdminView = 'upload' | 'manage-dances' | 'manage-moves' | 'manage-categories' | 'manage-users' | 'audit-log';

const AdminDashboard: React.FC = () => {
  const { t } = useTranslation();
  const { users } = useAdmin();
  const navigate = useNavigate();

  const match = useRouteMatch('/admin/:view');
  const activeView = (match?.params.view || 'upload') as AdminView;

  const pendingUsersCount = useMemo(() => users.filter(u => u.status === 'pending').length, [users]);

  const handleUploadComplete = () => {
    navigate('/');
  };

  const renderActiveView = () => {
    switch (activeView) {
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
    <div className="wide py-8">
      <div className="flex flex-col md:flex-row gap-8">
        <aside className="md:w-64 shrink-0">
          <nav className="flex flex-col gap-1 bg-surface border border-hairline rounded-control p-2">
            <NavItem
              to="/admin/upload"
              label={t('admin.nav.upload')}
              icon={<UploadIcon />}
              isActive={activeView === 'upload'}
            />
            <NavItem
              to="/admin/manage-dances"
              label={t('admin.nav.manageDances')}
              icon={<DanceIcon />}
              isActive={activeView === 'manage-dances'}
            />
            <NavItem
              to="/admin/manage-moves"
              label={t('admin.nav.manageMoves')}
              icon={<MoveIcon />}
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

        <main className={`grow min-w-0 ${activeView === 'manage-users' || activeView === 'audit-log' ? '' : 'max-w-reading'}`}>
          {renderActiveView()}
        </main>
      </div>
      <p className="text-micro text-ink-muted tabular-nums mt-8">
        {t('admin.footer.version', { version: __APP_VERSION__ })}
      </p>
    </div>
  );
};

const NavItem: React.FC<{ to: string, label: string, icon: React.ReactNode, isActive: boolean, badgeCount?: number }> = ({ to, label, icon, isActive, badgeCount = 0 }) => (
  <Link
    to={to}
    className={`w-full flex items-center gap-4 px-4 py-3 border-l-2 text-small text-left transition ${isActive
      ? 'border-signal text-signal font-semibold'
      : 'border-transparent text-ink-muted hover:bg-raised hover:text-ink'
      }`}
  >
    {icon}
    <span className="grow">{label}</span>
    {badgeCount > 0 && (
      <span className="text-micro font-semibold tabular-nums w-5 h-5 flex items-center justify-center rounded-full bg-raised text-ink">
        {badgeCount}
      </span>
    )}
  </Link>
);

export default AdminDashboard;
