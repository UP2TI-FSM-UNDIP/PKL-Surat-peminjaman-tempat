<?php

namespace Tests\Feature;

use App\Models\Room;
use App\Models\RoomBooking;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Database\Seeders\BookingPolicySeeder;
use Database\Seeders\WorkflowSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Feature\Concerns\CreatesReservationFixtures;
use Tests\TestCase;

class AdminPagesTest extends TestCase
{
    use RefreshDatabase, CreatesReservationFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([BookingPolicySeeder::class, WorkflowSeeder::class]);
    }

    private function room(): Room
    {
        return Room::firstOrCreate(['code' => 'F107'], [
            'name' => 'F107', 'status' => 'ACTIVE', 'is_bookable_weekday' => true, 'weekday_max_end_time' => '16:30',
        ]);
    }

    public function test_dashboard_admin_menampilkan_statistik_dan_kalender(): void
    {
        $this->makeDraftReservation();
        $this->room();

        $this->actingAs($this->userWithRole('admin'))
            ->get('/admin')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('admin/index')
                ->where('stats.pending_approvals', 1)
                ->where('stats.active_rooms', 1)
                ->where('stats.total_users', 2)
                ->has('calendar.events'));
    }

    public function test_dashboard_admin_partial_reload_kalender_memakai_rentang(): void
    {
        $this->actingAs($this->userWithRole('admin'))
            ->get('/admin?from=2026-01-01&to=2026-01-31')
            ->assertInertia(fn (Assert $page) => $page
                ->where('calendar.from', '2026-01-01')
                ->where('calendar.to', '2026-01-31'));

        // Batas rentang kalender (ResolvesCalendarRange) juga berlaku di dashboard admin:
        // selisih lebih dari 365 hari jatuh ke grid enam minggu bulan berjalan.
        $from = CarbonImmutable::today('Asia/Jakarta')->startOfMonth()->startOfWeek(CarbonInterface::SUNDAY);
        $this->actingAs($this->userWithRole('admin'))
            ->get('/admin?from=2026-01-01&to=2027-01-02')
            ->assertInertia(fn (Assert $page) => $page
                ->where('calendar.from', $from->toDateString())
                ->where('calendar.to', $from->addDays(41)->toDateString()));
    }

    public function test_halaman_admin_hanya_untuk_admin(): void
    {
        foreach (['peminjam', 'dosen', 'staff-akademik', 'spv-akademik', 'wadek1', 'spv-sumberdaya'] as $slug) {
            $user = $this->userWithRole($slug);
            foreach (['/admin', '/admin/peminjaman', '/admin/peminjaman/baru'] as $path) {
                $this->actingAs($user)->get($path)->assertRedirect('/peminjam');
            }
        }
    }

    public function test_daftar_peminjaman_memuat_booking_dan_filter_dari_query(): void
    {
        $this->makeDraftReservation();

        $this->actingAs($this->userWithRole('admin'))
            ->get('/admin/peminjaman?status=PENDING&search=F107')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('admin/peminjaman/index')
                ->has('bookings', 1)
                ->where('bookings.0.status', 'PENDING')
                ->where('bookings.0.room.code', 'F107')
                ->has('bookings.0.booked_by_user.unit_code')
                ->where('filters.status', 'PENDING')
                ->where('filters.search', 'F107'));

        $this->actingAs($this->userWithRole('admin'))
            ->get('/admin/peminjaman?status=BOGUS')
            ->assertInertia(fn (Assert $page) => $page->where('filters.status', 'ALL'));
    }

    public function test_admin_menyelesaikan_booking_approved(): void
    {
        $document = $this->makeDraftReservation();
        $booking = $document->roomBookings()->first();
        $admin = $this->userWithRole('admin');

        $this->actingAs($admin)
            ->from('/admin/peminjaman')
            ->post("/admin/peminjaman/{$booking->id}/complete")
            ->assertRedirect('/admin/peminjaman')
            ->assertSessionHas('error', 'Hanya booking dengan status APPROVED yang bisa diselesaikan');
        $this->assertSame('PENDING', $booking->fresh()->status);

        $booking->update(['status' => 'APPROVED']);

        $this->actingAs($admin)
            ->from('/admin/peminjaman')
            ->post("/admin/peminjaman/{$booking->id}/complete")
            ->assertRedirect('/admin/peminjaman')
            ->assertSessionMissing('error');
        $this->assertSame('COMPLETED', $booking->fresh()->status);
    }

    public function test_complete_ditolak_untuk_non_admin(): void
    {
        $booking = $this->makeDraftReservation()->roomBookings()->first();

        $this->actingAs($this->userWithRole('spv-sumberdaya'))
            ->post("/admin/peminjaman/{$booking->id}/complete")
            ->assertForbidden();
    }

    public function test_halaman_manual_booking_memuat_ruang_aktif(): void
    {
        $this->room();
        Room::create(['code' => 'X1', 'name' => 'X1', 'status' => 'INACTIVE']);

        $this->actingAs($this->userWithRole('admin'))
            ->get('/admin/peminjaman/baru')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('admin/peminjaman/baru')
                ->has('rooms', 1)
                ->where('rooms.0.code', 'F107'));
    }

    public function test_manual_booking_admin_langsung_disetujui(): void
    {
        $room = $this->room();
        $wednesday = CarbonImmutable::today('Asia/Jakarta')->next(CarbonInterface::WEDNESDAY);

        $this->actingAs($this->userWithRole('admin'))
            ->post('/admin/peminjaman', [
                'mode' => 'one_room_many_dates',
                'slots' => [['room_id' => $room->id, 'booking_date' => $wednesday->toDateString(), 'start_time' => '09:00', 'end_time' => '12:00']],
                'purpose' => 'Manual',
                'ketua_pelaksana_nama' => 'Admin',
                'nama_organisasi' => 'BEM FSM',
                'ketua_pelaksana_identitas' => '197001011995031001',
                'ketua_pelaksana_hp' => '081234567890',
                'intent' => 'submit',
            ])
            ->assertRedirect('/admin/peminjaman');

        $this->assertDatabaseHas('documents', ['status' => 'APPROVED', 'title' => 'Manual']);
        $this->assertSame('APPROVED', RoomBooking::first()->status);
    }

    public function test_manual_booking_validasi_kembali_ke_errors(): void
    {
        $this->actingAs($this->userWithRole('admin'))
            ->from('/admin/peminjaman/baru')
            ->post('/admin/peminjaman', ['intent' => 'submit'])
            ->assertRedirect('/admin/peminjaman/baru')
            ->assertSessionHasErrors(['purpose']);
    }
}
