<?php

namespace Tests\Feature;

use App\Models\RoomBooking;
use Database\Seeders\BookingPolicySeeder;
use Database\Seeders\WorkflowSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Feature\Concerns\CreatesReservationFixtures;
use Tests\TestCase;

class VerificationPageTest extends TestCase
{
    use RefreshDatabase, CreatesReservationFixtures;

    private RoomBooking $booking;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([BookingPolicySeeder::class, WorkflowSeeder::class]);

        $this->booking = $this->makeDraftReservation()->roomBookings()->firstOrFail();
        $this->booking->update(['status' => 'APPROVED']);
    }

    public function test_token_valid_menampilkan_booking_tanpa_login(): void
    {
        $token = $this->booking->verificationToken();

        $this->get("/verifikasi/{$this->booking->id}?token={$token}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('verifikasi')
                ->where('booking.id', $this->booking->id)
                ->where('booking.status', 'APPROVED')
                ->where('booking.room.code', 'F107')
                ->missing('booking.booked_by'));
    }

    public function test_token_salah_atau_kosong_tidak_menampilkan_booking(): void
    {
        foreach (["?token=salah", ''] as $query) {
            $this->get("/verifikasi/{$this->booking->id}{$query}")
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page
                    ->component('verifikasi')
                    ->where('booking', null));
        }
    }

    public function test_id_tidak_ada_atau_bukan_angka(): void
    {
        foreach (['999999', 'abc'] as $id) {
            $this->get("/verifikasi/{$id}?token=x")
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page->where('booking', null));
        }
    }

    public function test_url_qr_menunjuk_halaman_verifikasi(): void
    {
        $this->assertStringContainsString(
            "/verifikasi/{$this->booking->id}?token=",
            $this->booking->verificationUrl()
        );
    }
}
