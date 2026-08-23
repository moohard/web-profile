import { router } from '@inertiajs/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { store } from '@/actions/App/Http/Controllers/Public/TextToSpeechController';
import { readableContent, speechChunks } from '@/lib/readable-content';

export type ReaderSource = 'automatic' | 'natural' | 'browser';
export type ReaderStatus =
    'idle' | 'loading' | 'playing' | 'paused' | 'ended' | 'error';

const SOURCE_KEY = 'content-reader-source';
const RATE_KEY = 'content-reader-rate';
const ALLOWED_RATES = [0.75, 1, 1.25, 1.5] as const;

function xsrfToken(): string {
    const match = document.cookie.match(/XSRF-TOKEN=([^;]+)/);

    return match ? decodeURIComponent(match[1]) : '';
}

function languageFor(locale: string): string {
    return locale.toLowerCase().startsWith('en') ? 'en-US' : 'id-ID';
}

function storedSource(): ReaderSource {
    if (typeof window === 'undefined') {
        return 'automatic';
    }

    const value = window.localStorage.getItem(SOURCE_KEY);

    return value === 'natural' || value === 'browser' ? value : 'automatic';
}

function storedRate(): number {
    if (typeof window === 'undefined') {
        return 1;
    }

    const value = Number(window.localStorage.getItem(RATE_KEY));

    return ALLOWED_RATES.includes(value as (typeof ALLOWED_RATES)[number])
        ? value
        : 1;
}

type UseContentReaderOptions = {
    title: string;
    html: string;
    locale: string;
    naturalAvailable: boolean;
};

