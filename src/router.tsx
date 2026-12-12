import { lazy } from 'react';
import { createBrowserRouter } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';

// Every page is lazy-loaded so heavy 3D and map code never lands in the initial bundle.
const AbapStudioPage = lazy(() => import('@/pages/AbapStudioPage'));
const DashboardPage = lazy(() => import('@/pages/DashboardPage'));
const LoadPlannerPage = lazy(() => import('@/pages/LoadPlannerPage'));
const ColdChainPage = lazy(() => import('@/pages/ColdChainPage'));
const GreenCorridorPage = lazy(() => import('@/pages/GreenCorridorPage'));
const InventoryPage = lazy(() => import('@/pages/InventoryPage'));
const LearnPage = lazy(() => import('@/pages/LearnPage'));
const AboutPage = lazy(() => import('@/pages/AboutPage'));
const SettingsPage = lazy(() => import('@/pages/SettingsPage'));
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'));

export const routes = [
  {
    path: '/',
    element: <AppShell />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'planner', element: <LoadPlannerPage /> },
      { path: 'cold-chain', element: <ColdChainPage /> },
      { path: 'green-corridor', element: <GreenCorridorPage /> },
      { path: 'inventory', element: <InventoryPage /> },
      { path: 'learn', element: <LearnPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: 'abap-studio', element: <AbapStudioPage /> },
      { path: 'about', element: <AboutPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];

export function createAppRouter() {
  // import.meta.env.BASE_URL is "/" or "/<repo>/" (GitHub Pages). Router basename must not end in "/".
  const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/';
  return createBrowserRouter(routes, { basename });
}
