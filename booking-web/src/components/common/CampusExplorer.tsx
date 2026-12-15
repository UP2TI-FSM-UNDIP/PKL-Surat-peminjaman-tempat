import { useState } from 'react';
import { Compass, ExternalLink } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';

// Simulasi 3D kampus FSM UNDIP (situs statis terpisah). Bisa diganti lewat VITE_CAMPUS_SIM_URL.
export const CAMPUS_SIM_URL: string =
  import.meta.env.VITE_CAMPUS_SIM_URL || 'https://bahim05.github.io/simulasi-FSM-UNDIP/';

/** Tombol kecil di TopBar yang membuka simulasi "Jelajah Kampus" dalam dialog layar lebar. */
export function CampusExplorerButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type='button'
        onClick={() => setOpen(true)}
        title='Jelajah Kampus 3D'
        className='inline-flex h-8 items-center gap-2 rounded-full bg-secondary px-3.5 text-[0.8125rem] font-medium text-foreground transition-colors hover:bg-[#e3e3e8] active:scale-[0.98]'
      >
        <Compass className='h-4 w-4' />
        <span className='hidden sm:inline'>Jelajah Kampus 3D</span>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className='flex h-[88svh] w-[calc(100vw-1.5rem)] max-w-6xl flex-col gap-0 overflow-hidden p-0'>
          <div className='flex items-center gap-3 border-b border-black/[0.06] py-3 pl-5 pr-14'>
            <div className='min-w-0 flex-1'>
              <DialogTitle className='text-base'>Jelajah Kampus FSM UNDIP</DialogTitle>
              <DialogDescription className='text-xs'>Simulasi 3D gedung dan ruang.</DialogDescription>
            </div>
            <a
              href={CAMPUS_SIM_URL}
              target='_blank'
              rel='noopener noreferrer'
              className='inline-flex shrink-0 items-center gap-1.5 text-[0.8125rem] font-medium text-primary hover:underline'
            >
              <ExternalLink className='h-3.5 w-3.5' />
              <span className='hidden sm:inline'>Buka di tab baru</span>
            </a>
          </div>
          {/* iframe hanya dirender saat dialog terbuka agar halaman depan tetap ringan. */}
          {open && (
            <iframe
              src={CAMPUS_SIM_URL}
              title='Simulasi 3D Kampus FSM UNDIP'
              className='min-h-0 w-full flex-1 border-0 bg-[#f5f5f7]'
              allow='fullscreen'
              allowFullScreen
              referrerPolicy='no-referrer'
              sandbox='allow-scripts allow-same-origin allow-popups allow-pointer-lock'
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
