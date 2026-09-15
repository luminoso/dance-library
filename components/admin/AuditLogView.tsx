import React from 'react';
import { useTranslation } from '../../i18n';
import { useAppContext } from '../../context/AppContext';
import { renderAuditEvent } from '../../i18n/renderAuditEvent';

const AuditLogView: React.FC = () => {
  const { t, language } = useTranslation();
  const { state } = useAppContext();
  const { auditLog: logs } = state;

  return (
    <div className="max-w-4xl mx-auto p-4 md:p-8 bg-slate-800 rounded-lg shadow-2xl">
      <h2 className="text-3xl font-bold mb-6 text-blue-400">{t('admin.nav.auditLog')}</h2>

      <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-2">
        {logs.length > 0 ? (
          logs.map(log => (
            <div key={log.id} className="bg-slate-700/50 p-4 rounded-md">
              <p className="font-medium text-slate-200">{renderAuditEvent(log, t)}</p>
              <div className="flex justify-between items-center mt-1 text-xs text-slate-400">
                <span>{t('auditLog.byUser', { user: log.userName })}</span>
                <span>{new Date(log.timestamp).toLocaleString(language)}</span>
              </div>
            </div>
          ))
        ) : (
          <p className="text-center text-slate-500 py-10">{t('auditLog.noEntries')}</p>
        )}
      </div>
    </div>
  );
};

export default AuditLogView;
