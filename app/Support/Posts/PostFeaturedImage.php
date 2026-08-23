<?php

declare(strict_types=1);

namespace App\Support\Posts;

use Spatie\MediaLibrary\MediaCollections\Models\Media;

class PostFeaturedImage
{
    /**
     * @return null|array{id: int, url: string, src: string, srcset: string, thumb_url: string, alt: string}
     */
    public static function from(?Media $media, ?string $bodyHtml = null): ?array
    {
        if ($media !== null) {
            $conversion = $media->hasGeneratedConversion('webp_large')
                ? 'webp_large'
                : '';
            $srcset = $media->getSrcset($conversion);

            if ($srcset === '' && $conversion !== '') {
                $srcset = $media->getSrcset();
            }

            $src = $media->getUrl($conversion);

            return [
                'id' => $media->id,
                'url' => $src,
                'src' => $src,
                'srcset' => $srcset,
                'thumb_url' => $media->hasGeneratedConversion('thumb')
                    ? $media->getUrl('thumb')
                    : $media->getUrl(),
                'alt' => (string) ($media->getCustomProperty('alt') ?? ''),
            ];
        }

        if ($bodyHtml !== null && $bodyHtml !== '') {
            if (preg_match('/<img[^>]+src=["\']([^"\']+)["\']/i', $bodyHtml, $matches)) {
                $src = $matches[1];
                $alt = '';
                if (preg_match('/<img[^>]+alt=["\']([^"\']*)["\']/i', $bodyHtml, $altMatches)) {
                    $alt = $altMatches[1];
                }

                // If path is relative like 'images/...' ensure leading slash
                if (! str_starts_with($src, 'http://') && ! str_starts_with($src, 'https://') && ! str_starts_with($src, '/')) {
                    $src = '/'.$src;
                }

                return [
                    'id' => 0,
                    'url' => $src,
                    'src' => $src,
                    'srcset' => '',
                    'thumb_url' => $src,
                    'alt' => $alt !== '' ? $alt : 'Dokumentasi Berita',
                ];
            }
        }

        return null;
    }
}
