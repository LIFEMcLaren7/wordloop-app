import { useEffect, useState } from 'react';

const sound = require('../assets/turn.wav');

function createChime() {
  let context;
  let buffer;
  return {
    prepare() {
      // Mobile browsers require activation in the tap/key handler itself.
      if (!window.AudioContext) return;
      try {
        if (!context || context.state === 'closed') context = new AudioContext();
      } catch {
        return; // Use the media element fallback if audio contexts are unavailable.
      }
      if (context.state !== 'running') context.resume().catch(() => {});
      buffer ??= fetch(sound)
        .then(response => response.arrayBuffer())
        .then(data => context.decodeAudioData(data))
        .catch(() => { buffer = null; });
    },
    play() {
      let cancelled = false;
      let source;
      Promise.resolve(buffer).then(decoded => {
        if (cancelled) return;
        if (!decoded || context.state !== 'running') {
          source = new Audio(sound);
          return source.play();
        }
        // Each turn gets a fresh playback cursor on the same decoded clip.
        source = context.createBufferSource();
        source.buffer = decoded;
        source.connect(context.destination);
        source.start();
      }).catch(error => console.warn('Turn sound unavailable', error));
      return () => {
        cancelled = true;
        if (source instanceof Audio) source.pause();
        else source?.stop();
      };
    },
    close() {
      context?.close();
      context = null;
      buffer = null;
    },
  };
}

export function useTurnSound() {
  const [chime] = useState(createChime);
  useEffect(() => () => chime.close(), [chime]);
  return chime;
}
