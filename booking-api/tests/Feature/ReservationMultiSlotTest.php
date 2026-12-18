<?php

namespace Tests\Feature;

use App\Models\Document;
use App\Models\Role;
use App\Models\Room;
use App\Models\Unit;
use App\Models\User;
use Carbon\Carbon;
use Database\Seeders\BookingPolicySeeder;
use Database\Seeders\WorkflowSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Feature\Concerns\CreatesReservationFixtures;
use Tests\TestCase;

class ReservationMultiSlotTest extends TestCase
{
    use RefreshDatabase, CreatesReservationFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow(Carbon::parse('2026-11-20 10:00:00', 'Asia/Jakarta'));
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function borrower(): User
    {
        $this->seed([BookingPolicySeeder::class, WorkflowSeeder::class]);
        $role = Role::create(['name' => 'Mahasiswa', 'slug' => 'peminjam']);
        $unit = Unit::create(['name' => 'FSM', 'code' => 'FSM', 'category' => 'FAKULTAS']);

        return User::factory()->create(['role_id' => $role->id, 'unit_id' => $unit->id, 'is_profile_completed' => true]);
    }

    public function test_end_time_before_start_time_is_rejected(): void
    {
        // Dulu diuji di endpoint cek per ruang (POST /api/rooms/{id}/check-availability,
        // aturan after:start_time; sudah dihapus),
        // yang tidak dipakai UI. Cek batch yang dipakai wizard tidak pernah memvalidasi
        // urutan jam; aturannya ditegakkan saat simpan (BookingRuleService).
        $this->actingAs($this->borrower());
        $room = Room::create(['name' => 'F107', 'code' => 'F107', 'status' => 'ACTIVE', 'is_bookable_weekday' => true, 'weekday_max_end_time' => '16:30']);

        $this->from('/peminjam/pinjam/baru')
            ->post('/peminjam/pinjam', [
                'mode' => 'one_room_many_dates',
                'slots' => [['room_id' => $room->id, 'booking_date' => '2026-12-01', 'start_time' => '15:00', 'end_time' => '14:00']],
                'purpose' => 'Seminar',
                'ketua_pelaksana_nama' => 'Ketua',
                'nama_organisasi' => 'BEM FSM',
                'ketua_pelaksana_identitas' => '24060121120001',
                'ketua_pelaksana_hp' => '081234567890',
                'intent' => 'reservation',
            ])
            ->assertRedirect('/peminjam/pinjam/baru')
            ->assertSessionHasErrors(['slots' => 'Jam ruang F107 tidak valid.']);

        $this->assertDatabaseCount('room_bookings', 0);
    }

    public function test_one_room_many_dates_creates_pending_bookings_atomically(): void
    {
        $this->actingAs($this->borrower());
        $room = Room::create(['name' => 'F107', 'code' => 'F107', 'status' => 'ACTIVE', 'is_bookable_weekday' => true, 'weekday_max_end_time' => '16:30']);

        $this->post('/peminjam/pinjam', [
            'mode' => 'one_room_many_dates',
            'slots' => [
                ['room_id' => $room->id, 'booking_date' => '2026-12-01', 'start_time' => '09:00', 'end_time' => '12:00'],
                ['room_id' => $room->id, 'booking_date' => '2026-12-02', 'start_time' => '09:00', 'end_time' => '12:00'],
            ],
            'purpose' => 'Seminar',
            'ketua_pelaksana_nama' => 'Ketua',
            'nama_organisasi' => 'BEM FSM',
            'ketua_pelaksana_identitas' => '24060121120001',
            'ketua_pelaksana_hp' => '081234567890',
            'intent' => 'reservation',
        ])->assertRedirect()->assertSessionHasNoErrors();

        $document = Document::latest('id')->firstOrFail();
        $this->assertSame(2, $document->roomBookings()->count());
        $this->assertSame('BEM FSM', $document->content['nama_organisasi']);
        $this->assertDatabaseCount('room_bookings', 2);
        $this->assertDatabaseHas('documents', ['status' => 'DRAFT']);
    }

