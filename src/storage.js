import { Platform } from 'react-native';

const storageKey = 'wordloop-v2';

export function loadState() {
  if (Platform.OS !== 'web') return {};
  try {
    return JSON.parse(localStorage.getItem(storageKey)) ?? {};
  } catch {
    return {};
  }
}

export function saveState(state) {
  if (Platform.OS !== 'web') return;
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    // The session remains usable if browser storage is unavailable.
  }
}
