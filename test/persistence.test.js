import test from 'node:test';
import assert from 'node:assert/strict';
import { createStateStore, decodeState, STORAGE_KEY } from '../src/persistence.js';
import { freshLangState, gradeWord, bumpStat, dateKey } from '../src/study.js';

test('existing web storage key remains unchanged', () => {
  assert.equal(STORAGE_KEY, 'wordloop-v2');
  assert.deepEqual(decodeState(null), {});
});

test('saved progress, reviews, language and stats survive reopening and an app upgrade', async () => {
  const disk = new Map();
  const adapter = {
    getItem: async key => disk.get(key) ?? null,
    setItem: async (key, value) => disk.set(key, value),
  };
  const now = new Date('2026-12-25T00:00:00Z').getTime();
  const ja = bumpStat(gradeWord(freshLangState(), 'ja-0001', true, now), 'ja-0001', 'correct');
  const es = gradeWord(freshLangState(), 'es-0001', true, now);
  const original = { language: 'es', ja, es, futureField: { version: 3 } };
  await createStateStore(adapter).save(original);
  const restored = await createStateStore(adapter).load();
  assert.deepEqual(restored, original);
  assert.equal(restored.ja.daily[dateKey(now)].newDone, 1);
  assert.equal(restored.ja.stats['ja-0001'].correct, 1);
});

test('queued writes never allow an older answer to overwrite newer progress', async () => {
  const disk = new Map();
  const writes = [];
  const adapter = {
    getItem: async key => disk.get(key) ?? null,
    setItem: async (key, value) => {
      const n = JSON.parse(value).n;
      await new Promise(resolve => setTimeout(resolve, n === 1 ? 25 : 0));
      writes.push(n); disk.set(key, value);
    },
  };
  let store = createStateStore(adapter);
  await Promise.all([store.save({n:1}), store.save({n:2}), store.save({n:3})]);
  assert.deepEqual(writes, [1,2,3]);
  assert.deepEqual(await createStateStore(adapter).load(), {n:3});
});

test('a failed write can be retried without poisoning the queue', async () => {
  let fail = true, raw;
  const adapter = { getItem: async () => raw ?? null, setItem: async (key,value) => {
    if (fail) { fail = false; throw new Error('disk'); }
    raw = value;
  }};
  const store = createStateStore(adapter);
  await assert.rejects(store.save({language:'ja'}));
  await store.save({language:'es'});
  assert.deepEqual(await store.load(), {language:'es'});
});

test('invalid or truncated data is not silently replaced with empty progress', () => {
  assert.throws(() => decodeState('{'));
  assert.throws(() => decodeState('[]'));
  assert.throws(() => decodeState('{"ja":{"progress":[]}}'));
  assert.deepEqual(decodeState('{"ja":{"progress":{},"daily":{}}}'), {ja:{progress:{},daily:{},stats:{}}});
});
