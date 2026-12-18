<?php

namespace App\Services;

use App\Models\Room;
use App\Models\RoomBooking;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class RoomService
{
    public function listRooms(array $filters)
    {
        $query = Room::query()
            ->select(
                'id', 'name', 'code', 'capacity', 'status', 'facilities', 'description', 'images',
                'type', 'is_bookable_weekday', 'weekday_max_end_time', 'adjacent_group', 'adjacent_position'
            );

        if (!empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        if (!empty($filters['capacity_min'])) {
            $query->where('capacity', '>=', $filters['capacity_min']);
        }

        if (!empty($filters['search'])) {
            $search = $filters['search'];
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('code', 'like', "%{$search}%");
            });
        }

        // Urut berdasarkan kode ruang (A101, A102, ...). per_page dibatasi 500 agar
        // halaman yang butuh daftar lengkap (dropdown ruang, manajemen ruang) bisa
        // mengambil semua ruang dalam satu permintaan.
        $perPage = min(max((int) ($filters['per_page'] ?? 15), 1), 500);
        $rooms = $query->orderBy('code')->paginate($perPage);

        // Annotate availability if params provided
        if (isset($filters['available_date'], $filters['available_start'], $filters['available_end'])) {
            $rooms->getCollection()->transform(function ($room) use ($filters) {
                $room->is_available = $room->isAvailable(
                    $filters['available_date'],
                    $filters['available_start'],
                    $filters['available_end']
                );
                return $room;
            });
        }

        return $rooms;
    }

    public function showRoom(int $id): array
    {
        $room = Room::select(
                'id', 'name', 'code', 'capacity', 'status', 'facilities', 'description', 'images',
                'type', 'is_bookable_weekday', 'weekday_max_end_time', 'adjacent_group', 'adjacent_position'
            )
            ->findOrFail($id);

        $startDate = Carbon::today();
        $endDate = Carbon::today()->addDays(7);

        $upcomingBookings = RoomBooking::with([
                'document:id,title,status',
                'bookedBy:id,name,email'
            ])
            ->select('id', 'document_id', 'room_id', 'booked_by', 'booking_date', 'start_time', 'end_time', 'purpose', 'status')
            ->where('room_id', $id)
            ->whereBetween('booking_date', [$startDate, $endDate])
            ->orderBy('booking_date')
            ->orderBy('start_time')
            ->get();

        return [
            'room' => $room,
            'upcoming_bookings' => $upcomingBookings,
        ];
    }

    public function createRoom(array $data, array $imageFiles = []): Room
    {
        $uploadedPaths = [];

        DB::beginTransaction();

        try {
            foreach ($imageFiles as $image) {
                $path = $image->store('rooms', 'private');
                if ($path === false) {
                    abort(503, 'Penyimpanan file tidak tersedia, coba lagi.');
                }
                $uploadedPaths[] = $path;
            }

            $data['images'] = $uploadedPaths;
            $room = Room::create($data);

            DB::commit();

            return $room;
        } catch (\Exception $e) {
            DB::rollBack();

            foreach ($uploadedPaths as $path) {
                if (Storage::disk('private')->exists($path)) {
                    Storage::disk('private')->delete($path);
                }
            }

            \Log::error('Room Store Error: ' . $e->getMessage());
            throw $e;
        }
    }

    public function updateRoom(Room $room, array $data): Room
    {
        $room->update($data);

        return $room;
    }

    public function deleteRoom(Room $room): void
    {
        if ($room->activeBookings()->exists()) {
            throw new \Exception('Tidak dapat menghapus ruangan yang masih memiliki booking aktif', 400);
        }

        $room->delete();
    }

    public function uploadImage(Room $room, UploadedFile $image): array
    {
        $path = $image->store('rooms', 'private');
        if ($path === false) {
            abort(503, 'Penyimpanan file tidak tersedia, coba lagi.');
        }

        $images = $room->images ?? [];
        $images[] = $path;
        $room->images = $images;
        $room->save();

        return [
            'path' => $path,
            'all_images' => $room->images,
        ];
    }

    public function deleteImage(Room $room, string $path): array
    {
        $images = $room->images ?? [];

        if (!in_array($path, $images)) {
            throw new \Exception('Path gambar tidak valid untuk ruangan ini', 400);
        }

        if (Storage::disk('private')->exists($path)) {
            Storage::disk('private')->delete($path);
        }

        $images = array_values(array_filter($images, function ($img) use ($path) {
            return $img !== $path;
        }));

        $room->images = $images;
        $room->save();

        return ['all_images' => $room->images];
    }

    public function serveImage(Room $room, string $path): array
    {
        if (!in_array($path, $room->images ?? [])) {
            throw new \Exception('Image not found in room', 404);
        }

        if (!Storage::disk('private')->exists($path)) {
            throw new \Exception('File not found in storage', 404);
        }

        $fileContent = Storage::disk('private')->get($path);
        $mimeType = Storage::disk('private')->mimeType($path) ?: 'image/jpeg';

        return [
            'content' => $fileContent,
            'mimeType' => $mimeType,
        ];
    }
}
