import type { State } from '../domain/types';
export const newState = (): State => ({
  version: 1,
  deviceId: crypto.randomUUID(),
  onboarded: false,
  settings: { language: 'en', level: 1, largeText: false, reducedMotion: false },
  progress: {},
  cursors: {},
  collection: [],
  quizzes: [],
  badges: [],
});
