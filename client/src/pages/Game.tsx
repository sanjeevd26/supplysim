import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import AppSidebar from "@/components/AppSidebar";
import ThemeToggle from "@/components/ThemeToggle";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import KPICard from "@/components/KPICard";
import RoundIndicator from "@/components/RoundIndicator";
import ForecastForm from "@/components/ForecastForm";
import PricingForm from "@/components/PricingForm";
import DistributionForm from "@/components/DistributionForm";
import LeaderboardTable from "@/components/LeaderboardTable";
import { DollarSign, Package, Percent, TrendingUp } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useWebSocket } from "@/lib/useWebSocket";
import { useToast } from "@/hooks/use-toast";
import type { Game, Team } from "@shared/schema";

export default function Game() {
  const [location] = useLocation();
  const params = new URLSearchParams(location.split('?')[1]);
  const gameId = params.get('gameId');
  const [myTeamId, setMyTeamId] = useState<string | null>(null);
  const { toast } = useToast();
  const ws = useWebSocket();

  const { data: game, isLoading: gameLoading } = useQuery<Game>({
    queryKey: ['/api/games', gameId],
    queryFn: async () => {
      const res = await apiRequest('GET', `/api/games/${gameId}`);
      return await res.json();
    },
    enabled: !!gameId,
  });

  const { data: teams = [] } = useQuery<Team[]>({
    queryKey: ['/api/games', gameId, 'teams'],
    queryFn: async () => {
      const res = await apiRequest('GET', `/api/games/${gameId}/teams`);
      return await res.json();
    },
    enabled: !!gameId,
    refetchInterval: 5000,
  });

  const myTeam = teams.find(t => t.id === myTeamId);

  const createTeamMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', `/api/games/${gameId}/teams`, {
        teamName: `Player ${Date.now()}`,
        isAI: false,
      });
      return await res.json() as Team;
    },
    onSuccess: (team) => {
      setMyTeamId(team.id);
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'teams'] });
    },
  });

  const startGameMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', `/api/games/${gameId}/start`);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId] });
      toast({ title: 'Game started!' });
    },
  });

  useEffect(() => {
    if (gameId && ws.isConnected) {
      ws.joinGame(gameId, 'player-id');
    }
  }, [gameId, ws.isConnected, ws]);

  useEffect(() => {
    const unsubscribe = ws.subscribe((message) => {
      if (message.type === 'game_updated') {
        queryClient.invalidateQueries({ queryKey: ['/api/games', gameId] });
      } else if (message.type === 'team_updated') {
        queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'teams'] });
      } else if (message.type === 'round_completed') {
        queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'teams'] });
        toast({ title: `Round ${message.round} completed!` });
      }
    });
    return unsubscribe;
  }, [ws, gameId, toast]);

  useEffect(() => {
    if (gameId && !myTeamId && teams.length > 0) {
      const humanTeam = teams.find(t => !t.isAI);
      if (!humanTeam) {
        createTeamMutation.mutate();
      } else {
        setMyTeamId(humanTeam.id);
      }
    }
  }, [gameId, myTeamId, teams, createTeamMutation]);

  if (!gameId) {
    return <div className="p-8">Game ID not found</div>;
  }

  if (gameLoading || !game || !myTeamId) {
    return <div className="p-8">Loading...</div>;
  }

  const leaderboard = teams
    .map((team, index) => ({
      rank: index + 1,
      teamName: team.teamName,
      score: team.score || 0,
      revenue: team.revenue / 1000000 || 0,
      serviceLevel: team.serviceLevel || 0,
      change: 0,
    }))
    .sort((a, b) => b.score - a.score)
    .map((entry, index) => ({ ...entry, rank: index + 1 }));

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
              <h1 className="text-xl font-bold">{game.name}</h1>
            </div>
            <div className="flex items-center gap-4">
              {game.status === 'waiting' && (
                <Button onClick={() => startGameMutation.mutate()} data-testid="button-start-game">
                  Start Game
                </Button>
              )}
              <ThemeToggle />
            </div>
          </header>

          <main className="flex-1 overflow-auto p-6 space-y-6">
            <RoundIndicator currentRound={game.currentRound} totalRounds={game.totalRounds} />

            {myTeam && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <KPICard 
                  icon={DollarSign} 
                  label="Revenue" 
                  value={((myTeam.revenue || 0) / 1000000).toFixed(1)} 
                  format="currency" 
                />
                <KPICard 
                  icon={Percent} 
                  label="Service Level" 
                  value={(myTeam.serviceLevel || 0).toFixed(1)} 
                  format="percentage" 
                />
                <KPICard 
                  icon={Package} 
                  label="Inventory Cost" 
                  value={((myTeam.inventoryCost || 0) / 1000000).toFixed(1)} 
                  format="currency" 
                />
                <KPICard 
                  icon={TrendingUp} 
                  label="Gross Margin" 
                  value={(myTeam.grossMargin || 0).toFixed(1)} 
                  format="percentage" 
                />
              </div>
            )}

            {game.status === 'in-progress' && myTeamId && (
              <Tabs defaultValue="forecast" className="space-y-6">
                <TabsList>
                  <TabsTrigger value="forecast" data-testid="tab-forecast">Forecast</TabsTrigger>
                  <TabsTrigger value="pricing" data-testid="tab-pricing">Pricing</TabsTrigger>
                  <TabsTrigger value="distribution" data-testid="tab-distribution">Distribution</TabsTrigger>
                  <TabsTrigger value="leaderboard" data-testid="tab-leaderboard">Leaderboard</TabsTrigger>
                </TabsList>

                <TabsContent value="forecast">
                  <ForecastForm gameId={gameId} teamId={myTeamId} round={game.currentRound} />
                </TabsContent>

                <TabsContent value="pricing">
                  <PricingForm gameId={gameId} teamId={myTeamId} round={game.currentRound} />
                </TabsContent>

                <TabsContent value="distribution">
                  <DistributionForm gameId={gameId} teamId={myTeamId} round={game.currentRound} />
                </TabsContent>

                <TabsContent value="leaderboard">
                  <div className="bg-card rounded-lg border p-6">
                    <h2 className="text-2xl font-bold mb-6">Leaderboard</h2>
                    <LeaderboardTable entries={leaderboard} />
                  </div>
                </TabsContent>
              </Tabs>
            )}
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
