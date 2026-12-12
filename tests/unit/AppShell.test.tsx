import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { routes } from '@/router';

beforeAll(() => {
  // jsdom has no matchMedia.
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

describe('AppShell', () => {
  it('renders navigation, the footer disclaimer and a lazy page', async () => {
    const router = createMemoryRouter(routes, { initialEntries: ['/settings'] });
    render(<RouterProvider router={router} />);
    expect(screen.getAllByRole('link', { name: /3D Load Planner/ }).length).toBeGreaterThan(0);
    expect(screen.getByText(/Educational demo\. Values are illustrative/)).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Settings', level: 2 })).toBeInTheDocument();
  });
});
