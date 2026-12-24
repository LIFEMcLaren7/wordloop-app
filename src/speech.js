import * as Speech from 'expo-speech';

const VOICES = { es: 'es-ES', ja: 'ja-JP' };

export function speak(text, language) {
  try {
    Speech.stop();
    Speech.speak(text, { language: VOICES[language] ?? language, rate: 0.95, pitch: 1 });
  } catch {
    // Speech is best-effort; keep the session usable if unavailable.
  }
}

export function stopSpeaking() {
  try {
    Speech.stop();
  } catch {
    // ignore
  }
}
