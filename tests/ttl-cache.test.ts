import assert from 'node:assert/strict';
import test from 'node:test';
import { cached } from '../server/ttl-cache.ts';

const setup = () => {
    let clock = 0;
    let loads = 0;
    const cache = cached(async () => ++loads, 1000, () => clock);
    return { cache, tick: (ms: number) => { clock += ms; }, loads: () => loads };
};

test('reuses a fresh value', async () => {
    const { cache, tick, loads } = setup();
    assert.equal(await cache.get(), 1);
    tick(999);
    assert.equal(await cache.get(), 1);
    assert.equal(loads(), 1);
});

test('reloads after the ttl', async () => {
    const { cache, tick } = setup();
    await cache.get();
    tick(1000);
    assert.equal(await cache.get(), 2);
});

test('concurrent gets share one load', async () => {
    const { cache, loads } = setup();
    const [a, b] = await Promise.all([cache.get(), cache.get()]);
    assert.equal(a, 1);
    assert.equal(b, 1);
    assert.equal(loads(), 1);
});

test('clear forces a reload', async () => {
    const { cache } = setup();
    await cache.get();
    cache.clear();
    assert.equal(await cache.get(), 2);
});

test('does not cache a rejected load', async () => {
    let calls = 0;
    const cache = cached(async () => {
        calls++;
        if (calls === 1) throw new Error('down');
        return 'ok';
    }, 1000, () => 0);
    await assert.rejects(cache.get(), /down/);
    assert.equal(await cache.get(), 'ok');
});

test('a load in flight during clear is not stored', async () => {
    const pending: ((value: string) => void)[] = [];
    const cache = cached(() => new Promise<string>(resolve => pending.push(resolve)), 1000, () => 0);
    const before = cache.get();
    cache.clear();
    const after = cache.get();
    assert.equal(pending.length, 2);
    pending[1]!('new');
    assert.equal(await after, 'new');
    pending[0]!('old');
    assert.equal(await before, 'old');
    assert.equal(await cache.get(), 'new');
    assert.equal(pending.length, 2);
});

test('a load that fails after clear does not drop the newer load', async () => {
    const rejects: ((error: Error) => void)[] = [];
    const cache = cached(() => new Promise<string>((_, reject) => rejects.push(reject)), 1000, () => 0);
    const before = cache.get();
    cache.clear();
    cache.get();
    rejects[0]!(new Error('old'));
    await assert.rejects(before, /old/);
    cache.get();
    assert.equal(rejects.length, 2);
});
