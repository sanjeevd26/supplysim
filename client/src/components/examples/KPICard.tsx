import KPICard from '../KPICard';
import { DollarSign, TrendingUp, Package, Percent } from 'lucide-react';

export default function KPICardExample() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 p-8">
      <KPICard icon={DollarSign} label="Revenue" value="8.8" format="currency" trend={12} />
      <KPICard icon={Percent} label="Service Level" value="94.5" format="percentage" trend={-0.5} />
      <KPICard icon={Package} label="Inventory Cost" value="2.4" format="currency" trend={-8} />
      <KPICard icon={TrendingUp} label="Gross Margin" value="30" format="percentage" trend={3} />
    </div>
  );
}
