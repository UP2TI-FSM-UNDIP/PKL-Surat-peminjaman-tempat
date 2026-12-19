<?php

namespace Tests\Feature;

use App\Models\Document;
use App\Models\Room;
use Carbon\CarbonImmutable;
use Database\Seeders\BookingPolicySeeder;
use Database\Seeders\WorkflowSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Feature\Concerns\CreatesReservationFixtures;
use Tests\TestCase;

class PeminjamReservationFlowTest extends TestCase
{
    use RefreshDatabase, CreatesReservationFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([BookingPolicySeeder::class, WorkflowSeeder::class]);
    }

    private function key(Document $document): string
    {
        return $document->public_id ?: (string) $document->id;
    }

    private function payload(Room $room, string $date, array $overrides = []): array
    {
        return array_merge([
            'mode' => 'one_room_many_dates',
            'slots' => [['room_id' => $room->id, 'booking_date' => $date, 'start_time' => '09:00', 'end_time' => '12:00']],
            'purpose' => 'Rapat Panitia',
            'ketua_pelaksana_nama' => 'Ketua',
            'nama_organisasi' => 'BEM FSM',
            'ketua_pelaksana_identitas' => '24060121120001',
            'ketua_pelaksana_hp' => '081234567890',
            'intent' => 'reservation',
        ], $overrides);
    }

    private function room(): Room
    {
        return Room::firstOrCreate(['code' => 'F107'], [
            'name' => 'F107', 'status' => 'ACTIVE', 'is_bookable_weekday' => true, 'weekday_max_end_time' => '16:30',
        ]);
    }

    private function weekday(int $addDays = 12): string
    {
        $date = CarbonImmutable::today('Asia/Jakarta')->addDays($addDays);
        while ($date->isWeekend()) {
            $date = $date->addDay();
        }

        return $date->toDateString();
    }

    public function test_wizard_menerima_ruang_aktif_dan_query_awal(): void
    {
        $this->room();
        Room::create(['code' => 'X1', 'name' => 'X1', 'status' => 'INACTIVE']);

        $this->actingAs($this->userWithRole('peminjam'))
            ->get('/peminjam/pinjam/baru?tanggal=2026-12-05&jenis=pinjam')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('peminjam/pinjam/baru')
                ->has('rooms', 1)
                ->where('rooms.0.code', 'F107')
                // main tidak mengirim gedung; RoomPicker menurunkannya dari kode ("Gedung F").
                ->missing('rooms.0.building')
                ->where('tanggal', '2026-12-05')
                ->where('jenis', 'pinjam'));
    }

    public function test_simpan_reservasi_mengarah_ke_daftar_pengajuan_dengan_flash_created(): void
    {
        $user = $this->userWithRole('peminjam');

        $response = $this->actingAs($user)->post('/peminjam/pinjam', $this->payload($this->room(), $this->weekday()));

        $document = Document::where('creator_id', $user->id)->firstOrFail();
        $response->assertRedirect(route('peminjam.pinjam.index'))
            ->assertSessionHas('created', $this->key($document));

        $this->actingAs($user)->get('/peminjam/pinjam')
            ->assertInertia(fn (Assert $page) => $page->where('flash.created', $this->key($document)));
    }

    public function test_slot_bentrok_kembali_dengan_error(): void
    {
        $existing = $this->makeDraftReservation();
        $slot = $existing->content['slots'][0];

        $this->actingAs($this->userWithRole('dosen'))
            ->from('/peminjam/pinjam/baru')
            ->post('/peminjam/pinjam', $this->payload(Room::findOrFail($slot['room_id']), $slot['booking_date']))
            ->assertRedirect('/peminjam/pinjam/baru')
            ->assertSessionHasErrors(['slots']);
    }

    public function test_banyak_slot_bentrok_kembali_dengan_error_bukan_500(): void
    {
        $room = $this->room();
        $slots = [
            ['room_id' => $room->id, 'booking_date' => $this->weekday(12), 'start_time' => '09:00', 'end_time' => '12:00'],
            ['room_id' => $room->id, 'booking_date' => $this->weekday(15), 'start_time' => '09:00', 'end_time' => '12:00'],
        ];
        $this->actingAs($this->userWithRole('peminjam'))
            ->post('/peminjam/pinjam', $this->payload($room, '', ['slots' => $slots]))
            ->assertSessionHasNoErrors();

        // Dua konflik sekaligus dulu membuat MessageBag gagal (array bertingkat) → 500.
        $this->actingAs($this->userWithRole('dosen'))
            ->from('/peminjam/pinjam/baru')
            ->post('/peminjam/pinjam', $this->payload($room, '', ['slots' => $slots]))
            ->assertRedirect('/peminjam/pinjam/baru')
            ->assertSessionHasErrors(['slots' => 'Beberapa slot bentrok.']);
    }

    public function test_detail_proposal_ringkasan_untuk_pembuat(): void
    {
        $document = $this->makeDraftReservation();

        foreach (['' => 'show', '/proposal' => 'proposal'] as $suffix => $component) {
            $this->actingAs($document->creator)
                ->get("/peminjam/pinjam/{$this->key($document)}{$suffix}")
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page
                    ->component("peminjam/pinjam/{$component}")
                    ->where('document.id', $document->id)
                    ->has('summary.slots', 1)
                    ->has('summary.completeness'));
        }
    }

    public function test_orang_lain_tidak_bisa_membuka_detail(): void
    {
        $document = $this->makeDraftReservation();

        $this->actingAs($this->userWithRole('peminjam'))
            ->get("/peminjam/pinjam/{$this->key($document)}")
            ->assertForbidden();
    }

    public function test_simpan_proposal_dengan_file(): void
    {
        Storage::fake('private');
        $document = $this->makeDraftReservation();

        $this->actingAs($document->creator)
            ->from("/peminjam/pinjam/{$this->key($document)}/proposal")
            ->put("/peminjam/pinjam/{$this->key($document)}/proposal", [
                'content' => ['event_name' => 'Seminar', 'objectives' => 'Tujuan'],
                'clear_equipment' => '1',
                'proposal' => UploadedFile::fake()->create('proposal.pdf', 100, 'application/pdf'),
            ])
            ->assertRedirect("/peminjam/pinjam/{$this->key($document)}/proposal")
            ->assertSessionHas('success', 'Proposal disimpan.');

        $this->assertNotNull($document->fresh()->file_proposal);
        $this->assertSame('Seminar', $document->fresh()->content['event_name']);
    }

    public function test_ringkasan_diarahkan_ke_halaman_proposal(): void
    {
        $document = $this->makeDraftReservation();

        $this->actingAs($document->creator)
            ->get("/peminjam/pinjam/{$this->key($document)}/ringkasan")
            ->assertRedirect("/peminjam/pinjam/{$this->key($document)}/proposal");
    }

    public function test_ajukan_proposal_lengkap_mengarah_ke_detail(): void
    {
        $document = $this->makeCompleteDraftReservation();
        $this->userWithRole('staff-akademik');

        $this->actingAs($document->creator)
            ->post("/peminjam/pinjam/{$this->key($document)}/submit")
            ->assertRedirect(route('peminjam.pinjam.show', $this->key($document)))
            ->assertSessionHas('success', 'Peminjaman diajukan.');

        $this->assertNotSame('DRAFT', $document->fresh()->status);
    }

    public function test_ajukan_proposal_belum_lengkap_mengembalikan_error(): void
    {
        $document = $this->makeDraftReservation();

        $this->actingAs($document->creator)
            ->from("/peminjam/pinjam/{$this->key($document)}/proposal")
            ->post("/peminjam/pinjam/{$this->key($document)}/submit")
            ->assertRedirect("/peminjam/pinjam/{$this->key($document)}/proposal")
            ->assertSessionHasErrors();

        $this->assertSame('DRAFT', $document->fresh()->status);
    }

    public function test_batalkan_reservasi(): void
    {
        $document = $this->makeDraftReservation();

        $this->actingAs($document->creator)
            ->from("/peminjam/pinjam/{$this->key($document)}")
            ->post("/peminjam/pinjam/{$this->key($document)}/cancel", ['reason' => 'Batal acara'])
            ->assertRedirect("/peminjam/pinjam/{$this->key($document)}")
            ->assertSessionHas('success', 'Reservasi dibatalkan.');

        $this->assertSame('CANCELLED', $document->fresh()->status);
    }

    public function test_orang_lain_tidak_bisa_membatalkan_atau_mengajukan(): void
    {
        $document = $this->makeCompleteDraftReservation();
        $stranger = $this->userWithRole('peminjam');

        $this->actingAs($stranger)->post("/peminjam/pinjam/{$this->key($document)}/cancel")->assertForbidden();
        $this->actingAs($stranger)
            ->from("/peminjam/pinjam/{$this->key($document)}/proposal")
            ->post("/peminjam/pinjam/{$this->key($document)}/submit")
            ->assertRedirect("/peminjam/pinjam/{$this->key($document)}/proposal")
            ->assertSessionHasErrors(['authorization' => 'Anda tidak berhak mengajukan dokumen ini.']);
        $this->assertSame('DRAFT', $document->fresh()->status);
    }

    public function test_kegagalan_workflow_dilaporkan_sebagai_error_inline(): void
    {
        // Tanpa approver di unit fakultas, workflow tidak bisa dimulai.
        $document = $this->makeCompleteDraftReservation();

        $this->actingAs($document->creator)
            ->from("/peminjam/pinjam/{$this->key($document)}/proposal")
            ->post("/peminjam/pinjam/{$this->key($document)}/submit")
            ->assertRedirect("/peminjam/pinjam/{$this->key($document)}/proposal")
            ->assertSessionHasErrors('submit')
            ->assertSessionMissing('error');

        $this->assertSame('DRAFT', $document->fresh()->status);
    }
}
