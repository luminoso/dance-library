import assert from 'node:assert/strict';
import test from 'node:test';
import { transformVideo } from '../src/utils/transformers';
import type { DanceVideo } from '../src/services/videoService';

const ISO = '2026-03-04T10:15:00.000Z';
const EPOCH_SECONDS = Date.parse(ISO) / 1000;

const video = (overrides: Partial<DanceVideo> = {}): DanceVideo => ({
    id: 'v1',
    youtube_video_id: 'abcdefghijk',
    dance_name: 'Salsa',
    date: '2026-03-01',
    date_added: ISO,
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

test('an empty class level and event become undefined', () => {
    const wire = transformVideo(video({ class_level: '', event: '' }));
    assert.equal(wire.classLevel, undefined);
    assert.equal(wire.event, undefined);
});

test('a null class level and event become undefined', () => {
    const wire = transformVideo(video({ class_level: null as any, event: null as any }));
    assert.equal(wire.classLevel, undefined);
    assert.equal(wire.event, undefined);
});

test('a set class level and event are passed through', () => {
    const wire = transformVideo(video({ class_level: 'Beginner', event: 'Congress' }));
    assert.equal(wire.classLevel, 'Beginner');
    assert.equal(wire.event, 'Congress');
});

test('missing moves become an empty list', () => {
    assert.deepEqual(transformVideo(video({ moves: undefined })).moves, []);
});
