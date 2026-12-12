# Build prompt for Claude Code: LoadLens 3D

> How to use this file: create an empty folder, put this file in it, open Claude Code in that folder and say:
> **"Read LoadLens_3D_Claude_Code_Build_Prompt.md and build the project phase by phase. Start with Phase 0."**
> (You can rename "LoadLens 3D" to anything you like. Search and replace the name before you start.)

---

## 1. Your role and the goal

You are a senior full-stack engineer with deep supply chain and logistics domain knowledge (SAP MM/SD/EWM/TM, cold chain, Good Distribution Practice). Build **LoadLens 3D**, a portfolio-grade web application for **AI-assisted 3D load planning, cold-chain logistics, critical medical freight (green corridor) and inventory**, with an animated, state-of-the-art dashboard and animated infographics.

The app must:
1. Solve a real business problem: trucks leave half-empty, fragile and temperature-sensitive goods get damaged, and critical medical shipments get delayed.
2. Show **business knowledge** (KPIs, cost in ₹, compliance rules, SAP data mapping) as clearly as technical skill.
3. Run **100% in the browser** (no paid backend, no paid APIs), so it can be hosted for free and never "sleeps".
4. Look and feel like a polished commercial SaaS product, good enough for a final-year project, a GitHub portfolio and a live demo.

This is an **educational demo**. All temperatures, limits, costs and emission factors are configurable seed values. Show a small footer note: *"Educational demo. Values are illustrative and configurable; not for clinical or regulatory use."*

---

## 2. Hard constraints

- **Static single-page app**: React + TypeScript + Vite. Must build to static files (`dist/`) deployable on Cloudflare Pages, Vercel (Hobby) or GitHub Pages.
- **No required API keys.** Every feature must work offline with seeded data. Optional LLM features are behind a user-supplied key (see §9.4) and the app must work fully without them.
- **No secrets in the repo.** Provide `.env.example` only.
- **Heavy computation in a Web Worker** (packing engine) so the UI stays at 60 fps.
- **Performance budget**: smooth orbiting with 400+ cargo boxes (use `InstancedMesh`), initial JS under ~600 KB gzipped (lazy-load 3D and map routes), Lighthouse performance ≥ 85 on desktop.
- **Accessibility**: keyboard navigable, visible focus, ARIA labels on charts and 3D canvas (text summary of the plan), colour is never the only signal, respects `prefers-reduced-motion`.
- **Do not use any copyrighted images, logos or brand names.** The truck is modelled procedurally in Three.js (see §6.1). Do not embed stock photos.
- Currency in **₹ (INR)** with Indian number formatting (`Intl.NumberFormat('en-IN')`), metric units throughout.

---

## 3. Tech stack

| Concern | Choice |
|---|---|
| Framework | React (latest stable) + TypeScript (strict) + Vite |
| Styling / UI kit | Tailwind CSS (latest stable) + shadcn/ui (Radix primitives) + lucide-react icons. Follow the current shadcn/ui install docs for the Tailwind version you use |
| 3D | three.js via @react-three/fiber + @react-three/drei (OrbitControls, RoundedBox, Html, Edges) |
| Animation | Framer Motion (UI, infographics, count-up numbers); react-three `useFrame` lerps for 3D load sequence |
| Charts | Apache ECharts (echarts-for-react): animated line/bar/gauge/Sankey/heatmap |
| Maps | Leaflet + react-leaflet with OpenStreetMap tiles (tile URL configurable, attribution always shown) |
| State | Zustand (with persist middleware → localStorage) |
| Workers | Comlink for the packing worker |
| Import/export | PapaParse (CSV), jsPDF (load sheet PDF), canvas snapshot of the 3D view |
| Testing | Vitest + Testing Library, fast-check (property tests), Playwright (smoke e2e) |
| Quality | ESLint (flat config) + Prettier + TypeScript strict, Husky pre-commit (lint + typecheck) |
| CI/CD | GitHub Actions: lint → test → build; deploy workflow for GitHub Pages |

---

## 4. Information architecture (pages)

