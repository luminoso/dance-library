import React, { useEffect, useMemo, useState } from 'react';
import type { AuditLogEntry } from '../../types';
import { useTranslation } from '../../i18n';
import { useAppContext } from '../../context/AppContext';
import { apiBackendService as backendService } from '../../services/apiBackend';
import { AUDIT_GROUPS, auditGroup, renderAuditChanges, renderAuditEvent } from '../../i18n/renderAuditEvent';
import Button from '../common/Button';
import Pagination from '../common/Pagination';
import { CELL_CLASS, ROW_CLASS, SORT_BUTTON_CLASS, TH_CLASS } from '../common/table';

const PER_PAGE = 50;
const FIELD_CLASS = 'max-w-full bg-base border border-hairline rounded-control py-2 px-4 text-body';
const LABEL_CLASS = 'block text-micro text-ink-muted mb-1';
const HEAD_CLASS = `${TH_CLASS} sticky top-0 bg-surface`;
const EMPTY_FILTERS = { search: '', who: '', type: '', from: '', to: '' };

const dayStart = (day: string, offset = 0): number => {
  const date = new Date(`${day}T00:00`);
  date.setDate(date.getDate() + offset);
  return date.getTime();
};

const AuditLogView: React.FC = () => {
  const { t, language } = useTranslation();
  const { showToast } = useAppContext();
  const [entries, setEntries] = useState<AuditLogEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [oldestFirst, setOldestFirst] = useState(false);
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  useEffect(() => {
    backendService.getAuditLog()
      .then(log => {
        setEntries(log.data);
        setTotal(log.total);
      })
      .catch(error => {
        console.error('Failed to load the audit log:', error);
        setFailed(true);
        showToast(t('toasts.admin.loadFailed'), 'error');
      })
      .finally(() => setIsLoading(false));
  }, []);

  const rows = useMemo(() => entries.map(entry => ({
    entry,
    text: renderAuditEvent(entry, t),
    changes: renderAuditChanges(entry, t),
    group: auditGroup(entry),
    time: new Date(entry.timestamp).getTime(),
  })), [entries, t]);

  const people = useMemo(() => [...new Set<string>(entries.map(entry => entry.userName))].sort((a, b) => a.localeCompare(b)), [entries]);
  const groups = useMemo(() => [...Object.keys(AUDIT_GROUPS), 'other'].filter(group => rows.some(row => row.group === group)), [rows]);

  const filtered = useMemo(() => {
    const search = filters.search.trim().toLowerCase();
    const from = filters.from ? dayStart(filters.from) : -Infinity;
    const toExclusive = filters.to ? dayStart(filters.to, 1) : Infinity;
    return rows
      .filter(row =>
        (!search || row.text.toLowerCase().includes(search) || row.entry.userName.toLowerCase().includes(search)) &&
        (!filters.who || row.entry.userName === filters.who) &&
        (!filters.type || row.group === filters.type) &&
        row.time >= from && row.time < toExclusive)
      .sort((a, b) => (oldestFirst ? a.time - b.time : b.time - a.time));
  }, [rows, filters, oldestFirst]);

  const setFilter = (patch: Partial<typeof EMPTY_FILTERS>) => {
    setFilters(current => ({ ...current, ...patch }));
    setPage(1);
  };

  const toggleSort = () => {
    setOldestFirst(current => !current);
    setPage(1);
  };

  const toggleChanges = (id: string) => setExpanded(current => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });

  const hasFilter = Object.values(filters).some(Boolean);
  const pageRows = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  return (
    <div className="bg-surface border border-hairline rounded-control p-6">
      <h1 className="text-display mb-6">{t('admin.nav.auditLog')}</h1>

      <div className="flex flex-wrap items-end gap-4 mb-4">
        <input
          type="search"
          aria-label={t('auditLog.filters.search')}
          placeholder={t('auditLog.filters.search')}
          value={filters.search}
          onChange={e => setFilter({ search: e.target.value })}
          className={`${FIELD_CLASS} flex-1 min-w-48`}
        />
        <select aria-label={t('auditLog.columns.who')} value={filters.who} onChange={e => setFilter({ who: e.target.value })} className={FIELD_CLASS}>
          <option value="">{t('auditLog.filters.everyone')}</option>
          {people.map(name => <option key={name} value={name}>{name}</option>)}
        </select>
        <select aria-label={t('auditLog.columns.type')} value={filters.type} onChange={e => setFilter({ type: e.target.value })} className={FIELD_CLASS}>
          <option value="">{t('auditLog.filters.allTypes')}</option>
          {groups.map(group => <option key={group} value={group}>{t(`auditLog.groups.${group}`)}</option>)}
        </select>
        <div>
          <label htmlFor="audit-from" className={LABEL_CLASS}>{t('auditLog.filters.from')}</label>
          <input id="audit-from" type="date" value={filters.from} onChange={e => setFilter({ from: e.target.value })} className={`${FIELD_CLASS} scheme-dark`} />
        </div>
        <div>
          <label htmlFor="audit-to" className={LABEL_CLASS}>{t('auditLog.filters.to')}</label>
          <input id="audit-to" type="date" value={filters.to} onChange={e => setFilter({ to: e.target.value })} className={`${FIELD_CLASS} scheme-dark`} />
        </div>
        {hasFilter && (
          <Button variant="secondary" onClick={() => setFilter(EMPTY_FILTERS)}>{t('filter.reset')}</Button>
        )}
      </div>

      {isLoading ? (
        <p role="status" className="sr-only">{t('common.loading')}</p>
      ) : !failed && (
        <p aria-live="polite" className="text-small text-ink-muted tabular-nums mb-2">
          {filtered.length === 1 ? t('auditLog.countOne') : t('auditLog.count', { count: filtered.length })}
        </p>
      )}

      {isLoading || filtered.length > 0 ? (
        <div className="max-h-[70vh] overflow-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th scope="col" aria-sort={oldestFirst ? 'ascending' : 'descending'} className={HEAD_CLASS}>
                  <button type="button" onClick={toggleSort} className={SORT_BUTTON_CLASS}>
                    {t('auditLog.columns.when')}
                    <span aria-hidden="true">{oldestFirst ? '↑' : '↓'}</span>
                  </button>
                </th>
                <th scope="col" className={`${HEAD_CLASS} ${CELL_CLASS}`}>{t('auditLog.columns.who')}</th>
                <th scope="col" className={`${HEAD_CLASS} ${CELL_CLASS}`}>{t('auditLog.columns.type')}</th>
                <th scope="col" className={`${HEAD_CLASS} ${CELL_CLASS} min-w-48`}>{t('auditLog.columns.what')}</th>
              </tr>
            </thead>
            {isLoading ? (
              <tbody aria-hidden="true">
                {Array.from({ length: 5 }, (_, index) => (
                  <tr key={index} className="border-t border-hairline">
                    {['w-32', 'w-20', 'w-16', 'w-64'].map(width => (
                      <td key={width} className={CELL_CLASS}>
                        <div className={`h-4 ${width} max-w-full bg-skeleton rounded-control`}></div>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            ) : (
              <tbody className="transition duration-entrance starting:opacity-0">
                {pageRows.map(({ entry, text, changes, group }) => {
                  const isOpen = expanded.has(entry.id);
                  return (
                    <tr key={entry.id} className={`${ROW_CLASS} align-top`}>
                      <td className={`${CELL_CLASS} text-small text-ink-muted tabular-nums`}>
                        {new Date(entry.timestamp).toLocaleString(language)}
                      </td>
                      <td className={`${CELL_CLASS} text-small text-ink`}>{entry.userName}</td>
                      <td className={CELL_CLASS}>
                        <span className="bg-raised text-ink-muted rounded-full px-3 py-1 text-micro whitespace-nowrap">
                          {t(`auditLog.groups.${group}`)}
                        </span>
                      </td>
                      <td className={`${CELL_CLASS} text-small text-ink`}>
                        {isOpen ? (
                          <>
                            <p>{renderAuditEvent({ ...entry, operands: { ...entry.operands, changes: undefined } }, t)}</p>
                            <ul className="mt-1">
                              {changes.map((change, index) => <li key={index}>{change}</li>)}
                            </ul>
                          </>
                        ) : (
                          <p className={changes.length > 0 ? 'line-clamp-2' : undefined}>{text}</p>
                        )}
                        {changes.length > 0 && (
                          <button
                            type="button"
                            aria-expanded={isOpen}
                            onClick={() => toggleChanges(entry.id)}
                            className="mt-1 text-micro text-ink-muted hover:text-ink hover:underline"
                          >
                            {t(isOpen ? 'auditLog.hideChanges' : 'auditLog.showChanges')}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            )}
          </table>
        </div>
      ) : (
        <p className="text-body text-ink-muted py-4">
          {failed ? t('toasts.admin.loadFailed') : t(entries.length > 0 ? 'auditLog.noMatches' : 'auditLog.noEntries')}
        </p>
      )}

      {total > entries.length && (
        <p className="text-micro text-ink-muted tabular-nums mt-2">
          {t('auditLog.truncated', { shown: entries.length, total })}
        </p>
      )}

      <Pagination currentPage={page} totalItems={filtered.length} itemsPerPage={PER_PAGE} onPageChange={setPage} />
    </div>
  );
};

export default AuditLogView;
