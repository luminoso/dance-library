import assert from 'node:assert/strict';
import test from 'node:test';
import { auditGroup, renderAuditChanges, renderAuditEvent } from '../i18n/renderAuditEvent';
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

const operandRows: [string, string, Record<string, unknown>, string][] = [
    [
        'a tag type and a unit',
        'deletedTag',
        { tagType: 'move', tagName: 'Copa', affectedCount: 3, affectedUnit: 'moves' },
        '{"tagType":"auditLog.tagTypes.move","tagName":"Copa","affectedCount":"3","affectedUnit":"auditLog.units.moves"}'
    ],
    [
        'a category type',
        'renamedCategory',
        { categoryType: 'class', oldName: 'Beginner', newName: 'Basics', affectedCount: 2, affectedUnit: 'videos' },
        '{"categoryType":"auditLog.categoryTypes.class","oldName":"Beginner","newName":"Basics","affectedCount":"2","affectedUnit":"auditLog.units.videos"}'
    ],
    [
        'a status',
        'approvedUser',
        { userName: 'Rui', email: 'rui@example.com', fromStatus: 'pending' },
        '{"userName":"Rui","email":"rui@example.com","fromStatus":"manageUsers.status.pending"}'
    ],
    [
        'an array and a boolean',
        'updatedUserAccess',
        { userName: 'Rui', allowedClasses: ['Beginner', 'Advanced'], hasEventAccess: true },
        '{"userName":"Rui","allowedClasses":"Beginner, Advanced","hasEventAccess":"auditLog.yesNo.true"}'
    ],
    [
        'an empty array',
        'updatedUserAccess',
        { userName: 'Rui', allowedClasses: [], hasEventAccess: false },
        '{"userName":"Rui","allowedClasses":"auditLog.none","hasEventAccess":"auditLog.yesNo.false"}'
    ],
];

for (const [name, kind, operands, expected] of operandRows) {
    test(`a known kind translates ${name}`, () => {
        assert.equal(renderAuditEvent(entry({ kind, operands }), t), `auditLog.${kind}(${expected})`);
    });
}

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

test('auditGroup places a known kind in its group', () => {
    assert.equal(auditGroup(entry({ kind: 'mergedTag' })), 'tags');
});

test('auditGroup gives other for an unknown kind and a legacy row', () => {
    assert.equal(auditGroup(entry({ kind: 'invented' })), 'other');
    assert.equal(auditGroup(entry({ action: 'Uploaded video for dance: Salsa.' })), 'other');
});

test('renderAuditChanges gives one line per change and none without changes', () => {
    const change = (key: string, options?: Record<string, string | number>): string =>
        key === 'auditLog.change' ? `${options?.field}: ${options?.from} -> ${options?.to}` : key;
    const changes = renderAuditChanges(entry({
        kind: 'updatedVideo',
        operands: { changes: [{ field: 'danceName', from: 'Salsa', to: 'Bachata' }, { field: 'classLevel', from: '', to: 'Beginner' }] }
    }), change);
    assert.deepEqual(changes, [
        'auditLog.fields.danceName: Salsa -> Bachata',
        'auditLog.fields.classLevel: auditLog.none -> Beginner'
    ]);
    assert.deepEqual(renderAuditChanges(entry({ kind: 'deletedVideo', operands: { danceName: 'Salsa' } }), change), []);
});
