<?php

namespace Tests\Feature;

use App\Models\Document;
use App\Models\User;
use App\Services\DocumentService;
use App\Services\WorkflowEngine;
use Database\Seeders\BookingPolicySeeder;
use Database\Seeders\WorkflowSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Log;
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

        foreach (['staff-akademik', 'spv-akademik', 'wadek1'] as $slug) {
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
        $this->assertSame($this->approvers['staff-akademik']->id, $this->document->current_holder_id);

        $this->actingAs($this->approvers['staff-akademik'])
            ->get('/staff-akademik')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('approval/queue')
                ->where('basePath', '/staff-akademik')
                ->has('documents', 1)
                ->where('documents.0.id', $this->document->id)
                ->where('pagination.total', 1));

        $this->actingAs($this->approvers['spv-akademik'])
            ->get('/spv-akademik')
            ->assertInertia(fn (Assert $page) => $page
                ->component('approval/queue')
                ->where('basePath', '/spv-akademik')
                ->has('documents', 0));
    }

    public function test_riwayat_berisi_dokumen_yang_sudah_diputuskan(): void
    {
        $this->actingAs($this->approvers['staff-akademik'])
            ->post("/staff-akademik/{$this->key()}/approve", ['note' => 'OK'])
            ->assertRedirect('/staff-akademik');

        $this->actingAs($this->approvers['staff-akademik'])
            ->get('/staff-akademik/riwayat')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('approval/history')
                ->where('basePath', '/staff-akademik')
                ->has('documents', 1)
                ->where('documents.0.id', $this->document->id)
                ->has('documents.0.logs'));
    }

    public function test_detail_memuat_dokumen_dan_ringkasan_via_public_id(): void
    {
        $this->assertNotNull($this->document->public_id);

        $this->actingAs($this->approvers['staff-akademik'])
            ->get("/staff-akademik/{$this->document->public_id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('approval/show')
                ->where('basePath', '/staff-akademik')
                ->where('document.id', $this->document->id)
                ->has('document.logs.0.user.role.name')
                ->has('summary.slots', 1));
    }

    public function test_role_salah_ditolak_dari_halaman_approval(): void
    {
        // Navigasi halaman dialihkan ke beranda role (seperti SPA lama); aksi tetap 403.
        $this->actingAs($this->approvers['wadek1'])->get('/staff-akademik')->assertRedirect('/peminjam');
        $this->actingAs($this->approvers['wadek1'])->get('/staff-akademik/riwayat')->assertRedirect('/peminjam');
        $this->actingAs($this->approvers['wadek1'])->get("/staff-akademik/{$this->key()}")->assertRedirect('/peminjam');
        $this->actingAs($this->approvers['wadek1'])
            ->post("/staff-akademik/{$this->key()}/approve")
            ->assertForbidden();

        $this->actingAs($this->document->creator)->get('/wadek1')->assertRedirect('/peminjam');
        $this->actingAs($this->userWithRole('admin'))->get('/spv-akademik')->assertRedirect('/admin');
    }

    public function test_tamu_diarahkan_ke_login(): void
    {
        $this->get('/wadek1')->assertRedirect();
        $this->assertGuest();
    }

    public function test_approver_tanpa_akses_dokumen_ditolak_dari_detail(): void
    {
        // Wadek1 belum memegang ataupun memproses dokumen ini.
        $this->actingAs($this->approvers['wadek1'])
            ->get("/wadek1/{$this->key()}")
            ->assertForbidden();
    }

    public function test_bukan_pemegang_tidak_boleh_memproses(): void
    {
        foreach (['approve', 'reject', 'revise'] as $action) {
            $this->actingAs($this->approvers['wadek1'])
                ->post("/wadek1/{$this->key()}/{$action}", ['note' => 'Catatan cukup panjang'])
                ->assertForbidden();
        }

        $this->assertSame('IN_PROGRESS', $this->document->fresh()->status);
    }

    public function test_rantai_approve_staff_spv_akademik_wadek1(): void
    {
        $this->actingAs($this->approvers['staff-akademik'])
            ->post("/staff-akademik/{$this->key()}/approve", ['note' => null])
            ->assertRedirect('/staff-akademik')
            ->assertSessionHas('success', 'Keputusan tersimpan.');
        $this->assertSame($this->approvers['spv-akademik']->id, $this->document->fresh()->current_holder_id);

        $this->actingAs($this->approvers['spv-akademik'])
            ->post("/spv-akademik/{$this->key()}/approve")
            ->assertRedirect('/spv-akademik');
        $this->assertSame($this->approvers['wadek1']->id, $this->document->fresh()->current_holder_id);

        $this->actingAs($this->approvers['wadek1'])
            ->post("/wadek1/{$this->key()}/approve", ['note' => 'Disetujui'])
            ->assertRedirect('/wadek1');

        $document = $this->document->fresh();
        $this->assertSame('APPROVED', $document->status);
        $this->assertSame(0, $document->roomBookings()->where('status', '!=', 'APPROVED')->count());
    }

    public function test_tolak_mewajibkan_catatan_minimal_sepuluh_karakter(): void
    {
        $this->actingAs($this->approvers['staff-akademik'])
            ->from("/staff-akademik/{$this->key()}")
            ->post("/staff-akademik/{$this->key()}/reject", ['note' => 'pendek'])
            ->assertRedirect("/staff-akademik/{$this->key()}")
            ->assertSessionHasErrors(['note' => 'Alasan penolakan minimal 10 karakter']);

        $this->actingAs($this->approvers['staff-akademik'])
            ->from("/staff-akademik/{$this->key()}")
            ->post("/staff-akademik/{$this->key()}/reject", ['note' => '   pendek   '])
            ->assertRedirect("/staff-akademik/{$this->key()}")
            ->assertSessionHasErrors(['note' => 'Alasan penolakan minimal 10 karakter']);

        $this->actingAs($this->approvers['staff-akademik'])
            ->post("/staff-akademik/{$this->key()}/reject", ['note' => '  Jadwal OK.  '])
            ->assertRedirect('/staff-akademik');

        $this->assertSame('REJECTED', $this->document->fresh()->status);
        $this->assertDatabaseHas('document_logs', [
            'document_id' => $this->document->id,
            'action' => 'REJECTED',
            'note' => 'Jadwal OK.',
        ]);
    }

    public function test_revisi_mengembalikan_dokumen_ke_peminjam(): void
    {
        $this->actingAs($this->approvers['staff-akademik'])
            ->post("/staff-akademik/{$this->key()}/revise", ['note' => ''])
            ->assertSessionHasErrors(['note' => 'Catatan revisi wajib diisi']);

        $this->actingAs($this->approvers['staff-akademik'])
            ->post("/staff-akademik/{$this->key()}/revise", ['note' => 'Lengkapi susunan acara.'])
            ->assertRedirect('/staff-akademik');

        $this->assertSame('REVISION', $this->document->fresh()->status);
    }

    public function test_approval_galat_domain_menampilkan_pesan_aman(): void
    {
        $this->approvers['spv-akademik']->delete();

        $this->actingAs($this->approvers['staff-akademik'])
            ->from("/staff-akademik/{$this->key()}")
            ->post("/staff-akademik/{$this->key()}/approve")
            ->assertRedirect("/staff-akademik/{$this->key()}")
            ->assertSessionHas('error', "Approver 'spv-akademik' di unit fakultas tidak ditemukan.");

        $document = $this->document->fresh();
        $this->assertSame('IN_PROGRESS', $document->status);
        $this->assertSame($this->approvers['staff-akademik']->id, $document->current_holder_id);
    }

    public function test_domain_exception_generik_tetap_dianggap_galat_internal(): void
    {
        Log::spy();
        $this->mock(WorkflowEngine::class, function ($mock) {
            $mock->shouldReceive('approveDocument')
                ->once()
                ->andThrow(new \DomainException('Detail domain generik yang tidak boleh tampil'));
        });

        $this->actingAs($this->approvers['staff-akademik'])
            ->from("/staff-akademik/{$this->key()}")
            ->post("/staff-akademik/{$this->key()}/approve")
            ->assertRedirect("/staff-akademik/{$this->key()}")
            ->assertSessionHas('error', 'Gagal menyetujui dokumen. Silakan coba lagi.');

        $this->assertSame('IN_PROGRESS', $this->document->fresh()->status);

        Log::shouldHaveReceived('error')->once()->withArgs(function (string $message, array $context) {
            return $message === 'Failed to approve document'
                && $context['document_id'] === $this->document->id
                && $context['action'] === 'approve'
                && $context['exception'] === \DomainException::class
                && ! array_key_exists('reason', $context)
                && ! str_contains(json_encode($context), 'Detail domain generik');
        });
    }

    public function test_approval_galat_lain_menampilkan_pesan_umum_dan_log_aman(): void
    {
        Log::spy();
        $this->mock(WorkflowEngine::class, function ($mock) {
            $mock->shouldReceive('approveDocument')
                ->once()
                ->andThrow(new \RuntimeException('SQLSTATE[08006] koneksi rahasia'));
        });

        $this->actingAs($this->approvers['staff-akademik'])
            ->from("/staff-akademik/{$this->key()}")
            ->post("/staff-akademik/{$this->key()}/approve")
            ->assertRedirect("/staff-akademik/{$this->key()}")
            ->assertSessionHas('error', 'Gagal menyetujui dokumen. Silakan coba lagi.');

        $this->assertSame('IN_PROGRESS', $this->document->fresh()->status);

        Log::shouldHaveReceived('error')->once()->withArgs(function (string $message, array $context) {
            return $message === 'Failed to approve document'
                && $context['document_id'] === $this->document->id
                && $context['action'] === 'approve'
                && $context['exception'] === \RuntimeException::class
                && ! array_key_exists('reason', $context);
        });
    }

    public function test_dokumen_bukan_in_progress_tidak_dapat_diproses(): void
    {
        $this->document->update(['status' => 'REVISION']);

        $this->actingAs($this->approvers['staff-akademik'])
            ->from("/staff-akademik/{$this->key()}")
            ->post("/staff-akademik/{$this->key()}/approve")
            ->assertRedirect("/staff-akademik/{$this->key()}")
            ->assertSessionHasErrors(['status']);

        $this->assertSame('REVISION', $this->document->fresh()->status);
    }

    public function test_pemroses_sebelumnya_masih_bisa_melihat_detail(): void
    {
        $this->actingAs($this->approvers['staff-akademik'])
            ->post("/staff-akademik/{$this->key()}/approve");

        $this->actingAs($this->approvers['staff-akademik'])
            ->get("/staff-akademik/{$this->key()}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('approval/show'));
    }
}
