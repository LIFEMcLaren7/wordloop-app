import { captureRef, releaseCapture } from 'react-native-view-shot';

export const capture = view => captureRef(view, { format: 'png', result: 'tmpfile' });
export const release = uri => releaseCapture(uri);
