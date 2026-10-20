import type { Sign, State } from './types';
export interface SignRepository {
  all(): readonly Sign[];
  get(id: string): Sign | undefined;
}
export interface ProgressRepository {
  load(): Promise<State | null>;
  save(state: State): Promise<void>;
  clear(): Promise<void>;
}
export interface OcrReader {
  read(jpegDataUrl: string, consent: boolean): Promise<string>;
}
export interface PronunciationPlayer {
  speak(text: string): Promise<void>;
  stop(): Promise<void>;
}