Left sidebar navigation + top bar (search/command bar, theme toggle, "Demo mode" button):

1. **Dashboard**: animated KPI overview + AI insights + live shipment map
2. **3D Load Planner**: the core: items → vehicle → freight type → optimized 3D plan
3. **Cold Chain**: temperature classes, compartments, simulated sensors, excursion alerts
4. **Green Corridor**: critical medical shipments with a dedicated priority route
5. **Inventory**: stock, expiry (FEFO), ABC/XYZ, reorder alerts, 3D warehouse view
6. **Learn**: animated infographics explaining the concepts (scroll-telling)
7. **Settings**: vehicles, cost model, temperature classes, rules, emission factors, data reset/import/export

---

## 5. Domain model (put in `src/types/domain.ts`)

```ts
type TempClassId =
  | 'AMBIENT' | 'CRT' | 'COOL' | 'CHILLED_FOOD' | 'REFRIGERATED'
  | 'FROZEN_PHARMA' | 'FROZEN_FOOD' | 'ULTRA_LOW' | 'CRYOGENIC';

type FreightType = 'GENERAL' | 'ECOMMERCE_MULTIDROP' | 'PHARMA' | 'CRITICAL_MEDICAL'
  | 'COLD_CHAIN_FOOD' | 'FRAGILE_HIGH_VALUE' | 'HAZMAT';

interface Item {                 // SKU master (maps to SAP MARA/MARM)
  id: string; sku: string; name: string;
  lengthM: number; widthM: number; heightM: number;   // MARA-LAENG/BREIT/HOEHE
  weightKg: number;                                     // MARA-BRGEW
  stackable: boolean; maxLoadOnTopKg: number;           // crush limit
  fragile: boolean; thisSideUp: boolean; allowedRotations: ('XY'|'YX'|'ALL')[];
  tempClass: TempClassId; hazmatClass?: string;          // UN class, e.g. '2.2', '3'
  valueInr: number; priority: 'NORMAL'|'HIGH'|'CRITICAL';
  colorHex?: string;
}
interface OrderLine { itemId: string; qty: number; dropStop: number; } // maps to SAP LIKP/LIPS
interface Vehicle {
  id: string; name: string; kind: 'TRUCK'|'CONTAINER'|'REEFER_TRAILER'|'MULTI_TEMP_TRAILER'|'VAN';
  innerLengthM: number; innerWidthM: number; innerHeightM: number;
  maxPayloadKg: number;
  kingpinPosM?: number; axleGroupPosM?: number;          // for axle-load estimate
  maxKingpinKg?: number; maxAxleGroupKg?: number;
  compartments?: Compartment[];                          // multi-temp
  reefer?: { topClearanceM: number; rearDoorGapM: number; frontAirGapM: number };
  costPerKmInr: number; fixedTripCostInr: number; co2KgPerKm: number;
}
interface Compartment { id: string; fromM: number; toM: number; tempClass: TempClassId; }
interface Placement { itemId: string; instance: number; x: number; y: number; z: number;
  l: number; w: number; h: number; compartmentId?: string; loadStep: number; }
interface LoadPlan { vehicleId: string; placements: Placement[]; unplaced: {itemId:string; reason:string}[];
  kpis: PlanKpis; warnings: string[]; }
interface PlanKpis { volumeFillPct: number; weightFillPct: number; limitedBy: 'SPACE'|'WEIGHT'|'BOTH'|'NONE';
  cogXM: number; kingpinKg?: number; axleGroupKg?: number; costPerUnitInr: number; co2Kg: number; }
```

---

## 6. Module specifications

### 6.1 3D truck and vehicle models (procedural, no external models)

Build in `src/components/three/truck/`:

