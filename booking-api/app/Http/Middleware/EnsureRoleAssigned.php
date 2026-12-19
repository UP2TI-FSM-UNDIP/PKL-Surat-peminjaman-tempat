<?php

namespace App\Http\Middleware;

use App\Support\RoleHome;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Akun dengan role "Menunggu Penetapan" belum boleh memakai fitur apa pun.
 * Route yang tetap terbuka untuk akun ini tidak memakai middleware ini:
 * halaman menunggu role, melengkapi profil (PATCH /profile), dan logout.
 */
class EnsureRoleAssigned
{
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->user()?->isPendingRole()) {
            // Navigasi halaman dialihkan ke /menunggu-role seperti SPA lama.
            if (RoleHome::isPageVisit($request) && ! $request->is('api/*')) {
                return redirect(RoleHome::path(null));
            }

            // Request expectsJson() (mis. JSON internal /booking-rules dan
            // /rooms/check-availability-batch) menerima JSON 403, bukan
            // halaman error Inertia.
            if ($request->expectsJson() || $request->is('api/*')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Akun Anda menunggu penetapan role oleh admin.',
                ], 403);
            }

            abort(403, 'Akun Anda menunggu penetapan role oleh admin.');
        }

        return $next($request);
    }
}
