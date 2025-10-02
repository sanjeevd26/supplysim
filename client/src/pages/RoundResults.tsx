import { useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, BarChart3, Building2 } from "lucide-react";
import { MarketView } from "@/components/MarketView";
import { CompanyView } from "@/components/CompanyView";
import type { Game, Team, User } from "@shared/schema";

export default function RoundResults() {
  const params = useParams();
  const gameId = params.gameId;
  const round = params.round ? parseInt(params.round) : 1;

  const { data: user } = useQuery<User>({
    queryKey: ['/api/user'],
  });

  const { data: game } = useQuery<Game>({
    queryKey: [`/api/games/${gameId}`],
    enabled: !!gameId,
  });

  const { data: teams } = useQuery<Team[]>({
    queryKey: [`/api/games/${gameId}/teams`],
    enabled: !!gameId,
  });

  const { data: participants = [] } = useQuery<any[]>({
    queryKey: [`/api/games/${gameId}/participants`],
    queryFn: async () => {
      const res = await fetch(`/api/games/${gameId}/participants`, {
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to fetch participants');
      return res.json();
    },
    enabled: !!gameId,
  });

  const { data: analytics, isLoading } = useQuery({
    queryKey: [`/api/games/${gameId}/analytics`, round],
    queryFn: async () => {
      const res = await fetch(`/api/games/${gameId}/analytics?round=${round}`);
      if (!res.ok) throw new Error('Failed to fetch analytics');
      return res.json();
    },
    enabled: !!gameId && round > 0,
  });

  const myParticipant = participants.find(p => p.userId === user?.id);
  const myTeamId = myParticipant?.teamId;
  const myTeam = teams?.find(t => t.id === myTeamId);
  const myTeamResult = analytics?.teamResults?.find((r: any) => r.teamId === myTeamId);

  if (!gameId) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-muted-foreground">Game ID not found</p>
      </div>
    );
  }

  if (isLoading || !analytics) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-muted-foreground">Loading analytics...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button 
              variant="ghost" 
              size="icon"
              onClick={() => window.location.href = `/game/${gameId}`}
              data-testid="button-back-game"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <h1 className="font-bold text-lg">{game?.name} - Round {round} Results</h1>
              <p className="text-xs text-muted-foreground">
                Analytics Dashboard
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 max-w-7xl">
        <Tabs defaultValue="market" className="w-full">
          <TabsList className="grid w-full max-w-md grid-cols-2">
            <TabsTrigger value="market" className="flex items-center gap-2" data-testid="tab-market-view">
              <BarChart3 className="h-4 w-4" />
              Market View
            </TabsTrigger>
            <TabsTrigger value="company" className="flex items-center gap-2" data-testid="tab-company-view">
              <Building2 className="h-4 w-4" />
              My Company
            </TabsTrigger>
          </TabsList>

          <TabsContent value="market" className="mt-6">
            <MarketView 
              round={analytics.round}
              marketData={analytics.marketData}
              teamResults={analytics.teamResults}
            />
          </TabsContent>

          <TabsContent value="company" className="mt-6">
            {myTeamResult ? (
              <CompanyView 
                round={analytics.round}
                teamResult={myTeamResult}
                marketData={analytics.marketData}
              />
            ) : (
              <div className="text-center py-12">
                <p className="text-muted-foreground">No team data available</p>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