    public function test_nama_organisasi_is_required(): void
    {
        $this->actingAs($this->borrower());
        $room = Room::create(['name' => 'F107', 'code' => 'F107', 'status' => 'ACTIVE', 'is_bookable_weekday' => true, 'weekday_max_end_time' => '16:30']);

        $this->from('/peminjam/pinjam/baru')
            ->post('/peminjam/pinjam', [
                'mode' => 'one_room_many_dates',
                'slots' => [['room_id' => $room->id, 'booking_date' => '2026-12-01', 'start_time' => '09:00', 'end_time' => '12:00']],
                'purpose' => 'Seminar',
                'ketua_pelaksana_nama' => 'Ketua',
                'ketua_pelaksana_identitas' => '24060121120001',
                'ketua_pelaksana_hp' => '081234567890',
                'intent' => 'reservation',
            ])
            ->assertRedirect('/peminjam/pinjam/baru')
            ->assertSessionHasErrors('nama_organisasi');

        $this->assertDatabaseCount('documents', 0);
    }

    public function test_conflict_rolls_back_all_slots(): void
    {
        $this->actingAs($this->borrower());
        $room = Room::create(['name' => 'F107', 'code' => 'F107', 'status' => 'ACTIVE', 'is_bookable_weekday' => true, 'weekday_max_end_time' => '16:30']);
        $other = Room::create(['name' => 'F202', 'code' => 'F202', 'status' => 'ACTIVE', 'is_bookable_weekday' => true]);

        $this->post('/peminjam/pinjam', [
            'mode' => 'one_date_many_rooms',
            'slots' => [
                ['room_id' => $room->id, 'booking_date' => '2026-12-01', 'start_time' => '09:00', 'end_time' => '12:00'],
                ['room_id' => $other->id, 'booking_date' => '2026-12-01', 'start_time' => '09:00', 'end_time' => '12:00'],
            ],
            'purpose' => 'Seminar',
            'ketua_pelaksana_nama' => 'Ketua',
            'nama_organisasi' => 'BEM FSM',
            'ketua_pelaksana_identitas' => '24060121120001',
            'ketua_pelaksana_hp' => '081234567890',
            'intent' => 'reservation',
        ])->assertRedirect()->assertSessionHasNoErrors();

        $this->from('/peminjam/pinjam/baru')
            ->post('/peminjam/pinjam', [
                'mode' => 'one_room_many_dates',
                'slots' => [
                    ['room_id' => $room->id, 'booking_date' => '2026-12-01', 'start_time' => '10:00', 'end_time' => '11:00'],
                    ['room_id' => $room->id, 'booking_date' => '2026-12-02', 'start_time' => '10:00', 'end_time' => '11:00'],
                ],
                'purpose' => 'Bentrok',
                'ketua_pelaksana_nama' => 'Ketua',
                'nama_organisasi' => 'BEM FSM',
                'ketua_pelaksana_identitas' => '24060121120001',
                'ketua_pelaksana_hp' => '081234567890',
                'intent' => 'reservation',
            ])
            ->assertRedirect('/peminjam/pinjam/baru')
            ->assertSessionHasErrors('slots');

        $this->assertDatabaseCount('room_bookings', 2);
    }

    public function test_buka_sekat_requires_adjacent_rooms(): void
    {
        $this->actingAs($this->borrower());
        $a = Room::create(['name' => 'A101', 'code' => 'A101', 'status' => 'ACTIVE', 'is_bookable_weekday' => true, 'adjacent_group' => 'A1', 'adjacent_position' => 1]);
        $b = Room::create(['name' => 'A102', 'code' => 'A102', 'status' => 'ACTIVE', 'is_bookable_weekday' => true, 'adjacent_group' => 'A1', 'adjacent_position' => 2]);
        $c = Room::create(['name' => 'A103', 'code' => 'A103', 'status' => 'ACTIVE', 'is_bookable_weekday' => true, 'adjacent_group' => 'A1', 'adjacent_position' => 3]);

        $payload = [
            'mode' => 'one_date_many_rooms',
            'purpose' => 'Sekat',
            'ketua_pelaksana_nama' => 'Ketua',
            'nama_organisasi' => 'BEM FSM',
            'ketua_pelaksana_identitas' => '24060121120001',
            'ketua_pelaksana_hp' => '081234567890',
            'intent' => 'reservation',
            'buka_sekat' => true,
        ];

        $this->post('/peminjam/pinjam', $payload + ['slots' => [
            ['room_id' => $a->id, 'booking_date' => '2026-12-01', 'start_time' => '09:00', 'end_time' => '12:00'],
            ['room_id' => $b->id, 'booking_date' => '2026-12-01', 'start_time' => '09:00', 'end_time' => '12:00'],
        ]])->assertRedirect()->assertSessionHasNoErrors();

        $this->from('/peminjam/pinjam/baru')
            ->post('/peminjam/pinjam', $payload + ['slots' => [
                ['room_id' => $a->id, 'booking_date' => '2026-12-02', 'start_time' => '09:00', 'end_time' => '12:00'],
                ['room_id' => $c->id, 'booking_date' => '2026-12-02', 'start_time' => '09:00', 'end_time' => '12:00'],
            ]])
            ->assertRedirect('/peminjam/pinjam/baru')
            ->assertSessionHasErrors('buka_sekat');
    }

