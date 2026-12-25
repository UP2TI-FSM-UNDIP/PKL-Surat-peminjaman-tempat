<?php

namespace Tests\Feature;

use App\Models\Document;
use App\Models\Room;
use App\Models\User;
use App\Services\ReservationService;
use Carbon\Carbon;
use Database\Seeders\BookingPolicySeeder;
use Database\Seeders\WorkflowSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Feature\Concerns\CreatesReservationFixtures;
use Tests\TestCase;

class SupervisorCancellationTest extends TestCase
{
    use RefreshDatabase, CreatesReservationFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([BookingPolicySeeder::class, WorkflowSeeder::class]);
        Carbon::setTestNow(Carbon::parse('2026-11-20 10:00:00', 'Asia/Jakarta'));
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function spv(): User
    {
        return $this->userWithRole('spv-sumberdaya');
    }

    private function room(): Room
    {
        return Room::firstOrCreate(['code' => 'F107'], [
            'name' => 'F107',
            'status' => 'ACTIVE',
            'is_bookable_weekday' => true,
            'weekday_max_end_time' => '16:30',
        ]);
    }

    private function approvedDocument(?string $date = null)
    {
        $overrides = [];
        if ($date !== null) {
            $overrides['slots'] = [[
                'room_id' => $this->room()->id,
                'booking_date' => $date,
                'start_time' => '09:00',
                'end_time' => '12:00',
            ]];
        }

        return $this->approveDocument($overrides);
    }

    private function approvedDocumentWithSlots(array $slots): Document
    {
        $roomId = $this->room()->id;
        $payload = array_map(fn (array $slot) => [
            'room_id' => $roomId,
            'booking_date' => $slot['booking_date'],
            'start_time' => $slot['start_time'] ?? '09:00',
            'end_time' => $slot['end_time'] ?? '12:00',
        ], $slots);

        return $this->approveDocument(['slots' => $payload]);
    }

    private function approveDocument(array $overrides): Document
    {
        $document = $this->makeDraftReservation($overrides);
        $document->update(['status' => 'APPROVED', 'completed_at' => now()]);
        $document->roomBookings()->update(['status' => 'APPROVED', 'approved_by' => $this->spv()->id, 'approved_at' => now()]);

        return $document->fresh();
    }

    private function key(Document $document): string
    {
        return $document->public_id ?: (string) $document->id;
    }

    /** POST /spv-sumberdaya/{id}/cancel-approved dari halaman detail. */
    private function cancel(Document $document, User $user, array $payload): TestResponse
    {
        return $this->actingAs($user)
            ->from("/spv-sumberdaya/{$this->key($document)}")
            ->post("/spv-sumberdaya/{$this->key($document)}/cancel-approved", $payload);
    }

    private function assertRejected(TestResponse $response, Document $document): void
    {
        $response->assertRedirect("/spv-sumberdaya/{$this->key($document)}")
            ->assertSessionHasErrors('status');
    }

