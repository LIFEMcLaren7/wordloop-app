import { memo, useMemo, useState } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';
import { palette } from './palette';
import { shuffle } from './study';
import Blocks from './CubeWave';
import { colors } from './theme';

// The middle of each turn crosses the edge of the incoming page.
const sweep = 0.72;
const pivot = (1 - sweep) * 0.4;
const bleed = 6;

const Wave = memo(function Wave({ turn, width, height, wide, waveRef }) {
  const [swatches] = useState(() => shuffle(palette));
  const columns = wide ? 12 : 8;
  const size = width / columns;
  const rows = Math.ceil(height / size);
  // All blocks on a diagonal share a clock. The small recoil is part of
  // the last third of the turn, with no extra pause between questions.
  const tracks = Array.from({ length: rows + columns - 1 }, (_, i) => {
    const start = sweep * (i + 1) * size / (width + height);
    return {
      start, duration: 1 - sweep,
      color: swatches[i % swatches.length],
      tiles: [],
      angle: [0, 3, 12, 26, 45, 66, 82, 90, 85, 89, 90],
      scale: [0, .42, .80, .85, .82, .86, .95, 1.02, .94, .54, 0],
      lift: [0, 0, 1, 2, 3, 2, 1, -1, 1, 0, 0],
    };
  });
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      tracks[row + col].tiles.push({ left: col * size, top: row * size });
    }
  }
  return <Blocks {...{ turn, tracks, size, width, height, waveRef }} />;
});

export function FlipGrid({ turn, wide, waveRef, children }) {
  const [bounds, setBounds] = useState(null);
  const [incoming, setIncoming] = useState(0);
  const width = bounds?.width ?? 0;
  const height = Math.max(bounds?.height ?? 0, incoming);
  const span = width + height;
  return (
    <View pointerEvents="none" aria-hidden style={styles.bounds}
      onLayout={event => setBounds(event.nativeEvent.layout)}>
      {width > 0 && (
        <View style={{ width, height, overflow: 'hidden' }}>
          <Reveal turn={turn} span={span}>
            <View onLayout={event => setIncoming(event.nativeEvent.layout.height)}
              style={{ width, paddingHorizontal: bleed, paddingBottom: bleed }}>
              {children}
            </View>
          </Reveal>
          <Wave waveRef={waveRef} turn={turn} width={width} height={height} wide={wide} />
        </View>
      )}
    </View>
  );
}

function Reveal({ turn, span, children }) {
  // A triangle clips the page directly on web, keeping the text pixel-aligned.
  const edge = useMemo(() => turn.interpolate({
    inputRange: [pivot, pivot + sweep],
    outputRange: [0, span],
    extrapolate: 'clamp',
  }), [turn, span]);
  if (Platform.OS === 'web') {
    const clipPath = edge.interpolate({
      inputRange: [0, span],
      outputRange: ['polygon(0px 0px, 0px 0px, 0px 0px)', `polygon(0px 0px, ${span}px 0px, 0px ${span}px)`],
    });
    const webMask = { backgroundColor: colors.page, clipPath };
    return (
      <Animated.View style={[StyleSheet.absoluteFill, webMask]}>
        {children}
      </Animated.View>
    );
  }
  // Native: move a 45° clipping edge and apply the inverse transform inside.
  const shift = Animated.subtract(Animated.divide(edge, Math.SQRT2), span);
  return (
    <Animated.View style={{
      position: 'absolute', left: -span, top: -span, width: span * 2, height: span * 2,
      overflow: 'hidden', backgroundColor: colors.page,
      transform: [{ rotate: '-45deg' }, { translateY: shift }],
    }}>
      <Animated.View style={[StyleSheet.absoluteFill, {
        transform: [{ translateY: Animated.multiply(shift, -1) }, { rotate: '45deg' }],
      }]}>
        <View style={{ position: 'absolute', top: span, left: span }}>{children}</View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bounds: { position: 'absolute', left: -bleed, right: -bleed, bottom: -bleed, top: 0 },
});
