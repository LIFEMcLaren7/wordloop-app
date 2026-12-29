import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Blocks from './CubeWave';
import { capture, release } from './snapshot';
import { colors } from './theme';

export function FlipGrid({ turn, wide, pageRef, waveRef, children }) {
  const next = useRef(null);
  const [bounds, setBounds] = useState(null);
  const [pages, setPages] = useState(null);
  const width = bounds?.width ?? 0;
  const height = bounds?.height ?? 0;

  useEffect(() => {
    if (!width || !height) return;
    let disposed = false;
    const resources = [];
    const timer = setTimeout(async () => {
      // Wait for answer feedback and the new photo to settle before slicing.
      try {
        const pair = await Promise.all([pageRef.current, next.current].map(async view => {
          const image = await capture(view);
          if (disposed) release(image);
          else resources.push(image);
          return image;
        }));
        if (!disposed) setPages(pair);
      } catch (error) {
        console.warn('Could not capture page turn', error);
      }
    }, 440);
    return () => {
      disposed = true;
      clearTimeout(timer);
      resources.forEach(release);
    };
  }, [width, height, pageRef]);

  return (
    <View pointerEvents="none" aria-hidden style={styles.bounds}
      onLayout={event => setBounds(event.nativeEvent.layout)}>
      <View style={{ opacity: 0 }} collapsable={false}>
        <View ref={next} collapsable={false} style={styles.page}>{children}</View>
      </View>
      {pages && <Blocks {...{ turn, pages, width, height, waveRef, columns: wide ? 12 : 8 }} />}
    </View>
  );
}

const styles = StyleSheet.create({
  bounds: { position: 'absolute', left: -6, right: -6, bottom: -6, top: 0, overflow: 'hidden' },
  page: { paddingHorizontal: 6, paddingBottom: 6, backgroundColor: colors.page },
});
