<?php

namespace Tests\Feature;

use App\Models\Document;
use App\Models\RoomBooking;
use App\Models\User;
use Database\Seeders\BookingPolicySeeder;
use Database\Seeders\WorkflowSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Feature\Concerns\CreatesReservationFixtures;
use Tests\TestCase;

class BookingVisibilityTest extends TestCase
{
    use RefreshDatabase, CreatesReservationFixtures;

    private Document $document;

    private RoomBooking $booking;

    private User $creator;

    private User $stranger;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([BookingPolicySeeder::class, WorkflowSeeder::class]);

        $this->document = $this->makeDraftReservation();
        $this->booking = $this->document->roomBookings()->firstOrFail();
        $this->creator = $this->document->creator;
        $this->stranger = $this->userWithRole('peminjam');
    }

    // Detail booking tunggal (API show) tidak punya halaman; cakupannya ada di detail pengajuan.
    public function test_stranger_cannot_view_booking_detail(): void
    {
        $key = $this->document->public_id ?: (string) $this->document->id;

        $this->actingAs($this->creator)
            ->get("/peminjam/pinjam/{$key}")
            ->assertOk();

        $this->actingAs($this->stranger)
            ->get("/peminjam/pinjam/{$key}")
            ->assertForbidden();
    }

    public function test_stranger_cannot_view_qrcode(): void
    {
        $this->actingAs($this->stranger)
            ->get("/room-bookings/{$this->booking->id}/qrcode")
            ->assertForbidden();
    }

    public function test_spv_sumberdaya_hanya_melihat_booking_dokumen_disetujui(): void
    {
        $spv = $this->userWithRole('spv-sumberdaya');
        $key = $this->document->public_id ?: (string) $this->document->id;
        // Detail booking tunggal di main (API show) di sini diwakili halaman detail SPV.
        $urls = ["/spv-sumberdaya/{$key}", "/room-bookings/{$this->booking->id}/receipt", "/room-bookings/{$this->booking->id}/qrcode"];

        foreach (['DRAFT', 'IN_PROGRESS'] as $status) {
            $this->document->update(['status' => $status]);
            foreach ($urls as $url) {
                $this->actingAs($spv)->get($url)->assertForbidden();
            }
        }

        $this->document->update(['status' => 'APPROVED']);
        $this->booking->update(['status' => 'APPROVED']);
        foreach ($urls as $url) {
            $this->actingAs($spv)->get($url)->assertOk();
        }
    }

    // Endpoint verifikasi JSON adalah endpoint mesin dan tetap di API. Halaman /verifikasi dicakup VerificationPageTest.
    public function test_verification_token_is_accepted(): void
    {
        $token = $this->booking->verificationToken();

        $this->getJson("/api/room-bookings/{$this->booking->id}/verify?token={$token}")
            ->assertOk()
            ->assertJsonPath('success', true);
    }

    public function test_invalid_verification_token_is_rejected(): void
    {
        $this->getJson("/api/room-bookings/{$this->booking->id}/verify?token=salah")
            ->assertNotFound();
    }
}
