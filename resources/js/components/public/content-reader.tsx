import { CircleStop, LoaderCircle, Pause, Play, Volume2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useContentReader } from '@/hooks/use-content-reader';
import type { ReaderSource } from '@/hooks/use-content-reader';
import type { PublicUiStrings } from '@/types/public-ui-strings';

const DEFAULT_STRINGS: PublicUiStrings['tts'] = {
    label: 'Pembaca konten',
    listen: 'Dengarkan',
    pause: 'Jeda',
    resume: 'Lanjutkan',
    stop: 'Berhenti',
    rate: 'Kecepatan',
    source: 'Sumber suara',
    source_auto: 'Otomatis',
    source_natural: 'Suara natural',
    source_browser: 'Suara perangkat',
    loading: 'Menyiapkan suara natural…',
    playing_natural: 'Membacakan dengan suara natural.',
    playing_browser: 'Membacakan dengan suara perangkat.',
    paused: 'Pembacaan dijeda.',
    unavailable: 'Suara natural belum tersedia.',
    error: 'Suara natural gagal. Menggunakan suara perangkat.',
};

type ContentReaderProps = {
    title: string;
    html: string;
    locale: string;
    naturalAvailable?: boolean;
    strings?: PublicUiStrings['tts'];
    className?: string;
};

export function ContentReader({
    title,
    html,
    locale,
    naturalAvailable = false,
    strings = DEFAULT_STRINGS,
    className,
}: ContentReaderProps) {
    const reader = useContentReader({
        title,
        html,
        locale,
        naturalAvailable,
    });
    const isPlaying = reader.status === 'playing';
    const isPaused = reader.status === 'paused';
    const isLoading = reader.status === 'loading';
    const isStopped = reader.status === 'idle' || reader.status === 'ended';
    const primaryLabel = isPlaying
        ? strings.pause
        : isPaused
          ? strings.resume
          : strings.listen;
    const statusMessage = (() => {
        if (isLoading) {
            return strings.loading;
        }

        if (reader.status === 'paused') {
            return strings.paused;
        }

        if (reader.status === 'error') {
            return reader.naturalAvailable
                ? strings.error
                : strings.unavailable;
        }

        if (reader.status === 'playing') {
            if (reader.fellBack) {
                return strings.error;
            }

            return reader.activeSource === 'natural'
                ? strings.playing_natural
                : strings.playing_browser;
        }

        if (!reader.naturalAvailable && reader.source === 'natural') {
            return strings.unavailable;
        }

        return '';
    })();

    return (
        <section
            aria-label={strings.label}
            data-testid="content-reader"
            className={`mt-4 rounded-2xl border border-[var(--hairline)] bg-card/70 p-4 print:hidden ${className ?? ''}`}
        >
            <div className="flex flex-wrap items-center gap-2">
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={isPlaying ? reader.pause : reader.play}
                    disabled={
                        isLoading ||
                        (!reader.browserAvailable && !reader.naturalAvailable)
                    }
                    data-testid="content-reader-toggle"
                    aria-label={primaryLabel}
                >
                    {isLoading ? (
                        <LoaderCircle className="animate-spin" aria-hidden />
                    ) : isPlaying ? (
                        <Pause aria-hidden />
                    ) : (
                        <Play aria-hidden />
                    )}
                    {primaryLabel}
                </Button>
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={reader.stop}
                    disabled={isStopped}
                    data-testid="content-reader-stop"
                    aria-label={strings.stop}
                >
                    <CircleStop aria-hidden />
                    {strings.stop}
                </Button>

                <div className="ml-auto flex flex-wrap items-center gap-2">
                    <Volume2
                        className="size-4 text-muted-foreground"
                        aria-hidden
                    />
                    <span className="sr-only">{strings.source}</span>
                    <Select
                        value={reader.source}
                        onValueChange={(value) =>
                            reader.setSource(value as ReaderSource)
                        }
                    >
                        <SelectTrigger
                            size="sm"
                            aria-label={strings.source}
                            data-testid="content-reader-source"
                        >
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="automatic">
                                {strings.source_auto}
                            </SelectItem>
                            <SelectItem
                                value="natural"
                                disabled={!reader.naturalAvailable}
                            >
                                {strings.source_natural}
                            </SelectItem>
                            <SelectItem
                                value="browser"
                                disabled={!reader.browserAvailable}
                            >
                                {strings.source_browser}
                            </SelectItem>
                        </SelectContent>
                    </Select>

                    <span className="sr-only">{strings.rate}</span>
                    <Select
                        value={String(reader.rate)}
                        onValueChange={(value) => reader.setRate(Number(value))}
                    >
                        <SelectTrigger
                            size="sm"
                            aria-label={strings.rate}
                            data-testid="content-reader-rate"
                        >
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {[0.75, 1, 1.25, 1.5].map((value) => (
                                <SelectItem key={value} value={String(value)}>
                                    {value}×
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
            </div>

            <p
                className="mt-2 min-h-5 text-xs text-muted-foreground"
                aria-live="polite"
                aria-atomic="true"
                data-testid="content-reader-status"
            >
                {statusMessage}
            </p>
        </section>
    );
}
