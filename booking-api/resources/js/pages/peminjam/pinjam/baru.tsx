import RoleLayout from '@/layouts/RoleLayout';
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
        <p className="text-xs font-medium text-primary sm:text-[13px]">{isPinjam ? 'Ajukan Pinjam' : 'Reservasi'}</p>
        <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-[28px]">{isPinjam ? 'Ajukan peminjaman ruang' : 'Reservasi ruang'}</h1>
        <p className="max-w-2xl text-xs text-muted-foreground sm:text-[14px]">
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
      />
    </div>
    </RoleLayout>
  );
}
