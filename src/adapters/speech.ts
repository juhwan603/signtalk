import { Capacitor } from '@capacitor/core';
import { TextToSpeech } from '@capacitor-community/text-to-speech';
import type { PronunciationPlayer } from '../domain/ports';
export class SpeechPlayer implements PronunciationPlayer {
  async speak(text: string) {
    if (Capacitor.isNativePlatform()) {
      if (!(await TextToSpeech.isLanguageSupported({ lang: 'ko-KR' })).supported)
        throw new Error('NO_KOREAN_VOICE');
      await TextToSpeech.stop();
      await TextToSpeech.speak({ text, lang: 'ko-KR', rate: 0.85 });
      return;
    }
    if (!('speechSynthesis' in window)) throw new Error('NO_SPEECH');
    window.speechSynthesis.cancel();
    const voices = window.speechSynthesis.getVoices();
    const voice = voices.find((v) => v.lang.startsWith('ko'));
    if (voices.length && !voice) throw new Error('NO_KOREAN_VOICE');
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'ko-KR';
    utterance.rate = 0.85;
    if (voice) utterance.voice = voice;
    await new Promise<void>((resolve, reject) => {
      utterance.onend = () => resolve();
      utterance.onerror = (e) =>
        e.error === 'canceled' || e.error === 'interrupted'
          ? resolve()
          : reject(new Error('SPEECH_ERROR'));
      window.speechSynthesis.speak(utterance);
    });
  }
  async stop() {
    if (Capacitor.isNativePlatform()) await TextToSpeech.stop();
    else if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  }
}
