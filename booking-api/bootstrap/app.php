<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response as SymfonyResponse;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->alias([
            'verified' => \App\Http\Middleware\EnsureEmailIsVerified::class,
            'role.assigned' => \App\Http\Middleware\EnsureRoleAssigned::class,
            'role' => \App\Http\Middleware\EnsureHasRole::class,
        ]);

        $middleware->redirectGuestsTo(fn () => '/');

        $middleware->web(append: [
            \App\Http\Middleware\HandleInertiaRequests::class,
        ]);

        // Dev login di /api/dev/* memasang session, tetapi POST-nya dikirim tanpa
        // header X-XSRF-TOKEN: tombol "Masuk sebagai Admin" (layouts/TopBar.tsx,
        // fetch polos) dan helper e2e (e2e/helpers/auth.ts, request Playwright).
        // Endpoint ini sudah dijaga EnsureDevLoginEnabled (local + loopback).
        // Pengecualian dibatasi hanya ke prefix tersebut.
        $middleware->validateCsrfTokens(except: ['api/dev/*']);

        $middleware->api(prepend: [
            \Illuminate\Routing\Middleware\ThrottleRequests::class.':api',
        ]);

        // 10.169.0.2: alamat sumber koneksi gateway ke VM; tanpa ini semua user tercatat ber-IP gateway.
        $middleware->trustProxies(at: ['10.169.0.58', '10.169.0.2', '127.0.0.1']);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(function (Request $request, Throwable $e) {
            if ($request->is('api/*')) {
                return true;
            }
            return $request->expectsJson();
        });

        // Throttle login lokal: main menampilkan pesan JSON 429 inline di LoginModal.
        // Untuk Inertia pesan yang sama dikirim sebagai error field agar tidak muncul modal HTML.
        $exceptions->render(function (ThrottleRequestsException $e, Request $request) {
            if ($request->routeIs('login.web') && ! $request->expectsJson()) {
                return back()->withErrors(['email' => $e->getMessage()])->withHeaders($e->getHeaders());
            }
        });

        // 403/404/419 untuk request web dirender sebagai halaman Inertia.
        // 500 hanya dirender saat debug mati; saat debug hidup halaman trace
        // framework harus tetap tampil.
        // JSON API dan request expectsJson() dibiarkan apa adanya.
        $exceptions->respond(function (SymfonyResponse $response, Throwable $e, Request $request) {
            $status = $response->getStatusCode();

            if ($request->is('api/*') || $request->expectsJson()) {
                return $response;
            }

            // Route file dipakai <img>/<iframe>; status polos sudah cukup.
            if ($request->is('documents/*/file/*', 'room-bookings/*')) {
                return $response;
            }

            // 500 di mode debug dibiarkan memakai halaman trace framework.
            $renderPage = in_array($status, [403, 404, 419], true)
                || ($status === 500 && ! config('app.debug'));

            if (! $renderPage) {
                return $response;
            }

            try {
                // Route tanpa tujuan ditolak router sebelum middleware web berjalan,
                // jadi shared props belum ada. `app` di sini MENGGANTI objek app utuh
                // (ResponseFactory::share memakai Arr::set); devLogin/localLogin
                // dipaksa false karena halaman error tidak merender tombol dev.
                Inertia::share('app', [
                    'assetBase' => asset(''),
                    'basePath' => rtrim(parse_url(url('/'), PHP_URL_PATH) ?: '', '/'),
                    'devLogin' => false,
                    'localLogin' => false,
                ]);
                // Bentuk auth dibuat eksplisit: null saja akan bergantung pada
                // perilaku Arr::set yang tidak terdokumentasi.
                Inertia::share('auth', Inertia::getShared('auth') ?? ['user' => null]);

                return Inertia::render('error', ['status' => $status])
                    ->toResponse($request)
                    ->setStatusCode($status)
                    ->header('Vary', 'X-Inertia');
            } catch (Throwable) {
                // Render gagal (mis. manifest Vite hilang): pakai respons framework.
                return $response;
            }
        });
    })->create();
