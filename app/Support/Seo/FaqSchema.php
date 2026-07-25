<?php

declare(strict_types=1);

namespace App\Support\Seo;

use DOMDocument;
use DOMElement;
use DOMNode;

/**
 * Bangun schema.org FAQPage dari konten HTML: setiap <h2> yang diakhiri tanda
 * tanya dianggap pertanyaan, isi setelahnya (sampai heading berikutnya) jawaban.
 */
class FaqSchema
{
    /** @return array<string, mixed>|null */
    public static function from(?string $html): ?array
    {
        if (blank($html)) {
            return null;
        }

        $document = new DOMDocument;
        $previous = libxml_use_internal_errors(true);
        $document->loadHTML('<?xml encoding="utf-8" ?><div>'.$html.'</div>', LIBXML_NOWARNING | LIBXML_NOERROR);
        libxml_clear_errors();
        libxml_use_internal_errors($previous);

        $entries = [];

        foreach ($document->getElementsByTagName('h2') as $heading) {
            $question = trim($heading->textContent);

            if (! str_ends_with($question, '?')) {
                continue;
            }

            $answer = self::answerAfter($heading);

            if ($answer === '') {
                continue;
            }

            $entries[] = [
                '@type' => 'Question',
                'name' => $question,
                'acceptedAnswer' => [
                    '@type' => 'Answer',
                    'text' => $answer,
                ],
            ];
        }

        if (count($entries) < 2) {
            return null;
        }

        return [
            '@context' => 'https://schema.org',
            '@type' => 'FAQPage',
            'mainEntity' => $entries,
        ];
    }

    private static function answerAfter(DOMNode $heading): string
    {
        $parts = [];
        $node = $heading->nextSibling;

        while ($node instanceof DOMNode) {
            if ($node instanceof DOMElement && in_array(strtolower($node->tagName), ['h1', 'h2'], true)) {
                break;
            }

            $text = trim($node->textContent);

            if ($text !== '') {
                $parts[] = $text;
            }

            $node = $node->nextSibling;
        }

        return trim(implode(' ', $parts));
    }
}
