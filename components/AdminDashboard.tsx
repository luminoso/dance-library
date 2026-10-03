import React, { useEffect, useMemo, useRef } from 'react';
import VideoUploadForm from './VideoUploadForm';
import ManageTags from './admin/ManageTags';
import ManageUsers from './admin/ManageUsers';
import AuditLogView from './admin/AuditLogView';
import ManageCategories from './admin/ManageCategories';
import PlusIcon from './icons/PlusIcon';
import DanceIcon from './icons/DanceIcon';
import MoveIcon from './icons/MoveIcon';
import FolderIcon from './icons/FolderIcon';
import LogIcon from './icons/LogIcon';
import UserCheckIcon from './icons/UserCheckIcon';
import { useTranslation } from '../i18n';
import { useAdmin } from '../context/AdminContext';
import { useRouteMatch } from '../hooks/useRouteMatch';
import Link from './routing/Link';

type AdminView = 'upload' | 'manage-dances' | 'manage-moves' | 'manage-categories' | 'manage-users' | 'audit-log';

const AdminDashboard: React.FC = () => {
  const { t } = useTranslation();
  const { users } = useAdmin();

  const match = useRouteMatch('/admin/:view');
  const activeView = (match?.params.view || 'upload') as AdminView;

  const pendingUsersCount = useMemo(() => users.filter(u => u.status === 'pending').length, [users]);

  // Below md the nav is a scrolling tab row, so a view opened from a link may start out of sight.
  // The webfont and the pending count both widen the tabs, so it scrolls again once they arrive.
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => {
    document.fonts.ready.then(() =>
      navRef.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
  }, [activeView, pendingUsersCount]);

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
        return <VideoUploadForm />;
    }
  }

  return (
    <div className="wide py-8">
      <div className="flex flex-col md:flex-row gap-8">
        <aside className="md:w-64 shrink-0">
          <nav
            ref={navRef}
            className="flex gap-2 overflow-x-auto shadow-[inset_0_-1px_0_var(--color-hairline)] md:flex-col md:gap-1 md:overflow-visible md:bg-surface md:border md:border-hairline md:rounded-control md:p-2 md:shadow-none"
          >
            <NavItem
              to="/admin/upload"
              label={t('admin.nav.upload')}
              icon={<PlusIcon className="h-6 w-6" />}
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
    aria-current={isActive ? 'page' : undefined}
    className={`flex shrink-0 items-center gap-2 min-h-11 px-4 py-2 border-b-2 text-small font-semibold whitespace-nowrap text-left transition md:w-full md:gap-4 md:min-h-0 md:py-3 md:border-b-0 md:border-l-2 md:whitespace-normal ${isActive
      ? 'border-signal text-signal'
      : 'border-transparent text-ink-muted hover:text-ink md:font-normal md:hover:bg-raised'
      }`}
  >
    <span className="hidden md:contents">{icon}</span>
    <span className="md:grow">{label}</span>
    {badgeCount > 0 && (
      <span className="text-micro font-semibold tabular-nums w-5 h-5 flex items-center justify-center rounded-full bg-raised text-ink">
        {badgeCount}
      </span>
    )}
  </Link>
);

export default AdminDashboard;
