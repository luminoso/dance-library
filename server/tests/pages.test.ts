import assert from 'node:assert/strict';
import test from 'node:test';
import { describeVideo, escapeHtml, requestBaseUrl } from '../src/utils/pageTags';
import type { WireVideo } from '../src/utils/transformers';

const video = (overrides: Partial<WireVideo> = {}): WireVideo => ({
    id: 'v1',
    youtubeVideoId: 'abcdefghijk',
    danceName: 'Salsa',
    videoLength: 600,
    numberOfMoves: 2,
    moves: [],
    uploadedBy: 'u1',
    createdAt: '2026-03-04T10:15:00.000Z',
    updatedAt: '2026-03-04T10:15:00.000Z',
    ...overrides
});

const escapeRows: [string, string][] = [
    ['a "quoted" attribute', 'a &quot;quoted&quot; attribute'],
    ['<script>alert(1)</script>', '&lt;script&gt;alert(1)&lt;/script&gt;'],
    ['Rock & Roll', 'Rock &amp; Roll'],
    ["it's fine", 'it&#039;s fine'],
];

for (const [raw, expected] of escapeRows) {
    test(`escapes ${raw}`, () => {
        assert.equal(escapeHtml(raw), expected);
    });
}

test('the ampersand is escaped before the entities it introduces', () => {
    assert.equal(escapeHtml('&lt;'), '&amp;lt;');
});

test('a long description is truncated to 200 characters', () => {
    const { description } = describeVideo(video({ description: 'x'.repeat(500) }), 'https://example.test');
    assert.equal(description.length, 200);
    assert.ok(description.endsWith('...'));
});

test('a description of exactly 200 characters is kept whole', () => {
    const { description } = describeVideo(video({ description: 'x'.repeat(200) }), 'https://example.test');
    assert.equal(description, 'x'.repeat(200));
});

test('a video with no description falls back to the site sentence', () => {
    assert.equal(
        describeVideo(video({ description: '' }), 'https://example.test').description,
        'Dance video from the Dance Move Library'
    );
});

test('the page title is the YouTube title when the video has one', () => {
    assert.equal(describeVideo(video({ title: 'Salsa social' }), 'https://example.test').title, 'Salsa social - Dance Move Library');
});

test('the tags carry the video title, url and thumbnail', () => {
    const tags = describeVideo(video(), 'https://example.test');
    assert.equal(tags.title, 'Salsa - Dance Move Library');
    assert.equal(tags.url, 'https://example.test/video/v1');
    assert.equal(tags.image, 'https://img.youtube.com/vi/abcdefghijk/maxresdefault.jpg');
});

test('the base url comes from the request host', () => {
    assert.equal(requestBaseUrl('https', 'example.test'), 'https://example.test');
});

test('a request without a host falls back to CLIENT_URL', () => {
    process.env.CLIENT_URL = 'https://site.example.test/';
    try {
        assert.equal(requestBaseUrl('https', undefined), 'https://site.example.test');
    } finally {
        delete process.env.CLIENT_URL;
    }
});
