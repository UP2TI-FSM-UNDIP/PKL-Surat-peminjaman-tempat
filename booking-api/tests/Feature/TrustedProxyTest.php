<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class TrustedProxyTest extends TestCase
{
    public function test_ip_klien_dibaca_dari_x_forwarded_for_lewat_gateway(): void
    {
        Route::get('/_test/ip', fn () => request()->ip());

        foreach (['10.169.0.2', '10.169.0.58', '127.0.0.1'] as $proxy) {
            $this->withServerVariables(['REMOTE_ADDR' => $proxy])
                ->withHeader('X-Forwarded-For', '203.0.113.5')
                ->get('/_test/ip')
                ->assertSee('203.0.113.5');
        }
    }

    public function test_x_forwarded_for_dari_sumber_tak_dipercaya_diabaikan(): void
    {
        Route::get('/_test/ip', fn () => request()->ip());

        $this->withServerVariables(['REMOTE_ADDR' => '198.51.100.7'])
            ->withHeader('X-Forwarded-For', '203.0.113.5')
            ->get('/_test/ip')
            ->assertSee('198.51.100.7');
    }
}
