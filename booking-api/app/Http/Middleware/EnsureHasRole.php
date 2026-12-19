<?php

namespace App\Http\Middleware;

use App\Support\RoleHome;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Hanya role yang terdaftar boleh lewat. Navigasi halaman (GET non-JSON) dari
 * role lain dialihkan ke beranda role-nya, sama dengan guard route SPA lama;
 * aksi (POST/PUT/DELETE) dan request JSON tetap 403.
 */
class EnsureHasRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $slug = $request->user()?->role?->slug;

        if ($slug !== null && in_array($slug, $roles, true)) {
            return $next($request);
        }

        $home = RoleHome::path($slug);

        // Beranda sendiri ikut ditolak (slug tak dikenal) → 403, bukan redirect berulang.
        if (RoleHome::isPageVisit($request) && ! $request->is(ltrim($home, '/'))) {
            return redirect($home);
        }

        abort(403);
    }
}