- **Tractor unit (cab-over-engine style, European look), ORANGE cab** (`#F26B1D`, configurable): rounded cab body (`RoundedBox`), dark tinted windscreen and side windows, horizontal grille slats, headlights, side mirrors, roof visor, steps, a dark grey bumper, chassis rails, fuel tank, 3 axles (1 steer + 2 drive) with tyres and silver rims.
- **Trailer variants** (white body, 3 axles, landing gear, side under-run guards):
  - `CurtainsideTrailer`: white curtain walls with subtle vertical strap lines
  - `ReeferTrailer`: insulated white box + refrigeration unit on the front wall (fan grille, small glowing temperature display showing the set-point)
  - `MultiTempTrailer`: reefer with movable bulkheads; each compartment shows its temperature label
  - `Container20`, `Container40`, `Container40HC`: corrugated container on a chassis
  - `IndianTruck32ft`, `LightTruck19ft`, `Van`
- **X-ray mode** toggle: trailer walls become 15% opacity wireframe so the cargo is visible. Default on in the planner.
- Wheels rotate and the truck drives in / out with a short animation when a plan is generated (skippable, respects reduced motion).
- Ground plane with soft contact shadow, studio-style lighting (hemisphere + directional), no external HDRI downloads.
- Vehicle dimensions live in `src/data/vehicles.json` and are editable in Settings. Seed with approximate inner dimensions (label them "approximate"): 20 ft container 5.90×2.35×2.39 m, 40 ft 12.03×2.35×2.39 m, 40 ft HC 12.03×2.35×2.69 m, EU curtainside trailer 13.6×2.45×2.70 m, reefer trailer 13.3×2.46×2.50 m, Indian 32 ft truck 9.75×2.44×2.44 m, 19 ft truck 5.8×2.2×2.2 m. Payloads and costs are illustrative seed values.

### 6.2 Packing engine (`src/engine/packing/`, runs in a Web Worker)

**Algorithm**: Extreme-Point heuristic (Crainic, Perboli & Tadei, 2008) with a merit function, plus an improvement phase:
1. Sort items by a configurable key (default: compartment → priority/drop-stop group → weight desc → volume desc; fragile last within group).
2. For each item, evaluate every extreme point × every allowed rotation; reject infeasible placements via the rule pipeline; choose the best by merit (lowest x (toward cab), then lowest z, then lowest y, tie-break on residual space).
3. After placing, add the 3 projected extreme points; prune points inside placed boxes.
4. **Improvement phase**: N randomized restarts or a small genetic algorithm over item order (configurable time budget, default 1.5 s) keeping the best plan by objective = maximise loaded value/volume, minimise vehicles, penalise rule warnings.
5. **Multi-vehicle mode**: keep opening vehicles until everything is loaded; then try the cheapest mix of vehicle types (e.g., 1 × 32 ft vs 2 × 19 ft) using the cost model.
6. **Baseline** for comparison: naive "first-fit, no rotation, no rules" layer packing. The UI shows "Manual-style vs Optimized" side by side.

**Rule pipeline** (each rule is a pure function in `rules/`, individually toggleable in the UI, each with unit tests):
- `bounds`: inside vehicle/compartment (minus reefer clearances)
- `noOverlap`
- `support`: at least X% of base area supported (default 75%)
- `fragile`: nothing on top of fragile items
- `crushLimit`: weight stacked above an item ≤ `maxLoadOnTopKg`
- `heavyBottom`: soft penalty for heavy-over-light
- `thisSideUp` / allowed rotations
- `payload`: total weight ≤ max payload
- `axleLoad`: two-support beam model. `axleGroupKg = W·(cogX − kingpin)/(axleGroup − kingpin)`, `kingpinKg = W − axleGroupKg`; warn if either exceeds its limit
- `temperature`: item only in a compartment of a compatible temp class; never mix incompatible classes without a bulkhead
- `reeferAirflow`: keep top clearance (load line), front air-return gap and rear-door gap free; never block the floor airflow channels (visualised as a red "max load line")
- `hazmatSegregation`: simplified segregation matrix (configurable JSON); e.g. flammables (3) kept apart from oxidisers (5.1); oxygen cylinders (2.2) upright and secured
- `multiDropLIFO`: items for later stops loaded first (deeper); stop-1 items nearest the doors
- `criticalNearDoor`: CRITICAL priority items placed near the rear doors for fastest unloading

