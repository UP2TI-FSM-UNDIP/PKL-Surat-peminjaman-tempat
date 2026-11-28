import RoleLayout from '@/layouts/RoleLayout';
import { ReservationWizardForm } from '@/features/bookings/ReservationWizardForm';
import type { Room } from '@/types/room';

export default function AdminManualBookingPage({ rooms }: { rooms: Room[] }) {
  return (
    <RoleLayout>
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-[28px]">Buat Manual Booking</h1>
          <p className="text-sm text-muted-foreground">
            Booking admin langsung disetujui dan tidak mewajibkan proposal PDF.
          </p>
        </div>
        <ReservationWizardForm
          intent="submit"
          submitLabel="Buat Manual Booking"
          rooms={rooms}
          submitPath="/admin/peminjaman"
        />
      </div>
    </RoleLayout>
  );
}
