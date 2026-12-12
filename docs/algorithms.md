# Packing algorithms

All code lives in `src/engine/packing/` and runs in a Web Worker (`packing.worker.ts`) through Comlink.
Coordinates: **x** along the vehicle (0 = front wall / cab side, increasing toward the rear doors),
**y** across the width, **z** up from the floor. Metres and kilograms throughout.

## 1. Pipeline

```mermaid
flowchart LR
  A[Order lines] --> B[Expand to units]
  B --> C[Sort strategy]
  C --> D[Extreme-point packer]
  D --> E{All loaded and no warnings?}
  E -- no --> F[Improvement phase: restarts]
  F --> D
  E -- yes --> G[Load sequence + KPIs]
  F --> G
  G --> H{Leftovers?}
  H -- yes --> I[Open another vehicle]
  I --> C
  H -- no --> J[Fleet result + baseline comparison]
```

## 2. Extreme-point heuristic (Crainic, Perboli & Tadei, 2008)

1. **Sort** units (`sortStrategies.ts`). Default key: compartment → drop stop (later stops first) →
   priority (CRITICAL last when it must sit at the doors) → non-fragile before fragile → weight desc →
   volume desc. Alternative strategies: volume, base area, height, weight.
2. **Candidates**: every extreme point × every allowed orientation (`rules/orientation.ts`). Extra
   door-side points are added for CRITICAL units so they can sit at the doors of a part-empty vehicle.
3. **Merit** (`merit.ts`): `10·x + 1·z + 0.1·y` (lower is better). A weighted sum rather than a strict
   lexicographic order, so the packer builds stable walls from the cab end: stacking to the roof beats
   stepping 25 cm further back. A **residual-space tie-break** adds `20 × m³` of any gap left against the
   roof (or reefer load line) or the far side wall that is narrower than every unit still to come.
4. **Rule pipeline**: hard rules reject a candidate, soft rules add a penalty. Candidates are scanned in
   merit order and scanning stops once the base merit exceeds the best total found (penalties are never
   negative, so nothing later can win).
5. **Extreme-point update** (`extremePoints.ts`): the three corners `(x+l, y, z)`, `(x, y+w, z)`,
   `(x, y, z+h)` plus their projections toward the walls along the other two axes; points inside a
   placed box or outside the vehicle are pruned. Initial points: the front wall (after the reefer
   air-return gap) and the start of every compartment.

**Complexity**: for *n* units and *E* extreme points (E = O(n)), each unit evaluates O(E·r) candidates
(r ≤ 6 orientations); each check is O(k) with k boxes in the same 0.5 m x-slab (spatial grid), so a pass
is roughly O(n²·r·k) in the worst case and much less in practice thanks to early termination.
A 340-unit multi-drop load packs in about 0.35 s on a laptop.

## 3. Rules (`rules/`)

| Rule | Type | What it enforces |
|---|---|---|
| `bounds` | hard, always on | Inside the cargo space and inside one compartment |
| `noOverlap` | hard, always on | No two boxes intersect |
| `support` | hard | ≥ 75% of the base supported (configurable) |
| `fragile` | hard | Nothing rests on a fragile item |
| `crushLimit` | hard | Load above every box (propagated down the stack by overlap share) ≤ its `maxLoadOnTopKg`; non-stackable carries 0 |
| `heavyBottom` | soft | Penalty for heavier-on-lighter; warning when > 2× and > 15 kg heavier |
| `orientation` | hard | Only allowed rotations; this-side-up never tips |
| `payload` | hard | Total weight ≤ payload |
| `axleLoad` | warning | Two-support beam: `axle = W·(cogX − kingpin)/(axle − kingpin)`, `kingpin = W − axle` |
| `temperature` | hard | Compatible compartment; no incompatible mixing without a bulkhead; chilled/frozen need a reefer unless in a passive validated shipper |
| `reeferAirflow` | hard | Max load line, front air-return gap and rear-door gap kept clear |
| `hazmatSegregation` | hard | Simplified matrix (`hazmatMatrix.json`): separation distances or "not in the same vehicle"; gas cylinders upright |
| `multiDropLifo` | hard | No later-stop cargo between an earlier stop and the doors |
| `criticalNearDoor` | soft | Penalty per metre from the doors for CRITICAL items; warning beyond 2.5 m |

`bounds` and `noOverlap` are physical constraints and cannot be switched off. Every other rule is
toggleable per plan.

## 4. Improvement phase (`improve.ts`)

Randomized restarts over the unit order. It first tries each deterministic sort strategy, then perturbs
the best order with 1–4 swaps inside the same compartment / stop / priority group (so business ordering
is never broken). It stops at the time budget (default 1.5 s), at an iteration cap (tests), or as soon as
a plan loads everything with no warnings.

Objective (higher is better):
`100·volumeFill + 20·valueShare + 40·unitsShare − 5·warnings − 0.01·softPenalties`.

## 5. Multi-vehicle and cheapest mix (`multiVehicle.ts`)

* **Fleet mode**: pack, then open another vehicle of the same type for the leftovers, until everything
  is loaded or nothing more fits.
* **Cheapest mix**: each candidate type alone, plus "largest type for the bulk, a smaller type for the
  remainder". Options are ranked by completeness, then by trip cost
  (`fixed + distance × ₹/km`).

## 6. Load sequence (`sequence.ts`)

The placement order is not always physically loadable, so steps are rebuilt by a topological sort:
a box is ready once every box under it is loaded; among ready boxes the one nearest the cab (then
lowest, then leftmost) goes next. Each step gets a loader instruction such as
"front-left, bottom layer".

## 7. Manual-style baseline (`baseline.ts`)

First-fit layer loading in the order lines were entered: rows across the width, rows stepping toward
the doors, a new layer from the front when the floor is full, no rotation. Like a real crew it only
puts a box where it is stable (75% support), below the reefer load line and in the right compartment,
but it ignores fragility, crush limits, stops, critical priority and hazmat. An audit replays the plan
through the optimizer's rules and counts the violations.

## 8. Verification

* Unit tests for every rule, geometry helper, physics and KPI function (`tests/unit/packing/`).
* fast-check properties (`tests/property/`): for random items, vehicles and rule subsets, no overlaps,
  everything in bounds, weight ≤ payload, load steps are a permutation; with all rules on, every placed
  box is supported, never on a fragile item, within its crush limit, upright when required and under
  the reefer load line.
* All five seed scenarios: the optimized plan loads everything in fewer vehicles than the baseline.
* `npm run bench` writes `docs/benchmarks.md`.
