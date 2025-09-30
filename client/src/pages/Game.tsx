import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import AppSidebar from "@/components/AppSidebar";
import ThemeToggle from "@/components/ThemeToggle";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import KPICard from "@/components/KPICard";
import RoundIndicator from "@/components/RoundIndicator";
import ForecastForm from "@/components/ForecastForm";
import PricingForm from "@/components/PricingForm";
import DistributionForm from "@/components/DistributionForm";
import LeaderboardTable from "@/components/LeaderboardTable";
import { DollarSign, Package, Percent, TrendingUp } from "lucide-react";

export default function Game() {
  //todo: remove mock functionality
  const mockLeaderboard = [
    { rank: 1, teamName: 'Supply Chain Wizards', score: 9850, revenue: 8.9, serviceLevel: 96.5, change: 2 },
    { rank: 2, teamName: 'Logistics Masters', score: 9720, revenue: 8.5, serviceLevel: 95.2, change: -1 },
    { rank: 3, teamName: 'Distribution Kings', score: 9580, revenue: 8.2, serviceLevel: 94.8, change: 1 },
    { rank: 4, teamName: 'Inventory Pros', score: 9340, revenue: 7.9, serviceLevel: 93.5, change: 0 },
    { rank: 5, teamName: 'Market Leaders', score: 9120, revenue: 7.6, serviceLevel: 92.8, change: -2 },
  ];

  const style = {
    "--sidebar-width": "20rem",
    "--sidebar-width-icon": "4rem",
  };

  return (
    <SidebarProvider style={style as React.CSSProperties}>
      <div className="flex h-screen w-full">
        <AppSidebar />
        <div className="flex flex-col flex-1">
          <header className="flex items-center justify-between p-4 border-b">
            <div className="flex items-center gap-4">
              <SidebarTrigger data-testid="button-sidebar-toggle" />
              <h1 className="text-xl font-bold">Supply Chain Masters</h1>
            </div>
            <ThemeToggle />
          </header>

          <main className="flex-1 overflow-auto p-6 space-y-6">
            <RoundIndicator currentRound={3} totalRounds={12} timeRemaining="5:30" />

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <KPICard icon={DollarSign} label="Revenue" value="8.8" format="currency" trend={12} />
              <KPICard icon={Percent} label="Service Level" value="94.5" format="percentage" trend={-0.5} />
              <KPICard icon={Package} label="Inventory Cost" value="2.4" format="currency" trend={-8} />
              <KPICard icon={TrendingUp} label="Gross Margin" value="30" format="percentage" trend={3} />
            </div>

            <Tabs defaultValue="forecast" className="space-y-6">
              <TabsList>
                <TabsTrigger value="forecast" data-testid="tab-forecast">Forecast</TabsTrigger>
                <TabsTrigger value="pricing" data-testid="tab-pricing">Pricing</TabsTrigger>
                <TabsTrigger value="distribution" data-testid="tab-distribution">Distribution</TabsTrigger>
                <TabsTrigger value="leaderboard" data-testid="tab-leaderboard">Leaderboard</TabsTrigger>
              </TabsList>

              <TabsContent value="forecast">
                <ForecastForm />
              </TabsContent>

              <TabsContent value="pricing">
                <PricingForm />
              </TabsContent>

              <TabsContent value="distribution">
                <DistributionForm />
              </TabsContent>

              <TabsContent value="leaderboard">
                <div className="bg-card rounded-lg border p-6">
                  <h2 className="text-2xl font-bold mb-6">Leaderboard</h2>
                  <LeaderboardTable entries={mockLeaderboard} />
                </div>
              </TabsContent>
            </Tabs>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
