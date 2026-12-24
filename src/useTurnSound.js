import { useMemo, useRef } from 'react';
import { useAudioPlayer } from 'expo-audio';

const sound = require('../assets/turn.wav');

async function rewind(player) {
  player.pause();
  try {
    await player.seekTo(0, 0, 0);
  } catch {
    player.replace(sound);
  }
}

export function useTurnSound() {
  const player = useAudioPlayer(sound);
  const ready = useRef(Promise.resolve());
  return useMemo(() => ({
    prepare() {
      // Rewind during feedback. Zero seek tolerance keeps the first note on iOS.
      ready.current = rewind(player).catch(error => console.warn('Turn sound unavailable', error));
    },
    play() {
      let cancelled = false;
      ready.current.then(() => {
        if (!cancelled) player.play();
      }).catch(error => console.warn('Turn sound unavailable', error));
      return () => {
        cancelled = true;
        if (player.playing) player.pause();
      };
    },
  }), [player]);
}
