import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

/**
 * Read-aloud narration using the browser's built-in speech synthesis. It runs on the
 * viewer's own device: no account, no network request, no audio files to ship.
 */

export function narrationSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
}

/** Prefer a natural-sounding local English voice when the device offers one. */
function pickVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices().filter((voice) => voice.lang.toLowerCase().startsWith("en"));
  const preferred = ["Samantha", "Daniel", "Karen", "Google UK English Female", "Google US English", "Microsoft Aria", "Microsoft Jenny"];
  for (const name of preferred) {
    const match = voices.find((voice) => voice.name.includes(name));
    if (match) return match;
  }
  return voices.find((voice) => voice.localService) ?? voices[0];
}

/** Numbers and symbols written for the eye, respelled for the ear. */
export function forSpeech(text: string): string {
  return text
    .replace(/\s*\.\.\.\s*/g, ", and so on, ")
    .replace(/(\d)\s*\+\s*(?=\d)/g, "$1 plus ")
    .replace(/(\d)\s*=\s*(?=\d)/g, "$1 equals ")
    .replace(/(\d)\s*-\s*(?=\d)/g, "$1 minus ")
    .replace(/\b2n\b/g, "2 n")
    .replace(/\s+,/g, ",")
    .replace(/,\s*,/g, ",");
}

export interface Narrator {
  readonly supported: boolean;
  /** True while an utterance is being spoken. */
  readonly speaking: boolean;
  /**
   * Speak `text`, replacing anything being spoken. `onDone` fires when this utterance ends
   * on its own (`true`) or fails (`false`); it does not fire when it is replaced or stopped.
   */
  speak(text: string, onDone?: (finished: boolean) => void): void;
  stop(): void;
}

export function useNarrator(): Narrator {
  const supported = useSyncExternalStore(
    () => () => undefined,
    narrationSupported,
    () => false,
  );
  const [speaking, setSpeaking] = useState(false);
  // The utterance that is allowed to report back; a replaced one must stay silent.
  const current = useRef<SpeechSynthesisUtterance | null>(null);

  const stop = useCallback(() => {
    current.current = null;
    if (narrationSupported()) window.speechSynthesis.cancel();
    setSpeaking(false);
  }, []);

  const speak = useCallback((text: string, onDone?: (finished: boolean) => void) => {
    if (!narrationSupported()) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(forSpeech(text));
    const voice = pickVoice();
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang ?? "en-US";
    utterance.rate = 0.96;
    const finish = (natural: boolean) => {
      if (current.current !== utterance) return;
      current.current = null;
      setSpeaking(false);
      onDone?.(natural);
    };
    utterance.onend = () => finish(true);
    utterance.onerror = () => finish(false);
    current.current = utterance;
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }, []);

  // Never keep talking after the view that asked for it is gone.
  useEffect(() => stop, [stop]);

  return { supported, speaking, speak, stop };
}
