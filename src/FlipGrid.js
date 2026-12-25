import { memo, useMemo } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { colors } from './theme';

// Reveal the actual next question; a short pixel-shaped edge bridges the
// two illustration palettes instead of generating random-colored cubes.
// Opacity and transforms only: there is no per-frame layout or JS canvas.
export const FlipGrid = memo(function FlipGrid({ turn, fromColor, toColor, children }) {
  const motion = useMemo(() => {
    const interpolate = (inputRange, outputRange) => turn.interpolate({
      inputRange, outputRange, extrapolate: 'clamp',
    });
    return {
      opacity: interpolate([0, .24, .76, 1], [0, 0, 1, 1]),
      y: interpolate([0, .24, 1], [12, 12, 0]),
      edge: [0, 1, 2, 3].map(index => {
        const offset = index * .055;
        return {
          opacity: interpolate([.1 + offset, .3 + offset, .63 + offset, .82 + offset], [0, .88, .65, 0]),
          scaleX: interpolate([.1 + offset, .4 + offset, .82 + offset], [.05, 1, .05]),
          translateY: interpolate([0, 1], [-14, 26]),
        };
      }),
    };
  }, [turn]);
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      aria-hidden style={styles.layer}>
      <Animated.View style={[styles.incoming, {
        opacity: motion.opacity, transform: [{ translateY: motion.y }],
      }]}>
        {children}
      </Animated.View>
      <View style={styles.edge} pointerEvents="none">
        {[fromColor, fromColor, toColor, toColor].map((color, index) => (
          <Animated.View key={index} style={[styles.pixel, {
            backgroundColor: color ?? colors.illustration,
            marginLeft: index * 15,
            opacity: motion.edge[index].opacity,
            transform: [{ scaleX: motion.edge[index].scaleX }, { translateY: motion.edge[index].translateY }],
          }]} />
        ))}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFillObject, backgroundColor: 'transparent' },
  incoming: { minHeight: '100%', backgroundColor: colors.card },
  edge: { position: 'absolute', left: 0, right: 0, top: '33%', overflow: 'hidden' },
  pixel: { height: 8, width: '92%', borderWidth: 1, borderColor: colors.ink },
});
