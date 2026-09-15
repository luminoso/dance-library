import assert from 'node:assert/strict';
import test from 'node:test';
import { renderAuditEvent } from '../i18n/renderAuditEvent';
import type { AuditLogEntry } from '../types';

const known = new Set(['auditLog.deletedTag', 'auditLog.renamedCategory', 'auditLog.updatedVideo', 'auditLog.updatedUserAccess', 'auditLog.approvedUser']);

/** Stands in for i18n useTranslation: a known key renders with its operands, a missing one returns the key. */
const t = (key: string, options?: Record<string, string | number>): string =>
    known.has(key) ? `${key}(${JSON.stringify(options ?? {})})` : key;

const entry = (overrides: Partial<AuditLogEntry>): AuditLogEntry => ({
    id: 'a1',
    timestamp: '2026-03-04T10:15:00.000Z',
    userName: 'Ana',
    ...overrides
});

test('a legacy row renders its English action unchanged', () => {
    assert.equal(renderAuditEvent(entry({ action: 'Uploaded video for dance: Salsa.' }), t), 'Uploaded video for dance: Salsa.');
});

test('a known kind translates its tag type and unit operands', () => {
    const rendered = renderAuditEvent(entry({
        kind: 'deletedTag',
        operands: { tagType: 'move', tagName: 'Copa', affectedCount: 3, affectedUnit: 'moves' }
    }), t);
    assert.equal(rendered, 'auditLog.deletedTag({"tagType":"auditLog.tagTypes.move","tagName":"Copa","affectedCount":"3","affectedUnit":"auditLog.units.moves"})');
});

test('a known kind translates its category type operand', () => {
    const rendered = renderAuditEvent(entry({
        kind: 'renamedCategory',
        operands: { categoryType: 'class', oldName: 'Beginner', newName: 'Basics', affectedCount: 2, affectedUnit: 'videos' }
    }), t);
    assert.match(rendered, /"categoryType":"auditLog.categoryTypes.class"/);
});

test('a known kind translates its status operand', () => {
    const rendered = renderAuditEvent(entry({
        kind: 'approvedUser',
        operands: { userName: 'Rui', email: 'rui@example.com', fromStatus: 'pending' }
    }), t);
    assert.equal(rendered, 'auditLog.approvedUser({"userName":"Rui","email":"rui@example.com","fromStatus":"manageUsers.status.pending"})');
});

test('an array operand is joined and a boolean operand is translated', () => {
    const rendered = renderAuditEvent(entry({
        kind: 'updatedUserAccess',
        operands: { userName: 'Rui', allowedClasses: ['Beginner', 'Advanced'], hasEventAccess: true }
    }), t);
    assert.equal(rendered, 'auditLog.updatedUserAccess({"userName":"Rui","allowedClasses":"Beginner, Advanced","hasEventAccess":"auditLog.yesNo.true"})');
});

test('an empty array operand falls back to the none key', () => {
    const rendered = renderAuditEvent(entry({
        kind: 'updatedUserAccess',
        operands: { userName: 'Rui', allowedClasses: [], hasEventAccess: false }
    }), t);
    assert.match(rendered, /"allowedClasses":"auditLog.none"/);
});

test('updatedVideo appends the changes prefix and every change', () => {
    const rendered = renderAuditEvent(entry({
        kind: 'updatedVideo',
        operands: {
            danceName: 'Salsa',
            changes: [
                { field: 'danceName', from: 'Salsa', to: 'Bachata' },
                { field: 'classLevel', from: '', to: 'Beginner' }
            ]
        }
    }), t);
    assert.equal(rendered, [
        'auditLog.updatedVideo({"danceName":"Salsa"})',
        'auditLog.changes_prefix',
        'auditLog.change; auditLog.change'
    ].join(' '));
});

test('updatedVideo without changes renders only the sentence', () => {
    const rendered = renderAuditEvent(entry({ kind: 'updatedVideo', operands: { danceName: 'Salsa', changes: [] } }), t);
    assert.equal(rendered, 'auditLog.updatedVideo({"danceName":"Salsa"})');
});

test('an unknown kind renders the kind and its operands', () => {
    const rendered = renderAuditEvent(entry({ kind: 'invented', operands: { a: 1 } }), t);
    assert.equal(rendered, 'invented {"a":1}');
});
