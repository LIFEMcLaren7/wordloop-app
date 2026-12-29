import { requireNativeView, requireOptionalNativeModule } from 'expo';
import { useImperativeHandle, useRef } from 'react';
import { StyleSheet } from 'react-native';
import Fallback from './CubeWave.js';

const Wave = requireOptionalNativeModule('WordloopWave') && requireNativeView('WordloopWave');

export default function IOSBlocks({ waveRef, turn, tracks, size }) {
  const native = useRef(null);
  useImperativeHandle(waveRef, () => ({
    start(ms) {
      native.current?.start(tracks.map(track => track.color), size, ms / 1000);
    },
  }));
  return Wave ? <Wave ref={native} style={StyleSheet.absoluteFill} /> : <Fallback {...{ turn, tracks, size }} />;
}
