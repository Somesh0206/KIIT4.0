import {
  CROP_CATALOG,
  type BackhaulTruck,
  type LanguageCode,
  type PooledLoad,
} from './matchingEngine';

// Browser SpeechRecognition type definitions (Chrome, Edge, Safari)
export interface BrowserSpeechRecognitionEvent extends Event {
  readonly resultIndex: number;
  readonly results: SpeechRecognitionResultList;
}

export interface BrowserSpeechRecognitionErrorEvent extends Event {
  readonly error: string;
}

export interface BrowserSpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

export type BrowserSpeechRecognitionConstructor = new () => BrowserSpeechRecognition;

export function getSpeechRecognitionConstructor(): BrowserSpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: BrowserSpeechRecognitionConstructor;
    webkitSpeechRecognition?: BrowserSpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function getRecognitionLocale(lang: LanguageCode): string {
  if (lang === 'hi') return 'hi-IN';
  if (lang === 'or') return 'or-IN';
  return 'en-IN';
}

export function buildSolutionVoiceScript(
  load: PooledLoad,
  truck: BackhaulTruck,
  villageName: string,
  lang: LanguageCode
): string {
  const crop = CROP_CATALOG[load.cropId];
  const cropLabel = crop.names[lang];

  if (lang === 'hi') {
    return `ट्रक मैच हो गया! ${villageName} से ${load.weightKg} किलो ${cropLabel}, ${truck.name} में जोड़ा गया। पिकअप समय ${load.pickupWindow}। आपका शेयर किराया ${load.splitFare} रुपये है, अकेले ऑटो से ${load.savingsPercent} प्रतिशत बचत।`;
  }
  if (lang === 'or') {
    return `ଟ୍ରକ୍ ମିଳିଗଲା! ${villageName} ରୁ ${load.weightKg} କେଜି ${cropLabel}, ${truck.name} ରେ ଯୋଡ଼ାଗଲା। ପିକଅପ୍ ସମୟ ${load.pickupWindow}। ଆପଣଙ୍କ ଭାଗ ଭଡ଼ା ${load.splitFare} ଟଙ୍କା, ${load.savingsPercent} ପ୍ରତିଶତ ସଞ୍ଚୟ।`;
  }
  return `Backhaul matched! ${load.weightKg} kilograms of ${cropLabel} from ${villageName} pooled on ${truck.name}. Pickup at ${load.pickupWindow}. Your split fare is ${load.splitFare} rupees, saving ${load.savingsPercent} percent compared to a solo auto.`;
}

function pickBestVoice(
  voices: SpeechSynthesisVoice[],
  lang: LanguageCode
): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;

  const preferredPrefixes =
    lang === 'hi'
      ? ['hi-IN', 'hi', 'en-IN', 'en']
      : lang === 'or'
      ? ['or-IN', 'or', 'hi-IN', 'en-IN', 'en']
      : ['en-IN', 'en-GB', 'en-US', 'en'];

  for (const prefix of preferredPrefixes) {
    const match = voices.find((v) =>
      v.lang.toLowerCase().startsWith(prefix.toLowerCase())
    );
    if (match) return match;
  }
  return voices[0];
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function speakText(
  text: string,
  lang: LanguageCode,
  callbacks?: { onStart?: () => void; onEnd?: () => void }
): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    callbacks?.onEnd?.();
    return false;
  }

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = getRecognitionLocale(lang);
  utterance.rate = 1.02;
  utterance.pitch = 1.0;

  const voices = window.speechSynthesis.getVoices();
  const chosen = pickBestVoice(voices, lang);
  if (chosen) {
    utterance.voice = chosen;
    // If OS has no Odia voice and fell back to English voice, keep clear pronunciation
    utterance.lang = chosen.lang;
  }

  utterance.onstart = () => callbacks?.onStart?.();
  utterance.onend = () => callbacks?.onEnd?.();
  utterance.onerror = () => callbacks?.onEnd?.();

  window.speechSynthesis.speak(utterance);
  return true;
}

export function formatDurationSeconds(ms: number): string {
  const totalSec = Math.max(1, Math.round(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
