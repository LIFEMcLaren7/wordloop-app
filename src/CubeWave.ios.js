import { requireNativeView, requireOptionalNativeModule } from 'expo';
import { useImperativeHandle, useRef } from 'react';
import { StyleSheet } from 'react-native';
import Fallback from './CubeWave.js';

const Wave = requireOptionalNativeModule('WordloopWave') && requireNativeView('WordloopWave');

export default function IOSBlocks({ waveRef, ...props }) {
  const native = useRef(null);
  useImperativeHandle(waveRef, () => ({
    start(ms) {
      native.current?.start(props.tracks.map(track => track.color), props.size, ms / 1000);
    },
  }));
  return Wave ? <Wave ref={native} style={StyleSheet.absoluteFill} /> : <Fallback {...props} />;
}
