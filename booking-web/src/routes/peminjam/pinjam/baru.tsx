import { documentKey } from '@/types/document';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { toast } from 'sonner';
import { ReservationWizardForm } from '@/features/bookings/ReservationWizardForm';

export type JenisPengajuan = 'reservasi' | 'pinjam';

interface NewReservationSearch {
  tanggal?: string;
  jenis?: JenisPengajuan;
}

export const Route = createFileRoute('/peminjam/pinjam/baru')({
  validateSearch: (search: Record<string, unknown>): NewReservationSearch => ({
    tanggal: typeof search.tanggal === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(search.tanggal) ? search.tanggal : undefined,
    jenis: search.jenis === 'pinjam' ? 'pinjam' : search.jenis === 'reservasi' ? 'reservasi' : undefined,
  }),
  component: NewReservationPage,
});

function NewReservationPage() {
  const navigate = useNavigate();
  const { tanggal, jenis } = Route.useSearch();
  const isPinjam = jenis === 'pinjam';

  return (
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
        initialDate={tanggal}
        onSuccess={(document) => {
          const documentId = documentKey(document);
          navigate({ to: '/peminjam/pinjam', search: { status: '' } });
          toast.success('Reservasi berhasil disimpan.', {
            duration: 10000,
            action: {
              label: 'Lengkapi proposal',
              onClick: () => navigate({ to: '/peminjam/pinjam/$documentId/proposal', params: { documentId } }),
            },
          });
        }}
      />
    </div>
  );
}
