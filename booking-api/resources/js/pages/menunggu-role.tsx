import GuestLayout from '@/layouts/GuestLayout';

export default function MenungguRole() {
  return (
    <GuestLayout>
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="max-w-md rounded-xl border border-gray-200 bg-white p-8 text-center shadow-sm">
          <h1 className="text-xl font-bold text-gray-900">Akun Menunggu Penetapan</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Role akun Anda belum ditetapkan admin. Silakan hubungi administrator fakultas.
          </p>
        </div>
      </div>
    </GuestLayout>
  );
}