    private function sameDayPayload(int $roomId, string $intent, string $start = '11:00', string $end = '13:00'): array
    {
        return [
            'mode' => 'one_room_many_dates',
            'slots' => [['room_id' => $roomId, 'booking_date' => '2026-11-20', 'start_time' => $start, 'end_time' => $end]],
            'purpose' => 'Rapat mendadak',
            'ketua_pelaksana_nama' => 'Ketua',
            'nama_organisasi' => 'BEM FSM',
            'ketua_pelaksana_identitas' => '24060121120001',
            'ketua_pelaksana_hp' => '081234567890',
            'intent' => $intent,
        ];
    }

    public function test_same_day_reservation_is_rejected(): void
    {
        $this->actingAs($this->borrower());
        $room = Room::create(['name' => 'F107', 'code' => 'F107', 'status' => 'ACTIVE', 'is_bookable_weekday' => true, 'weekday_max_end_time' => '16:30']);

        $this->from('/peminjam/pinjam/baru')
            ->post('/peminjam/pinjam', $this->sameDayPayload($room->id, 'reservation'))
            ->assertRedirect('/peminjam/pinjam/baru')
            ->assertSessionHasErrors(['slots' => 'Tanggal hari ini hanya bisa lewat Ajukan Pinjam.']);
        $this->assertDatabaseCount('room_bookings', 0);
    }

    public function test_same_day_direct_borrowing_can_start_now_without_lead_time(): void
    {
        $this->actingAs($this->borrower());
        $room = Room::create(['name' => 'F107', 'code' => 'F107', 'status' => 'ACTIVE', 'is_bookable_weekday' => true, 'weekday_max_end_time' => '16:30']);

        $this->post('/peminjam/pinjam', $this->sameDayPayload($room->id, 'submit', '10:00', '12:00'))
            ->assertRedirect()
            ->assertSessionHasNoErrors();
        $this->assertDatabaseCount('documents', 1);
    }

    public function test_same_day_direct_borrowing_cannot_start_before_now(): void
    {
        $this->actingAs($this->borrower());
        $room = Room::create(['name' => 'F107', 'code' => 'F107', 'status' => 'ACTIVE', 'is_bookable_weekday' => true, 'weekday_max_end_time' => '16:30']);

        $this->from('/peminjam/pinjam/baru')
            ->post('/peminjam/pinjam', $this->sameDayPayload($room->id, 'submit', '09:30', '12:00'))
            ->assertRedirect('/peminjam/pinjam/baru')
            ->assertSessionHasErrors(['slots' => 'Pinjam hari ini: jam mulai tidak boleh sebelum 10:00.']);
        $this->assertDatabaseCount('room_bookings', 0);
    }

    public function test_same_day_direct_borrowing_creates_draft_due_today(): void
    {
        $this->actingAs($this->borrower());
        $room = Room::create(['name' => 'F107', 'code' => 'F107', 'status' => 'ACTIVE', 'is_bookable_weekday' => true, 'weekday_max_end_time' => '16:30']);

        $this->post('/peminjam/pinjam', $this->sameDayPayload($room->id, 'submit'))
            ->assertRedirect()
            ->assertSessionHasNoErrors();

        $document = Document::first();
        $this->assertSame('DRAFT', $document->status);
        $this->assertSame('2026-11-20', $document->reservation_deadline->toDateString());
        $this->assertSame('same_day', $document->deadline_rule_snapshot['strategy']);
    }
}
