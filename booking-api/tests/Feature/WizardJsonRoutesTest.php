<?php

namespace Tests\Feature;

use App\Models\Room;
use Carbon\CarbonImmutable;
use Database\Seeders\BookingPolicySeeder;
use Database\Seeders\WorkflowSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Feature\Concerns\CreatesReservationFixtures;
use Tests\TestCase;

class WizardJsonRoutesTest extends TestCase
{
    use RefreshDatabase, CreatesReservationFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([BookingPolicySeeder::class, WorkflowSeeder::class]);
    }

    public function test_booking_rules_per_tanggal_via_session(): void
    {
        $date = CarbonImmutable::today('Asia/Jakarta')->next(CarbonImmutable::SATURDAY)->toDateString();

        $this->actingAs($this->userWithRole('peminjam'))
            ->getJson("/booking-rules?date={$date}")
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonStructure(['data' => ['rooms', 'limits']]);
    }

    public function test_availability_batch_via_session(): void
    {
        $room = Room::firstOrCreate(['code' => 'F107'], [
            'name' => 'F107', 'status' => 'ACTIVE', 'is_bookable_weekday' => true, 'weekday_max_end_time' => '16:30',
        ]);
        $date = CarbonImmutable::today('Asia/Jakarta')->addDays(12)->toDateString();

        $this->actingAs($this->userWithRole('peminjam'))
            ->postJson('/rooms/check-availability-batch', [
                'slots' => [['room_id' => $room->id, 'booking_date' => $date, 'start_time' => '09:00', 'end_time' => '12:00']],
            ])
            ->assertOk()
            ->assertJsonPath('data.slots.0.available', true);
    }

    public function test_tamu_ditolak_401_json(): void
    {
        $this->getJson('/booking-rules?date=2026-12-05')->assertUnauthorized();
        $this->postJson('/rooms/check-availability-batch', ['slots' => []])->assertUnauthorized();
    }

    public function test_dibatasi_limiter_api(): void
    {
        $this->actingAs($this->userWithRole('peminjam'));

        // Limiter api: 60 request per menit per user, dibagi kedua route.
        for ($i = 0; $i < 60; $i++) {
            $this->getJson('/booking-rules')->assertOk();
        }

        $this->getJson('/booking-rules')->assertTooManyRequests();
        $this->postJson('/rooms/check-availability-batch', ['slots' => []])->assertTooManyRequests();
    }

    public function test_role_pending_ditolak(): void
    {
        $this->actingAs($this->userWithRole('peminjam')->forceFill(['role_id' => null]))
            ->getJson('/booking-rules?date=2026-12-05')
            ->assertForbidden();
    }
}
