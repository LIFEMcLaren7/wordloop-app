import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  MAX_LEVEL, MASTERED_LEVEL, NEW_PER_DAY, buildOptions, bumpStat, dateKey, freshLangState,
  dateKey as dk, gradeWord, planQueue, summarize,
} from '../src/study.js';

const es = JSON.parse(readFileSync(new URL('../src/data/es.json', import.meta.url)));
const ja = JSON.parse(readFileSync(new URL('../src/data/ja.json', import.meta.url)));

const DAY = 24 * 60 * 60 * 1000;

test('decks have unique words and images', () => {
  for (const deck of [es, ja]) {
    assert.ok(deck.length > 1000);
    assert.equal(new Set(deck.map(w => w.word)).size, deck.length);
    assert.equal(new Set(deck.map(w => w.id)).size, deck.length);
    assert.equal(new Set(deck.map(w => w.image)).size, deck.length);
  }
});

test('every word has a cloze sentence', () => {
  for (const [code, deck] of [['es', es], ['ja', ja]]) {
    for (const entry of deck) {
      assert.ok(entry.sentence && entry.translation && entry.cloze, entry.id);
      assert.ok(typeof entry.meaning === 'string' && entry.meaning.length > 0, entry.id);
      if (code === 'ja') {
        assert.ok(entry.wordHiragana && entry.wordRomaji, entry.id);
        assert.match(entry.wordHiragana, /^[\u3041-\u309fー]+$/, entry.id);
        assert.match(entry.wordRomaji, /^[a-zāēīōūáéíóú\-' ]+$/, entry.id);
        assert.ok(entry.clozeHiragana && entry.clozeRomaji, entry.id);
        assert.ok(entry.clozeHiragana.includes('＿＿') && entry.clozeRomaji.includes('＿＿'), entry.id);
        assert.ok(!/[\u4e00-\u9fff\u30a1-\u30fa\u30fd-\u30ff]/.test(entry.clozeHiragana), entry.id);
      } else {
        assert.equal(entry.wordHiragana, undefined, entry.id);
      }
      assert.ok(entry.cloze.includes('＿＿'), entry.id);
      assert.ok(entry.sentence.toLowerCase().includes(entry.word.toLowerCase()), entry.id);
      if (code === 'es') {
        const re = new RegExp(`(?<![^\\W\\d_])${entry.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![^\\W\\d_])`, 'iu');
        assert.ok(!re.test(entry.cloze), entry.id);
      } else {
        assert.ok(!entry.cloze.includes(entry.word), entry.id);
      }
    }
  }
});

test('buildOptions returns 4 unique choices including the answer', () => {
  for (const deck of [es, ja]) {
    for (const word of deck.slice(0, 100)) {
      const options = buildOptions(word, deck);
      assert.equal(options.length, 4);
      assert.equal(new Set(options).size, 4);
      assert.ok(options.includes(word.word));
    }
  }
});

test('buildOptions prefers same-type distractors', () => {
  const deck = [
    { id: 'a1', word: 'casa', type: 'n' },
    { id: 'a2', word: 'perro', type: 'n' },
    { id: 'a3', word: 'gato', type: 'n' },
    { id: 'a4', word: 'mesa', type: 'n' },
    { id: 'a5', word: 'correr', type: 'v' },
    { id: 'a6', word: 'comer', type: 'v' },
    { id: 'a7', word: 'vivir', type: 'v' },
    { id: 'a8', word: 'beber', type: 'v' },
  ];
  for (let i = 0; i < 50; i++) {
    const options = buildOptions(deck[0], deck);
    assert.ok(options.every(w => ['casa', 'perro', 'gato', 'mesa'].includes(w)));
  }
});

test('buildOptions falls back to other words when type pool is too small', () => {
  const deck = [
    { id: 'a1', word: 'uno', type: 'rare' },
    { id: 'a2', word: 'dos', type: 'n' },
    { id: 'a3', word: 'tres', type: 'n' },
    { id: 'a4', word: 'cuatro', type: 'n' },
  ];
  const options = buildOptions(deck[0], deck);
  assert.equal(options.length, 4);
  assert.equal(new Set(options).size, 4);
  assert.ok(options.includes('uno'));
});

test('gradeWord on a new word schedules level 1 for one day', () => {
  const now = new Date(2026, 11, 18, 10, 0, 0).getTime();
  const state = gradeWord(freshLangState(), 'es-0001', true, now);
  const record = state.progress['es-0001'];
  assert.equal(record.level, 1);
  assert.equal(record.dueAt, now + DAY);
  assert.equal(state.daily[dateKey(now)].newDone, 1);
  assert.equal(state.daily[dateKey(now)].reviewDone, 0);
});

test('wrong answer on a new word keeps it new', () => {
  const now = Date.now();
  const state = gradeWord(freshLangState(), 'es-0001', false, now);
  assert.equal(state.progress['es-0001'], undefined);
  assert.equal(Object.keys(state.daily).length, 0);
});

test('reviews follow the ebbinghaus intervals and lapses reset', () => {
  const now = new Date(2026, 11, 18, 10, 0, 0).getTime();
  let state = freshLangState();
  // 新词答对 -> level 1, 1 天后到期
  state = gradeWord(state, 'w', true, now);
  // 到期复习答对 -> level 2, 2 天后到期
  state = gradeWord(state, 'w', true, now + DAY);
  assert.equal(state.progress.w.level, 2);
  assert.equal(state.progress.w.dueAt, now + DAY + 2 * DAY);
  // 再次答对 -> level 3, 4 天后
  state = gradeWord(state, 'w', true, now + DAY);
  assert.equal(state.progress.w.level, 3);
  assert.equal(state.progress.w.dueAt, now + DAY + 4 * DAY);
  // 答错 -> 回到 level 0，立即到期，计一次错误
  state = gradeWord(state, 'w', false, now + 2 * DAY);
  assert.equal(state.progress.w.level, 0);
  assert.equal(state.progress.w.dueAt, now + 2 * DAY);
  assert.equal(state.progress.w.wrong, 1);
  // 当天重学答对 -> 从 level 1 重新开始，不计入 reviewDone
  const before = state.daily[dateKey(now + 2 * DAY)]?.reviewDone ?? 0;
  state = gradeWord(state, 'w', true, now + 2 * DAY + 1000);
  assert.equal(state.progress.w.level, 1);
  assert.equal(state.progress.w.dueAt, now + 2 * DAY + 1000 + DAY);
  assert.equal(state.daily[dateKey(now + 2 * DAY)]?.reviewDone ?? 0, before);
});

test('review correct increments reviewDone and level caps at MAX_LEVEL', () => {
  const now = Date.now();
  let state = freshLangState();
  state.progress.w = { level: 1, dueAt: now - 1000, correct: 1, wrong: 0, learnedAt: now - DAY, lastAt: now - DAY };
  state = gradeWord(state, 'w', true, now);
  assert.equal(state.progress.w.level, 2);
  assert.equal(state.daily[dateKey(now)].reviewDone, 1);
  state.progress.w = { ...state.progress.w, level: MAX_LEVEL, dueAt: now - 1000 };
  state = gradeWord(state, 'w', true, now);
  assert.equal(state.progress.w.level, MAX_LEVEL);
  assert.equal(state.progress.w.dueAt, now + 30 * DAY);
  assert.ok(MAX_LEVEL >= MASTERED_LEVEL);
});

test('planQueue introduces up to NEW_PER_DAY new words in deck order', () => {
  const now = new Date(2026, 11, 18, 10, 0, 0).getTime();
  const deck = Array.from({ length: 60 }, (_, i) => ({ id: `w${i + 1}` }));
  const queue = planQueue(deck, freshLangState(), [], now);
  assert.equal(queue.length, NEW_PER_DAY);
  assert.equal(queue[0], 'w1');
  assert.equal(queue[NEW_PER_DAY - 1], `w${NEW_PER_DAY}`);
});

test('planQueue stops introducing new words once the daily quota is done', () => {
  const now = new Date(2026, 11, 18, 10, 0, 0).getTime();
  const deck = Array.from({ length: 60 }, (_, i) => ({ id: `w${i + 1}` }));
  const state = freshLangState();
  state.daily[dateKey(now)] = { newDone: NEW_PER_DAY, reviewDone: 0 };
  assert.equal(planQueue(deck, state, [], now).length, 0);
});

test('planQueue separates learn-new and review modes', () => {
  const now = new Date(2026, 11, 18, 10, 0, 0).getTime();
  const deck = Array.from({ length: 60 }, (_, i) => ({ id: `w${i + 1}` }));
  const state = freshLangState();
  state.daily[dateKey(now)] = { newDone: NEW_PER_DAY - 1, reviewDone: 0 };
  state.progress.w1 = { level: 1, dueAt: now - 3000, correct: 1, wrong: 0, learnedAt: now - DAY, lastAt: now - DAY };
  state.progress.w2 = { level: 2, dueAt: now - 1000, correct: 2, wrong: 0, learnedAt: now - 3 * DAY, lastAt: now - DAY };

  // 学新词模式：只出新词，不混入到期复习
  assert.deepEqual(planQueue(deck, state, [], now, 'new'), ['w3']);
  // 复习模式：只出到期词，按到期时间从早到晚，不含新词
  assert.deepEqual(planQueue(deck, state, [], now, 'review'), ['w1', 'w2']);
  // 没有到期词时复习队列为空
  const fresh = freshLangState();
  assert.deepEqual(planQueue(deck, fresh, [], now, 'review'), []);
});

test('planQueue hides pending retries until their gap is over, then shows them first', () => {
  const now = new Date(2026, 11, 18, 10, 0, 0).getTime();
  const deck = Array.from({ length: 60 }, (_, i) => ({ id: `w${i + 1}` }));

  const waiting = planQueue(deck, freshLangState(), [{ id: 'w3', skip: 2 }], now);
  assert.equal(waiting.length, NEW_PER_DAY);
  assert.ok(!waiting.includes('w3'));

  const ready = planQueue(deck, freshLangState(), [{ id: 'w3', skip: 0 }], now);
  assert.equal(ready[0], 'w3');
  assert.equal(ready.filter(id => id === 'w3').length, 1);

  // 主队列已空时，未到期的错题也要放出来，避免提前结束
  const state = freshLangState();
  state.daily[dateKey(now)] = { newDone: NEW_PER_DAY, reviewDone: 0 };
  assert.deepEqual(planQueue(deck, state, [{ id: 'w3', skip: 2 }], now), ['w3']);
});

test('bumpStat counts shown, wrong and correct per word and gradeWord keeps stats', () => {
  let state = freshLangState();
  state = bumpStat(state, 'w', 'shown');
  state = bumpStat(state, 'w', 'shown');
  state = bumpStat(state, 'w', 'wrong');
  assert.deepEqual(state.stats.w, { shown: 2, wrong: 1, correct: 0 });
  state = gradeWord(state, 'w', true, Date.now());
  assert.equal(state.stats.w.shown, 2);
  state = bumpStat(state, 'w', 'correct');
  assert.deepEqual(state.stats.w, { shown: 2, wrong: 1, correct: 1 });
  const legacy = { progress: {}, daily: {} };
  const migrated = bumpStat(legacy, 'x', 'shown');
  assert.deepEqual(migrated.stats.x, { shown: 1, wrong: 0, correct: 0 });
});

test('summarize reports today, mastery buckets and the last 7 days', () => {
  const now = new Date(2026, 11, 18, 10, 0, 0).getTime();
  const deck = Array.from({ length: 10 }, (_, i) => ({ id: `w${i + 1}` }));
  const state = freshLangState();
  state.progress.w1 = { level: 1, dueAt: now + DAY, correct: 1, wrong: 0 };
  state.progress.w2 = { level: MASTERED_LEVEL, dueAt: now + 15 * DAY, correct: 5, wrong: 0 };
  state.progress.w3 = { level: 0, dueAt: now, correct: 1, wrong: 1 };
  state.progress.w4 = { level: MAX_LEVEL, dueAt: now + 30 * DAY, correct: 6, wrong: 0 };
  state.daily[dateKey(now)] = { newDone: 12, reviewDone: 3 };
  state.daily[dateKey(now - DAY)] = { newDone: NEW_PER_DAY, reviewDone: 0 };
  const stats = summarize(deck, state, now);
  assert.equal(stats.mastered, 2);
  assert.equal(stats.learning, 2);
  assert.equal(stats.unseen, 6);
  assert.equal(stats.due, 1);
  assert.equal(stats.newDone, 12);
  assert.equal(stats.reviewDone, 3);
  assert.equal(stats.last7.length, 7);
  assert.equal(stats.last7[6].key, dateKey(now));
  assert.equal(stats.last7[6].active, true);
  assert.equal(stats.last7[5].completed, true);
  assert.equal(stats.last7[0].active, false);
});


test('study day rolls over at 04:00, not midnight (progress survives midnight)', () => {
  const before = new Date(2026, 11, 29, 23, 50, 0).getTime();
  const afterMidnight = new Date(2026, 11, 30, 0, 10, 0).getTime();
  const afterRollover = new Date(2026, 11, 30, 4, 10, 0).getTime();
  assert.equal(dk(afterMidnight), dk(before));
  assert.notEqual(dk(afterRollover), dk(before));
  // Learning 30 words before midnight and more after keeps one daily count.
  let state = freshLangState();
  for (let i = 0; i < 30; i++) state = gradeWord(state, `w${i}`, true, before);
  for (let i = 30; i < 35; i++) state = gradeWord(state, `w${i}`, true, afterMidnight);
  assert.equal(state.daily[dk(before)].newDone, 35);
  assert.equal(Object.keys(state.daily).length, 1);
});
