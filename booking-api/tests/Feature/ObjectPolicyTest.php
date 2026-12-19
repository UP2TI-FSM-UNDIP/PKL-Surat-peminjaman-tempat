<?php

namespace Tests\Feature;

use App\Models\Document;
use App\Models\RoomBooking;
use Database\Seeders\BookingPolicySeeder;
use Database\Seeders\WorkflowSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Feature\Concerns\CreatesReservationFixtures;
use Tests\TestCase;

class ObjectPolicyTest extends TestCase
{
    use RefreshDatabase, CreatesReservationFixtures;

    private Document $document;

    private RoomBooking $booking;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([BookingPolicySeeder::class, WorkflowSeeder::class]);

        $this->document = $this->makeDraftReservation();
        $this->booking = $this->document->roomBookings()->firstOrFail();
    }

    public function test_dokumen_dapat_dilihat_pembuat_dan_admin_saja(): void
    {
        $this->assertTrue($this->document->creator->can('view', $this->document));
        $this->assertTrue($this->userWithRole('admin')->can('view', $this->document));
        $this->assertFalse($this->userWithRole('peminjam')->can('view', $this->document));
    }

    public function test_dokumen_diproses_hanya_oleh_pemegang(): void
    {
        $holder = $this->userWithRole('spv-sumberdaya');
        $this->document->update(['current_holder_id' => $holder->id]);

        $this->assertTrue($holder->can('process', $this->document));
        $this->assertFalse($this->document->creator->can('process', $this->document));
        $this->assertFalse($this->userWithRole('admin')->can('process', $this->document));
    }

    public function test_booking_dapat_dilihat_pihak_berhak(): void
    {
        $this->assertTrue($this->document->creator->can('view', $this->booking));
        $this->assertTrue($this->userWithRole('admin')->can('view', $this->booking));
        $this->assertFalse($this->userWithRole('spv-sumberdaya')->can('view', $this->booking));
        $this->assertFalse($this->userWithRole('wadek1')->can('view', $this->booking));
    }

    public function test_approver_booking_dapat_melihat_booking(): void
    {
        $approver = $this->userWithRole('wadek1');
        $this->booking->update(['approved_by' => $approver->id]);

        $this->assertTrue($approver->can('view', $this->booking->fresh()));
    }
}
