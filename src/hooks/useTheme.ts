import { useEffect } from 'react';
import { useAppStore } from '@/store/useAppStore';

/** Syncs the persisted theme to the <html> class. Call once near the root. */
export function useThemeSync() {
  const theme = useAppStore((s) => s.settings.theme);
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'dark' ? '#0b0f14' : '#f8fafc');
  }, [theme]);
}

export function useTheme() {
  const theme = useAppStore((s) => s.settings.theme);
  const toggleTheme = useAppStore((s) => s.toggleTheme);
  return { theme, toggleTheme };
}
