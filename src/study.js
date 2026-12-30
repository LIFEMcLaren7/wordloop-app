export const NEW_PER_DAY = 50;
export const REVIEW_INTERVALS_DAYS = [1, 2, 4, 7, 15, 30];
export const MAX_LEVEL = 6;
export const MASTERED_LEVEL = 5;
export const RETRY_GAP = 3;

const DAY_MS = 24 * 60 * 60 * 1000;

// Study day rolls over at 04:00 local time, not midnight: a session that
// crosses midnight keeps counting toward the previous day's quota instead
// of the progress suddenly resetting to 0 mid-session.
export const DAY_ROLLOVER_HOUR = 4;

export function dateKey(now = Date.now()) {
  const d = new Date(now - DAY_ROLLOVER_HOUR * 60 * 60 * 1000);
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

export function freshLangState() {
  return { progress: {}, daily: {}, stats: {} };
}

export function bumpStat(state, wordId, field) {
  const stats = state.stats ?? {};
  const current = stats[wordId] ?? { shown: 0, wrong: 0, correct: 0 };
  return {
    ...state,
    stats: {
      ...stats,
      [wordId]: {
        shown: current.shown ?? 0,
        wrong: current.wrong ?? 0,
        correct: current.correct ?? 0,
        [field]: (current[field] ?? 0) + 1,
      },
    },
  };
}

export function intervalForLevel(level) {
  const clamped = Math.min(Math.max(level, 1), MAX_LEVEL);
  return REVIEW_INTERVALS_DAYS[clamped - 1] * DAY_MS;
}

export function gradeWord(state, wordId, correct, now = Date.now()) {
  const prev = state.progress[wordId];
  const day = dateKey(now);
  const today = state.daily[day] ?? { newDone: 0, reviewDone: 0 };
  let record;
  let daily = state.daily;

  if (correct) {
    if (!prev) {
      record = {
        level: 1, dueAt: now + intervalForLevel(1),
        correct: 1, wrong: 0, learnedAt: now, lastAt: now,
      };
      daily = { ...state.daily, [day]: { ...today, newDone: today.newDone + 1 } };
    } else {
      const level = Math.min(prev.level + 1, MAX_LEVEL);
      record = {
        ...prev, level, dueAt: now + intervalForLevel(level),
        correct: prev.correct + 1, lastAt: now,
      };
      if (prev.level >= 1) {
        daily = { ...state.daily, [day]: { ...today, reviewDone: today.reviewDone + 1 } };
      }
    }
  } else if (prev) {
    record = { ...prev, level: 0, dueAt: now, wrong: prev.wrong + 1, lastAt: now };
  }

  const progress = record ? { ...state.progress, [wordId]: record } : state.progress;
  return { ...state, progress, daily };
}

export function planQueue(deck, state, retries = [], now = Date.now(), mode = 'new') {
  const retrySet = new Set(retries.map(item => item.id));
  const dueIds = mode === 'review'
    ? Object.keys(state.progress)
      .filter(id => state.progress[id].dueAt <= now && !retrySet.has(id))
      .sort((a, b) => state.progress[a].dueAt - state.progress[b].dueAt)
    : [];
  const newIds = [];
  if (mode === 'new') {
    const today = state.daily[dateKey(now)] ?? { newDone: 0, reviewDone: 0 };
    const quota = Math.max(0, NEW_PER_DAY - today.newDone);
    for (const word of deck) {
      if (newIds.length >= quota) break;
      if (!state.progress[word.id] && !retrySet.has(word.id)) newIds.push(word.id);
    }
  }

  const ready = retries.filter(item => item.skip <= 0).map(item => item.id);
  const pending = retries.filter(item => item.skip > 0).sort((a, b) => a.skip - b.skip).map(item => item.id);
  const main = mode === 'review' ? dueIds : newIds;
  if (!main.length) return [...ready, ...pending];
  return [...ready, ...main];
}

export function summarize(deck, state, now = Date.now()) {
  let mastered = 0;
  let learning = 0;
  let unseen = 0;
  for (const word of deck) {
    const record = state.progress[word.id];
    if (!record) unseen++;
    else if (record.level >= MASTERED_LEVEL) mastered++;
    else learning++;
  }
  const due = Object.values(state.progress).filter(record => record.dueAt <= now).length;
  const today = state.daily[dateKey(now)] ?? { newDone: 0, reviewDone: 0 };
  const last7 = [];
  for (let i = 6; i >= 0; i--) {
    const key = dateKey(now - i * DAY_MS);
    const day = state.daily[key];
    last7.push({
      key,
      active: !!day && day.newDone + day.reviewDone > 0,
      completed: !!day && day.newDone >= NEW_PER_DAY,
    });
  }
  return {
    mastered, learning, unseen, due,
    newDone: today.newDone, reviewDone: today.reviewDone, last7,
  };
}

export function shuffle(list, random = Math.random) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function buildOptions(word, deck, random = Math.random) {
  const others = deck.filter(entry => entry.word !== word.word);
  const sameType = others.filter(entry => entry.type === word.type);
  const distractors = [];

  for (const pool of [shuffle(sameType, random), shuffle(others, random)]) {
    for (const entry of pool) {
      if (distractors.length === 3) break;
      if (!distractors.includes(entry.word)) distractors.push(entry.word);
    }
    if (distractors.length === 3) break;
  }

  return shuffle([word.word, ...distractors], random);
}
