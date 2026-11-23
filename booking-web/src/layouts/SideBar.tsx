import type { LucideIcon } from 'lucide-react';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
} from '@/components/ui/sidebar/sidebar';
import { Link, useRouterState } from '@tanstack/react-router';
import { LayoutGroup, motion, useReducedMotion } from 'motion/react';
import { cn } from '@/lib/utils';
import { useSidebar } from '@/components/ui/sidebar/sidebarContext';

export type MenuItem = {
  title: string;
  url: string;
  icon: LucideIcon;
};

export type MenuSection = {
  label: string;
  items: MenuItem[];
};

export type SidebarFooterLink = {
  label: string;
  url: string;
  icon: LucideIcon;
};

type SideBarProps = {
  menuSections: MenuSection[];
  footerLink?: SidebarFooterLink;
};

/** Samakan path yang diakhiri slash, mis. `/admin/` dan `/admin`. */
const normalizePath = (path: string) => path.replace(/\/+$/, '') || '/';

export function SideBar({ menuSections, footerLink }: SideBarProps) {
  const router = useRouterState();
  const currentPath = normalizePath(router.location.pathname);
  const { setOpenMobile } = useSidebar();
  const reduceMotion = useReducedMotion();
  const highlightTransition = reduceMotion
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 380, damping: 32 };

  return (
    <Sidebar collapsible='icon'>
      <SidebarHeader className='pt-6'>
        <SidebarTrigger className='text-foreground group-data-[collapsible=icon]:ml-0' />
      </SidebarHeader>

      <SidebarContent>
        <LayoutGroup id='sidebar-menu'>
          {menuSections.map((section, index) => (
            <SidebarGroup
              key={section.label}
              className={
                index < menuSections.length - 1
                  ? 'border-b border-border pb-4'
                  : ''
              }
            >
              <SidebarGroupLabel className='text-muted-foreground uppercase text-xs'>
                {section.label}
              </SidebarGroupLabel>
              <SidebarMenu>
                {section.items.map((item) => {
                  const isActive = currentPath === normalizePath(item.url);
                  return (
                    <SidebarMenuItem key={item.title}>
                      {isActive && (
                        <motion.span
                          layoutId='sidebar-active-indicator'
                          data-sidebar-active='true'
                          aria-hidden='true'
                          initial={false}
                          className='pointer-events-none absolute inset-0 z-0 rounded-md bg-primary'
                          transition={highlightTransition}
                        />
                      )}
                      <SidebarMenuButton
                        asChild
                        isActive={isActive}
                        className={cn(
                          'relative z-10 group/sidebar-item',
                          isActive
                            ? 'text-primary-foreground! data-[active=true]:bg-transparent! hover:bg-transparent!'
                            : 'hover:bg-accent! hover:text-secondary!',
                        )}
                      >
                        <Link to={item.url} onClick={() => setOpenMobile(false)}>
                          <item.icon
                            className={cn(
                              'transition-colors',
                              isActive
                                ? 'text-primary-foreground'
                                : 'text-muted-foreground group-hover/sidebar-item:text-secondary',
                            )}
                          />
                          <span
                            className={cn(
                              'transition-[opacity,transform,color] duration-200',
                              'group-data-[collapsible=icon]:-translate-x-1 group-data-[collapsible=icon]:opacity-0',
                              isActive
                                ? 'text-primary-foreground! font-semibold!'
                                : 'text-foreground transition-colors group-hover/sidebar-item:text-secondary',
                            )}
                          >
                            {item.title}
                          </span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroup>
          ))}
        </LayoutGroup>
      </SidebarContent>

      {footerLink && (
        <SidebarFooter>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                className='bg-primary text-primary-foreground hover:bg-primary/90'
              >
                <Link to={footerLink.url} onClick={() => setOpenMobile(false)}>
                  <footerLink.icon />
                  <span>{footerLink.label}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      )}
    </Sidebar>
  );
}