    public function test_spv_dapat_membatalkan_dokumen_approved_belum_dimulai(): void
    {
        $document = $this->approvedDocument();
        $booking = $document->roomBookings()->firstOrFail();
        $spv = $this->spv();

        $this->cancel($document, $spv, ['reason' => 'Ruangan dipakai kegiatan fakultas'])
            ->assertRedirect('/spv-sumberdaya')
            ->assertSessionHas('success', 'Peminjaman dibatalkan.');

        $this->assertDatabaseHas('documents', [
            'id' => $document->id,
            'status' => 'CANCELLED',
            'cancelled_by' => $spv->id,
        ]);
        $this->assertDatabaseHas('room_bookings', [
            'id' => $booking->id,
            'status' => 'CANCELLED',
            'rejection_reason' => 'Ruangan dipakai kegiatan fakultas',
            'cancelled_by' => $spv->id,
        ]);
        $this->assertDatabaseHas('document_logs', [
            'document_id' => $document->id,
            'action' => 'CANCELLED',
            'note' => 'Ruangan dipakai kegiatan fakultas',
            'user_id' => $spv->id,
        ]);

        $date = $booking->booking_date->format('Y-m-d');
        $this->actingAs($spv)
            ->get("/peminjam?from={$date}&to={$date}")
            ->assertInertia(fn (Assert $page) => $page
                ->where('calendar.events.0.display_status', 'cancelled')
                ->where('calendar.events.0.status_reason', 'Ruangan dipakai kegiatan fakultas'));

        $logs = $this->actingAs($document->creator)
            ->get("/peminjam/pinjam/{$this->key($document)}")
            ->assertOk()
            ->viewData('page')['props']['document']['logs'];
        $this->assertSame('Ruangan dipakai kegiatan fakultas', collect($logs)->firstWhere('action', 'CANCELLED')['note']);

        $this->assertRejected($this->cancel($document, $spv, ['reason' => 'Permintaan kedua']), $document);
        $this->assertSame(1, \App\Models\DocumentLog::where('document_id', $document->id)
            ->where('action', 'CANCELLED')
            ->count());
    }

    public function test_alasan_wajib_diisi(): void
    {
        $document = $this->approvedDocument();

        $this->cancel($document, $this->spv(), [])
            ->assertSessionHasErrors(['reason' => 'Alasan pembatalan wajib diisi']);
        $this->assertDatabaseHas('documents', ['id' => $document->id, 'status' => 'APPROVED']);
    }

    public function test_tidak_bisa_dibatalkan_setelah_waktu_mulai(): void
    {
        $document = $this->approvedDocument();
        $booking = $document->roomBookings()->firstOrFail();
        Carbon::setTestNow(Carbon::parse($booking->booking_date->format('Y-m-d') . ' ' . substr($booking->start_time, 0, 5), 'Asia/Jakarta'));

        $this->assertRejected($this->cancel($document, $this->spv(), ['reason' => 'Terlambat']), $document);

        $this->assertDatabaseHas('documents', ['id' => $document->id, 'status' => 'APPROVED']);
        $this->assertDatabaseHas('room_bookings', ['id' => $booking->id, 'status' => 'APPROVED']);
    }

    public function test_role_lain_ditolak(): void
    {
        $document = $this->approvedDocument();

        foreach (['peminjam', 'staff-akademik', 'spv-akademik', 'wadek1'] as $slug) {
            $this->cancel($document, $this->userWithRole($slug), ['reason' => 'Tidak berhak'])
                ->assertForbidden();
        }

        $this->assertDatabaseHas('documents', ['id' => $document->id, 'status' => 'APPROVED']);
    }

    public function test_daftar_hanya_menampilkan_approved_yang_belum_dimulai(): void
    {
        $future = $this->approvedDocument('2026-12-01');

        $past = $this->approvedDocument('2026-12-02');
        $past->roomBookings()->update(['booking_date' => '2026-11-19']);

        $draft = $this->makeDraftReservation([
            'slots' => [[
                'room_id' => $future->roomBookings()->firstOrFail()->room_id,
                'booking_date' => '2026-12-04',
                'start_time' => '09:00',
                'end_time' => '12:00',
            ]],
        ]);

        $props = $this->actingAs($this->spv())
            ->get('/spv-sumberdaya')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('spv-sumberdaya/index'))
            ->viewData('page')['props'];

