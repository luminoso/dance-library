import assert from 'node:assert/strict';
import test from 'node:test';
import type { DanceVideo } from '../src/services/videoService';
import { queryVideos, Filter } from '../src/services/videoQuery';
import { Viewer } from '../src/services/visibility';

const video = (
    id: string,
    dance_name: string,
    date: string,
    video_length: number,
    moves: string[],
    extra: Partial<DanceVideo> = {}
): DanceVideo => ({
    id,
    youtube_video_id: `yt-${id}`,
    dance_name,
    date,
    date_added: date,
    video_length,
    number_of_moves: moves.length,
    class_level: '',
    event: '',
    description: '',
    uploaded_by: 'u1',
    created_at: date,
    updated_at: date,
    moves: moves.map((name, i) => ({ id: `${id}-m${i}`, name, timestamp: i * 30 })),
    ...extra,
});

const library: DanceVideo[] = [
    video('v1', 'Salsa', '2024-01-01', 600, ['Cross Body Lead', 'Copa'], { description: 'filmed at the beach' }),
    video('v2', 'Salsa', '2024-02-01', 300, ['Copa'], { class_level: 'Beginner' }),
    video('v3', 'Bachata', '2024-03-01', 900, ['Sensual Wave'], { class_level: 'Advanced' }),
    video('v4', 'Bachata', '2024-04-01', 1200, ['Sensual Wave', 'Dip'], { event: 'Congress' }),
    video('v5', 'Kizomba', '2024-05-01', 450, ['Saida'], { class_level: 'Beginner', event: 'Congress' }),
    video('v6', 'Salsa', '2024-06-01', 200, [], { description: 'end of year showcase' }),
];

const admin: Viewer = { role: 'admin', status: 'approved' };
const beginner: Viewer = { role: 'user', status: 'approved', allowed_classes: ['Beginner'], has_event_access: false };

const ids = (viewer: Viewer | null, filter: Filter, page = 1, perPage = 10) =>
    queryVideos(library, viewer, filter, page, perPage).videos.map(v => v.id);

const names = (facet: { name: string; count: number }[]) => facet.map(f => `${f.name}:${f.count}`);

test('category filter narrows to one class level', () => {
    assert.deepEqual(ids(admin, { context: 'class:Beginner' }), ['v2', 'v5']);
});

test('category filter narrows to one event', () => {
    assert.deepEqual(ids(admin, { context: 'event:Congress' }), ['v4', 'v5']);
});

test('unknown category type matches nothing', () => {
    assert.deepEqual(ids(admin, { context: 'nonsense:Beginner' }), []);
});

test('dance filter is case insensitive', () => {
    assert.deepEqual(ids(admin, { danceType: 'salsa' }), ['v1', 'v2', 'v6']);
});

test('move filter is case insensitive', () => {
    assert.deepEqual(ids(admin, { move: 'sensual wave' }), ['v3', 'v4']);
});

const searchRows: [string, string, string[]][] = [
    ['dance name', 'bachata', ['v3', 'v4']],
    ['move name', 'copa', ['v1', 'v2']],
    ['description', 'beach', ['v1']],
    ['no match', 'tango', []],
];

for (const [field, needle, expected] of searchRows) {
    test(`free text search over ${field}`, () => {
        assert.deepEqual(ids(admin, { generalSearch: needle }), expected);
    });
}

const sortRows: [string, string[]][] = [
    ['date_desc', ['v6', 'v5', 'v4', 'v3', 'v2', 'v1']],
    ['date_asc', ['v1', 'v2', 'v3', 'v4', 'v5', 'v6']],
    ['videoLength_asc', ['v6', 'v2', 'v5', 'v1', 'v3', 'v4']],
    ['videoLength_desc', ['v4', 'v3', 'v1', 'v5', 'v2', 'v6']],
    ['numberOfMoves_desc', ['v1', 'v4', 'v2', 'v3', 'v5', 'v6']],
    ['numberOfMoves_asc', ['v6', 'v2', 'v3', 'v5', 'v1', 'v4']],
];

for (const [sortBy, expected] of sortRows) {
    test(`sort by ${sortBy}`, () => {
        assert.deepEqual(ids(admin, { sortBy }), expected);
    });
}

test('total is independent of the page', () => {
    const pages = [1, 2, 3, 9].map(page => queryVideos(library, admin, { sortBy: 'date_asc' }, page, 2));
    assert.deepEqual(pages.map(p => p.total), [6, 6, 6, 6]);
    assert.deepEqual(pages.map(p => p.videos.map(v => v.id)), [['v1', 'v2'], ['v3', 'v4'], ['v5', 'v6'], []]);
});

test('a viewer with one class level and no event access sees only their subset', () => {
    assert.deepEqual(ids(beginner, { sortBy: 'date_asc' }), ['v1', 'v2', 'v5', 'v6']);
});

test('facets are computed over what the viewer may see', () => {
    const { facets } = queryVideos(library, beginner, {}, 1, 10);
    assert.deepEqual(names(facets.dances), ['Kizomba:1', 'Salsa:3']);
    assert.deepEqual(names(facets.classLevels), ['Beginner:2']);
    assert.deepEqual(names(facets.events), ['Congress:1']);
});

test('dance facet counts change under an active category filter', () => {
    assert.deepEqual(names(queryVideos(library, admin, {}, 1, 10).facets.dances), ['Bachata:2', 'Kizomba:1', 'Salsa:3']);
    assert.deepEqual(
        names(queryVideos(library, admin, { context: 'class:Beginner' }, 1, 10).facets.dances),
        ['Kizomba:1', 'Salsa:1']
    );
});

test('category facet counts change under an active dance filter', () => {
    const all = queryVideos(library, admin, {}, 1, 10).facets;
    assert.deepEqual(names(all.classLevels), ['Advanced:1', 'Beginner:2']);
    assert.deepEqual(names(all.events), ['Congress:2']);

    const salsa = queryVideos(library, admin, { danceType: 'Salsa' }, 1, 10).facets;
    assert.deepEqual(names(salsa.classLevels), ['Beginner:1']);
    assert.deepEqual(names(salsa.events), []);
});

test('a dimension does not narrow its own facet', () => {
    const { facets, total } = queryVideos(library, admin, { danceType: 'Salsa' }, 1, 10);
    assert.equal(total, 3);
    assert.deepEqual(names(facets.dances), ['Bachata:2', 'Kizomba:1', 'Salsa:3']);
});

test('move facets carry their dance and count videos once', () => {
    const { facets } = queryVideos(library, admin, { danceType: 'Bachata' }, 1, 10);
    assert.deepEqual(facets.moves, [
        { name: 'Dip', dance: 'Bachata', count: 1 },
        { name: 'Sensual Wave', dance: 'Bachata', count: 2 },
    ]);
});

test('an anonymous viewer gets an empty page and empty facets', () => {
    const result = queryVideos(library, null, {}, 1, 10);
    assert.deepEqual(result.videos, []);
    assert.equal(result.total, 0);
    assert.deepEqual(result.facets, { dances: [], moves: [], classLevels: [], events: [] });
});
