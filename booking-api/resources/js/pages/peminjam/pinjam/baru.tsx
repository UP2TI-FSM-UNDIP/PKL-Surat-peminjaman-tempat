import { router } from '@inertiajs/react';
import { toast } from 'sonner';
import RoleLayout from '@/layouts/RoleLayout';
import { appPath } from '@/lib/http';
import { ReservationWizardForm } from '@/features/bookings/ReservationWizardForm';
import type { Room } from '@/types/room';

export type JenisPengajuan = 'reservasi' | 'pinjam';

interface Props {
  rooms: Room[];
  tanggal: string | null;
  jenis: JenisPengajuan | null;
}

export default function NewReservationPage({ rooms, tanggal, jenis }: Props) {
  const isPinjam = jenis === 'pinjam';

  return (
    <RoleLayout>
    <div className="mx-auto max-w-4xl space-y-4 sm:space-y-6">
      <div className="space-y-1.5">
        <p className="font-medium text-primary text-[0.8125rem]">{isPinjam ? 'Ajukan Pinjam' : 'Reservasi'}</p>
        <h1 className="font-semibold tracking-tight text-foreground text-[1.75rem]">{isPinjam ? 'Ajukan peminjaman ruang' : 'Reservasi ruang'}</h1>
        <p className="max-w-2xl text-muted-foreground text-[0.875rem]">
          {isPinjam
            ? 'Untuk proposal yang sudah lengkap, langsung diajukan.'
            : 'Pilih slot dulu, proposal menyusul.'}
        </p>
      </div>
      <ReservationWizardForm
        key={`${jenis ?? 'reservasi'}-${tanggal ?? ''}`}
        intent={isPinjam ? 'submit' : 'reservation'}
        submitLabel={isPinjam ? 'Lanjut ke Proposal' : 'Simpan Reservasi'}
        initialDate={tanggal ?? undefined}
        rooms={rooms}
        submitPath="/peminjam/pinjam"
        onSuccess={(page) => {
          const documentId = (page.props.flash as { created?: string | null } | undefined)?.created;
          if (!documentId) return;
          toast.success('Reservasi berhasil disimpan.', {
            duration: 10000,
            action: {
              label: 'Lengkapi proposal',
              onClick: () => router.visit(appPath(`/peminjam/pinjam/${documentId}/proposal`)),
            },
          });
        }}
      />
    </div>
    </RoleLayout>
  );
}
