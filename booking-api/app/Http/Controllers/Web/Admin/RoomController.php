<?php

namespace App\Http\Controllers\Web\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Room\DeleteRoomImageRequest;
use App\Http\Requests\Room\StoreRoomRequest;
use App\Http\Requests\Room\UpdateRoomRequest;
use App\Http\Requests\Room\UploadRoomImageRequest;
use App\Models\Room;
use App\Services\RoomService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Manajemen ruang untuk admin dan empat role pengelola (staff-akademik,
 * spv-akademik, wadek1, spv-sumberdaya). Logika tetap di RoomService.
 */
class RoomController extends Controller
{
    public const ROLES = ['admin', 'staff-akademik', 'spv-akademik', 'wadek1', 'spv-sumberdaya'];

    public function __construct(private RoomService $rooms)
    {
    }

    public function index(Request $request): Response
    {
        return Inertia::render('admin/rooms/index', [
            'rooms' => fn () => $this->rooms->listRooms(['per_page' => 500])->items(),
            // Diambil saat dialog edit dibuka (partial reload ?room=ID).
            'upcoming' => Inertia::optional(fn () => $request->integer('room')
                ? count($this->rooms->showRoom($request->integer('room'))['upcoming_bookings'])
                : 0),
        ]);
    }

    public function store(StoreRoomRequest $request): RedirectResponse
    {
        try {
            $images = $request->hasFile('images') ? $request->file('images') : [];
            $this->rooms->createRoom($request->validated(), $images);
        } catch (\Symfony\Component\HttpKernel\Exception\HttpExceptionInterface $e) {
            throw $e;
        } catch (\Exception $e) {
            Log::error('Failed to create room', ['error' => $e->getMessage()]);

            return back()->withErrors(['room' => 'Gagal membuat ruangan. Silakan coba lagi.']);
        }

        return back();
    }

    public function update(UpdateRoomRequest $request, int $id): RedirectResponse
    {
        $this->rooms->updateRoom(Room::findOrFail($id), $request->validated());

        return back();
    }

    public function destroy(int $id): RedirectResponse
    {
        try {
            $this->rooms->deleteRoom(Room::findOrFail($id));
        } catch (\Exception $e) {
            return back()->with('error', $e->getMessage());
        }

        return back();
    }

    public function uploadImage(UploadRoomImageRequest $request, int $id): RedirectResponse
    {
        $this->rooms->uploadImage(Room::findOrFail($id), $request->file('image'));

        return back();
    }

    public function deleteImage(DeleteRoomImageRequest $request, int $id): RedirectResponse
    {
        try {
            $this->rooms->deleteImage(Room::findOrFail($id), $request->input('path'));
        } catch (\Exception $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', 'Foto berhasil dihapus');
    }
}
