import { signRepository } from '../data/signs';
import { DeviceStorage } from '../adapters/storage';
import { SpeechPlayer } from '../adapters/speech';
export const services = {
  signs: signRepository,
  progress: new DeviceStorage(),
  speech: new SpeechPlayer(),
};
