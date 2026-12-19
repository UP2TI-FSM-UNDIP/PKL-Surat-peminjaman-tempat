<?php

namespace App\Http\Controllers\Web\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\RecalculateBookingPolicyRequest;
use App\Http\Requests\Admin\UpdateBookingPolicyRequest;
use App\Models\BookingPolicyAudit;
use App\Services\BookingPolicyService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Kebijakan peminjaman. Simulasi deadline dihitung di browser
 * (lib/policyRules) seperti SPA; hasil hitung ulang dry run dikembalikan
 * lewat flash session `recalc`.
 */
class BookingPolicyController extends Controller
{
    public function __construct(private BookingPolicyService $policies)
    {
    }

    public function index(Request $request): Response
    {
        return Inertia::render('admin/kebijakan-peminjaman', [
            'policy' => fn () => $this->policies->active()->load('tiers'),
            'audits' => fn () => BookingPolicyAudit::with('user:id,name')->latest('id')->paginate(20)->items(),
            'recalc' => fn () => $request->session()->get('recalc'),
        ]);
    }

    public function update(UpdateBookingPolicyRequest $request): RedirectResponse
    {
        $this->policies->save($request->validated(), $request->user());

        return back()->with('success', 'Kebijakan berlaku untuk reservasi baru.');
    }

    public function recalculate(RecalculateBookingPolicyRequest $request): RedirectResponse
    {
        $result = $this->policies->recalculate(
            $request->boolean('dry_run', true),
            $request->input('policy_id'),
            $request->user(),
        );

        if ($result['dry_run']) {
            return back()->with('recalc', ['count' => $result['count'], 'affected' => $result['affected']]);
        }

        return back()->with('success', "{$result['count']} dokumen diperbarui.");
    }
}
