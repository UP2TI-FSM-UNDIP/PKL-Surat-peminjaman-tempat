<?php

namespace Tests\Feature;

use Database\Seeders\BookingPolicySeeder;
use Database\Seeders\WorkflowSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Testing\File;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\Feature\Concerns\CreatesReservationFixtures;
use Tests\TestCase;

class ProposalUploadTest extends TestCase
{
    use RefreshDatabase, CreatesReservationFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([BookingPolicySeeder::class, WorkflowSeeder::class]);
    }

    private function failingFile(string $name, string $content = '%PDF-1.4 test'): File
    {
        $temp = tmpfile();
        fwrite($temp, $content);

        return new class($name, $temp) extends File {
            public function store($path = '', $options = [])
            {
                return false;
            }
        };
    }

    public function test_upload_proposal_gagal_503_dan_dokumen_tidak_berubah(): void
    {
        $document = $this->makeDraftReservation();
        $document->update([
            'file_proposal' => 'documents/proposals/lama.pdf',
            'content' => array_merge($document->content, ['event_name' => 'Nama Lama']),
        ]);

        $key = $document->public_id ?: (string) $document->id;

        $response = $this->actingAs($document->creator)->put("/peminjam/pinjam/{$key}/proposal", [
            'content' => ['event_name' => 'Nama Baru'],
            'proposal' => $this->failingFile('proposal.pdf')->mimeType('application/pdf'),
        ], ['Accept' => 'application/json']);

        $response->assertStatus(503)
            ->assertJsonPath('message', 'Penyimpanan file tidak tersedia, coba lagi.');

        $fresh = $document->fresh();
        $this->assertSame('documents/proposals/lama.pdf', $fresh->file_proposal);
        $this->assertSame('Nama Lama', $fresh->content['event_name']);
    }

    public function test_upload_proposal_menyimpan_nama_dan_ukuran_file(): void
    {
        Storage::fake('private');
        $document = $this->makeDraftReservation();
        $key = $document->public_id ?: (string) $document->id;

        $content = '%PDF-1.4 test';
        $file = UploadedFile::fake()->createWithContent('proposal-kegiatan.pdf', $content);

        $this->actingAs($document->creator)
            ->from("/peminjam/pinjam/{$key}/proposal")
            ->put("/peminjam/pinjam/{$key}/proposal", [
                'content' => ['event_name' => 'Seminar'],
                'proposal' => $file,
            ])
            ->assertRedirect("/peminjam/pinjam/{$key}/proposal")
            ->assertSessionHasNoErrors();

        $fresh = $document->fresh();
        $this->assertNotNull($fresh->file_proposal);
        Storage::disk('private')->assertExists($fresh->file_proposal);
        $this->assertSame('proposal-kegiatan.pdf', $fresh->content['proposal_filename']);
        $this->assertSame(strlen($content), $fresh->content['proposal_size']);
    }
}
