import AsyncStorage from '@react-native-async-storage/async-storage';
import type { StateStorage } from 'zustand/middleware';

/** Where the app's data lives on phones. The web version is in storage.web.ts. */
export const appStorage: StateStorage = AsyncStorage;

/** Another window changed the saved data. Only happens on the web. */
export function onExternalChange(_listener: (name: string) => void): () => void {
  return () => {};
}
