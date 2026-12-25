import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { createStateStore } from './persistence';

const adapter = Platform.OS === 'web'
  ? {
      getItem: key => globalThis.localStorage.getItem(key),
      setItem: (key, value) => globalThis.localStorage.setItem(key, value),
    }
  : AsyncStorage;

const store = createStateStore(adapter);
export const loadState = store.load;
export const saveState = store.save;
