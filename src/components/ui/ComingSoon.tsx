import { Hammer } from 'lucide-react';
import { EmptyState } from './EmptyState';

export function ComingSoon({ phase, what }: { phase: number; what: string }) {
  return <EmptyState icon={Hammer} title={`Arrives in Phase ${phase}`} description={what} />;
}
