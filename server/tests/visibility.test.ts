import assert from 'node:assert/strict';
import test from 'node:test';
import { canView, isPublic, Viewer, VideoAccess } from '../src/services/visibility';

const admin: Viewer = { role: 'admin', status: 'approved' };
const pendingAdmin: Viewer = { role: 'admin', status: 'pending' };
const pending: Viewer = { role: 'user', status: 'pending' };
const rejected: Viewer = { role: 'user', status: 'rejected' };
const plain: Viewer = { role: 'user', status: 'approved' };
const beginner: Viewer = { role: 'user', status: 'approved', allowed_classes: ['Beginner'], has_event_access: false };
const eventGoer: Viewer = { role: 'user', status: 'approved', allowed_classes: [], has_event_access: true };

const publicVideo: VideoAccess = { class_level: '', event: '' };
const beginnerClass: VideoAccess = { class_level: 'Beginner', event: '' };
const advancedClass: VideoAccess = { class_level: 'Advanced', event: '' };
const congress: VideoAccess = { class_level: '', event: 'Congress' };
const advancedAtCongress: VideoAccess = { class_level: 'Advanced', event: 'Congress' };
const beginnerAtCongress: VideoAccess = { class_level: 'Beginner', event: 'Congress' };

const rows: [string, Viewer | null, VideoAccess, boolean][] = [
    ['anonymous sees no public video', null, publicVideo, false],
    ['anonymous sees no restricted video', null, advancedClass, false],
    ['pending user sees nothing', pending, publicVideo, false],
    ['rejected user sees nothing', rejected, publicVideo, false],
    ['pending admin sees nothing', pendingAdmin, publicVideo, false],
    ['admin sees a class video', admin, advancedClass, true],
    ['admin sees an event video', admin, congress, true],
    ['approved user sees a public video', plain, publicVideo, true],
    ['approved user sees a public video stored as null', plain, { class_level: null, event: null }, true],
    ['allowed class level is visible', beginner, beginnerClass, true],
    ['other class level is hidden', beginner, advancedClass, false],
    ['event video is hidden without event access', beginner, congress, false],
    ['event video is visible with event access', eventGoer, congress, true],
    ['class video is hidden from an event-only viewer', eventGoer, beginnerClass, false],
    ['both, matching neither', beginner, advancedAtCongress, false],
    ['both, matching the class level', beginner, beginnerAtCongress, true],
    ['both, matching the event only', eventGoer, advancedAtCongress, true],
];

for (const [name, viewer, video, expected] of rows) {
    test(name, () => {
        assert.equal(canView(viewer, video), expected);
    });
}

const publicRows: [string, VideoAccess, boolean][] = [
    ['a video with no category is public', publicVideo, true],
    ['a video stored with null category fields is public', { class_level: null, event: null }, true],
    ['a class video is not public', beginnerClass, false],
    ['an event video is not public', congress, false],
    ['a video with both is not public', advancedAtCongress, false],
];

for (const [name, video, expected] of publicRows) {
    test(name, () => {
        assert.equal(isPublic(video), expected);
    });
}
