const IGNORED_SELECTORS = [
    'script',
    'style',
    'noscript',
    'svg',
    'canvas',
    'video',
    'audio',
    'iframe',
    'form',
    'button',
    '[aria-hidden="true"]',
    '[data-tts-ignore]',
].join(',');

export function readableContent(title: string, html: string): string {
    const normalizedTitle = normalizeWhitespace(title);

    if (typeof DOMParser === 'undefined') {
        return normalizedTitle;
    }

    const document = new DOMParser().parseFromString(html, 'text/html');
    document.querySelectorAll(IGNORED_SELECTORS).forEach((element) => {
        element.remove();
    });

    return normalizeWhitespace(
        [normalizedTitle, document.body.textContent ?? '']
            .filter(Boolean)
            .join('. '),
    );
}

export function speechChunks(text: string, maximumLength = 220): string[] {
    const sentences = text.match(/[^.!?]+[.!?]+|[^.!?]+$/gu) ?? [text];
    const chunks: string[] = [];
    let current = '';

    for (const sentence of sentences.map(normalizeWhitespace).filter(Boolean)) {
        if (current && `${current} ${sentence}`.length > maximumLength) {
            chunks.push(current);
            current = sentence;
        } else {
            current = normalizeWhitespace(`${current} ${sentence}`);
        }
    }

    if (current) {
        chunks.push(current);
    }

    return chunks;
}

function normalizeWhitespace(value: string): string {
    return value.replace(/\s+/gu, ' ').trim();
}
