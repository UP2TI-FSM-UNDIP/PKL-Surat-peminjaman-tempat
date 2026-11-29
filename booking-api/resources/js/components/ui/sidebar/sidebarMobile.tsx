import * as React from 'react';

import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';

const SIDEBAR_WIDTH_MOBILE = '16rem';

/**
 * Sidebar versi mobile (Sheet). Dimuat lazy oleh sidebar.tsx hanya saat isMobile,
 * supaya Radix Dialog di balik Sheet tidak ikut di bundle bersama setiap halaman.
 */
export default function SidebarMobile({
  side = 'left',
  open,
  onOpenChange,
  children,
  ...props
}: React.ComponentProps<'div'> & {
  side?: 'left' | 'right';
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} {...props}>
      <SheetContent
        data-sidebar='sidebar'
        data-slot='sidebar'
        data-mobile='true'
        className='m-3 bottom-auto h-auto max-h-[calc(100svh-1.5rem)] w-(--sidebar-width) overflow-y-auto rounded-[28px] border border-black/[0.06] bg-white/95 p-0 text-sidebar-foreground shadow-[0_20px_60px_-15px_rgb(0_0_0/0.3)] backdrop-blur-xl [&>button]:hidden'
        style={
          {
            '--sidebar-width': SIDEBAR_WIDTH_MOBILE,
          } as React.CSSProperties
        }
        side={side}
      >
        <SheetHeader className='sr-only'>
          <SheetTitle>Sidebar</SheetTitle>
          <SheetDescription>Displays the mobile sidebar.</SheetDescription>
        </SheetHeader>
        <div className='flex h-full w-full flex-col'>{children}</div>
      </SheetContent>
    </Sheet>
  );
}