export function useContentReader({
    title,
    html,
    locale,
    naturalAvailable,
}: UseContentReaderOptions) {
    const [source, setSourceState] = useState<ReaderSource>(storedSource);
    const [rate, setRateState] = useState<number>(storedRate);
    const [status, setStatus] = useState<ReaderStatus>('idle');
    const [activeSource, setActiveSource] = useState<
        'natural' | 'browser' | null
    >(null);
    const [fellBack, setFellBack] = useState(false);
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
    const abortRef = useRef<AbortController | null>(null);
    const objectUrlRef = useRef<string | null>(null);
    const operationRef = useRef(0);

    const releaseAudio = useCallback(() => {
        const audio = audioRef.current;

        if (audio) {
            audio.pause();
            audio.removeAttribute('src');
            audio.load();
            audioRef.current = null;
        }

        if (objectUrlRef.current) {
            URL.revokeObjectURL(objectUrlRef.current);
            objectUrlRef.current = null;
        }
    }, []);

    const stop = useCallback(() => {
        operationRef.current += 1;
        abortRef.current?.abort();
        abortRef.current = null;
        releaseAudio();

        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            window.speechSynthesis.cancel();
        }

        utteranceRef.current = null;
        setStatus('idle');
        setActiveSource(null);
        setFellBack(false);
    }, [releaseAudio]);

    const speakWithBrowser = useCallback(
        (text: string, operation: number, fallback = false) => {
            if (!('speechSynthesis' in window)) {
                setStatus('error');
                setActiveSource(null);

                return;
            }

            const chunks = speechChunks(text);
            const language = languageFor(locale);
            let index = 0;

            setFellBack(fallback);
            setActiveSource('browser');
            setStatus('playing');

            const speakNext = () => {
                if (
                    operation !== operationRef.current ||
                    index >= chunks.length
                ) {
                    if (operation === operationRef.current) {
                        utteranceRef.current = null;
                        setStatus('ended');
                    }

                    return;
                }

                const utterance = new SpeechSynthesisUtterance(chunks[index]);
                const matchingVoice = window.speechSynthesis
                    .getVoices()
                    .find((voice) =>
                        voice.lang
                            .toLowerCase()
                            .startsWith(language.slice(0, 2).toLowerCase()),
                    );

                utterance.lang = language;
                utterance.rate = rate;
                utterance.voice = matchingVoice ?? null;
                utterance.onend = () => {
                    index += 1;
                    speakNext();
                };
                utterance.onerror = () => {
                    if (operation === operationRef.current) {
                        setStatus('error');
                    }
                };
                utteranceRef.current = utterance;
                window.speechSynthesis.speak(utterance);
            };

            speakNext();
        },
        [locale, rate],
    );

    const playNatural = useCallback(
        async (text: string, operation: number) => {
            setStatus('loading');
            setActiveSource('natural');
            setFellBack(false);

            const controller = new AbortController();
            abortRef.current = controller;

            try {
                const response = await fetch(store.url(), {
                    method: 'POST',
                    credentials: 'same-origin',
                    signal: controller.signal,
                    headers: {
                        'Content-Type': 'application/json',
                        Accept: 'audio/mpeg, application/json',
                        'X-Requested-With': 'XMLHttpRequest',
                        'X-XSRF-TOKEN': xsrfToken(),
                    },
                    body: JSON.stringify({ input: text }),
                });

                if (!response.ok) {
                    throw new Error(`TTS request failed: ${response.status}`);
                }

                const blob = await response.blob();

                if (operation !== operationRef.current) {
                    return;
                }

                const objectUrl = URL.createObjectURL(blob);
                const audio = new Audio(objectUrl);
                objectUrlRef.current = objectUrl;
                audioRef.current = audio;
                audio.playbackRate = rate;
                audio.onplay = () => setStatus('playing');
                audio.onended = () => setStatus('ended');
                audio.onerror = () => {
                    if (operation !== operationRef.current) {
                        return;
                    }

                    releaseAudio();

                    if (source === 'automatic') {
                        speakWithBrowser(text, operation, true);
                    } else {
                        setStatus('error');
                        setActiveSource(null);
                    }
                };
                await audio.play();
            } catch {
                if (
                    controller.signal.aborted ||
                    operation !== operationRef.current
                ) {
                    return;
                }

                releaseAudio();

                if (source === 'automatic') {
                    speakWithBrowser(text, operation, true);
                } else {
                    setStatus('error');
                    setActiveSource(null);
                }
            } finally {
                if (operation === operationRef.current) {
                    abortRef.current = null;
                }
            }
        },
        [rate, releaseAudio, source, speakWithBrowser],
    );

    const play = useCallback(() => {
        if (status === 'paused') {
            if (activeSource === 'natural') {
                void audioRef.current?.play();
            } else if ('speechSynthesis' in window) {
                window.speechSynthesis.resume();
                setStatus('playing');
            }

            return;
        }

        stop();
        const operation = operationRef.current;
        const text = readableContent(title, html);

        if (!text) {
            setStatus('error');

            return;
        }

        if (source === 'natural' && !naturalAvailable) {
            setStatus('error');
            setActiveSource(null);

            return;
        }

        if (
            source === 'browser' ||
            (source === 'automatic' && !naturalAvailable)
        ) {
            speakWithBrowser(text, operation);

            return;
        }

        void playNatural(text, operation);
    }, [
        activeSource,
        html,
        naturalAvailable,
        playNatural,
        source,
        speakWithBrowser,
        status,
        stop,
        title,
    ]);

    const pause = useCallback(() => {
        if (activeSource === 'natural') {
            audioRef.current?.pause();
        } else if ('speechSynthesis' in window) {
            window.speechSynthesis.pause();
        }

        setStatus('paused');
    }, [activeSource]);

    const setSource = useCallback(
        (value: ReaderSource) => {
            stop();
            setSourceState(value);
            window.localStorage.setItem(SOURCE_KEY, value);
        },
        [stop],
    );

    const setRate = useCallback((value: number) => {
        const nextRate = ALLOWED_RATES.includes(
            value as (typeof ALLOWED_RATES)[number],
        )
            ? value
            : 1;

        setRateState(nextRate);
        window.localStorage.setItem(RATE_KEY, String(nextRate));

        if (audioRef.current) {
            audioRef.current.playbackRate = nextRate;
        }
    }, []);

    useEffect(() => {
        const removeStartListener = router.on('start', stop);

        return () => {
            removeStartListener();
            stop();
        };
    }, [stop]);

    useEffect(() => stop, [html, locale, stop, title]);

    return {
        activeSource,
        browserAvailable:
            typeof window !== 'undefined' && 'speechSynthesis' in window,
        fellBack,
        naturalAvailable,
        pause,
        play,
        rate,
        setRate,
        setSource,
        source,
        status,
        stop,
    };
}
