import { scenarios } from '@/data';
import { useAppStore } from '@/store/useAppStore';

describe('app store', () => {
  it('toggles the theme', () => {
    const before = useAppStore.getState().settings.theme;
    useAppStore.getState().toggleTheme();
    expect(useAppStore.getState().settings.theme).not.toBe(before);
  });

  it('loads a scenario with its vehicle, lines and freight-type rules', () => {
    const sc = scenarios.find((s) => s.id === 'vaccine-reefer')!;
    useAppStore.getState().loadScenario(sc.id);
    const p = useAppStore.getState().planner;
    expect(p.vehicleId).toBe(sc.vehicleId);
    expect(p.lines).toEqual(sc.lines);
    expect(p.enabledRules).toContain('temperature');
  });

  it('toggles individual rules', () => {
    useAppStore.getState().loadScenario('fmcg-ftl');
    expect(useAppStore.getState().planner.enabledRules).toContain('support');
    useAppStore.getState().toggleRule('support');
    expect(useAppStore.getState().planner.enabledRules).not.toContain('support');
  });
});
