<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Enums\UserRole;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Wajibkan 2FA TERKONFIRMASI (two_factor_confirmed_at) untuk role Admin
 * sebelum mengakses area /admin. Editor/Author tidak diwajibkan.
 * Redirect ke halaman keamanan (di luar grup admin, jadi bebas loop).
 */
class RequireAdminTwoFactor
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user
            && config('admin.require_two_factor')
            && $user->hasRole(UserRole::Admin->value)
            && $user->two_factor_confirmed_at === null) {
            return redirect()->route('security.edit');
        }

        return $next($request);
    }
}