**Outputs**: `LoadPlan` with placements, unplaced items + reason, KPIs, warnings, and a **step-by-step load sequence** (`loadStep`).

**Testing** (must exist and pass):
- Unit tests per rule and for geometry helpers.
- **Property-based test** (fast-check): for random item sets, no two placements overlap, all are in bounds, total weight ≤ payload.
- Benchmark script `scripts/run-benchmarks.ts` on a few Bischoff & Ratcliff-style generated instances; write results (fill %, runtime) to `docs/benchmarks.md`.

### 6.3 3D Load Planner page

Layout: left panel (inputs) · centre 3D canvas · right panel (KPIs + warnings).

- **Freight type selector** (cards with icons): General, E-commerce multi-drop, Pharma & medical, Critical medical (green corridor), Cold chain food, Fragile/high value, Hazmat. Choosing one sets sensible defaults (vehicle, rules on/off, temperature class) and shows a short "business rules for this freight" panel.
- **Item table**: add/edit/delete, import CSV, pick from Inventory, quantity steppers, colour per SKU.
- **Vehicle picker** with mini 3D thumbnails; "Auto-select cheapest vehicle mix" button.
- **Generate plan** → worker runs → truck drives in → boxes animate into place in load order.
- **Load sequence player**: play / pause / step / speed; current step highlights the box and shows a loader instruction ("Step 14: Pallet P-07, place at front-left, bottom layer").
- Overlays: centre-of-gravity marker, kingpin/axle-group load bars, temperature compartment tint, reefer max-load-line, hover tooltip per box (SKU, weight, temp class, stop).
- **KPIs**: volume fill %, weight fill %, limited by (space/weight), vehicles needed, cost per unit ₹, CO₂ kg, value loaded ₹, and **savings vs manual baseline** (vehicles, ₹, CO₂).
- Export: **PDF load sheet** (3D snapshot + table + loading steps + KPIs), CSV of placements, JSON plan.

### 6.4 Cold Chain page

- **Temperature ladder infographic** (animated vertical thermometer) with these seed classes (editable in `src/data/tempClasses.json`):

| Class | Range | Typical goods |
|---|---|---|
| Controlled room temp (CRT) | 20–25 °C (excursions 15–30 °C) | Many tablets and capsules |
| Cool | 8–15 °C | Some medicines, produce |
| Refrigerated | 2–8 °C | Vaccines, insulin, many biologics |
| Chilled food | 0–4 °C | Dairy, meat, ready meals |
| Frozen (pharma) | −25 to −10 °C | Some vaccines and biologics |
| Frozen (food) | −18 °C or colder | Frozen food |
| Ultra-low | −90 to −60 °C | mRNA vaccines, some cell products (dry-ice shippers) |
| Cryogenic | below −150 °C | Cell & gene therapies (liquid-nitrogen dry shippers) |
| Blood: red cells / platelets / plasma | 2–6 °C / 20–24 °C with agitation / −18 °C or colder | Blood bank transfers |

  Add a note in the UI: "Seed values; verify against product labels, USP/WHO/GDP guidance and national transfusion guidelines."
- **Compartment designer** for multi-temp trailers: drag bulkheads; the planner respects compartments.
- **Simulated sensor stream** per compartment (seeded random walk + door-open events + optional reefer failure scenario). Live ECharts line with the allowed band shaded; **excursion detection** (threshold + duration, e.g. outside band > 30 min) and an alert feed; **mean kinetic temperature (MKT)** calculation for CRT shipments.
- **GDP checklist** card per shipment: pre-cooled vehicle, data logger active, calibrated sensor, seal number, temperature at dispatch/receipt, excursion report.

### 6.5 Green Corridor page (critical medical freight)

Purpose: plan and monitor a **dedicated priority route** for time-critical medical consignments (donor organs, blood units, emergency drugs, oxygen), modelled on the "green corridor" practice where traffic is cleared for an ambulance.

