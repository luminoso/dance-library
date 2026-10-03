import { AuditLogEntry } from '../types';

type Translate = (key: string, options?: Record<string, string | number>) => string;

export type AuditGroup = 'videos' | 'tags' | 'categories' | 'users' | 'sessions';

export const AUDIT_GROUPS: Record<AuditGroup, string[]> = {
    videos: ['uploadedVideo', 'updatedVideo', 'deletedVideo'],
    tags: ['addedTag', 'renamedTag', 'mergedTag', 'deletedTag'],
    categories: ['addedCategory', 'renamedCategory', 'mergedCategory', 'deletedCategory'],
    users: ['newUser', 'approvedUser', 'rejectedUser', 'promotedUser', 'demotedUser', 'updatedUserAccess', 'deletedRejectedUsers'],
    sessions: ['loggedOut'],
};

export function auditGroup(entry: AuditLogEntry): AuditGroup | 'other' {
    const groups = Object.keys(AUDIT_GROUPS) as AuditGroup[];
    return groups.find(group => entry.kind && AUDIT_GROUPS[group].includes(entry.kind)) ?? 'other';
}

export function renderAuditChanges(entry: AuditLogEntry, t: Translate): string[] {
    const changes = (entry.operands?.changes || []) as { field: string; from: string; to: string }[];
    return changes.map(change => t('auditLog.change', {
        field: t(`auditLog.fields.${change.field}`),
        from: change.from || t('auditLog.none'),
        to: change.to || t('auditLog.none')
    }));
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

    const changes = renderAuditChanges(entry, t);
    if (changes.length === 0) return text;

    return `${text} ${t('auditLog.changes_prefix')} ${changes.join('; ')}`;
}
