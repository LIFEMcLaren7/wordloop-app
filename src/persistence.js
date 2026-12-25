// Keep the v2 key and payload compatible with earlier web releases.
// Never discard unknown fields: upgrades may add new data to this record.
export const STORAGE_KEY = 'wordloop-v2';

export function decodeState(raw) {
  if (raw == null) return {};
  const state = JSON.parse(raw);
  if (!state || typeof state !== 'object' || Array.isArray(state)) {
    throw new Error('Invalid WordLoop progress data');
  }
  for (const language of ['ja', 'es']) {
    if (state[language] == null) continue;
    if (typeof state[language] !== 'object' || Array.isArray(state[language])) {
      throw new Error('Invalid language progress');
    }
    for (const key of ['progress', 'daily', 'stats']) {
      const value = state[language][key];
      if (value != null && (typeof value !== 'object' || Array.isArray(value))) {
        throw new Error('Invalid ' + key + ' data');
      }
    }
    state[language] = { ...state[language], progress: state[language].progress ?? {},
      daily: state[language].daily ?? {}, stats: state[language].stats ?? {} };
  }
  return state;
}

export function createStateStore(adapter) {
  let pending = Promise.resolve();
  return {
    async load() {
      await pending;
      return decodeState(await adapter.getItem(STORAGE_KEY));
    },
    save(state) {
      // Capture a snapshot immediately. Serializing writes prevents a slower
      // older write from overwriting a newer answer or a language switch.
      const snapshot = JSON.stringify(state);
      pending = pending.catch(() => {}).then(() => adapter.setItem(STORAGE_KEY, snapshot));
      return pending;
    },
  };
}
