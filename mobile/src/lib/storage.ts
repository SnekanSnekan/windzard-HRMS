import type { AsyncStorageStatic } from '@react-native-async-storage/async-storage';

// Device-local key/value storage, loaded lazily so a shell without the native module still
// starts (copied from the Enterprise app's lib/storage.ts, commit c0679c14).

export type Storage = Pick<AsyncStorageStatic, 'getItem' | 'setItem' | 'removeItem'>;
let storage: Storage | null | undefined;

export function getStorage(): Storage | null {
  if (storage === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- must be catchable
      const m = require('@react-native-async-storage/async-storage') as Storage & {
        default?: Storage;
      };
      storage = m.default ?? m;
    } catch {
      storage = null;
    }
  }
  return storage;
}
