/**
 * Thin Apache ECharts wrapper. Only the chart types and components the app uses are
 * registered, so the bundle stays small. Resizes with its container, follows the app theme
 * and turns animation off under prefers-reduced-motion.
 */
import { BarChart, GaugeChart, HeatmapChart, LineChart, PieChart, SankeyChart } from 'echarts/charts';
import {
  DataZoomComponent,
  GridComponent,
  LegendComponent,
  MarkAreaComponent,
  MarkLineComponent,
  MarkPointComponent,
  TooltipComponent,
  VisualMapComponent,
} from 'echarts/components';
import * as echarts from 'echarts/core';
import type { EChartsCoreOption } from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import { useEffect, useRef } from 'react';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useAppStore } from '@/store/useAppStore';
import { cn } from '@/lib/utils';

echarts.use([
  LineChart,
  BarChart,
  HeatmapChart,
  SankeyChart,
  GaugeChart,
  PieChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  MarkAreaComponent,
  MarkLineComponent,
  MarkPointComponent,
  DataZoomComponent,
  VisualMapComponent,
  CanvasRenderer,
]);

export type ChartOption = EChartsCoreOption;

interface Props {
  option: ChartOption;
  /** Accessible name; the chart is exposed as an image with this label. */
  label: string;
  /** Text alternative describing what the chart shows. */
  summary?: string;
  className?: string;
  /** Replace rather than merge the option (use when series count changes). */
  notMerge?: boolean;
}

export function EChart({ option, label, summary, className, notMerge }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const chart = useRef<echarts.ECharts | null>(null);
  const reduced = useReducedMotion();
  const dark = useAppStore((s) => s.settings.theme) === 'dark';

  useEffect(() => {
    if (!el.current) return;
    const c = echarts.init(el.current, dark ? 'dark' : undefined, { renderer: 'canvas' });
    chart.current = c;
    const ro = new ResizeObserver(() => c.resize());
    ro.observe(el.current);
    return () => {
      ro.disconnect();
      c.dispose();
      chart.current = null;
    };
  }, [dark]);

  useEffect(() => {
    chart.current?.setOption(
      {
        backgroundColor: 'transparent',
        animation: !reduced,
        textStyle: { fontFamily: 'inherit' },
        ...option,
      },
      { notMerge, lazyUpdate: true },
    );
  }, [option, reduced, notMerge, dark]);

  return (
    <div role="img" aria-label={label} className={cn('relative', className)}>
      {summary && <p className="sr-only">{summary}</p>}
      <div ref={el} className="h-full w-full" />
    </div>
  );
}
