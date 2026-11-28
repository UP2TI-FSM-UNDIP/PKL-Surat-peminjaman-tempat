<?php

namespace Tests\Feature;

use App\Models\Document;
use App\Models\User;
use App\Services\DocumentService;
use Database\Seeders\BookingPolicySeeder;
use Database\Seeders\WorkflowSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Feature\Concerns\CreatesReservationFixtures;
use Tests\TestCase;

class ApprovalPagesTest extends TestCase
{
    use RefreshDatabase, CreatesReservationFixtures;

    /** @var array<string, User> */
    private array $approvers = [];

    private Document $document;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([BookingPolicySeeder::class, WorkflowSeeder::class]);

        foreach (['spv-sumberdaya', 'manajer-tata-usaha', 'wadek2'] as $slug) {
            $this->approvers[$slug] = $this->userWithRole($slug);
        }

        $this->document = $this->makeCompleteDraftReservation();
        app(DocumentService::class)->submitDocument($this->document, $this->document->creator);
        $this->document->refresh();
    }

    private function key(?Document $document = null): string
    {
        $document ??= $this->document;

        return $document->public_id ?: (string) $document->id;
    }

    public function test_antrean_menampilkan_dokumen_milik_pemegang(): void
    {
        $this->assertSame($this->approvers['spv-sumberdaya']->id, $this->document->current_holder_id);

        $this->actingAs($this->approvers['spv-sumberdaya'])
            ->get('/spv-sumberdaya')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('approval/queue')
                ->where('basePath', '/spv-sumberdaya')
                ->has('documents', 1)
                ->where('documents.0.id', $this->document->id)
                ->where('pagination.total', 1));

        $this->actingAs($this->approvers['manajer-tata-usaha'])
            ->get('/manajer-tata-usaha')
            ->assertInertia(fn (Assert $page) => $page
                ->component('approval/queue')
                ->where('basePath', '/manajer-tata-usaha')
                ->has('documents', 0));
    }

    public function test_riwayat_berisi_dokumen_yang_sudah_diputuskan(): void
    {
        $this->actingAs($this->approvers['spv-sumberdaya'])
            ->post("/spv-sumberdaya/{$this->key()}/approve", ['note' => 'OK'])
            ->assertRedirect('/spv-sumberdaya');

        $this->actingAs($this->approvers['spv-sumberdaya'])
            ->get('/spv-sumberdaya/riwayat')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('approval/history')
                ->where('basePath', '/spv-sumberdaya')
                ->has('documents', 1)
                ->where('documents.0.id', $this->document->id)
                ->has('documents.0.logs'));
    }

    public function test_detail_memuat_dokumen_dan_ringkasan_via_public_id(): void
    {
        $this->assertNotNull($this->document->public_id);

        $this->actingAs($this->approvers['spv-sumberdaya'])
            ->get("/spv-sumberdaya/{$this->document->public_id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('approval/show')
                ->where('basePath', '/spv-sumberdaya')
                ->where('document.id', $this->document->id)
                ->has('document.logs')
                ->has('summary.slots', 1));
    }

    public function test_role_salah_ditolak_dari_halaman_approval(): void
    {
        $this->actingAs($this->approvers['wadek2'])->get('/spv-sumberdaya')->assertForbidden();
        $this->actingAs($this->approvers['wadek2'])->get('/spv-sumberdaya/riwayat')->assertForbidden();
        $this->actingAs($this->approvers['wadek2'])->get("/spv-sumberdaya/{$this->key()}")->assertForbidden();
        $this->actingAs($this->approvers['wadek2'])
            ->post("/spv-sumberdaya/{$this->key()}/approve")
            ->assertForbidden();

        $this->actingAs($this->document->creator)->get('/wadek2')->assertForbidden();
        $this->actingAs($this->userWithRole('admin'))->get('/manajer-tata-usaha')->assertForbidden();
    }

    public function test_tamu_diarahkan_ke_login(): void
    {
        $this->get('/wadek2')->assertRedirect();
        $this->assertGuest();
    }

    public function test_approver_tanpa_akses_dokumen_ditolak_dari_detail(): void
    {
        // Wadek2 belum memegang ataupun memproses dokumen ini.
        $this->actingAs($this->approvers['wadek2'])
            ->get("/wadek2/{$this->key()}")
            ->assertForbidden();
    }

    public function test_bukan_pemegang_tidak_boleh_memproses(): void
    {
        foreach (['approve', 'reject', 'revise'] as $action) {
            $this->actingAs($this->approvers['wadek2'])
                ->post("/wadek2/{$this->key()}/{$action}", ['note' => 'Catatan cukup panjang'])
                ->assertForbidden();
        }

        $this->assertSame('IN_PROGRESS', $this->document->fresh()->status);
    }

    public function test_rantai_approve_spv_tu_wadek2(): void
    {
        $this->actingAs($this->approvers['spv-sumberdaya'])
            ->post("/spv-sumberdaya/{$this->key()}/approve", ['note' => null])
            ->assertRedirect('/spv-sumberdaya')
            ->assertSessionHas('success', 'Keputusan tersimpan.');
        $this->assertSame($this->approvers['manajer-tata-usaha']->id, $this->document->fresh()->current_holder_id);

        $this->actingAs($this->approvers['manajer-tata-usaha'])
            ->post("/manajer-tata-usaha/{$this->key()}/approve")
            ->assertRedirect('/manajer-tata-usaha');
        $this->assertSame($this->approvers['wadek2']->id, $this->document->fresh()->current_holder_id);

        $this->actingAs($this->approvers['wadek2'])
            ->post("/wadek2/{$this->key()}/approve", ['note' => 'Disetujui'])
            ->assertRedirect('/wadek2');

        $document = $this->document->fresh();
        $this->assertSame('APPROVED', $document->status);
        $this->assertSame(0, $document->roomBookings()->where('status', '!=', 'APPROVED')->count());
    }

    public function test_tolak_mewajibkan_catatan_minimal_sepuluh_karakter(): void
    {
        $this->actingAs($this->approvers['spv-sumberdaya'])
            ->from("/spv-sumberdaya/{$this->key()}")
            ->post("/spv-sumberdaya/{$this->key()}/reject", ['note' => 'pendek'])
            ->assertRedirect("/spv-sumberdaya/{$this->key()}")
            ->assertSessionHasErrors(['note' => 'Alasan penolakan minimal 10 karakter']);

        $this->actingAs($this->approvers['spv-sumberdaya'])
            ->post("/spv-sumberdaya/{$this->key()}/reject", ['note' => 'Jadwal tidak sesuai.'])
            ->assertRedirect('/spv-sumberdaya');

        $this->assertSame('REJECTED', $this->document->fresh()->status);
    }

    public function test_revisi_mengembalikan_dokumen_ke_peminjam(): void
    {
        $this->actingAs($this->approvers['spv-sumberdaya'])
            ->post("/spv-sumberdaya/{$this->key()}/revise", ['note' => ''])
            ->assertSessionHasErrors(['note' => 'Catatan revisi wajib diisi']);

        $this->actingAs($this->approvers['spv-sumberdaya'])
            ->post("/spv-sumberdaya/{$this->key()}/revise", ['note' => 'Lengkapi susunan acara.'])
            ->assertRedirect('/spv-sumberdaya');

        $this->assertSame('REVISION', $this->document->fresh()->status);
    }

    public function test_dokumen_bukan_in_progress_tidak_dapat_diproses(): void
    {
        $this->document->update(['status' => 'REVISION']);

        $this->actingAs($this->approvers['spv-sumberdaya'])
            ->from("/spv-sumberdaya/{$this->key()}")
            ->post("/spv-sumberdaya/{$this->key()}/approve")
            ->assertRedirect("/spv-sumberdaya/{$this->key()}")
            ->assertSessionHasErrors(['status']);

        $this->assertSame('REVISION', $this->document->fresh()->status);
    }

    public function test_pemroses_sebelumnya_masih_bisa_melihat_detail(): void
    {
        $this->actingAs($this->approvers['spv-sumberdaya'])
            ->post("/spv-sumberdaya/{$this->key()}/approve");

        $this->actingAs($this->approvers['spv-sumberdaya'])
            ->get("/spv-sumberdaya/{$this->key()}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('approval/show'));
    }
}
