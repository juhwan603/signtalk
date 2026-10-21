import type { Translation, TranslationOrigin } from './translation';
export type Lang = 'ko' | 'en';
export type Category = 'food' | 'cafe' | 'shopping' | 'transport' | 'daily';
export type Level = 1 | 2 | 3;
export type LocalText = { ko: string; en: string };
export interface Sign {
  id: string;
  text: string;
  romanization: string;
  meaning: LocalText;
  explanation?: LocalText;
  personal?: boolean;
  category: Category;
  level: Level;
  essential: boolean;
  image: string;
  vocabulary: { word: string; meaning: LocalText }[];
  culture: LocalText;
  phrase: { ko: string; en: string };
}
export interface Progress {
  signId: string;
  status: 'learned' | 'review';
  attempts: number;
  successes: number;
  reviewStep: number;
  nextReview: string | null;
  updatedAt: string;
}
export interface CollectionEntry {
  id: string;
  text: string;
  signIds: string[];
  createdAt: string;
  source: 'photo' | 'manual';
  photo?: string;
  baseSignId?: string;
  content?: Translation;
  original?: Translation;
  origin?: TranslationOrigin;
  updatedAt?: string;
}
export interface QuizResult {
  id: string;
  correct: number;
  total: number;
  bestStreak: number;
  createdAt: string;
}
export interface State {
  version: 2;
  deviceId: string;
  onboarded: boolean;
  settings: { language: Lang; level: Level; largeText: boolean; reducedMotion: boolean };
  progress: Record<string, Progress>;
  cursors: Record<string, number>;
  collection: CollectionEntry[];
  quizzes: QuizResult[];
  badges: string[];
}
export interface Question {
  signId: string;
  options: string[];
  correctId: string;
}
export interface Mission {
  id: string;
  title: LocalText;
  description: LocalText;
  current: number;
  target: number;
  icon: string;
}
