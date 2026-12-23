// ============================================
// LifeOS — Voice input (Web Speech API)
// ============================================

import { useCallback, useEffect, useRef, useState } from 'react';

/** The parts used here. TypeScript's DOM types do not include speech recognition. */
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  start: () => void;
  abort: () => void;
}

const getRecognition = (): (new () => Recognition) | undefined => {
  const w = window as unknown as Record<string, (new () => Recognition) | undefined>;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};

const ERRORS: Record<string, string> = {
  'not-allowed': 'Microphone access is blocked. Allow it in your browser settings.',
  'service-not-allowed': 'Voice input is blocked in this browser.',
  'audio-capture': 'No microphone was found.',
  'no-speech': 'Nothing was heard. Try again.',
  network: 'Voice input needs an internet connection.',
};

export function useSpeechInput(onText: (transcript: string) => void) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const active = useRef<Recognition | null>(null);
  const handler = useRef(onText);
  handler.current = onText;

  const stop = useCallback(() => {
    const recognition = active.current;
    active.current = null;
    recognition?.abort();
    setListening(false);
  }, []);

  const start = useCallback(() => {
    const Recognition = getRecognition();
    if (!Recognition) return;
    setError(null);

    const recognition = new Recognition();
    recognition.lang = 'en-US';
    recognition.continuous = false;
    recognition.interimResults = false;
    // A stopped session can still report back, so each one checks it is current.
    const isCurrent = () => active.current === recognition;
    recognition.onstart = () => isCurrent() && setListening(true);
    recognition.onend = () => {
      if (!isCurrent()) return;
      active.current = null;
      setListening(false);
    };
    recognition.onerror = (event) => {
      if (isCurrent()) setError(ERRORS[event.error] ?? 'Voice input stopped. Try again.');
    };
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript?.trim();
      if (isCurrent() && transcript) handler.current(transcript);
    };
    active.current = recognition;
    recognition.start();
  }, []);

  useEffect(() => stop, [stop]);

  return {
    supported: Boolean(getRecognition()),
    listening,
    error,
    stop,
    toggle: () => (active.current ? stop() : start()),
  };
}
