<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Support\Facades\Route;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
        then: function () {
            Route::middleware('api')
                ->prefix('api')
                ->group(base_path('routes/auth.php'));
        },
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->alias([
            'verified' => \App\Http\Middleware\EnsureEmailIsVerified::class,
            'admin' => \App\Http\Middleware\EnsureIsAdmin::class,
            'role.assigned' => \App\Http\Middleware\EnsureRoleAssigned::class,
            'role' => \App\Http\Middleware\EnsureHasRole::class,
        ]);

        $middleware->redirectGuestsTo(fn () => '/');

        $middleware->web(append: [
            \App\Http\Middleware\HandleInertiaRequests::class,
        ]);

        // Dev login di /api/dev/* memakai session, jadi POST-nya tidak bisa
        // membawa CSRF token dari SPA lama. Dibatasi hanya ke prefix tersebut.
        $middleware->validateCsrfTokens(except: ['api/dev/*']);

        $middleware->api(prepend: [
            \Illuminate\Routing\Middleware\ThrottleRequests::class.':api',
        ]);

        $middleware->trustProxies(at: ['10.169.0.58', '127.0.0.1']);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(function (Request $request, Throwable $e) {
            if ($request->is('api/*')) {
                return true;
            }
            return $request->expectsJson();
        });

        // 403/404/419/500 untuk request web dirender sebagai halaman Inertia.
        // JSON API dan request expectsJson() dibiarkan apa adanya.
        $exceptions->respond(function (\Symfony\Component\HttpFoundation\Response $response, Throwable $e, Request $request) {
            $status = $response->getStatusCode();

            if ($request->is('api/*') || $request->expectsJson()) {
                return $response;
            }

            if (in_array($status, [403, 404, 419, 500], true)) {
                // Route yang tidak terdaftar ditolak router sebelum middleware
                // web berjalan, jadi shared props belum ada. Isi lagi di sini.
                // Share web yang sudah ada (mis. 403 dari route web) tetap dipakai.
                \Inertia\Inertia::share('app', [
                    'assetBase' => asset(''),
                    'basePath' => rtrim(parse_url(url('/'), PHP_URL_PATH) ?: '', '/'),
                    'devLogin' => false,
                    'localLogin' => false,
                ]);
                \Inertia\Inertia::share('auth', \Inertia\Inertia::getShared('auth'));

                return \Inertia\Inertia::render('error', ['status' => $status])
                    ->toResponse($request)
                    ->setStatusCode($status);
            }

            return $response;
        });
    })->create();
