import { useImperativeHandle } from 'react';
import { Animated, Image, StyleSheet } from 'react-native';
import { colors } from './theme';

export default function Blocks({ turn, pages, columns, width, height, waveRef = null }) {
  useImperativeHandle(waveRef, () => ({ start() {} }));
  const w = width / columns;
  const rows = Math.ceil(height / w);
  const h = height / rows;
  const angles = [0, 3, 12, 26, 45, 66, 82, 90, 87, 90];
  const faces = Array.from({ length: rows + columns - 1 }, (_, d) => {
    const delay = .6 * d / (rows + columns - 2);
    const inputRange = angles.map((_, i) => delay + .4 * i / (angles.length - 1));
    const tween = outputRange => turn.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });
    const scaleX = tween(angles.map(a => .99 / (Math.sin(a * Math.PI / 180) + Math.cos(a * Math.PI / 180))));
    return [0, 90].map(offset => {
      const degrees = angles.map(a => offset - a);
      const translateX = tween(degrees.map(a => {
        const s = Math.sin(a * Math.PI / 180);
        return w / 2 * s / (Math.abs(s) + Math.cos(a * Math.PI / 180));
      }));
      const rotateY = tween(degrees.map(a => a + 'deg'));
      return {
        translateX, scaleX, rotateY,
        opacity: tween(degrees.map(a => .38 * Math.abs(Math.sin(a * Math.PI / 180)))),
      };
    });
  });
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.page,
      opacity: turn.interpolate({ inputRange: [0, .01], outputRange: [0, 1], extrapolate: 'clamp' }) }]}>
      {Array.from({ length: columns * rows }, (_, i) => {
        const col = i % columns, row = Math.floor(i / columns);
        const left = col * w, top = row * h;
        return faces[col + row].map(({ translateX, scaleX, rotateY, opacity }, side) => (
          <Animated.View key={i * 2 + side} style={{ position: 'absolute', left, top,
            width: w, height: h, overflow: "hidden", transform: [{ translateX }, { scaleX }, { rotateY }] }}>
            <Image source={{ uri: pages[side] }} fadeDuration={0} resizeMode="stretch"
              style={{ position: 'absolute', left: -left, top: -top, width, height }} />
            <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'black', opacity }]} />
          </Animated.View>
        ));
      })}
    </Animated.View>
  );
}
