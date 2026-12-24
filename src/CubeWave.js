import { Animated, StyleSheet, View } from 'react-native';
import { colors } from './theme';

export default function Blocks({ turn, tiles, tracks, size }) {
  const motion = tracks.map(({ start, duration, angle, scale, lift }) => {
    const inputRange = angle.map((_, i) => start + duration * i / (angle.length - 1));
    const tween = outputRange => turn.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });
    // Rotate both faces around a common axle half a block behind the front.
    const face = offset => {
      const degrees = angle.map(a => offset - a);
      return {
        x: tween(degrees.map(a => Math.sin(a * Math.PI / 180) * size / 2)),
        rotation: tween(degrees.map(a => a + 'deg')),
      };
    };
    return {
      y: tween(lift.map(h => -h)), scale: tween(scale), front: face(0), side: face(90),
    };
  });

  return tiles.map(({ left, top, color, diagonal }, i) => {
    const block = motion[diagonal];
    return (
      <Animated.View key={i} style={{
        position: 'absolute', left, top, width: size, height: size,
        transform: [{ translateY: block.y }, { scale: block.scale }],
      }}>
        {[block.front, block.side].map((face, index) => (
          <Animated.View key={index} style={[styles.face, {
            backgroundColor: color,
            transform: [{ perspective: size * 6 }, { translateX: face.x }, { rotateY: face.rotation }],
          }]}>
            {index === 1 && <View style={styles.shade} />}
          </Animated.View>
        ))}
      </Animated.View>
    );
  });
}

const styles = StyleSheet.create({
  face: {
    ...StyleSheet.absoluteFill, borderWidth: 1, borderColor: colors.ink,
    boxShadow: 'inset 0 3px 0 rgba(255,255,255,0.4), inset 0 -4px 0 rgba(0,0,30,0.2)',
  },
  shade: { flex: 1, backgroundColor: 'rgba(12, 10, 46, 0.32)' },
});
