<?php

namespace App\Http\Controllers\Web\Peminjam;

use App\Http\Controllers\Controller;
use App\Services\DocumentService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class SubmissionController extends Controller
{
    /** Daftar pengajuan milik user; filter status dan halaman lewat query string. */
    public function index(Request $request, DocumentService $documents): Response
    {
        $status = (string) $request->query('status', '');
        $mine = $documents->listDocuments($request->user(), 'my', [
            'mine' => 1,
            'status' => $status !== '' && $status !== 'ALL' ? $status : null,
        ]);

        return Inertia::render('peminjam/pinjam/index', [
            'status' => $status === 'ALL' ? '' : $status,
            'documents' => $mine->items(),
            'pagination' => [
                'current_page' => $mine->currentPage(),
                'last_page' => $mine->lastPage(),
                'per_page' => $mine->perPage(),
                'total' => $mine->total(),
            ],
        ]);
    }
}
