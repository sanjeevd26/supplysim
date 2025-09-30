import FeatureCard from '../FeatureCard';
import { Users } from 'lucide-react';

export default function FeatureCardExample() {
  return (
    <div className="p-8">
      <FeatureCard 
        icon={Users}
        title="Real-time Multiplayer"
        description="Compete against up to 8 teams simultaneously with live game state synchronization."
      />
    </div>
  );
}
