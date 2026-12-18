<?php

namespace Tests\Feature;

use App\Models\Document;
use App\Models\RoomBooking;
use App\Models\User;
use Database\Seeders\BookingPolicySeeder;
use Database\Seeders\WorkflowSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\Feature\Concerns\CreatesReservationFixtures;
use Tests\TestCase;

class WebFileRoutesTest extends TestCase
{
    use RefreshDatabase, CreatesReservationFixtures;

    private Document $document;

    private RoomBooking $booking;

    private User $creator;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([BookingPolicySeeder::class, WorkflowSeeder::class]);

        Storage::fake('private');
        Storage::disk('private')->put('proposals/proposal.pdf', '%PDF-1.4 test');

        $this->document = $this->makeDraftReservation();
        $this->document->update(['file_proposal' => 'proposals/proposal.pdf']);
        $this->booking = $this->document->roomBookings()->firstOrFail();
        $this->creator = $this->document->creator;
    }

    public function test_pembuat_dapat_membuka_proposal_inline(): void
    {
        $response = $this->actingAs($this->creator)
            ->get(route('documents.file', [$this->document->id, 'proposal']));

        $response->assertOk();
        $this->assertSame('application/pdf', $response->headers->get('Content-Type'));
        $this->assertStringStartsWith('inline', $response->headers->get('Content-Disposition'));
        $this->assertSame('%PDF-1.4 test', $response->streamedContent());
    }

    public function test_orang_asing_ditolak_tanpa_halaman_inertia(): void
    {
        $response = $this->actingAs($this->userWithRole('peminjam'))
            ->get(route('documents.file', [$this->document->id, 'proposal']));

        $response->assertForbidden();
        $this->assertNull($response->headers->get('X-Inertia'));
        $response->assertDontSee('data-page', false);
    }

    public function test_tipe_file_tidak_dikenal_404(): void
    {
        $this->actingAs($this->creator)
            ->get(route('documents.file', [$this->document->id, 'lampiran']))
            ->assertNotFound();
    }

    public function test_tamu_diarahkan_ke_landing(): void
    {
        $this->get(route('documents.file', [$this->document->id, 'proposal']))
            ->assertRedirect('/');
    }

    public function test_qrcode_hanya_untuk_booking_disetujui(): void
    {
        $this->actingAs($this->creator)
            ->get(route('room-bookings.qrcode', $this->booking->id))
            ->assertStatus(400);

        $this->booking->update(['status' => 'APPROVED']);

        $response = $this->actingAs($this->creator)
            ->get(route('room-bookings.qrcode', $this->booking->id));

        $response->assertOk();
        $this->assertStringStartsWith('image/', $response->headers->get('Content-Type'));
        $this->assertNotEmpty($response->getContent());
    }

    public function test_receipt_memakai_url_web(): void
    {
        $this->actingAs($this->creator)
            ->get(route('room-bookings.receipt', $this->booking->id))
            ->assertOk()
            ->assertJsonPath('data.qr_url', route('room-bookings.qrcode', $this->booking->id))
            ->assertJsonPath('data.receipt_url', route('room-bookings.receipt', $this->booking->id));
    }

    public function test_receipt_ditolak_untuk_orang_asing(): void
    {
        $this->actingAs($this->userWithRole('peminjam'))
            ->get(route('room-bookings.receipt', $this->booking->id))
            ->assertForbidden();
    }

    public function test_receipt_spv_sumberdaya_hanya_untuk_dokumen_disetujui(): void
    {
        $spv = $this->userWithRole('spv-sumberdaya');

        foreach (['DRAFT', 'IN_PROGRESS'] as $status) {
            $this->document->update(['status' => $status]);
            $this->actingAs($spv)
                ->get(route('room-bookings.receipt', $this->booking->id))
                ->assertForbidden();
        }

        $this->document->update(['status' => 'APPROVED']);
        $this->booking->update(['status' => 'APPROVED']);
        $this->actingAs($spv)
            ->get(route('room-bookings.receipt', $this->booking->id))
            ->assertOk();
        $this->actingAs($spv)
            ->get(route('room-bookings.qrcode', $this->booking->id))
            ->assertOk();
    }
}
