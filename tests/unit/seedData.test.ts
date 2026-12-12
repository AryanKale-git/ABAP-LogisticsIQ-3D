import {
  freightTypes,
  inventory,
  items,
  kpiHistory,
  scenarios,
  shipments,
  tempClasses,
  vehicles,
  warehouses,
} from '@/data';

describe('seed data', () => {
  it('has the counts the spec asks for', () => {
    expect(items).toHaveLength(60);
    expect(vehicles).toHaveLength(12);
    expect(warehouses).toHaveLength(3);
    expect(shipments).toHaveLength(40);
    expect(kpiHistory).toHaveLength(6);
    expect(scenarios).toHaveLength(5);
    expect(freightTypes).toHaveLength(7);
  });

  it('has unique ids and references that resolve', () => {
    expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
    expect(new Set(items.map((i) => i.sku)).size).toBe(items.length);
    const itemIds = new Set(items.map((i) => i.id));
    const vehicleIds = new Set(vehicles.map((v) => v.id));
    for (const sc of scenarios) {
      expect(vehicleIds.has(sc.vehicleId)).toBe(true);
      for (const l of sc.lines) expect(itemIds.has(l.itemId)).toBe(true);
    }
    for (const r of inventory) expect(itemIds.has(r.itemId)).toBe(true);
    for (const f of freightTypes) expect(vehicleIds.has(f.defaultVehicleId)).toBe(true);
  });

  it('uses the approximate inner dimensions from the spec', () => {
    const v = (id: string) => vehicles.find((x) => x.id === id)!;
    expect([
      v('CONTAINER_20').innerLengthM,
      v('CONTAINER_20').innerWidthM,
      v('CONTAINER_20').innerHeightM,
    ]).toEqual([5.9, 2.35, 2.39]);
    expect(v('CONTAINER_40HC').innerHeightM).toBe(2.69);
    expect(v('EU_CURTAINSIDE').innerLengthM).toBe(13.6);
    expect(v('TRUCK_32FT').innerLengthM).toBe(9.75);
  });

  it('has positive item dimensions, weights, and valid temperature bands', () => {
    for (const i of items) {
      expect(i.lengthM).toBeGreaterThan(0);
      expect(i.widthM).toBeGreaterThan(0);
      expect(i.heightM).toBeGreaterThan(0);
      expect(i.weightKg).toBeGreaterThan(0);
    }
    for (const t of tempClasses) expect(t.minC).toBeLessThan(t.maxC);
  });

  it('keeps multi-temp compartments contiguous and inside the trailer', () => {
    const mt = vehicles.find((v) => v.kind === 'MULTI_TEMP_TRAILER')!;
    const c = mt.compartments!;
    expect(c[0]!.fromM).toBe(0);
    expect(c[c.length - 1]!.toM).toBe(mt.innerLengthM);
    for (let i = 1; i < c.length; i++) expect(c[i]!.fromM).toBe(c[i - 1]!.toM);
  });
});