- **Map** (Leaflet + OSM): origin hospital → destination hospital. Normal route in grey; **green corridor in bright green** with animated dashed flow; junction checkpoints as markers.
- Routes are **pre-computed GeoJSON** in `src/data/routes/` (2–3 sample city routes). Provide `scripts/fetch-route.ts` that can fetch a route once from a routing service at dev time and save it, so the app has no runtime dependency on a routing API (respect that service's usage policy). Fallback: hand-picked waypoints.
- **Viability countdown** for organs (seed, editable, labelled illustrative: heart 4–6 h, lungs 4–6 h, liver 8–12 h, pancreas 12–18 h, kidney 24–36 h). Shows time remaining vs ETA with colour + text status.
- **Checkpoint timeline**: each junction shows planned vs simulated actual pass time; "signals held" status.
- **Stakeholder panel**: sending hospital, receiving hospital, traffic control, ambulance crew; with a simulated message log (no real messaging).
- **ETA comparison**: normal traffic vs green corridor (simple speed model per road segment) → "minutes saved".
- Packaging requirement card (e.g. organ in a validated transport box at the correct temperature; blood in a validated cooler) linked to the Cold Chain class.

### 6.6 Inventory page

- Stock table by warehouse and temperature zone, with batch/expiry; **FEFO** pick list (first expired, first out).
- **ABC/XYZ matrix** (value × demand variability) as an animated heatmap.
- **Demand forecast** per SKU (Holt-Winters in TypeScript) with safety stock and reorder point; reorder alerts.
- **3D warehouse twin** (lazy-loaded): racks with bins coloured by stock level or temperature zone; click a bin → item details → "Add to load plan".
- "Create shipment from inventory" → pre-fills the Load Planner.

### 6.7 Dashboard ("mission control")

- Hero row of **animated KPI cards** (count-up): average truck fill %, trucks saved this month, ₹ freight saved, CO₂ avoided (kg), cold-chain compliance %, OTIF %, critical shipments on time.
- Charts: fill % trend (manual vs optimized), freight-type mix (donut), Sankey of flows (warehouse → vehicle type → freight type), excursions by lane (bar), ABC distribution.
- **Live shipment map** with moving markers (simulated), green corridor shipments highlighted.
- **AI insights panel** (see §9).
- Everything animates in on load (staggered), respects reduced motion, works in light and dark mode.

### 6.8 Learn page: animated infographics (scroll-telling)

Each section animates as it scrolls into view (Framer Motion `whileInView`):
1. **Supply chain flow**: Plan → Source (P2P: PR → PO → GR → Invoice → Payment) → Make → Deliver → Return, with animated arrows.
2. **How 3D bin packing works**: extreme points appear, a box drops in, new points spawn (animated SVG or small 3D scene).
3. **"Cube out vs weigh out"**: interactive slider demo.
4. **Cold chain temperature ladder** (reuse 6.4).
5. **Green corridor explained**: animated route with stakeholders.
6. **Bullwhip effect simulator** (four-tier beer game with sliders for lead time, overreaction and information sharing; shows order-variance ratio per tier).
7. **SAP mapping** card: MARA/MARM (dimensions, weight) → LIKP/LIPS (deliveries) → EWM (picking) → TM (load planning).

---

## 7. Design direction ("state of the art")

- Clean, modern SaaS look; **dark mode first** with a polished light mode. Neutral greys, one accent colour (teal or blue), orange reserved for the truck cab, green reserved for green-corridor elements, red/amber only for warnings.
- Typography: Inter (or Geist) via `@fontsource`, tabular numbers for KPIs.
- Cards with subtle borders, generous spacing, 12 px radius; skeleton loaders; empty states with a clear call to action.
- Micro-interactions: hover lift on cards, animated tab underline, toast notifications.
- Responsive: desktop-first, usable on tablet; mobile shows a simplified dashboard and a read-only 3D view.
- **Demo mode** (top bar button): an auto-playing guided tour that walks through Dashboard → Planner (pharma reefer scenario) → Cold Chain (excursion alert) → Green Corridor (organ transfer) → Inventory → Learn, with captions. Designed so the owner can **screen-record a 2–3 minute demo video** without clicking.

---

## 8. Seed data (`src/data/`, generated by `scripts/generate-seed-data.ts` with a fixed random seed)

- 60 SKUs across all freight types (pallets, cartons, vaccine shippers, organ boxes, oxygen cylinders, frozen food cartons, fragile electronics), realistic dimensions and weights.
- 12 vehicles (from 6.1), 3 warehouses (ambient, cold room 2–8 °C, freezer), 90 days of demand history, 40 shipments with statuses, 3 green-corridor scenarios, 6 months of KPI history.
- 5 ready-made **scenarios** selectable in the planner: "FMCG full truckload", "E-commerce 4-stop route", "Vaccine reefer (2–8 °C)", "Multi-temp grocery (chilled + frozen + ambient)", "Hospital emergency resupply (critical)".

---

## 9. "AI" features (be honest about what is AI)

Label features accurately: optimisation and statistics are "smart" features; only ML/LLM features are labelled "AI".

1. **Smart insights engine** (`src/engine/insights/`), rule- and statistics-based, always on, e.g. "Shipments S-104 and S-109 share a lane and together fill 82% of one 32 ft truck. Consolidating saves ₹14,200", "Compartment B excursion risk rising (3 door-open events in 1 h)", "SKU V-12 will hit its reorder point in 4 days".
2. **Anomaly detection** on sensor streams (EWMA + z-score) and on fill-rate history.
3. **Forecasting**: Holt-Winters per SKU with error metrics (MAPE) shown.
4. **Optional LLM copilot** (command bar, Ctrl/Cmd+K): natural-language requests like "plan 12 pallets of 2–8 °C vaccines in a reefer for 2 stops". Default implementation: a deterministic intent parser that works offline. If the user pastes their own API key in Settings (kept in `sessionStorage` only, never committed or sent anywhere except the provider), route free-text questions about the current plan to the LLM. Clearly mark this as optional.

---

## 10. Project file structure (create exactly this, adjust only if justified)

```
loadlens-3d/
├── CLAUDE.md                      # project conventions for future Claude Code sessions
├── README.md                      # see §12
├── LICENSE                        # MIT
├── .env.example
├── .gitignore
├── .prettierrc
├── eslint.config.js
├── index.html
├── package.json
├── tsconfig.json
├── tsconfig.node.json
├── vite.config.ts                 # base path configurable for GitHub Pages
├── tailwind.config.ts             # only if the Tailwind version in use needs it
├── postcss.config.js              # only if the Tailwind version in use needs it
├── components.json                # shadcn/ui
├── public/
│   ├── favicon.svg
│   ├── og-image.png               # generated social preview
│   └── 404.html                   # SPA fallback for GitHub Pages
├── docs/
│   ├── architecture.md            # Mermaid diagrams
│   ├── algorithms.md              # extreme points, rules, improvement phase, complexity
│   ├── business-case.md           # problem, KPIs, ₹ savings model, assumptions
│   ├── use-cases.md               # each freight type + rules
│   ├── sap-mapping.md             # MARA/MARM, LIKP/LIPS, EWM, TM
│   ├── benchmarks.md              # generated
│   ├── demo-script.md             # what to say while screen-recording
│   └── media/                     # screenshots, demo.gif
├── scripts/
│   ├── generate-seed-data.ts
│   ├── fetch-route.ts
│   └── run-benchmarks.ts
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── router.tsx
│   ├── pages/
│   │   ├── DashboardPage.tsx
│   │   ├── LoadPlannerPage.tsx
│   │   ├── ColdChainPage.tsx
│   │   ├── GreenCorridorPage.tsx
│   │   ├── InventoryPage.tsx
│   │   ├── LearnPage.tsx
│   │   └── SettingsPage.tsx
│   ├── components/
│   │   ├── layout/        # AppShell, Sidebar, TopBar, CommandBar, ThemeToggle, DemoModeTour, Footer
│   │   ├── ui/            # shadcn components + KpiCard, AnimatedCounter, StatusBadge, EmptyState
│   │   ├── dashboard/     # InsightsPanel, FillTrendChart, FreightMixChart, FlowSankey, ShipmentMap, ComplianceGauge
│   │   ├── planner/       # FreightTypeSelector, ItemTable, VehiclePicker, RulesPanel, PlanKpis, WarningsList,
│   │   │                  # LoadSequencePlayer, BaselineComparison, ExportMenu, ScenarioPicker
│   │   ├── three/
│   │   │   ├── Scene.tsx, Lighting.tsx, Ground.tsx, CameraRig.tsx
│   │   │   ├── truck/     # TractorCab.tsx, Wheels.tsx, Chassis.tsx, CurtainsideTrailer.tsx,
│   │   │   │              # ReeferTrailer.tsx, ReeferUnit.tsx, MultiTempTrailer.tsx, Container.tsx, VehicleModel.tsx
│   │   │   ├── cargo/     # CargoInstances.tsx, CargoTooltip.tsx, LoadSequenceAnimator.tsx
│   │   │   ├── overlays/  # CogMarker.tsx, AxleLoadBars.tsx, TempZones.tsx, MaxLoadLine.tsx
│   │   │   └── warehouse/ # WarehouseTwin.tsx, Rack.tsx, Bin.tsx
│   │   ├── coldchain/     # TempLadder, CompartmentDesigner, SensorChart, ExcursionFeed, GdpChecklist, MktCard
│   │   ├── corridor/      # CorridorMap, CheckpointTimeline, ViabilityCountdown, StakeholderPanel, EtaComparison
│   │   ├── inventory/     # StockTable, FefoList, AbcXyzHeatmap, ForecastChart, ReorderAlerts
│   │   └── infographics/  # ScrollSection, SupplyChainFlow, BinPackingExplainer, CubeVsWeigh,
│   │                      # BullwhipSimulator, SapMappingCard
│   ├── engine/
│   │   ├── packing/
│   │   │   ├── types.ts, geometry.ts, extremePoints.ts, merit.ts, sortStrategies.ts
│   │   │   ├── rules/     # bounds.ts, noOverlap.ts, support.ts, fragile.ts, crushLimit.ts, heavyBottom.ts,
│   │   │   │              # orientation.ts, payload.ts, axleLoad.ts, temperature.ts, reeferAirflow.ts,
│   │   │   │              # hazmatSegregation.ts, multiDropLifo.ts, criticalNearDoor.ts, index.ts
│   │   │   ├── improve.ts         # restarts / GA
│   │   │   ├── baseline.ts        # naive first-fit for comparison
│   │   │   ├── multiVehicle.ts
│   │   │   ├── kpis.ts
│   │   │   └── packing.worker.ts
│   │   ├── physics/       # cog.ts, axleLoad.ts
│   │   ├── coldchain/     # tempClasses.ts, sensorSim.ts, excursion.ts, mkt.ts
│   │   ├── corridor/      # eta.ts, checkpoints.ts, viability.ts
│   │   ├── inventory/     # holtWinters.ts, abcXyz.ts, safetyStock.ts, fefo.ts
│   │   ├── emissions/     # co2.ts
│   │   └── insights/      # insightRules.ts, anomaly.ts, intentParser.ts, llmClient.ts (optional)
│   ├── data/              # vehicles.json, items.json, tempClasses.json, freightTypes.json,
│   │                      # hazmatMatrix.json, warehouses.json, inventory.json, shipments.json,
│   │                      # kpiHistory.json, scenarios.json, routes/*.geojson
│   ├── store/             # useAppStore.ts + slices (planner, inventory, coldchain, corridor, settings)
│   ├── hooks/             # usePackingWorker.ts, useReducedMotion.ts, useTheme.ts, useDemoTour.ts
│   ├── lib/               # format.ts (₹, units), rng.ts (seeded), csv.ts, pdf.ts, snapshot.ts, colors.ts
│   ├── styles/            # globals.css
│   └── types/             # domain.ts
├── tests/
│   ├── unit/              # geometry, each rule, cog/axle, excursion, mkt, holtWinters, abcXyz, kpis
│   ├── property/          # packing.property.test.ts (fast-check)
│   └── e2e/               # smoke.spec.ts (Playwright): load app, generate a plan, open each page
└── .github/
    └── workflows/
        ├── ci.yml                 # install → lint → typecheck → test → build
        └── deploy-pages.yml       # build and deploy to GitHub Pages
```

---

## 11. Build phases (work in this order; do not skip ahead)

After **every** phase: run `npm run lint && npm run typecheck && npm test && npm run build`, fix all errors, make a git commit with a conventional-commit message, then give me a short summary (what was built, how to see it, what's next) and **wait for my "continue"**.

- **Phase 0, Plan**: Read this whole spec. Ask me up to 5 clarifying questions only if truly blocking; otherwise state your assumptions. Write `CLAUDE.md` (conventions, commands, folder rules) and a checklist in `docs/` of all phases.
- **Phase 1, Foundation**: scaffold Vite + React + TS + Tailwind + shadcn/ui, routing, AppShell (sidebar, top bar, theme toggle), Zustand store, domain types, seed-data generator + generated JSON, formatting utils, CI workflow.
- **Phase 2, Packing engine (no UI)**: geometry, extreme points, all rules, KPIs, axle-load physics, baseline, improvement, multi-vehicle, worker. Full unit + property tests. Benchmark script.
- **Phase 3, 3D scene**: procedural orange tractor cab, all trailer/container variants, X-ray mode, instanced cargo, load-sequence animation, overlays (COG, axle bars, temp zones, max-load line), tooltips.
- **Phase 4, Load Planner page**: freight-type selector, item table, CSV import, vehicle picker, scenarios, rules panel, KPIs, warnings, baseline comparison, sequence player, PDF/CSV/JSON export.
- **Phase 5, Cold Chain**: temperature ladder, compartment designer, sensor simulation, excursion detection, MKT, GDP checklist.
- **Phase 6, Green Corridor**: map, pre-computed routes, checkpoints, viability countdown, ETA comparison, stakeholder log.
- **Phase 7, Inventory**: stock/FEFO, ABC/XYZ heatmap, Holt-Winters forecast + reorder alerts, 3D warehouse twin, "create shipment from inventory".
- **Phase 8, Dashboard + insights**: animated KPI cards, charts, live map, smart insights engine, anomaly detection, command bar with offline intent parser, optional LLM hook.
- **Phase 9, Learn page**: all seven animated infographics including the bullwhip simulator.
- **Phase 10, Polish and ship**: Demo mode tour, accessibility pass, performance pass (code-splitting, instancing, Lighthouse), Playwright smoke test, README + all docs, social preview image, deploy configs for Cloudflare Pages / Vercel / GitHub Pages, final build.

---

## 12. README requirements

The README is the project's landing page on GitHub. Include, in this order:
1. Title, one-line pitch, badges (build, license), **live demo link placeholder**, and a **demo GIF placeholder** (`docs/media/demo.gif`).
2. The problem (with ₹ business framing) and the solution.
3. Feature list by module with screenshots placeholders.
4. Architecture (Mermaid diagram), tech stack table.
5. Algorithms summary + benchmark table (from `docs/benchmarks.md`).
6. Business KPIs and SAP mapping summary.
7. Run locally (`npm install`, `npm run dev`), test, build.
8. Deploy instructions for **Cloudflare Pages**, **Vercel** and **GitHub Pages** (including the base-path setting and SPA 404 fallback), and how to attach a custom domain.
9. Assumptions & disclaimer, roadmap, credits (OpenStreetMap attribution), license.

---

## 13. Definition of done

- All pages work with seeded data, offline, in light and dark mode.
- Packing produces zero overlaps (property test proves it) and respects every enabled rule.
- Optimized plan beats the manual baseline on fill % for all 5 scenarios, and the UI shows the ₹ and CO₂ savings.
- Demo mode runs end to end without errors.
- `npm run build` produces a static `dist/` that works when served from a sub-path (GitHub Pages) and from root (Cloudflare/Vercel).
- CI is green. README and docs are complete.
