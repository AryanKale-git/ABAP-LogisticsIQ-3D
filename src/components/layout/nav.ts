import {
  Boxes,
  GraduationCap,
  Info,
  LayoutDashboard,
  Route,
  Settings,
  Snowflake,
  Warehouse,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  description: string;
}

export const navItems: NavItem[] = [
  {
    to: '/',
    label: 'Dashboard',
    icon: LayoutDashboard,
    description: 'Mission control: KPIs, insights, live map',
  },
  {
    to: '/planner',
    label: '3D Load Planner',
    icon: Boxes,
    description: 'Items, vehicle and rules to an optimized 3D plan',
  },
  {
    to: '/cold-chain',
    label: 'Cold Chain',
    icon: Snowflake,
    description: 'Temperature classes, sensors, excursions',
  },
  {
    to: '/green-corridor',
    label: 'Green Corridor',
    icon: Route,
    description: 'Critical medical freight on a priority route',
  },
  { to: '/inventory', label: 'Inventory', icon: Warehouse, description: 'Stock, FEFO, ABC/XYZ, forecasts' },
  { to: '/learn', label: 'Learn', icon: GraduationCap, description: 'Animated explainers of the concepts' },
  { to: '/settings', label: 'Settings', icon: Settings, description: 'Vehicles, costs, rules, data' },
  { to: '/abap-studio', label: 'ABAP Studio', icon: Boxes, description: 'Execute ABAP business rules' },
  { to: '/about', label: 'About LoadLens 3D', icon: Info, description: 'What each page and chart means, in plain words' },
];
