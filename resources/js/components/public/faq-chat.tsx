import { usePage } from '@inertiajs/react';
import { MessageCircleQuestion, Send, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { SpamGuardFields } from '@/components/public/spam-guard-fields';

type ChatMessage = { role: 'user' | 'assistant'; content: string };

const WELCOME =
    'Assalamualaikum! Saya asisten virtual PA Penajam. Silakan tanyakan prosedur berperkara, biaya, jadwal sidang, atau layanan lainnya.';

function xsrfToken(): string {
    const match = document.cookie.match(/XSRF-TOKEN=([^;]+)/);

    return match ? decodeURIComponent(match[1]) : '';
}

function sessionId(): string {
    let id = window.sessionStorage.getItem('faq-chat-session');

    if (!id) {
        id = window.crypto.randomUUID();
        window.sessionStorage.setItem('faq-chat-session', id);
    }

    return id;
}

/** Chatbot FAQ berbasis AI, grounding ke konten halaman layanan (task FaqAnswer). */
export function FaqChat() {
    const { faqChatEnabled } = usePage().props as unknown as {
        faqChatEnabled?: boolean;
    };
    const [open, setOpen] = useState(false);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [website, setWebsite] = useState('');
    const [startedAt, setStartedAt] = useState(0);
    const [turnstileToken, setTurnstileToken] = useState('');
    const scrollRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
    }, [messages, loading, open]);

    if (!faqChatEnabled) {
        return null;
    }

    async function send() {
        const question = input.trim();

        if (!question || loading) {
            return;
        }

        const history = messages.slice(-6);
        setMessages((current) => [
            ...current,
            { role: 'user', content: question },
        ]);
        setInput('');
        setLoading(true);

        try {
            const response = await fetch('/faq-chat', {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-XSRF-TOKEN': xsrfToken(),
                },
                body: JSON.stringify({
                    message: question,
                    session_id: sessionId(),
                    history,
                    website,
                    form_started_at: startedAt,
                    turnstile_token: turnstileToken,
                }),
            });

            if (response.status === 429) {
                setMessages((current) => [
                    ...current,
                    {
                        role: 'assistant',
                        content:
                            'Terlalu banyak pertanyaan dalam waktu singkat. Mohon tunggu sebentar lalu coba lagi.',
                    },
                ]);

                return;
            }

            const data = (await response.json()) as { answer?: string };
            setMessages((current) => [
                ...current,
                {
                    role: 'assistant',
                    content:
                        data.answer ??
                        'Maaf, terjadi gangguan. Silakan coba lagi.',
                },
            ]);
        } catch {
            setMessages((current) => [
                ...current,
                {
                    role: 'assistant',
                    content:
                        'Maaf, koneksi terputus. Silakan coba lagi atau hubungi kami lewat halaman kontak.',
                },
            ]);
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="fixed right-[max(1rem,env(safe-area-inset-right))] bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50 flex flex-col items-end">
            {open && (
                <div
                    role="dialog"
                    aria-label="Asisten tanya jawab"
                    data-testid="faq-chat-panel"
                    className="mb-3 flex h-[min(28rem,calc(100dvh-10rem-env(safe-area-inset-bottom)))] w-[min(22rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xl"
                >
                    <div className="flex items-center justify-between bg-[var(--brand-forest-deep,#123524)] px-4 py-3 text-white">
                        <div>
                            <p className="text-sm font-semibold">
                                Asisten PA Penajam
                            </p>
                            <p className="text-xs text-white/80">
                                Tanya jawab layanan pengadilan
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setOpen(false)}
                            aria-label="Tutup asisten"
                            data-testid="faq-chat-close"
                            className="rounded p-1 text-white/80 hover:bg-white/10 hover:text-white"
                        >
                            <X className="size-4" aria-hidden="true" />
                        </button>
                    </div>

                    <div
                        ref={scrollRef}
                        data-testid="faq-chat-messages"
                        className="flex-1 space-y-3 overflow-y-auto p-4 text-sm"
                        aria-live="polite"
                    >
                        <div className="max-w-[85%] rounded-lg rounded-tl-none bg-muted px-3 py-2">
                            {WELCOME}
                        </div>
                        {messages.map((message, index) => (
                            <div
                                key={index}
                                className={
                                    message.role === 'user'
                                        ? 'ml-auto max-w-[85%] rounded-lg rounded-tr-none bg-[var(--brand-forest-deep,#123524)] px-3 py-2 text-white'
                                        : 'max-w-[85%] rounded-lg rounded-tl-none bg-muted px-3 py-2'
                                }
                            >
                                {message.content}
                            </div>
                        ))}
                        {loading && (
                            <div
                                className="max-w-[85%] rounded-lg rounded-tl-none bg-muted px-3 py-2 text-muted-foreground"
                                data-testid="faq-chat-loading"
                            >
                                Mengetik…
                            </div>
                        )}
                    </div>

                    <form
                        onSubmit={(event) => {
                            event.preventDefault();
                            void send();
                        }}
                        className="border-t border-border p-3"
                    >
                        <div className="flex gap-2">
                            <input
                                value={input}
                                onChange={(event) =>
                                    setInput(event.target.value)
                                }
                                maxLength={500}
                                placeholder="Tulis pertanyaan Anda…"
                                aria-label="Pertanyaan Anda"
                                data-testid="faq-chat-input"
                                className="h-10 flex-1 rounded-md border border-input bg-transparent px-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
                            />
                            <button
                                type="submit"
                                disabled={loading || input.trim() === ''}
                                aria-label="Kirim pertanyaan"
                                data-testid="faq-chat-send"
                                className="flex h-10 w-10 items-center justify-center rounded-md bg-[var(--brand-forest-deep,#123524)] text-white disabled:opacity-40"
                            >
                                <Send className="size-4" aria-hidden="true" />
                            </button>
                        </div>
                        <SpamGuardFields
                            website={website}
                            onWebsiteChange={setWebsite}
                            onTokenChange={setTurnstileToken}
                            onStartedAt={setStartedAt}
                            idPrefix="faq-chat"
                        />
                        <p className="mt-2 text-[0.7rem] text-muted-foreground">
                            Jawaban dihasilkan AI — mohon verifikasi ke petugas
                            untuk kepastian hukum.
                        </p>
                    </form>
                </div>
            )}

            <button
                type="button"
                onClick={() => setOpen((value) => !value)}
                aria-expanded={open}
                aria-label="Buka asisten tanya jawab layanan pengadilan"
                data-testid="faq-chat-toggle"
                className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--accent-gold)] text-[var(--accent-gold-foreground)] shadow-lg transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)] focus-visible:ring-offset-2 focus-visible:outline-none"
            >
                <MessageCircleQuestion className="size-7" aria-hidden="true" />
            </button>
        </div>
    );
}

export default FaqChat;