        $ids = collect($props['documents'])->pluck('id')->all();
        $this->assertContains($future->id, $ids);
        $this->assertNotContains($past->id, $ids);
        $this->assertNotContains($draft->id, $ids);
    }

    public function test_daftar_memakai_jam_mulai_hari_ini_dan_booking_yang_masih_aktif(): void
    {
        // Sekarang 2026-11-20 10:00 WIB.
        $laterToday = $this->approvedDocument('2026-12-01');
        $laterToday->roomBookings()->update(['booking_date' => '2026-11-20', 'start_time' => '13:00', 'end_time' => '15:00']);

        $startedToday = $this->approvedDocument('2026-12-02');
        $startedToday->roomBookings()->update(['booking_date' => '2026-11-20']);

        $partlyCompleted = $this->approvedDocumentWithSlots([['booking_date' => '2026-12-09'], ['booking_date' => '2026-12-10']]);
        $partlyCompleted->roomBookings()->orderBy('booking_date')->first()->update(['status' => 'COMPLETED']);

        $partlyStarted = $this->approvedDocumentWithSlots([['booking_date' => '2026-12-03'], ['booking_date' => '2026-12-04']]);
        $partlyStarted->roomBookings()->orderBy('booking_date')->first()->update(['booking_date' => '2026-11-19']);

        $cancelledBooking = $this->approvedDocument('2026-12-05');
        $cancelledBooking->roomBookings()->update(['status' => 'CANCELLED']);

        // Slot lampau yang batal tidak menghalangi slot mendatang.
        $firstCancelled = $this->approvedDocumentWithSlots([['booking_date' => '2026-12-07'], ['booking_date' => '2026-12-08']]);
        $firstCancelled->roomBookings()->orderBy('booking_date')->first()->update(['booking_date' => '2026-11-19', 'status' => 'CANCELLED']);

        $documents = app(ReservationService::class)->cancellableApprovedDocuments();

        $this->assertSame([$laterToday->id, $firstCancelled->id], collect($documents)->pluck('id')->all());
    }

    public function test_slot_pertama_sudah_dimulai_tapi_slot_lain_masih_future_ditolak(): void
    {
        $document = $this->approvedDocumentWithSlots([
            ['booking_date' => '2026-12-01', 'start_time' => '09:00', 'end_time' => '10:00'],
            ['booking_date' => '2026-12-03', 'start_time' => '09:00', 'end_time' => '10:00'],
        ]);
        Carbon::setTestNow(Carbon::parse('2026-12-01 09:30:00', 'Asia/Jakarta'));

        $this->assertRejected($this->cancel($document, $this->spv(), ['reason' => 'Slot pertama sudah mulai']), $document);

        $this->assertDatabaseHas('documents', ['id' => $document->id, 'status' => 'APPROVED']);
        $this->assertSame(2, $document->roomBookings()->where('status', 'APPROVED')->count());
    }

    public function test_semua_slot_future_dibatalkan(): void
    {
        $document = $this->approvedDocumentWithSlots([
            ['booking_date' => '2026-12-01', 'start_time' => '09:00', 'end_time' => '10:00'],
            ['booking_date' => '2026-12-03', 'start_time' => '09:00', 'end_time' => '10:00'],
        ]);

        $this->cancel($document, $this->spv(), ['reason' => 'Semua slot dibatalkan'])
            ->assertRedirect('/spv-sumberdaya')
            ->assertSessionHasNoErrors();

        $this->assertDatabaseHas('documents', ['id' => $document->id, 'status' => 'CANCELLED']);
        $this->assertSame(2, $document->roomBookings()
            ->where('status', 'CANCELLED')
            ->where('rejection_reason', 'Semua slot dibatalkan')
            ->count());
        $this->assertSame(0, $document->roomBookings()->where('status', 'APPROVED')->count());
    }

    public function test_dokumen_non_approved_ditolak(): void
    {
        $roomId = $this->room()->id;
        $dates = ['DRAFT' => '2026-12-01', 'IN_PROGRESS' => '2026-12-02', 'CANCELLED' => '2026-12-03'];

        foreach ($dates as $status => $date) {
            $document = $this->makeDraftReservation([
                'slots' => [[
                    'room_id' => $roomId,
                    'booking_date' => $date,
                    'start_time' => '09:00',
                    'end_time' => '12:00',
                ]],
            ]);
            $document->update(['status' => $status]);

            $this->assertRejected($this->cancel($document, $this->spv(), ['reason' => 'Status tidak sesuai']), $document);

            $this->assertDatabaseHas('documents', ['id' => $document->id, 'status' => $status]);
            $this->assertDatabaseMissing('document_logs', [
                'document_id' => $document->id,
                'action' => 'CANCELLED',
            ]);
        }
    }

    public function test_booking_completed_menolak_pembatalan(): void
    {
        $document = $this->approvedDocumentWithSlots([
            ['booking_date' => '2026-12-01', 'start_time' => '09:00', 'end_time' => '10:00'],
            ['booking_date' => '2026-12-03', 'start_time' => '09:00', 'end_time' => '10:00'],
        ]);
        $completed = $document->roomBookings()->orderBy('booking_date')->firstOrFail();
        $completed->update(['status' => 'COMPLETED']);

        $this->assertRejected($this->cancel($document, $this->spv(), ['reason' => 'Ada booking selesai']), $document);

        $this->assertDatabaseHas('documents', ['id' => $document->id, 'status' => 'APPROVED']);
        $this->assertDatabaseHas('room_bookings', ['id' => $completed->id, 'status' => 'COMPLETED']);
    }

    public function test_daftar_pembatalan_hanya_untuk_spv(): void
    {
        $document = $this->approvedDocument();

        $this->actingAs($this->spv())->get('/spv-sumberdaya')->assertOk();

        // Seperti route SPA main: admin dialihkan ke berandanya dan tidak bisa membatalkan.
        $admin = $this->userWithRole('admin');
        $this->actingAs($admin)->get('/spv-sumberdaya')->assertRedirect('/admin');
        $this->actingAs($admin)->get("/spv-sumberdaya/{$this->key($document)}")->assertRedirect('/admin');
        $this->cancel($document, $admin, ['reason' => 'Admin mencoba membatalkan'])->assertForbidden();
        $this->assertDatabaseHas('documents', ['id' => $document->id, 'status' => 'APPROVED']);

        foreach (['peminjam', 'dosen', 'staff-akademik', 'spv-akademik', 'wadek1'] as $slug) {
            $this->actingAs($this->userWithRole($slug))->get('/spv-sumberdaya')->assertRedirect('/peminjam');
        }
    }

    public function test_spv_can_view_approved_document_detail_but_not_in_progress(): void
    {
        $approved = $this->approvedDocument('2026-11-25');
        $pending = $this->makeDraftReservation();
        $pending->update(['status' => 'IN_PROGRESS']);
        $spv = $this->spv();

        $this->actingAs($spv)
            ->get("/spv-sumberdaya/{$approved->public_id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('approval/show')
                ->where('basePath', '/spv-sumberdaya')
                ->where('document.id', $approved->id)
                ->has('summary.slots', 1)
                ->where('cancellable', true));

        $this->actingAs($spv)->get("/spv-sumberdaya/{$pending->public_id}")->assertForbidden();
    }

    public function test_detail_tidak_bisa_dibatalkan_setelah_dimulai(): void
    {
        $approved = $this->approvedDocument('2026-11-25');
        Carbon::setTestNow(Carbon::parse('2026-11-25 09:00:00', 'Asia/Jakarta'));

        $this->actingAs($this->spv())
            ->get("/spv-sumberdaya/{$approved->public_id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('cancellable', false));
    }

    public function test_spv_keeps_access_to_document_it_cancelled(): void
    {
        $approved = $this->approvedDocument('2026-11-25');
        $spv = $this->spv();

        $this->cancel($approved, $spv, ['reason' => 'Ruang dipakai acara fakultas'])
            ->assertRedirect('/spv-sumberdaya');

        $this->actingAs($spv)
            ->get("/spv-sumberdaya/{$approved->public_id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('cancellable', false));
    }
}
