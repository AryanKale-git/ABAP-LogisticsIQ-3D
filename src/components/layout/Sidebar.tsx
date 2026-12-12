import { NavLink } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { Logo } from './Logo';
import { navItems } from './nav';

export function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {navItems.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              'group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
              'text-sidebar-foreground/80 hover:bg-accent/60 hover:text-foreground',
              isActive && 'bg-accent text-accent-foreground',
            )
          }
        >
          {({ isActive }) => (
            <>
              <span
                aria-hidden="true"
                className={cn(
                  'absolute top-1.5 bottom-1.5 left-0 w-0.5 rounded-full bg-primary transition-opacity',
                  isActive ? 'opacity-100' : 'opacity-0',
                )}
              />
              <Icon className="size-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

export function Brand() {
  return (
    <div className="flex items-center gap-2.5 px-2">
      <Logo className="size-8" />
      <div className="leading-tight">
        <div className="text-sm font-semibold tracking-tight">LoadLens 3D</div>
        <div className="text-[11px] text-muted-foreground">Smart load & cold-chain planning</div>
      </div>
    </div>
  );
}

export function Sidebar() {
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-6 border-r bg-sidebar px-3 py-4 lg:flex">
      <Brand />
      <SidebarNav />
      <div className="mt-auto rounded-lg border bg-card/60 p-3 text-xs text-muted-foreground">
        Runs 100% in your browser. No account, no backend.
      </div>
    </aside>
  );
}
