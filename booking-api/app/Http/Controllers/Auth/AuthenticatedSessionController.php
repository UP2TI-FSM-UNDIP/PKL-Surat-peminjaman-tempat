<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Validation\ValidationException;
use App\Models\User;
use App\Support\RoleHome;
use Illuminate\Support\Facades\Auth;

class AuthenticatedSessionController extends Controller
{
    /**
     * Login lokal berbasis session (`POST /login`). Mode diatur
     * `auth.local_login`: off (hanya SSO), admin, atau all.
     */
    public function storeWeb(LoginRequest $request): RedirectResponse
    {
        $mode = config('auth.local_login', 'off');

        if ($mode === 'off') {
            abort(403, 'Login hanya melalui SSO FSM.');
        }

        if ($mode === 'admin') {
            // Pesan disamakan dengan password salah agar tidak membocorkan
            // akun mana yang ada / non-admin.
            $candidate = User::where('email', $request->string('email'))->with('role')->first();
            if (! $candidate || ! $candidate->isAdmin()) {
                throw ValidationException::withMessages(['email' => trans('auth.failed')]);
            }
        }

        $request->authenticate();
        $request->session()->regenerate();

        return redirect()->intended(
            RoleHome::path($request->user()->loadMissing('role')->role?->slug)
        );
    }

    /** Logout (`POST /logout`): session diinvalidasi dan token CSRF diganti. */
    public function destroyWeb(Request $request): RedirectResponse
    {
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect('/');
    }
}
