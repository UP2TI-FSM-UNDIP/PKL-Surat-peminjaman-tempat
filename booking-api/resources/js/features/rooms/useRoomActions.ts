import { useState, type FormEvent } from 'react';
import { router } from '@inertiajs/react';
import { appPath } from '@/lib/http';
import type { Room } from '@/types/room';
import { appendRoomFormData, emptyRoomForm, toRoomFormData, toRoomPayload, type RoomFormData } from './roomForm';

type Dialog = 'create' | 'edit' | 'detail' | 'delete' | null;

const firstError = (errors: Record<string, string>, fallback: string) => Object.values(errors)[0] ?? fallback;

/** State dialog dan aksi tulis halaman manajemen ruang (route web /admin/rooms). */
export function useRoomActions() {
  const [dialog, setDialog] = useState<Dialog>(null);
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [formData, setFormData] = useState<RoomFormData>(emptyRoomForm);
  const [roomImage, setRoomImage] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [upcomingBookingCount, setUpcomingBookingCount] = useState(0);

  const options = (fallback: string, onSuccess: () => void) => ({
    preserveState: true,
    preserveScroll: true,
    onStart: () => setIsSubmitting(true),
    onFinish: () => setIsSubmitting(false),
    onSuccess,
    onError: (errors: Record<string, string>) => setFormError(firstError(errors, fallback)),
  });

  const open = (next: Dialog, room: Room | null) => {
    setSelectedRoom(room);
    setDialog(next);
  };

  const handleCreate = () => {
    setFormData({ ...emptyRoomForm });
    setRoomImage(null);
    setFormError('');
    open('create', null);
  };

  const handleEdit = (room: Room) => {
    setFormData(toRoomFormData(room));
    setRoomImage(null);
    setFormError('');
    setUpcomingBookingCount(0);
    open('edit', room);
    router.reload({
      only: ['upcoming'],
      data: { room: room.id },
      onSuccess: (page) => setUpcomingBookingCount(Number(page.props.upcoming ?? 0)),
    });
  };

  const validate = () => {
    setFormError('');
    if (!formData.name.trim() || !formData.code.trim()) {
      setFormError('Nama ruangan dan kode ruangan wajib diisi!');
      return false;
    }
    return true;
  };

  const handleSubmitCreate = (event: FormEvent) => {
    event.preventDefault();
    if (!validate()) return;
    const data = new FormData();
    appendRoomFormData(data, toRoomPayload(formData));
    if (roomImage) data.append('images[]', roomImage);
    router.post(appPath('/admin/rooms'), data, options('Gagal menambahkan ruangan', () => setDialog(null)));
  };

  const handleSubmitEdit = (event: FormEvent) => {
    event.preventDefault();
    if (!selectedRoom || !validate()) return;
    const roomId = selectedRoom.id;
    const image = roomImage;
    router.put(
      appPath(`/admin/rooms/${roomId}`),
      toRoomPayload(formData) as unknown as Record<string, string>,
      options('Gagal memperbarui ruangan', () => {
        setDialog(null);
        // Sama dengan SPA: kegagalan unggah foto tidak menggagalkan edit.
        if (image) {
          router.post(appPath(`/admin/rooms/${roomId}/images`), { image }, { forceFormData: true, preserveState: true, preserveScroll: true });
        }
      }),
    );
  };

  const handleConfirmDelete = () => {
    if (!selectedRoom) return;
    router.delete(appPath(`/admin/rooms/${selectedRoom.id}`), {
      preserveState: true,
      preserveScroll: true,
      onFinish: () => setDialog(null),
    });
  };

  return {
    dialog,
    setDialog,
    selectedRoom,
    formData,
    setFormData,
    roomImage,
    setRoomImage,
    isSubmitting,
    formError,
    upcomingBookingCount,
    handleCreate,
    handleEdit,
    handleDetail: (room: Room) => open('detail', room),
    handleDelete: (room: Room) => open('delete', room),
    handleSubmitCreate,
    handleSubmitEdit,
    handleConfirmDelete,
  };
}
