import { AuditLogEntry } from '../types';

type Translate = (key: string, options?: Record<string, string | number>) => string;

/** Mirrors VideoChange in server/src/services/videoDiff.ts. */
interface VideoChange {
    field: string;
    from: string;
    to: string;
}

export function renderAuditEvent(entry: AuditLogEntry, t: Translate): string {
    if (!entry.kind) return entry.action || '';

    const operands = entry.operands || {};
    const params: Record<string, string | number> = {};

    for (const [name, value] of Object.entries(operands)) {
        if (name === 'changes') continue;
        if (name === 'affectedUnit') params[name] = t(`auditLog.units.${value}`);
        else if (name === 'tagType') params[name] = t(`auditLog.tagTypes.${value}`);
        else if (name === 'categoryType') params[name] = t(`auditLog.categoryTypes.${value}`);
        else if (name === 'fromStatus') params[name] = t(`manageUsers.status.${value}`);
        else if (typeof value === 'boolean') params[name] = t(`auditLog.yesNo.${value}`);
        else if (Array.isArray(value)) params[name] = value.join(', ') || t('auditLog.none');
        else params[name] = value == null ? t('auditLog.none') : String(value);
    }

    const key = `auditLog.${entry.kind}`;
    const text = t(key, params);
    if (text === key) return `${entry.kind} ${JSON.stringify(operands)}`;

    const changes = (operands.changes || []) as VideoChange[];
    if (changes.length === 0) return text;

    const list = changes.map(change => t('auditLog.change', {
        field: t(`auditLog.fields.${change.field}`),
        from: change.from || t('auditLog.none'),
        to: change.to || t('auditLog.none')
    })).join('; ');

    return `${text} ${t('auditLog.changes_prefix')} ${list}`;
}
