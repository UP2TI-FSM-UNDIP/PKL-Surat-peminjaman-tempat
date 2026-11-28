<?php

namespace App\Http\Controllers\Web\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Unit\StoreUnitRequest;
use App\Http\Requests\Unit\UpdateUnitRequest;
use App\Models\Unit;
use App\Services\UserService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Manajemen unit. Tidak ada UnitService; query dan aturan hapus disalin dari
 * UnitController API agar perilakunya sama.
 */
class UnitController extends Controller
{
    public function index(Request $request, UserService $users): Response
    {
        return Inertia::render('admin/units/index', [
            'units' => fn () => Unit::with(['parent', 'children'])->get(),
            // Anggota unit diambil saat dialog detail dibuka (partial reload ?unit=ID).
            'members' => Inertia::optional(fn () => $request->integer('unit')
                ? $users->listUsers($request->user(), ['unit_id' => $request->integer('unit')])->items()
                : []),
        ]);
    }

    public function store(StoreUnitRequest $request): RedirectResponse
    {
        Unit::create($request->validated());

        return back();
    }

    public function update(UpdateUnitRequest $request, int $id): RedirectResponse
    {
        Unit::findOrFail($id)->update($request->validated());

        return back();
    }

    public function destroy(int $id): RedirectResponse
    {
        $unit = Unit::findOrFail($id);

        if ($unit->users()->count() > 0) {
            return back()->with('error', 'Tidak dapat menghapus unit yang masih memiliki user');
        }

        if ($unit->children()->count() > 0) {
            return back()->with('error', 'Tidak dapat menghapus unit yang masih memiliki sub-unit');
        }

        $unit->delete();

        return back();
    }
}
