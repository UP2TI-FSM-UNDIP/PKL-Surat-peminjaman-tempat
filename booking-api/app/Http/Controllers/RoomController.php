<?php

namespace App\Http\Controllers;

use App\Models\Room;
use App\Services\RoomService;
use App\Http\Requests\Room\DeleteRoomImageRequest;

/**
 * Endpoint publik gambar ruangan (`GET /api/rooms/{id}/image`) untuk tag <img>.
 * Pengelolaan ruangan ada di Web\Admin\RoomController.
 */
class RoomController extends Controller
{
    protected RoomService $roomService;

    public function __construct(RoomService $roomService)
    {
        $this->roomService = $roomService;
    }

    public function serveImage(DeleteRoomImageRequest $request, $id)
    {
        $room = Room::findOrFail($id);

        try {
            $result = $this->roomService->serveImage($room, $request->path);

            return response($result['content'], 200, [
                'Content-Type' => $result['mimeType'],
                'Cache-Control' => 'public, max-age=31536000',
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], $e->getCode() ?: 404);
        }
    }
}
