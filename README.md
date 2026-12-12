# SAP ABAP LogisticsIQ 3D

**Smart 3D load planning, cold-chain monitoring, green-corridor medical freight and inventory, in one browser tab.**

[![CI](https://img.shields.io/badge/CI-GitHub%20Actions-2cc3b5)](.github/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-2cc3b5)](LICENSE)

**Portfolio:** [Aryan Kale](https://github.com/AryanKale-git) · Original upstream demo:https://abap-logistics-iq-3-d.vercel.app

ABAP extension: see [setup guide](docs/abap-integration.md).

![LoadLens 3D demo](docs/media/demo.gif)

> _Demo GIF placeholder: press **Demo mode** in the top bar, screen-record the 2½-minute tour and save it as `docs/media/demo.gif`._

---

## The problem

Indian road freight moves on thin margins. A typical 32 ft truck leaving a distribution centre half
empty still costs the full trip, about ₹48 a kilometre in this app's seed data, so half of a 250 km run
(about ₹6,000 plus a share of the fixed trip cost) pays for empty space and the CO₂ that goes with it. Cold-chain loads add risk: one warm hour can write off a
consignment of vaccines worth lakhs of rupees. When the cargo is a donor organ, minutes decide whether a
transplant happens at all.

Most planners still load by eye, check temperatures after the fact and coordinate emergencies by phone.

## The solution

LoadLens 3D is an educational, fully client-side app that shows what good planning looks like:

- a **Smart packer** places every carton in a 3D truck while respecting weight, stacking, fragility,
  temperature and delivery-order rules, then replays the loading step by step;
- a **cold-chain monitor** simulates data loggers, raises excursion alerts and computes mean kinetic temperature;
- a **green-corridor simulator** runs organ and blood transfers on real city road geometry;
- an **inventory** module forecasts demand, sets safety stock and turns a pick list into a truck plan;
- a **Learn** page and a plain-language **About** page explain every idea for people outside logistics.

No server, no sign-up, no API keys required. Everything runs offline after the first load. All data is
illustrative seed data.

Demo

https://github.com/user-attachments/assets/1ea5a650-ef1e-4ef5-9655-608feb883abd


Uploading Video Project 16 (4).mp4…

<img width="1194" height="540" alt="image" src="https://github.com/user-attachments/assets/7eead452-dbe8-4a3e-a667-e436650c93f0" />


<img width="1167" height="680" alt="image" src="https://github.com/user-attachments/assets/cda11f01-038a-491f-b3bb-14c41edbef61" />

<img width="1150" height="587" alt="image" src="https://github.com/user-attachments/assets/353b506b-d9a9-44b2-ba89-c3ce20acb290" />

<img width="1618" height="707" alt="image" src="https://github.com/user-attachments/assets/30235729-627b-4f06-aee1-bc6a51f10c49" />



## Features

| Module | What it does | Screenshot |
|---|---|---|
| Dashboard | KPIs (fill, trucks saved, ₹ and CO₂ saved, cold-chain compliance, OTIF), Smart insights, simulated live map, Sankey, trends | _docs/media/dashboard.png_ |
| 3D Load Planner | Extreme-point packing with rotations and an improvement phase, 11 rules, axle loads, centre of gravity, temperature zones, multi-vehicle mix, PDF/CSV export, full-screen 3D in a procedural warehouse | _docs/media/planner.png_ |
| Cold Chain | Temperature ladder, compartment designer, simulated loggers with excursions, MKT, GDP checklist | _docs/media/cold-chain.png_ |
| Green Corridor | Hospital-to-hospital routes on OpenStreetMap, held junctions, viability countdown, ETA normal vs corridor | _docs/media/corridor.png_ |
| Inventory | Holt-Winters forecasts, safety stock and reorder points, ABC/XYZ, FEFO, 3D warehouse twin, one-click shipment | _docs/media/inventory.png_ |
| Learn | Seven animated lessons: supply chain flow, bin packing, cube vs weigh, temperature ladder, green corridor, bullwhip simulator, SAP mapping | _docs/media/learn.png_ |
| About | What every page and chart means, in everyday words | _docs/media/about.png_ |
| Command bar | Ctrl/Cmd+K: "plan 12 pallets of 2–8 °C vaccines in a reefer for 2 stops". Offline parser; optional AI copilot with your own key | |
| Demo mode | Auto-playing, captioned 2½-minute tour for screen recording | |

“Smart” marks optimisation and statistics. “AI” is used only for the optional LLM copilot.

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[React pages<br/>Tailwind + shadcn/ui] --> Store[Zustand store<br/>persisted to localStorage]
    UI --> Charts[ECharts]
    UI --> Map[Leaflet + OSM tiles]
    UI --> Three[three.js / R3F<br/>lazy-loaded 3D]
    UI -->|Comlink| Worker[Packing Web Worker]
    Worker --> Engine[src/engine<br/>pure TypeScript]
    UI --> Engine
    Data[(Seed JSON<br/>fixed RNG seed)] --> Engine
    UI -.optional, user key.-> LLM[Anthropic API]
  end
```

| Layer | Tech |
|---|---|
| App | React 19, TypeScript (strict), Vite 8, React Router 7 |
| UI | Tailwind CSS 4, shadcn/ui (Radix), lucide icons, Framer Motion, sonner |
| 3D | three.js, @react-three/fiber, drei (instanced meshes, procedural models only) |
| Charts and maps | Apache ECharts (tree-shaken), Leaflet + react-leaflet, OpenStreetMap |
| State | Zustand with persistence |
| Engine | Pure TypeScript in `src/engine/**`, packing in a Web Worker via Comlink |
| Testing | Vitest, fast-check property tests, Playwright smoke tests |
| Optional AI | `@anthropic-ai/sdk`, lazy-loaded; key kept in `sessionStorage` only |

## Algorithms and benchmarks

The packer (details in [docs/algorithms.md](docs/algorithms.md)):

1. **Extreme-point heuristic** (Crainic, Perboli & Tadei, 2008) with up to six orientations, scored by
   position, support and contact.
2. **Rules** as pure functions: weight limit, stacking and crush limits, fragility, this-side-up,
   temperature compatibility and compartments, reefer load line, drop-stop order (LIFO), axle limits and more.
3. **Improvement phase**: randomised restarts and re-ordering within a time budget, using the seeded RNG.
4. **Multi-vehicle mix** and a **load sequence** for the loading crew.
5. **Manual-style baseline** (first-fit layers, no rotation) to quantify savings.

A property test proves zero overlaps; another asserts the optimized plan beats the baseline for every scenario.

From [docs/benchmarks.md](docs/benchmarks.md) (`npm run bench`):

| Scenario | Manual-style | Optimized | ₹ saved | CO₂ saved (kg) |
|---|---|---|---:|---:|
| FMCG full truckload | 2 × 32 ft · 37.5% | 1 × 32 ft · 75% | ₹16,000 | 144.5 |
| E-commerce 4-stop route | 2 × 19 ft · 31.8% | 1 × 19 ft · 63.5% | ₹10,500 | 89.2 |
| Vaccine reefer (2–8 °C) | 2 × 32 ft reefer · 33.2% | 1 × 32 ft reefer · 66.4% | ₹21,250 | 182.8 |
| Multi-temp grocery | 2 × trailer · 25.5% | 1 × trailer · 51% | ₹32,250 | 233.7 |
| Hospital emergency resupply | 2 × 19 ft · 20.2% | 1 × 19 ft · 40.4% | ₹10,500 | 89.3 |

On generated Bischoff & Ratcliff-style instances (BR1–BR7 classes), average volume fill is **82.7%**
with a 1.5 s budget. These are not the published BR files.

Other models: Holt-Winters forecasting with a hold-out MAPE, normal-approximation safety stock,
ABC/XYZ classification, EWMA anomaly detection for Smart insights, Arrhenius-based MKT, a signal-timing
ETA model for corridors and a four-tier bullwhip simulation.

## Business KPIs and SAP mapping

KPIs: volume and weight fill, vehicles and ₹ saved against the baseline, CO₂ per trip (per-km
factors), cold-chain compliance, OTIF, critical shipments on time, days of cover, reorder alerts.

| SAP object | Meaning | In LoadLens |
|---|---|---|
| MARA / MARM | Material master, units of measure, dimensions, weight | Item catalogue |
| LIKP / LIPS | Outbound delivery header and items | Order lines with drop stops |
| EWM | Extended warehouse management: bins, picking | Inventory, FEFO, warehouse twin |
| TM | Transportation management: vehicles, load planning | 3D Load Planner, Green Corridor |

SAP names are used only to relate concepts. LoadLens is not affiliated with SAP SE.

## Run locally

Requires Node.js 22+.

```bash
npm install
npm run dev          # http://127.0.0.1:5173
```

| Task | Command |
|---|---|
| Lint, typecheck | `npm run lint`, `npm run typecheck` |
| Unit + property tests | `npm test` |
| E2E smoke tests | `npx playwright install chromium` once, then `npm run test:e2e` (or `PW_CHANNEL=msedge npm run test:e2e` to use an installed browser) |
| Production build | `npm run build` → `dist/` |
| Preview the build | `npm run preview` |
| Regenerate seed data | `npm run seed` |
| Benchmarks | `npm run bench` |
| Social preview image | `npx tsx scripts/make-social-preview.ts` |

## Deploy

The build is a static folder (`dist/`). Two details matter for any host:

- **Base path.** Set `BASE_PATH` at build time when the app is served from a sub-path, e.g.
  `BASE_PATH=/loadlens-3d/ npm run build`. Leave it unset for a root domain.
- **SPA fallback.** Unknown paths must serve `index.html`. `public/_redirects` (Cloudflare),
  `vercel.json` (Vercel) and `public/404.html` (GitHub Pages) handle this.

**Cloudflare Pages.** Create a project from the repository. Build command `npm run build`, output
directory `dist`, environment variable `NODE_VERSION=22`. `_redirects` is picked up automatically.

**Vercel.** Import the repository. `vercel.json` sets the build command, output directory and the
rewrite to `index.html`.

**GitHub Pages.** In the repository go to Settings → Pages → Source: **GitHub Actions**. The workflow
`.github/workflows/deploy-pages.yml` builds with `BASE_PATH=/<repo>/` and deploys on every push to `main`.
`404.html` stores the requested path and the app restores it on load, so deep links work.

**Custom domain.** Cloudflare and Vercel: add the domain in the project's Domains settings and create
the DNS record they show (a CNAME to the project host). GitHub Pages: add the domain under Settings →
Pages, create a CNAME record to `<user>.github.io`, and rebuild with `BASE_PATH=/` because the site
is then served from the root. After deploying, set the absolute `og:image` URL in `index.html`.

## Performance and accessibility

- Initial JavaScript is about 185 KB gzipped. 3D, maps, charts and the AI SDK are lazy-loaded chunks.
- Cargo, racks and bins are drawn with instanced meshes. On machines without a GPU (software WebGL)
  the 3D views drop to 1× pixel ratio without shadows and draw a simpler warehouse.
- Lighthouse (desktop, headless Edge with software WebGL): Dashboard 91, Cold Chain 92, Green Corridor 93,
  Learn 98 for performance; accessibility 97–100 and best practices 100 on all pages. The two 3D-heavy pages
  (Planner, Inventory) score 65–80 in that headless setup because the GPU work runs on the CPU there.
- Every chart and 3D view has an accessible name and text summary, colour is never the only signal,
  and `prefers-reduced-motion` turns animations off.

## Assumptions and disclaimer

LoadLens 3D is an educational demo. Every vehicle, cost, emission factor, temperature limit, shipment,
hospital timing and stock figure is an illustrative, configurable seed value. It is not operational,
clinical or regulatory guidance. The full list of modelling assumptions is in
[docs/phases.md](docs/phases.md#assumptions-phase-0).

## Roadmap

- Import real item masters and deliveries (CSV/Excel, ERP exports)
- Pallet building as a separate step before truck loading
- Live telematics and logger feeds instead of simulation
- Route optimisation across many drops

## Credits

- Developed by **ARYAN KALE**.
- Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors. Corridor road
  geometry was fetched once from the public OSRM demo server and is stored in the repository.
- Extreme-point heuristic: T. G. Crainic, G. Perboli, R. Tadei, “Extreme point-based heuristics for
  three-dimensional bin packing”, INFORMS Journal on Computing, 2008.
- All 3D models, icons and images are procedural or from lucide (ISC). No brand logos are used.

## License

[MIT](LICENSE)
