<?php

namespace Tests\Feature;

use App\Models\Document;
use Carbon\CarbonInterface;
use Database\Seeders\BookingPolicySeeder;
use Database\Seeders\WorkflowSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Feature\Concerns\CreatesReservationFixtures;
use Tests\TestCase;

class PeminjamPagesTest extends TestCase
{
    use RefreshDatabase, CreatesReservationFixtures;

    private Document $document;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([BookingPolicySeeder::class, WorkflowSeeder::class]);
        $this->document = $this->makeDraftReservation();
    }

    public function test_dashboard_peminjam_berisi_statistik_dan_kalender(): void
    {
        $this->actingAs($this->document->creator)
            ->get('/peminjam')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('peminjam/index')
                ->where('approvalBase', null)
                ->where('stats.total', 1)
                ->where('stats.needs_action', 1)
                ->has('calendar.events')
                ->has('calendar.documents'));
    }

    public function test_dashboard_approver_menampilkan_basis_antrean(): void
    {
        $this->actingAs($this->userWithRole('wadek1'))
            ->get('/peminjam')
            ->assertInertia(fn (Assert $page) => $page
                ->where('approvalBase', '/wadek1')
                ->where('stats.pending', 0));
    }

    public function test_partial_reload_kalender_memakai_rentang_query(): void
    {
        $slot = $this->document->content['slots'][0];
        $version = app(\App\Http\Middleware\HandleInertiaRequests::class)->version(request());

        $this->actingAs($this->document->creator)
            ->get("/peminjam?from={$slot['booking_date']}&to={$slot['booking_date']}", [
                'X-Inertia' => 'true',
                'X-Inertia-Version' => (string) $version,
                'X-Inertia-Partial-Component' => 'peminjam/index',
                'X-Inertia-Partial-Data' => 'calendar',
            ])
            ->assertOk()
            ->assertJsonPath('props.calendar.from', $slot['booking_date'])
            ->assertJsonCount(1, 'props.calendar.events')
            ->assertJsonMissingPath('props.stats');
    }

    public function test_statistik_dashboard_dari_100_pengajuan_terbaru_dan_total_antrean(): void
    {
        $holder = $this->userWithRole('staff-akademik');
        $copy = fn (array $overrides, int $count) => collect(range(1, $count))->map(function () use ($overrides) {
            $document = $this->document->replicate(['public_id']);
            $document->forceFill($overrides)->save();

            return $document;
        });
        // Di luar 100 terbaru: tidak ikut dihitung.
        $copy(['creator_id' => $holder->id, 'status' => 'REJECTED', 'created_at' => now()->subDay()], 3);
        $copy(['creator_id' => $holder->id, 'status' => 'APPROVED', 'created_at' => now()], 97);
        $copy(['creator_id' => $holder->id, 'status' => 'IN_PROGRESS', 'created_at' => now()], 1);
        $copy(['creator_id' => $holder->id, 'status' => 'REVISION', 'created_at' => now()], 2);
        // Antrean dan riwayat; dua log pada dokumen yang sama dihitung satu kali.
        $copy(['current_holder_id' => $holder->id, 'status' => 'IN_PROGRESS'], 12);
        $copy(['status' => 'APPROVED'], 11)->each(fn ($document) => $document->logs()->createMany([
            ['user_id' => $holder->id, 'action' => 'RETURNED'],
            ['user_id' => $holder->id, 'action' => 'APPROVED'],
        ]));

        $this->actingAs($holder)
            ->get('/peminjam')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('stats', [
                'total' => 100,
                'approved' => 97,
                'in_progress' => 1,
                'needs_action' => 2,
                'pending' => 12,
                'processed' => 11,
            ]));
    }

    public function test_rentang_kalender_tidak_valid_jatuh_ke_bulan_ini(): void
    {
        $this->actingAs($this->document->creator)
            ->get('/peminjam?from=kemarin&to=besok')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('calendar.from', now('Asia/Jakarta')->startOfMonth()->startOfWeek(CarbonInterface::SUNDAY)->toDateString()));
    }

    public function test_daftar_pengajuan_milik_sendiri_dengan_filter_status(): void
    {
        // Pengajuan user lain (jam berbeda) tidak boleh ikut tampil.
        $slot = $this->document->content['slots'][0];
        $this->makeDraftReservation(['slots' => [[
            'room_id' => $slot['room_id'],
            'booking_date' => $slot['booking_date'],
            'start_time' => '13:00',
            'end_time' => '15:00',
        ]]]);

        $this->actingAs($this->document->creator)
            ->get('/peminjam/pinjam?status=DRAFT,REVISION')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('peminjam/pinjam/index')
                ->where('status', 'DRAFT,REVISION')
                ->has('documents', 1)
                ->where('documents.0.id', $this->document->id)
                ->where('pagination.total', 1));

        $this->actingAs($this->document->creator)
            ->get('/peminjam/pinjam?status=APPROVED')
            ->assertInertia(fn (Assert $page) => $page->has('documents', 0));
    }

    public function test_trailing_slash_tetap_resolve(): void
    {
        $this->actingAs($this->document->creator)->get('/peminjam/pinjam/')->assertOk();
    }
}
