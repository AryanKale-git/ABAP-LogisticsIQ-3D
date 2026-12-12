import { TempLadder } from '@/components/coldchain/TempLadder';
import { BinPackingExplainer } from '@/components/infographics/BinPackingExplainer';
import { BullwhipSimulator } from '@/components/infographics/BullwhipSimulator';
import { CubeVsWeigh } from '@/components/infographics/CubeVsWeigh';
import { GreenCorridorExplainer } from '@/components/infographics/GreenCorridorExplainer';
import { SapMappingCard } from '@/components/infographics/SapMappingCard';
import { ScrollSection } from '@/components/infographics/ScrollSection';
import { SupplyChainFlow } from '@/components/infographics/SupplyChainFlow';
import { PageHeader } from '@/components/ui/PageHeader';

const CHAPTERS = [
  { id: 'flow', title: 'Supply chain flow' },
  { id: 'packing', title: 'How 3D bin packing works' },
  { id: 'cube', title: 'Cube out vs weigh out' },
  { id: 'ladder', title: 'Temperature ladder' },
  { id: 'corridor', title: 'Green corridor explained' },
  { id: 'bullwhip', title: 'Bullwhip effect' },
  { id: 'sap', title: 'Mapping to SAP' },
];

export default function LearnPage() {
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Learn"
        description="Seven short, animated lessons on the ideas behind LoadLens 3D. Scroll down; each one plays as it comes into view."
      />
      <nav aria-label="Lessons" className="mb-6 flex flex-wrap gap-2 text-xs">
        {CHAPTERS.map((c, i) => (
          <a key={c.id} href={`#${c.id}`} className="rounded-full border px-3 py-1 text-muted-foreground hover:bg-muted hover:text-foreground">
            {i + 1}. {c.title}
          </a>
        ))}
      </nav>

      <div className="space-y-6">
        <ScrollSection
          n={1}
          id="flow"
          title="Supply chain flow"
          lead="Every product you buy travels through the same five stages. Buying from suppliers (Source) has its own five-step paperwork trail, called procure-to-pay."
        >
          <SupplyChainFlow />
        </ScrollSection>

        <ScrollSection
          n={2}
          id="packing"
          title="How 3D bin packing works"
          lead="Packing boxes into a truck is a famous hard puzzle. The planner uses “extreme points”: the free corners where the next box could go. Each box takes the lowest, front-most corner it fits, and creates new corners. Shown here from the side, in 2D."
        >
          <BinPackingExplainer />
        </ScrollSection>

        <ScrollSection
          n={3}
          id="cube"
          title="Cube out vs weigh out"
          lead="A truck can be full in two ways: out of space (“cube-out”) or out of weight allowance (“weigh-out”). Which comes first depends on how dense the goods are. Move the slider."
        >
          <CubeVsWeigh />
        </ScrollSection>

        <ScrollSection
          n={4}
          id="ladder"
          title="Cold chain temperature ladder"
          lead="Different goods need different temperatures, from a cool room for some medicines to −196 °C liquid nitrogen for cells. Pick a rung to see its range on the thermometer."
        >
          <div className="max-w-3xl">
            <TempLadder />
          </div>
        </ScrollSection>

        <ScrollSection
          n={5}
          id="corridor"
          title="Green corridor explained"
          lead="Donated organs survive only a few hours. A green corridor clears a route through the city so the ambulance never waits at a red light. It takes several organisations working together."
        >
          <GreenCorridorExplainer />
        </ScrollSection>

        <ScrollSection
          n={6}
          id="bullwhip"
          title="Bullwhip effect simulator"
          lead="A shop, its wholesaler, a distributor and the factory each order from the one above. Customers buy almost the same amount every week, yet orders swing wildly further up the chain. Try the sliders to see why."
        >
          <BullwhipSimulator />
        </ScrollSection>

        <ScrollSection
          n={7}
          id="sap"
          title="Mapping to SAP"
          lead="Large companies keep this data in an ERP system. For readers who know SAP, here is where each piece of LoadLens would come from."
        >
          <SapMappingCard />
        </ScrollSection>
      </div>
    </div>
  );
}
