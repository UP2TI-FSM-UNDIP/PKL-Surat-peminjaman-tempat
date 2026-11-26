<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureHasRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $slug = $request->user()?->role?->slug;

        abort_unless($slug !== null && in_array($slug, $roles, true), 403);

        return $next($request);
    }
}
