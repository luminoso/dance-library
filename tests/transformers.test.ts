import assert from 'node:assert/strict';
import test from 'node:test';
import { transformUser, transformVideo } from '../server/transformers.ts';
import type { DanceVideo } from '../server/legacy/services/videoService.ts';
import type { User } from '../server/legacy/services/userService.ts';

const ISO = '2026-03-04T10:15:00.000Z';
const EPOCH_SECONDS = Date.parse(ISO) / 1000;

const video = (overrides: Partial<DanceVideo> = {}): DanceVideo => ({
    id: 'v1',
    youtube_video_id: 'abcdefghijk',
    dance_name: 'Salsa',
    date: '2026-03-01',
    video_length: 600,
    number_of_moves: 2,
    class_level: '',
    event: '',
    description: 'A class',
    uploaded_by: 'u1',
    created_at: ISO,
    updated_at: ISO,
    moves: [],
    ...overrides
} as DanceVideo);

const timestamps: [string, any][] = [
    ['ISO string', ISO],
    ['Date instance', new Date(ISO)],
    ['epoch milliseconds', Date.parse(ISO)],
    ['Firestore Timestamp with toDate()', { toDate: () => new Date(ISO) }],
    ['Firestore Timestamp with _seconds', { _seconds: EPOCH_SECONDS, _nanoseconds: 0 }],
    ['Firestore Timestamp with seconds', { seconds: EPOCH_SECONDS, nanoseconds: 0 }],
];

for (const [name, value] of timestamps) {
    test(`createdAt from ${name}`, () => {
        assert.equal(transformVideo(video({ created_at: value })).createdAt, ISO);
    });
}

test('a falsy date stays undefined rather than today', () => {
    assert.equal(transformVideo(video({ date: '' })).date, undefined);
});

test('a truthy date is converted', () => {
    assert.equal(transformVideo(video({ date: ISO })).date, ISO);
});

const categories: [string, any, any, string | undefined, string | undefined][] = [
    ['empty strings', '', '', undefined, undefined],
    ['nulls', null, null, undefined, undefined],
    ['set values', 'Beginner', 'Congress', 'Beginner', 'Congress'],
];

for (const [name, class_level, event, classLevel, expectedEvent] of categories) {
    test(`a category stored as ${name}`, () => {
        const wire = transformVideo(video({ class_level, event }));
        assert.equal(wire.classLevel, classLevel);
        assert.equal(wire.event, expectedEvent);
    });
}

test('the YouTube title passes through as the title', () => {
    assert.equal(transformVideo(video({ youtube_title: 'Samba class, week 3' })).title, 'Samba class, week 3');
});

for (const [name, youtube_title] of [['missing', undefined], ['empty', '']] as const) {
    test(`a ${name} YouTube title leaves the title undefined`, () => {
        assert.equal(transformVideo(video({ youtube_title })).title, undefined);
    });
}

test('missing moves become an empty list', () => {
    assert.deepEqual(transformVideo(video({ moves: undefined })).moves, []);
});

const user = (overrides: Partial<User> = {}): User => ({
    id: 'u1',
    firebase_uid: 'f1',
    name: 'Ana',
    email: 'ana@example.com',
    status: 'approved',
    role: 'user',
    created_at: ISO,
    updated_at: ISO,
    ...overrides
} as User);

test('a user createdAt is converted', () => {
    assert.equal(transformUser(user()).createdAt, ISO);
});

test('a user without created_at gets an empty createdAt rather than today', () => {
    assert.equal(transformUser(user({ created_at: undefined })).createdAt, '');
});
