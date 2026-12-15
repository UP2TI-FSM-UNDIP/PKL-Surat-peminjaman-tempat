<?php

namespace Tests\Feature;

use Database\Seeders\BookingPolicySeeder;
use Database\Seeders\WorkflowSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Testing\File;
use Laravel\Sanctum\Sanctum;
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

        Sanctum::actingAs($document->creator);

        $response = $this->putJson("/api/reservations/{$document->id}/proposal", [
            'content' => ['event_name' => 'Nama Baru'],
            'proposal' => $this->failingFile('proposal.pdf')->mimeType('application/pdf'),
        ]);

        $response->assertStatus(503)
            ->assertJsonPath('message', 'Penyimpanan file tidak tersedia, coba lagi.');

        $fresh = $document->fresh();
        $this->assertSame('documents/proposals/lama.pdf', $fresh->file_proposal);
        $this->assertSame('Nama Lama', $fresh->content['event_name']);
    }
}
