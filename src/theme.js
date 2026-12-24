import { Platform } from 'react-native';

const ink = '#121319';
const blue = '#253fff';
const lime = '#deff42';
const paper = '#f8f5e9';

export const colors = {
  ink, blue, lime,
  muted: '#454656',
  blueDark: '#1725b8',
  line: ink,
  page: paper,
  card: '#fffef8',
  illustration: blue,
  chip: lime,
  optionHover: '#fff5a3',
  correctBg: lime,
  incorrectBg: '#ff839f',
  progressTrack: '#dbd9cf',
  langActiveBg: lime,
  langActiveBorder: ink,
  langHover: '#fff5a3',
  period: '#c21c49',
};

export const fonts = {
  body: Platform.select({ web: 'Arial, system-ui, sans-serif', default: 'System' }),
  heading: 'Jersey10_400Regular',
};
