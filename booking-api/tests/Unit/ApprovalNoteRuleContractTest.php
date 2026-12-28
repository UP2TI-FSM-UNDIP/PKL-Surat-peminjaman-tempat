<?php

namespace Tests\Unit;

use App\Http\Requests\Document\RejectDocumentRequest;
use PHPUnit\Framework\TestCase;

class ApprovalNoteRuleContractTest extends TestCase
{
    public function test_batas_catatan_penolakan_sinkron_antara_server_dan_ui(): void
    {
        $rules = (new RejectDocumentRequest())->rules();
        $this->assertStringContainsString('min:'.RejectDocumentRequest::NOTE_MIN_LENGTH, $rules['note']);

        $source = file_get_contents(dirname(__DIR__, 2).'/resources/js/features/approvals/ApprovalActions.tsx');
        $this->assertNotFalse($source);
        $this->assertMatchesRegularExpression(
            '/const\s+REJECT_NOTE_MIN_LENGTH\s*=\s*'.RejectDocumentRequest::NOTE_MIN_LENGTH.'\s*;/',
            $source,
        );
    }
}
