import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Image, StyleSheet, View } from 'react-native';
import { colors } from './theme';

export function useReducedMotion() {
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then(value => {
      if (active) setReduced(value);
    });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      active = false;
      subscription?.remove();
    };
  }, []);
  return reduced;
}

const stars = [
  ['8%', '18%', 20, '#fff'],
  ['16%', '35%', 9, colors.lime],
  ['88%', '66%', 21, '#ffdb2c'],
  ['81%', '82%', 12, '#fff'],
  ['4%', '53%', 8, '#7deeff'],
  ['93%', '45%', 9, '#fff'],
];

function VictoryBurst() {
  const [burst] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const animation = Animated.timing(burst, { toValue: 1, duration: 380, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [burst]);
  return Array.from({ length: 16 }, (_, i) => {
    const angle = i * Math.PI / 8;
    const radius = i % 2 ? 130 : 172;
    return (
      <Animated.View key={i} style={{
        position: 'absolute', width: 8, height: 8,
        backgroundColor: [colors.lime, '#ff6493', '#fff', '#ffcf26'][i % 4],
        opacity: burst.interpolate({ inputRange: [0, 0.65, 1], outputRange: [1, 1, 0] }),
        transform: [
          { translateX: Animated.multiply(burst, radius * Math.cos(angle)) },
          { translateY: Animated.multiply(burst, radius * Math.sin(angle)) },
          { rotate: burst.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] }) },
        ],
      }} />
    );
  });
}

export function PictureStage({ source, height, reduced, color, correct, children }) {
  const [float] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(Animated.sequence([1, 0].map(toValue =>
      Animated.timing(float, { toValue, duration: 950, isInteraction: false, useNativeDriver: true })
    )));
    loop.start();
    return () => loop.stop();
  }, [float, reduced]);
  const [reaction] = useState(() => new Animated.Value(0));
  useEffect(() => {
    reaction.setValue(0);
    if (correct == null || reduced) return;
    const response = Animated.timing(reaction, { toValue: 1, duration: correct ? 390 : 690, useNativeDriver: true });
    response.start();
    return () => response.stop();
  }, [reaction, correct, reduced]);
  const wiggle = reaction.interpolate({
    inputRange: [0, 0.16, 0.34, 0.5, 0.7, 1],
    outputRange: [0, -9, 8, -5, 3, 0],
  });
  const jump = reaction.interpolate({ inputRange: [0, 0.35, 0.68, 1], outputRange: [0, -32, 0, 0] });
  const size = Math.min(80, Math.round(height * 0.32));
  return (
    <View style={[art.stage, { height, backgroundColor: color ?? colors.blue }]}>
      {correct != null && (
        <Animated.View style={[StyleSheet.absoluteFill, {
          backgroundColor: correct ? '#00df88' : '#ff3161',
          opacity: reduced ? 1 : reaction.interpolate({ inputRange: [0, 0.22, 0.8, 1], outputRange: [0, 1, 1, 0] }),
        }]} />
      )}
      {stars.map(([left, top, width, tintColor], i) => (
        <Animated.Image key={i} accessible={false} source={require('../assets/pixels/spark.png')}
          style={{ position: 'absolute', left, top, width, height: width, tintColor,
            transform: reduced ? [] : [
              { translateY: float.interpolate({ inputRange: [0, 1], outputRange: i % 2 ? [8, -5] : [-6, 6] }) },
              { translateX: correct === false ? wiggle : 0 },
              { rotate: float.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '90deg'] }) },
              { scale: reaction.interpolate({ inputRange: [0, 0.4, 1], outputRange: [1, correct ? 1.8 : 0.2, 1] }) },
            ],
            opacity: reduced ? 1 : float.interpolate({ inputRange: [0, 1], outputRange: i % 2 ? [1, 0.35] : [0.35, 1] }) }} />
      ))}
      <View style={art.frame}>
        <Image source={source} style={art.photo} accessibilityLabel="Picture clue" resizeMode="contain" />
      </View>
      {children}
      <Animated.Image accessible={false} source={require('../assets/pixels/buddy.png')}
        style={{ position: 'absolute', left: '4%', bottom: 10, width: size, height: size * 22 / 24,
          transform: [
            { translateY: correct ? jump : reduced ? 0 : Animated.multiply(float, -10) },
            { translateX: correct === false ? wiggle : 0 },
            { rotate: reduced ? '0deg' : float.interpolate({ inputRange: [0, 1], outputRange: ['-5deg', '6deg'] }) },
          ] }} />
      <Animated.Image accessible={false} source={require('../assets/pixels/heart.png')}
        style={{ position: 'absolute', right: '7%', top: '12%', width: size / 2, height: size * 0.42,
          transform: [
            { scale: reduced ? 1 : float.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.15] }) },
            { translateY: reaction.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, correct ? -10 : 24, 0] }) },
            { rotate: correct === false ? '-22deg' : '0deg' },
          ] }} />
      {correct && !reduced && <VictoryBurst />}
    </View>
  );
}

const art = StyleSheet.create({
  stage: { backgroundColor: colors.blue, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  frame: {
    height: '84%', aspectRatio: 1, maxWidth: '74%', padding: 5,
    backgroundColor: colors.card, borderColor: colors.ink, borderWidth: 3,
    boxShadow: '4px 4px 0 #11121b',
  },
  photo: { width: '100%', height: '100%' },
});
