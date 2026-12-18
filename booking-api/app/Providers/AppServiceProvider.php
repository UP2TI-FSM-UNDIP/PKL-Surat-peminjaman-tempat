<?php

namespace App\Providers;

use Illuminate\Auth\Notifications\ResetPassword;
use App\Support\RoleHome;
use Illuminate\Auth\Middleware\RedirectIfAuthenticated;
use Illuminate\Support\ServiceProvider;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\URL;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        ResetPassword::createUrlUsing(function (object $notifiable, string $token) {
            return config('app.frontend_url')."/password-reset/$token?email={$notifiable->getEmailForPasswordReset()}";
        });

        RateLimiter::for('api', function (Request $request) {
            return Limit::perMinute(60)->by($request->user()?->id ?: $request->ip());
        });

        // Kunci sendiri agar tidak berbagi jatah dengan throttle POST /login.
        RateLimiter::for('dev-login', function (Request $request) {
            return Limit::perMinute((int) config('auth.dev_login_rate', 30))
                ->by('dev-login|'.$request->ip());
        });

        RedirectIfAuthenticated::redirectUsing(
            fn (Request $request) => RoleHome::path($request->user()?->role?->slug)
        );

        if (app()->environment(['staging', 'production', 'development'])) {
            URL::forceScheme('https');
            URL::useOrigin(config('app.url'));
        }
    }
}
