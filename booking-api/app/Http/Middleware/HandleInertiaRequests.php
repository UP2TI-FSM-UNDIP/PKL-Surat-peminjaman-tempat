<?php

namespace App\Http\Middleware;

use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    public function share(Request $request): array
    {
        $user = $request->user()?->loadMissing(['role', 'unit']);
        $roleSlug = $user?->role?->slug;

        return array_merge(parent::share($request), [
            'auth' => [
                'user' => $user ? [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'nim_nip' => $user->nim_nip,
                    'role' => $user->role ? [
                        'id' => $user->role->id,
                        'name' => $user->role->name,
                        'slug' => $user->role->slug,
                    ] : null,
                    'unit' => $user->unit ? [
                        'id' => $user->unit->id,
                        'name' => $user->unit->name,
                        'code' => $user->unit->code,
                    ] : null,
                    'is_profile_completed' => (bool) $user->is_profile_completed,
                ] : null,
            ],
            'navigation' => $roleSlug ? config("navigation.roles.{$roleSlug}", []) : [],
            'app' => [
                'assetBase' => asset(''),
                'basePath' => rtrim(parse_url(url('/'), PHP_URL_PATH) ?: '', '/'),
                'devLogin' => (bool) config('auth.dev_login') && app()->environment(['local', 'development']),
                'localLogin' => config('auth.local_login', 'off') !== 'off',
            ],
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
                // public_id reservasi yang baru disimpan peminjam.
                'created' => fn () => $request->session()->get('created'),
                // Pembeda tiap respons ber-flash: pesan yang sama berturut-turut tetap ditampilkan,
                // sedangkan partial reload (props lama digabung) tidak menampilkannya ulang.
                'id' => fn () => $request->session()->hasAny(['success', 'error']) ? (string) Str::uuid() : null,
            ],
        ]);
    }
}
