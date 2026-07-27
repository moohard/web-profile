<?php

declare(strict_types=1);

namespace App\Rules;

use App\Support\Security\OutboundRequestGuard;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use RuntimeException;

class AllowedOutboundUrl implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_string($value) || $value === '') {
            return;
        }

        try {
            app(OutboundRequestGuard::class)->assertAllowedHttpsUrl($value);
        } catch (RuntimeException $exception) {
            $fail($exception->getMessage());
        }
    }
}
