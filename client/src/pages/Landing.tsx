import { useLocation } from "wouter";
import LandingHero from "@/components/LandingHero";
import FeatureCard from "@/components/FeatureCard";
import { Users, Brain, TrendingUp, Target, Award, Zap, UserCog, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import ThemeToggle from "@/components/ThemeToggle";
import { useAuth } from "@/hooks/use-auth";

export default function Landing() {
  const [, setLocation] = useLocation();
  const { user, isAdmin, logoutMutation } = useAuth();

  const handleLogout = async () => {
    await logoutMutation.mutateAsync();
    setLocation("/login");
  };

  return (
    <div className="min-h-screen">
      <header className="absolute top-0 left-0 right-0 z-20 border-b border-white/10 bg-background/80 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="text-2xl font-bold text-primary">SupplySim AI</div>
          <div className="flex items-center gap-2">
            {user && (
              <span className="text-sm text-muted-foreground mr-2">{user.username}</span>
            )}
            <ThemeToggle />
            {isAdmin && (
              <Button 
                variant="outline"
                onClick={() => setLocation('/users')} 
                data-testid="button-nav-users"
              >
                <UserCog className="mr-2 h-4 w-4" />
                Users
              </Button>
            )}
            <Button 
              onClick={() => setLocation('/lobby')} 
              data-testid="button-nav-lobby"
            >
              Enter Lobby
            </Button>
            <Button 
              variant="ghost"
              onClick={handleLogout} 
              data-testid="button-logout"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      <LandingHero />

      <section className="py-20 px-4">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-3xl font-bold text-center mb-12">Key Features</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <FeatureCard
              icon={Users}
              title="Real-time Multiplayer"
              description="Compete against up to 8 teams simultaneously with live game state synchronization."
            />
            <FeatureCard
              icon={Brain}
              title="Strategic Decision Making"
              description="Master forecasting, pricing, distribution, and production planning to optimize performance."
            />
            <FeatureCard
              icon={TrendingUp}
              title="Performance Analytics"
              description="Track your KPIs including revenue, service level, costs, and profit margins in real-time."
            />
            <FeatureCard
              icon={Target}
              title="AI Opponents"
              description="Challenge intelligent AI competitors with dynamic decision-making algorithms."
            />
            <FeatureCard
              icon={Award}
              title="Competitive Scoring"
              description="Climb the leaderboard with comprehensive scoring across supply chain metrics."
            />
            <FeatureCard
              icon={Zap}
              title="Turn-Based Rounds"
              description="12 rounds of strategic gameplay, each representing one month of supply chain operations."
            />
          </div>
        </div>
      </section>

      <section className="py-20 px-4 bg-muted/30">
        <div className="max-w-5xl mx-auto text-center">
          <h2 className="text-3xl font-bold mb-6">How It Works</h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mt-12">
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xl font-bold mx-auto">1</div>
              <h3 className="font-semibold">Join Game</h3>
              <p className="text-sm text-muted-foreground">Create or join a game lobby with other teams</p>
            </div>
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xl font-bold mx-auto">2</div>
              <h3 className="font-semibold">Make Decisions</h3>
              <p className="text-sm text-muted-foreground">Submit forecasts, pricing, and distribution plans</p>
            </div>
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xl font-bold mx-auto">3</div>
              <h3 className="font-semibold">Compete</h3>
              <p className="text-sm text-muted-foreground">See results and adjust strategy each round</p>
            </div>
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xl font-bold mx-auto">4</div>
              <h3 className="font-semibold">Win</h3>
              <p className="text-sm text-muted-foreground">Top the leaderboard with optimal supply chain management</p>
            </div>
          </div>
        </div>
      </section>

      <section className="py-20 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl font-bold mb-6">Ready to Start?</h2>
          <p className="text-xl text-muted-foreground mb-8">
            Join the competition and prove your supply chain management skills
          </p>
          <Button 
            size="lg" 
            onClick={() => setLocation('/lobby')}
            data-testid="button-cta-start"
          >
            Get Started Now
          </Button>
        </div>
      </section>
    </div>
  );
}
