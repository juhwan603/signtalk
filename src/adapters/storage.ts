import { Preferences } from '@capacitor/preferences';
import { Capacitor } from '@capacitor/core';
import type { ProgressRepository } from '../domain/ports';
import type { State } from '../domain/types';
import { stateSchema, MAX_STATE_BYTES } from '../domain/schema';
const KEY = 'signtalk.state.v1';
export class DeviceStorage implements ProgressRepository {
  private queue: Promise<unknown> = Promise.resolve();
  async load() {
    const raw = Capacitor.isNativePlatform()
      ? (await Preferences.get({ key: KEY })).value
      : localStorage.getItem(KEY);
    if (!raw) return null;
    return stateSchema.parse(JSON.parse(raw));
  }
  save(state: State): Promise<void> {
    const json = JSON.stringify(stateSchema.parse(state));
    if (new TextEncoder().encode(json).length > MAX_STATE_BYTES) throw new Error('STORAGE_LIMIT');
    // Serialize native asynchronous writes so an older state cannot overwrite a newer one.
    const task = this.queue
      .catch(() => {})
      .then(async () => {
        if (Capacitor.isNativePlatform()) await Preferences.set({ key: KEY, value: json });
        else localStorage.setItem(KEY, json);
      });
    this.queue = task;
    return task;
  }
  async clear() {
    await this.queue.catch(() => {});
    if (Capacitor.isNativePlatform()) await Preferences.remove({ key: KEY });
    else localStorage.removeItem(KEY);
  }
}
