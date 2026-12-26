import assert from 'node:assert/strict';
import test from 'node:test';
import enUS from '../i18n/locales/en-US.json';
import ptPT from '../i18n/locales/pt-PT.json';
import { AUDIT_GROUPS } from '../i18n/renderAuditEvent';

/** Every kind the server logs; keep in step with `kind:` in server/src/routes. */
const KINDS = [
  'addedCategory', 'addedTag', 'approvedUser', 'deletedCategory', 'deletedRejectedUsers', 'deletedTag',
  'deletedVideo', 'demotedUser', 'loggedOut', 'mergedCategory', 'mergedTag', 'newUser', 'promotedUser',
  'rejectedUser', 'renamedCategory', 'renamedTag', 'updatedUserAccess', 'updatedVideo', 'uploadedVideo',
];

/** Every field videoDiff reports; keep in step with server/src/services/videoDiff.ts. dateAdded is no longer compared, but stored events can still name it. */
const FIELDS = [
  'youtubeVideoId', 'danceName', 'date', 'dateAdded', 'videoLength', 'classLevel', 'event', 'description',
  'moveAdded', 'moveRemoved', 'moveRenamed', 'moveRetimed',
];

test('every kind belongs to exactly one audit group', () => {
  assert.deepEqual(Object.values(AUDIT_GROUPS).flat().sort(), [...KINDS].sort());
});

const required = [
  ...KINDS.map(kind => `auditLog.${kind}`),
  ...FIELDS.map(field => `auditLog.fields.${field}`),
  'auditLog.tagTypes.dance',
  'auditLog.tagTypes.move',
  'auditLog.categoryTypes.class',
  'auditLog.categoryTypes.event',
  'auditLog.units.videos',
  'auditLog.units.moves',
  'auditLog.yesNo.true',
  'auditLog.yesNo.false',
  'manageUsers.status.pending',
  'manageUsers.status.approved',
  'manageUsers.status.rejected',
  'auditLog.change',
  'auditLog.changes_prefix',
  'auditLog.none',
  'auditLog.inDance',
  'uploadForm.dateLabel',
  ...[...Object.keys(AUDIT_GROUPS), 'other'].map(group => `auditLog.groups.${group}`),
];

const lookup = (locale: unknown, key: string): unknown =>
  key.split('.').reduce<any>((value, part) => (value == null ? undefined : value[part]), locale);

for (const [name, locale] of [['en-US', enUS], ['pt-PT', ptPT]] as const) {
  test(`${name} resolves every key renderAuditEvent can build`, () => {
    const missing = required.filter(key => typeof lookup(locale, key) !== 'string');
    assert.deepEqual(missing, []);
  });
}
