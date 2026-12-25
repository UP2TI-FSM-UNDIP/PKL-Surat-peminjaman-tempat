<?php

namespace Tests\Feature;

use App\Http\Middleware\HandleInertiaRequests;
use App\Models\Document;
use App\Models\Room;
use App\Models\User;
use Carbon\Carbon;
use Database\Seeders\BookingPolicySeeder;
use Database\Seeders\WorkflowSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Tests\Feature\Concerns\CreatesReservationFixtures;
use Tests\TestCase;

/**
 * Kalender dulu dibaca dari endpoint JSON agregat. Sekarang berupa prop `calendar`
 * di halaman peminjam (Web/Peminjam/DashboardController). Permintaan ber-header
 * X-Inertia mengembalikan JSON props, sehingga path assertion tetap `props.calendar.*`.
 */
class CalendarPropsTest extends TestCase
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

    private function room(): Room
    {
        return Room::firstOrCreate(['code' => 'F107'], [
            'name' => 'F107',
            'status' => 'ACTIVE',
            'is_bookable_weekday' => true,
            'weekday_max_end_time' => '16:30',
        ]);
    }

    private function reservationOn(string $date): Document
    {
        return $this->makeDraftReservation([
            'mode' => 'one_room_many_dates',
            'slots' => [[
                'room_id' => $this->room()->id,
                'booking_date' => $date,
                'start_time' => '09:00',
                'end_time' => '12:00',
            ]],
        ]);
    }

    /**
     * Halaman peminjam dalam bentuk JSON Inertia; props kalender ada di `props.calendar`.
     * Versi aset wajib dikirim: tanpanya Inertia menjawab 409 (public/build/manifest.json ada).
     */
    private function calendarPage(string $query): TestResponse
    {
        return $this->withHeaders([
            'X-Inertia' => 'true',
            'X-Inertia-Version' => (string) app(HandleInertiaRequests::class)->version(request()),
        ])->get("/peminjam?{$query}");
    }

    /** Query tidak valid jatuh ke grid bulan berjalan (ResolvesCalendarRange), bukan 422. */
    private function assertBulanBerjalan(TestResponse $response): void
    {
        $response->assertOk()
            // 1 November 2026 hari Minggu; grid enam minggu berakhir 12 Desember.
            ->assertJsonPath('props.calendar.from', '2026-11-01')
            ->assertJsonPath('props.calendar.to', '2026-12-12');
    }

    public function test_rentang_default_sama_dengan_grid_enam_minggu_kalender(): void
    {
        $this->actingAs($this->reservationOn('2026-12-01')->creator);

        $this->assertBulanBerjalan($this->calendarPage(''));

        // 1 Agustus 2026 hari Sabtu, 1 Februari 2027 hari Senin.
        foreach (['2026-08-31' => ['2026-07-26', '2026-09-05'], '2027-02-28' => ['2027-01-31', '2027-03-13']] as $today => [$from, $to]) {
            Carbon::setTestNow(Carbon::parse("{$today} 23:30:00", 'Asia/Jakarta'));
            $this->calendarPage('')
                ->assertOk()
                ->assertJsonPath('props.calendar.from', $from)
                ->assertJsonPath('props.calendar.to', $to);
        }
    }

    public function test_calendar_contract_and_range_filter(): void
    {
        $inside = $this->reservationOn('2026-12-01');
        $outside = $this->reservationOn('2027-02-01');

        $this->actingAs($inside->creator);

        $response = $this->calendarPage('from=2026-12-01&to=2026-12-31');

        $response->assertOk()
            ->assertJsonPath('component', 'peminjam/index')
            ->assertJsonCount(1, 'props.calendar.events')
            ->assertJsonPath('props.calendar.events.0.document_id', $inside->id)
            ->assertJsonPath('props.calendar.events.0.room.code', 'F107')
            ->assertJsonPath('props.calendar.events.0.start_time', '09:00')
            ->assertJsonPath('props.calendar.events.0.end_time', '12:00')
            ->assertJsonPath('props.calendar.events.0.display_status', 'reservation');

        $this->assertSame($inside->id, $response->json('props.calendar.events.0.document_id'));
        $this->assertNotSame($outside->id, $response->json('props.calendar.events.0.document_id'));
        $this->assertMatchesRegularExpression('/^\d{2}:\d{2}$/', $response->json('props.calendar.events.0.start_time'));

        $raw = json_decode($response->getContent());
        $this->assertInstanceOf(\stdClass::class, $raw->props->calendar->documents);

        $documents = $response->json('props.calendar.documents');
        $this->assertArrayHasKey($inside->id, $documents);
        $this->assertArrayNotHasKey('ketua_pelaksana_identitas', $documents[$inside->id]);
        $this->assertArrayNotHasKey('ketua_pelaksana_hp', $documents[$inside->id]);
    }

    public function test_calendar_returns_each_slot_as_event_and_document_once(): void
    {
        $document = $this->makeDraftReservation([
            'mode' => 'one_room_many_dates',
            'slots' => [
                ['room_id' => $this->room()->id, 'booking_date' => '2026-12-01', 'start_time' => '09:00', 'end_time' => '12:00'],
                ['room_id' => $this->room()->id, 'booking_date' => '2026-12-02', 'start_time' => '13:00', 'end_time' => '15:00'],
            ],
        ]);

        $this->actingAs($document->creator);

        $response = $this->calendarPage('from=2026-12-01&to=2026-12-31');

        $response->assertOk()->assertJsonCount(2, 'props.calendar.events');
        $this->assertSame(
            [$document->id, $document->id],
            collect($response->json('props.calendar.events'))->pluck('document_id')->all(),
        );
        $this->assertCount(1, $response->json('props.calendar.documents'));
        $this->assertCount(2, $response->json('props.calendar.documents')[$document->id]['slots']);
    }

    public function test_calendar_derives_display_status_and_reason(): void
    {
        $draft = $this->reservationOn('2026-12-01');
        $draft->update(['proposal_completed_at' => now()]);

        $revision = $this->reservationOn('2026-12-02');
        $revision->update(['status' => 'REVISION', 'proposal_completed_at' => now()]);

        $inProgress = $this->reservationOn('2026-12-03');
        $inProgress->update(['status' => 'IN_PROGRESS', 'proposal_completed_at' => now()]);

        $approved = $this->reservationOn('2026-12-04');
        $approved->update(['status' => 'APPROVED']);
        $approved->roomBookings()->update(['status' => 'APPROVED']);

        $cancelled = $this->reservationOn('2026-12-07');
        $cancelled->update(['status' => 'CANCELLED', 'cancelled_at' => now(), 'cancelled_by' => $cancelled->creator_id]);
        $cancelled->roomBookings()->update(['status' => 'CANCELLED', 'rejection_reason' => 'Batal oleh peminjam']);

        $expired = $this->reservationOn('2026-12-08');
        $expired->update(['status' => 'EXPIRED', 'expired_at' => now()]);
        $expired->roomBookings()->update(['status' => 'CANCELLED', 'rejection_reason' => 'Kedaluwarsa']);

        $rejected = $this->reservationOn('2026-12-09');
        $rejected->update(['status' => 'REJECTED', 'completed_at' => now()]);
        $rejected->roomBookings()->update(['status' => 'REJECTED', 'rejection_reason' => 'Proposal kurang lengkap']);

        $completed = $this->reservationOn('2026-12-10');
        $completed->update(['status' => 'APPROVED']);
        $completed->roomBookings()->update(['status' => 'COMPLETED']);

        $this->actingAs($draft->creator);

        $response = $this->calendarPage('from=2026-12-01&to=2026-12-10');
        $response->assertOk();

        $events = collect($response->json('props.calendar.events'))->keyBy('document_id');

        $this->assertSame('reservation', $events[$draft->id]['display_status']);
        $this->assertSame('Reservasi', $events[$draft->id]['status_label']);
        $this->assertSame('reservation', $events[$revision->id]['display_status']);
        $this->assertSame('process', $events[$inProgress->id]['display_status']);
        $this->assertSame('Diproses', $events[$inProgress->id]['status_label']);
        $this->assertSame('active', $events[$approved->id]['display_status']);
        $this->assertSame('Disetujui', $events[$approved->id]['status_label']);
        $this->assertSame('cancelled', $events[$cancelled->id]['display_status']);
        $this->assertSame('Dibatalkan', $events[$cancelled->id]['status_label']);
        $this->assertSame('Batal oleh peminjam', $events[$cancelled->id]['status_reason']);
        $this->assertSame('expired', $events[$expired->id]['display_status']);
        $this->assertSame('Kedaluwarsa', $events[$expired->id]['status_label']);
        $this->assertSame('Kedaluwarsa', $events[$expired->id]['status_reason']);
        $this->assertSame('rejected', $events[$rejected->id]['display_status']);
        $this->assertSame('Ditolak', $events[$rejected->id]['status_label']);
        $this->assertSame('Proposal kurang lengkap', $events[$rejected->id]['status_reason']);
        $this->assertSame('completed', $events[$completed->id]['display_status']);
        $this->assertSame('Selesai', $events[$completed->id]['status_label']);
        $this->assertNull($events[$completed->id]['status_reason']);
    }

    public function test_calendar_excludes_soft_deleted_documents(): void
    {
        $document = $this->reservationOn('2026-12-01');
        $this->actingAs($document->creator);

        $document->delete();

        $response = $this->calendarPage('from=2026-12-01&to=2026-12-31');

        $response->assertOk()->assertJsonCount(0, 'props.calendar.events');

        $raw = json_decode($response->getContent());
        $this->assertInstanceOf(\stdClass::class, $raw->props->calendar->documents);
        $this->assertCount(0, (array) $raw->props->calendar->documents);
    }

    public function test_calendar_keeps_completed_booking_when_room_is_soft_deleted(): void
    {
        $room = $this->room();
        $document = $this->reservationOn('2026-12-01');
        $document->update(['status' => 'APPROVED']);
        $document->roomBookings()->update(['status' => 'COMPLETED']);

        $room->delete();

        $this->actingAs($document->creator);

        $this->calendarPage('from=2026-12-01&to=2026-12-31')
            ->assertOk()
            ->assertJsonPath('props.calendar.events.0.room.code', 'F107')
            ->assertJsonPath('props.calendar.events.0.room.name', 'F107')
            ->assertJsonPath('props.calendar.events.0.display_status', 'completed');
    }

    public function test_calendar_filters_by_room_and_validates_range(): void
    {
        $roomA = $this->room();
        $documentA = $this->reservationOn('2026-12-01');

        $roomB = Room::firstOrCreate(['code' => 'F108'], [
            'name' => 'F108',
            'status' => 'ACTIVE',
            'is_bookable_weekday' => true,
            'weekday_max_end_time' => '16:30',
        ]);
        $documentB = $this->makeDraftReservation([
            'mode' => 'one_room_many_dates',
            'slots' => [[
                'room_id' => $roomB->id,
                'booking_date' => '2026-12-01',
                'start_time' => '13:00',
                'end_time' => '15:00',
            ]],
        ]);

        $this->actingAs($documentA->creator);

        $this->calendarPage("from=2026-12-01&to=2026-12-31&room_id={$roomB->id}")
            ->assertOk()
            ->assertJsonCount(1, 'props.calendar.events')
            ->assertJsonPath('props.calendar.events.0.document_id', $documentB->id)
            ->assertJsonPath('props.calendar.events.0.room.id', $roomB->id);

        // Validasi API (422) diterjemahkan menjadi bulan berjalan.
        $this->assertBulanBerjalan($this->calendarPage('from=2026-12-31&to=2026-12-01'));
        $this->assertBulanBerjalan($this->calendarPage('from=2026-12-01&to=2026-12-31&room_id=999999'));

        // Aturan API kalender lama: selisih maksimal 365 hari.
        // Tepat di batas diterima apa adanya; lewat satu hari jatuh ke bulan berjalan.
        $this->calendarPage('from=2026-01-01&to=2027-01-01')
            ->assertOk()
            ->assertJsonPath('props.calendar.from', '2026-01-01')
            ->assertJsonPath('props.calendar.to', '2027-01-01');
        $this->assertBulanBerjalan($this->calendarPage('from=2026-01-01&to=2027-01-02'));
    }

    /** Partial reload `only: ['availability']` dari RoomAvailabilityMatrix. */
    private function availabilityPage(string $path, string $component, string $query): TestResponse
    {
        return $this->withHeaders([
            'X-Inertia' => 'true',
            'X-Inertia-Version' => (string) app(HandleInertiaRequests::class)->version(request()),
            'X-Inertia-Partial-Component' => $component,
            'X-Inertia-Partial-Data' => 'availability',
        ])->get("{$path}?{$query}");
    }

    public function test_availability_is_optional_and_loaded_by_partial_reload(): void
    {
        $document = $this->reservationOn('2026-12-01');
        $this->reservationOn('2026-12-05');
        Room::create([
            'code' => 'A000',
            'name' => 'Ruang Nonaktif',
            'status' => 'INACTIVE',
            'is_bookable_weekday' => true,
            'weekday_max_end_time' => '16:30',
        ]);
        $lapangan = Room::create([
            'code' => 'LAP-BV',
            'name' => 'Lapangan Basket/Voli',
            'type' => 'LAPANGAN',
            'status' => 'ACTIVE',
            'is_bookable_weekday' => true,
            'weekday_max_end_time' => '16:30',
        ]);

        $this->actingAs($document->creator);

        // Kunjungan biasa tidak memuat matriks.
        $this->calendarPage('from=2026-12-01&to=2026-12-31')
            ->assertOk()
            ->assertJsonMissingPath('props.availability');

        $response = $this->availabilityPage('/peminjam', 'peminjam/index', 'availability_from=2026-12-01&availability_to=2026-12-03')
            ->assertOk()
            ->assertJsonMissingPath('props.calendar')
            ->assertJsonPath('props.availability.from', '2026-12-01')
            ->assertJsonPath('props.availability.to', '2026-12-03')
            ->assertJsonCount(1, 'props.availability.events')
            ->assertJsonPath('props.availability.events.0.document_id', $document->id);

        // Hanya ruang aktif, urut kode, dengan tipe untuk filter.
        $this->assertSame(['F107', 'LAP-BV'], collect($response->json('props.availability.rooms'))->pluck('code')->all());
        $this->assertSame(
            ['id' => $lapangan->id, 'code' => 'LAP-BV', 'name' => 'Lapangan Basket/Voli', 'type' => 'LAPANGAN'],
            $response->json('props.availability.rooms.1'),
        );
    }

    public function test_availability_range_is_limited_to_31_days(): void
    {
        $role = \App\Models\Role::firstOrCreate(['slug' => 'admin'], ['name' => 'Admin']);
        $admin = User::factory()->create(['role_id' => $role->id, 'is_profile_completed' => true]);
        $today = now('Asia/Jakarta')->toDateString();

        $this->actingAs($admin);

        $this->availabilityPage('/admin', 'admin/index', 'availability_from=2026-12-01&availability_to=2026-12-31')
            ->assertOk()
            ->assertJsonPath('props.availability.from', '2026-12-01')
            ->assertJsonPath('props.availability.to', '2026-12-31');

        foreach ([
            'availability_from=2026-12-01&availability_to=2027-01-01',
            'availability_from=2026-12-31&availability_to=2026-12-01',
            'availability_from=bukan-tanggal&availability_to=2026-12-01',
            '',
        ] as $query) {
            $this->availabilityPage('/admin', 'admin/index', $query)
                ->assertOk()
                ->assertJsonPath('props.availability.from', $today)
                ->assertJsonPath('props.availability.to', $today);
        }
    }

    public function test_calendar_requires_authentication_and_assigned_role(): void
    {
        $this->get('/peminjam?from=2026-12-01&to=2026-12-31')->assertRedirect('/');

        $userWithoutRole = User::factory()->create([
            'role_id' => null,
            'is_profile_completed' => true,
        ]);

        $this->actingAs($userWithoutRole)
            ->get('/peminjam?from=2026-12-01&to=2026-12-31')
            ->assertRedirect('/menunggu-role');
    }
}
