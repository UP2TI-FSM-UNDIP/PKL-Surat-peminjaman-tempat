import { Link, usePage } from '@inertiajs/react';

const TITLES: Record<number, string> = {
  403: 'Akses Ditolak',
  404: 'Halaman Tidak Ditemukan',
  419: 'Sesi Kedaluwarsa',
  500: 'Terjadi Kesalahan',
};

export default function ErrorPage({ status }: { status: number }) {
  const { app } = usePage<{ app?: { basePath: string } }>().props;

  return (
    <div className="min-h-screen bg-white font-sans text-gray-900">
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="max-w-md rounded-xl border border-gray-200 bg-white p-8 text-center shadow-sm">
          <p className="text-sm font-bold text-primary">{status}</p>
          <h1 className="mt-2 text-2xl font-bold text-gray-900">{TITLES[status] ?? 'Terjadi Kesalahan'}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {status === 419
              ? 'Sesi Anda sudah berakhir. Muat ulang halaman lalu coba lagi.'
              : 'Silakan kembali ke halaman utama atau hubungi administrator.'}
          </p>
          <Link href={`${app?.basePath ?? ''}/`} className="mt-6 inline-flex rounded-lg bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground">
            Kembali ke Beranda
          </Link>
        </div>
      </div>
    </div>
  );
}
