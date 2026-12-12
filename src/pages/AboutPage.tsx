import {
  BookOpen,
  Boxes,
  GraduationCap,
  Info,
  LayoutDashboard,
  Route,
  Settings,
  Snowflake,
  UserRound,
  Warehouse,
  type LucideIcon,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '@/components/ui/PageHeader';

interface Part {
  name: string;
  meaning: string;
}

interface Section {
  id: string;
  route: string;
  title: string;
  icon: LucideIcon;
  /** One or two sentences: what this page is for, in everyday words. */
  summary: string;
  /** The panels on the page and what they mean. */
  parts: Part[];
  /** The charts on the page, explained for someone outside logistics. */
  charts?: Part[];
}

const SECTIONS: Section[] = [
  {
    id: 'dashboard',
    route: '/',
    title: 'Dashboard (Mission control)',
    icon: LayoutDashboard,
    summary:
      'The home page. It is a one-screen summary of how the whole (pretend) delivery business is doing this month: how full the trucks are, how much money and pollution was saved, and what needs attention.',
    parts: [
      {
        name: 'Number cards at the top',
        meaning:
          'Big headline numbers. "Avg truck fill" is how much of each truck\'s space is used (higher is better, because empty space is wasted fuel and money). "Trucks saved" is how many trips were avoided by packing better. "CO₂ avoided" is the exhaust pollution not produced. "Cold-chain compliance" is the share of chilled or frozen goods that stayed at the right temperature. "OTIF" means On Time, In Full: the share of deliveries that arrived on time with nothing missing.',
      },
      {
        name: 'Smart insights',
        meaning:
          'A short to-do list written by the app. It spots things such as two half-empty trucks going the same way that could be combined, a truck that left unusually empty, a route where goods often got too warm, or a product about to run out.',
      },
      {
        name: 'Live shipments (simulated)',
        meaning:
          'A map of India with dots moving along roads. Each dot is a truck. Its colour tells you its state: teal is on the way, amber is late, red means its goods went outside the safe temperature. Green lines are emergency medical routes.',
      },
      {
        name: 'Month on month',
        meaning: 'A small table comparing this month with last month, with arrows showing better or worse.',
      },
    ],
    charts: [
      {
        name: 'Truck fill: Smart plan vs manual',
        meaning:
          'A line chart over days. One line is how full trucks were when packed by hand, the other when packed by the app. The gap between the lines is the space (and money) the app saves.',
      },
      {
        name: 'Freight-type mix (doughnut chart)',
        meaning:
          'A ring cut into slices. Each slice is a kind of goods (everyday groceries, chilled, frozen, medicines and so on). A bigger slice means more shipments of that kind.',
      },
      {
        name: 'Flows (Sankey chart)',
        meaning:
          'Bands that flow from left to right like rivers: from the warehouse, into a type of vehicle, into a type of goods. A thicker band means more shipments took that path.',
      },
      {
        name: 'Excursions by lane',
        meaning:
          'Bars, one per route between two cities. A longer bar means goods on that route went outside their safe temperature more often. It tells you which routes need better insulation or faster trucks.',
      },
      {
        name: 'ABC distribution',
        meaning:
          'Bars for groups A, B and C. A items are the few products that make up most of the money, C items are the many cheap, slow ones. It shows where attention pays off most.',
      },
    ],
  },
  {
    id: 'planner',
    route: '/planner',
    title: '3D Load Planner',
    icon: Boxes,
    summary:
      'The heart of the app. You say what you need to ship, pick a truck, and the app works out where every box should go, then shows the truck being packed in 3D, one box at a time. Think of it as a very careful game of Tetris that also checks weight and temperature rules.',
    parts: [
      {
        name: 'Left panel tabs',
        meaning:
          '"Demo" loads ready-made examples. "Freight" picks the kind of goods. "Items" is the shopping list of boxes and pallets (a pallet is the wooden platform goods sit on). "Vehicle" picks the truck. "Rules" are the safety checks the packer follows, such as heavy boxes at the bottom, fragile on top, and the first delivery nearest the doors.',
      },
      {
        name: '3D view',
        meaning:
          'A truck in a warehouse, with each box drawn where the app placed it. Drag to turn it, scroll to zoom, and use the full-screen button in the corner for a bigger view. The play bar under it replays the packing step by step.',
      },
      {
        name: 'View buttons',
        meaning:
          '"X-ray" makes the truck walls see-through. "COG" shows the centre of gravity, the balance point of the load (it should be near the middle so the truck does not tip or steer badly). "Axle loads" shows how much weight sits on each set of wheels compared with the legal limit. "Temp zones" colours the cold and warm sections. "Load line" marks the highest safe stacking height.',
      },
      {
        name: 'Key figures and savings',
        meaning:
          '"Volume fill" is how much space is used, "weight fill" is how much of the allowed weight is used. "Savings vs manual loading" compares the app\'s plan with a simple by-hand packing: fewer trucks, lower cost and less CO₂.',
      },
      {
        name: 'Warnings',
        meaning: 'Plain messages when something breaks a rule, such as too much weight on the front wheels or a box that did not fit.',
      },
    ],
  },
  {
    id: 'cold-chain',
    route: '/cold-chain',
    title: 'Cold Chain',
    icon: Snowflake,
    summary:
      'Some goods, like vaccines, ice cream and fresh food, must stay within a temperature range from start to finish. This unbroken "chain" of cold is the cold chain. This page shows how the app watches temperatures and plans fridge trucks.',
    parts: [
      {
        name: 'Live trip monitor (simulated)',
        meaning:
          'Pretend sensors inside a refrigerated truck report the temperature every few minutes. Door openings and warm spells show up as events in the alert feed.',
      },
      {
        name: 'Temperature ladder',
        meaning:
          'A list of temperature classes from room temperature down to deep frozen (−70 °C for some vaccines), with examples of what belongs in each.',
      },
      {
        name: 'Compartment designer',
        meaning:
          'One truck can have walls inside it that split it into frozen, chilled and normal sections. Here you choose where those walls go.',
      },
      {
        name: 'GDP checklist',
        meaning:
          'GDP means Good Distribution Practice: the basic rules for moving medicines safely, such as calibrated thermometers and pre-cooled trucks. The checklist ticks off which ones are met.',
      },
    ],
    charts: [
      {
        name: 'Temperature line chart',
        meaning:
          'A wavy line of temperature over time with a shaded band showing the safe range. When the line leaves the band for too long, that is an "excursion" (the goods got too warm or too cold) and it is marked in red.',
      },
      {
        name: 'Mean kinetic temperature (MKT)',
        meaning:
          'A single "effective" temperature for the whole trip. Heat damages medicine faster than cold helps it, so short hot spells count extra. If the MKT stays under the limit, the trip is usually acceptable even with small bumps.',
      },
    ],
  },
  {
    id: 'green-corridor',
    route: '/green-corridor',
    title: 'Green Corridor',
    icon: Route,
    summary:
      'A green corridor is when police hold traffic lights green so an ambulance carrying a donated organ, such as a heart, can cross a city without stopping. Organs only survive a few hours outside the body, so every minute matters. This page plays out such a trip on a real city map.',
    parts: [
      {
        name: 'Map',
        meaning:
          'The green line is the cleared route from one hospital to another, the grey line is the normal route. The ambulance moves along it, and junction dots turn green as it passes. Use the full-screen button for a bigger map.',
      },
      {
        name: 'Viability countdown',
        meaning: 'A clock showing how much time the organ has left. It must arrive before this reaches zero.',
      },
      {
        name: 'ETA: normal traffic vs green corridor',
        meaning:
          'ETA means Estimated Time of Arrival. Two bars compare how long the drive takes in normal traffic (with red lights) and with the corridor (no stops). The difference is the time saved.',
      },
      {
        name: 'Checkpoint timeline, stakeholders and packaging',
        meaning:
          'Who has to be told and when (hospitals, traffic police, the transport team), each step of the handover, and the cold box needed to keep the organ at the right temperature.',
      },
    ],
  },
  {
    id: 'inventory',
    route: '/inventory',
    title: 'Inventory',
    icon: Warehouse,
    summary:
      'Inventory is the stock sitting in the warehouse. This page answers three everyday questions: what do we have, what will run out soon, and what should we send out first before it expires.',
    parts: [
      {
        name: 'Stock table',
        meaning:
          'Every product with how many are on the shelf, how many days that will last, and a badge if it needs reordering. "Safety stock" is a small extra buffer kept in case sales jump or a delivery is late. The "reorder point" is the level at which you should order more.',
      },
      {
        name: 'Smart alerts',
        meaning: 'Products that are below their reorder point or about to expire, most urgent first.',
      },
      {
        name: 'FEFO batches',
        meaning:
          'FEFO means First Expired, First Out: send out the batch with the earliest expiry date first, like using the oldest milk in your fridge first.',
      },
      {
        name: 'Warehouse twin',
        meaning:
          'A 3D copy of the warehouse racks. Each small block is a shelf slot ("bin"), coloured by what is in it, how full it is or how soon it expires. Click a bin to see its contents. It has a full-screen button too.',
      },
      {
        name: 'Load plan draft',
        meaning:
          'Pick products to send and press one button to hand them to the 3D Load Planner, which then packs them into a truck.',
      },
    ],
    charts: [
      {
        name: 'Smart forecast',
        meaning:
          'A line of past daily sales, then a dashed line guessing the next four weeks, with a shaded band for "probably somewhere in here". The guess repeats the weekly pattern, for example busier weekends. "MAPE" is the average size of the forecast\'s mistakes in percent (lower is better).',
      },
      {
        name: 'Stock projection',
        meaning:
          'How the shelf stock will shrink day by day if nothing is reordered. Where the line crosses the reorder line is when you should order.',
      },
      {
        name: 'ABC/XYZ matrix',
        meaning:
          'A 3 by 3 grid. A, B, C sorts products by how much money they bring in (A is the most). X, Y, Z sorts them by how steady their sales are (X is very steady, Z is unpredictable). AX products are easy and important; CZ products are cheap and erratic. Darker squares hold more products.',
      },
    ],
  },
  {
    id: 'learn',
    route: '/learn',
    title: 'Learn',
    icon: GraduationCap,
    summary:
      'Seven short animated lessons on the ideas behind the app: the stages of a supply chain, how bin packing works, why some trucks fill up by weight before space, the temperature ladder, how a green corridor is organised, and how small changes in orders grow into big swings along a supply chain.',
    parts: [],
    charts: [
      {
        name: 'Bullwhip simulator',
        meaning:
          'A dashed grey line shows what customers buy each week: almost flat. Coloured lines show what the shop, wholesaler, distributor and factory order. The further up the chain, the wilder the line. The bars underneath say how many times bigger each one’s swings are than the customers’.',
      },
      {
        name: 'Cube out vs weigh out',
        meaning:
          'Two progress bars: space used and weight limit used. Whichever reaches 100% first is what makes the truck "full". Light goods like crisps fill the space; heavy goods like cement hit the weight limit with the truck still mostly empty.',
      },
    ],
  },
  {
    id: 'settings',
    route: '/settings',
    title: 'Settings',
    icon: Settings,
    summary:
      'Change the numbers the app uses (truck sizes, fuel and driver costs, packing rules), switch light or dark mode, reset the demo data, and optionally add your own AI key for the command bar.',
    parts: [],
  },
];

const GLOSSARY: Part[] = [
  { name: 'Logistics', meaning: 'Moving and storing goods so they reach the right place, at the right time, in good condition.' },
  { name: 'Supply chain', meaning: 'Every step from the maker to the customer: factory, warehouse, truck, shop.' },
  { name: 'Pallet', meaning: 'A wooden or plastic platform that boxes are stacked on so a forklift can move them.' },
  { name: 'SKU', meaning: 'Stock Keeping Unit: one specific product, such as "1 L sunflower oil, 12-pack".' },
  { name: 'Reefer', meaning: 'A refrigerated truck or trailer.' },
  { name: 'Cube-out / weigh-out', meaning: 'A truck "cubes out" when it is full by space, and "weighs out" when it hits its weight limit first.' },
  { name: 'Axle', meaning: 'The bar a pair of wheels sits on. Each axle has a legal weight limit.' },
  { name: 'CO₂', meaning: 'Carbon dioxide, the main greenhouse gas in truck exhaust. Fewer trips means less CO₂.' },
  { name: '₹ (INR)', meaning: 'Indian rupees. All money in the app is in rupees and all sizes are in metres and kilograms.' },
  { name: 'Smart vs AI', meaning: '"Smart" features use maths and rules that run in your browser. "AI" is only used for the optional chat copilot when you add your own key.' },
];

/** Plain-language "read me" for the whole app, for readers with no logistics background. */
export default function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="About LoadLens 3D" description="What this app is, what each page shows and how to read the charts, in plain words." />

      <section className="rounded-xl border bg-card p-5" aria-labelledby="about-what">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <h3 id="about-what" className="flex items-center gap-2 text-lg font-semibold">
              <Info className="size-5 text-primary" aria-hidden="true" /> What is LoadLens 3D?
            </h3>
            <p className="mt-2 text-sm leading-relaxed">
              LoadLens 3D is a free, browser-based learning tool that shows how goods are packed into trucks, kept at the
              right temperature, rushed through cities in medical emergencies and tracked on warehouse shelves. It packs
              trucks in 3D for you, checks safety rules, and explains every number in simple terms.
            </p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              It runs entirely in your browser: no sign-up, no server and no internet needed after it loads. All companies,
              shipments and numbers are made up for demonstration.
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-lg border bg-muted/40 px-4 py-3">
            <span className="grid size-10 place-items-center rounded-full bg-primary/15 text-primary">
              <UserRound className="size-5" aria-hidden="true" />
            </span>
            <div>
              <div className="text-[11px] text-muted-foreground uppercase">Developed by</div>
              <a className="font-semibold hover:underline" href="https://github.com/AryanKale-git" target="_blank" rel="noreferrer">Aryan Kale</a>
            </div>
          </div>
        </div>
      </section>

      <nav aria-label="On this page" className="mt-4 flex flex-wrap gap-2 text-xs">
        {SECTIONS.map((s) => (
          <a key={s.id} href={`#${s.id}`} className="rounded-full border px-3 py-1 text-muted-foreground hover:bg-muted hover:text-foreground">
            {s.title}
          </a>
        ))}
        <a href="#glossary" className="rounded-full border px-3 py-1 text-muted-foreground hover:bg-muted hover:text-foreground">
          Glossary
        </a>
      </nav>

      <div className="mt-6 space-y-4">
        {SECTIONS.map((s) => (
          <section key={s.id} id={s.id} className="scroll-mt-20 rounded-xl border bg-card p-5" aria-labelledby={`${s.id}-title`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 id={`${s.id}-title`} className="flex items-center gap-2 font-semibold">
                <s.icon className="size-4 text-primary" aria-hidden="true" /> {s.title}
              </h3>
              <Link to={s.route} className="text-xs text-primary hover:underline">
                Open page →
              </Link>
            </div>
            <p className="mt-2 text-sm leading-relaxed">{s.summary}</p>
            {s.parts.length > 0 && <PartList heading="What you see" parts={s.parts} />}
            {s.charts && <PartList heading="How to read the charts" parts={s.charts} />}
          </section>
        ))}

        <section id="glossary" className="scroll-mt-20 rounded-xl border bg-card p-5" aria-labelledby="glossary-title">
          <h3 id="glossary-title" className="flex items-center gap-2 font-semibold">
            <BookOpen className="size-4 text-primary" aria-hidden="true" /> Glossary
          </h3>
          <dl className="mt-3 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
            {GLOSSARY.map((g) => (
              <div key={g.name}>
                <dt className="font-medium">{g.name}</dt>
                <dd className="text-muted-foreground">{g.meaning}</dd>
              </div>
            ))}
          </dl>
        </section>

        <p className="pb-6 text-xs text-muted-foreground">
          LoadLens 3D is an educational demo developed by ARYAN KALE. Every value is an illustrative, configurable sample, not
          real operational, clinical or regulatory guidance. Map data © OpenStreetMap contributors.
        </p>
      </div>
    </div>
  );
}

function PartList({ heading, parts }: { heading: string; parts: Part[] }) {
  return (
    <div className="mt-4">
      <h4 className="text-xs font-medium text-muted-foreground uppercase">{heading}</h4>
      <dl className="mt-2 space-y-2.5 text-sm">
        {parts.map((p) => (
          <div key={p.name} className="rounded-lg bg-muted/40 px-3 py-2">
            <dt className="font-medium">{p.name}</dt>
            <dd className="mt-0.5 leading-relaxed text-muted-foreground">{p.meaning}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
