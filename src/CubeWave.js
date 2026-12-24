import { Animated, StyleSheet } from 'react-native';
import { colors } from './theme';

function shadow(color) {
  const rgb = parseInt(color.slice(1), 16);
  const channels = [rgb >> 16, (rgb >> 8) & 255, rgb & 255];
  return 'rgb(' + channels.map(channel => Math.round(channel * .7)).join(',') + ')';
}

export default function Blocks({ turn, tracks, size }) {
  return tracks.map(({ start, duration, angle, scale, lift, tiles, color }, diagonal) => {
    const inputRange = angle.map((_, i) => start + duration * i / (angle.length - 1));
    const tween = outputRange => turn.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });
    const translateY = tween(lift.map(h => -h));
    const zoom = tween(scale);
    // Fold the parent scale into each face's displacement about the axle.
    // Only two native views per cube, with shared motion and flat shading.
    return [0, 90].map(offset => {
      const degrees = angle.map(a => offset - a);
      const translateX = tween(degrees.map((a, i) => Math.sin(a * Math.PI / 180) * size * scale[i] / 2));
      const rotateY = tween(degrees.map(a => a + 'deg'));
      const backgroundColor = offset ? shadow(color) : color;
      return tiles.map(({ left, top }, i) => (
        <Animated.View key={diagonal + '-' + offset + '-' + i} style={[styles.face, {
          left, top, width: size, height: size, backgroundColor,
          transform: [{ translateY }, { translateX }, { scale: zoom }, { perspective: size * 6 }, { rotateY }],
        }]} />
      ));
    });
  });
}

const styles = StyleSheet.create({
  face: { position: 'absolute', borderWidth: 1, borderColor: colors.ink },
});
