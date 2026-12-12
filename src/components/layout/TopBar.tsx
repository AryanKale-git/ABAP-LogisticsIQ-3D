import { Menu, PlayCircle, Search } from 'lucide-react';
import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useDemoStore } from '@/store/useDemoStore';
import { navItems } from './nav';
import { Brand, SidebarNav } from './Sidebar';
import { CommandBar } from './CommandBar';
import { ThemeToggle } from './ThemeToggle';

export function TopBar() {
  const [open, setOpen] = useState(false);
  const [cmd, setCmd] = useState(false);
  const { pathname } = useLocation();
  const demoRunning = useDemoStore((s) => s.running);
  const startDemo = useDemoStore((s) => s.start);
  const stopDemo = useDemoStore((s) => s.stop);
  const current = navItems.find((n) => (n.to === '/' ? pathname === '/' : pathname.startsWith(n.to)));

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-background/80 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <Button
        variant="ghost"
        size="icon"
        className="lg:hidden"
        aria-label="Open navigation"
        onClick={() => setOpen(true)}
      >
        <Menu className="size-5" />
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-64 p-4">
          <SheetHeader className="p-0 pb-4">
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            <SheetDescription className="sr-only">Go to a section of LoadLens 3D</SheetDescription>
            <Brand />
          </SheetHeader>
          <SidebarNav onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="hidden min-w-0 sm:block">
        <h1 className="truncate text-sm font-semibold">{current?.label ?? 'LoadLens 3D'}</h1>
      </div>

      <div className="ml-auto flex items-center gap-2">
        <Button
          variant="outline"
          className="hidden w-64 justify-start gap-2 text-muted-foreground md:flex"
          onClick={() => setCmd(true)}
          aria-label="Search or run a command"
        >
          <Search className="size-4" />
          <span className="text-sm">Search or ask…</span>
          <kbd className="ml-auto rounded border bg-muted px-1.5 font-mono text-[10px]">Ctrl K</kbd>
        </Button>
        <Button
          variant="secondary"
          size="sm"
          className="gap-1.5"
          onClick={() => (demoRunning ? stopDemo() : startDemo())}
          aria-pressed={demoRunning}
        >
          <PlayCircle className="size-4" />
          <span className="hidden sm:inline">{demoRunning ? 'Stop demo' : 'Demo mode'}</span>
        </Button>
        <ThemeToggle />
      </div>
      <CommandBar open={cmd} onOpenChange={setCmd} />
    </header>
  );
}
