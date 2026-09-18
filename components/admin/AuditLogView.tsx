import React from 'react';
import { useTranslation } from '../../i18n';
import { useAdmin } from '../../context/AdminContext';
import { renderAuditEvent } from '../../i18n/renderAuditEvent';

const AuditLogView: React.FC = () => {
  const { t, language } = useTranslation();
  const { auditLog: logs, isLoading } = useAdmin();

  return (
    <div className="bg-surface border border-hairline rounded-control p-6">
      <h1 className="text-display mb-6">{t('admin.nav.auditLog')}</h1>

      <div className="max-h-[70vh] overflow-y-auto pr-2">
        {isLoading ? (
          <div role="status">
            <span className="sr-only">{t('common.loading')}</span>
            {Array.from({ length: 3 }, (_, index) => (
              <div key={index} className="border-t border-hairline first:border-t-0 py-4">
                <div className="h-4 w-3/4 bg-skeleton rounded-control"></div>
                <div className="flex justify-between gap-4 mt-2">
                  <div className="h-3 w-32 bg-skeleton rounded-control"></div>
                  <div className="h-3 w-40 bg-skeleton rounded-control"></div>
                </div>
              </div>
            ))}
          </div>
        ) : logs.length > 0 ? (
          <div className="transition duration-entrance starting:opacity-0">
            {logs.map(log => (
              <div key={log.id} className="border-t border-hairline first:border-t-0 py-4">
                <p className="text-body text-ink">{renderAuditEvent(log, t)}</p>
                <div className="flex justify-between items-center gap-4 mt-1 text-micro text-ink-muted">
                  <span>{t('auditLog.byUser', { user: log.userName })}</span>
                  <span className="tabular-nums">{new Date(log.timestamp).toLocaleString(language)}</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-body text-ink-muted py-4">{t('auditLog.noEntries')}</p>
        )}
      </div>
    </div>
  );
};

export default AuditLogView;
