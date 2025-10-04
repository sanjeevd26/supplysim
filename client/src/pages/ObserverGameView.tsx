import { useEffect, useState } from "react";
import { useLocation, useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, Eye } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useWebSocket } from "@/lib/useWebSocket";
import type { Game, Team, User } from "@shared/schema";

export default function ObserverGameView() {
  const [, navigate] = useLocation();
  const params = useParams();
  const gameId = params.gameId;
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const ws = useWebSocket();

  const { data: game, isLoading: gameLoading } = useQuery<Game>({
    queryKey: ['/api/games', gameId],
    queryFn: async () => {
      const res = await apiRequest('GET', `/api/games/${gameId}`);
      return await res.json();
    },
    enabled: !!gameId,
  });

  const { data: user } = useQuery<User>({
    queryKey: ['/api/user'],
  });

  const { data: teams = [] } = useQuery<Team[]>({
    queryKey: ['/api/games', gameId, 'teams'],
    queryFn: async () => {
      const res = await apiRequest('GET', `/api/games/${gameId}/teams`);
      return await res.json();
    },
    enabled: !!gameId,
  });

  useEffect(() => {
    if (!gameId) return;

    ws.joinGameAsObserver(gameId);

    const unsubscribe = ws.subscribe((message) => {
      if (message.type === 'observer_joined') {
        console.log('Joined as observer');
      }
    });

    return () => {
      ws.leaveObserver(gameId);
      unsubscribe();
    };
  }, [gameId, ws]);

  useEffect(() => {
    if (teams.length > 0 && !selectedTeamId) {
      setSelectedTeamId(teams[0].id);
    }
  }, [teams, selectedTeamId]);

  if (gameLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="text-lg text-muted-foreground">Loading game...</div>
        </div>
      </div>
    );
  }

  if (!game) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="text-lg text-muted-foreground">Game not found</div>
          <Button onClick={() => navigate('/lobby')} className="mt-4">
            Back to Lobby
          </Button>
        </div>
      </div>
    );
  }

  if (user?.role !== 'admin') {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="text-lg text-destructive">Access Denied</div>
          <div className="text-sm text-muted-foreground mt-2">Observer mode is only available for admins</div>
          <Button onClick={() => navigate('/lobby')} className="mt-4">
            Back to Lobby
          </Button>
        </div>
      </div>
    );
  }

  const selectedTeam = teams.find(t => t.id === selectedTeamId);

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate('/lobby')}
              data-testid="button-back-to-lobby"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <div className="flex items-center gap-2">
                <Eye className="h-5 w-5 text-muted-foreground" />
                <h1 className="text-3xl font-bold">{game.name}</h1>
                <Badge variant="outline" className="ml-2">Observer Mode</Badge>
              </div>
              <p className="text-muted-foreground">
                Round {game.currentRound} of {game.totalRounds} • Read-only view of all teams
              </p>
            </div>
          </div>
          <Badge
            variant={game.status === 'active' ? 'default' : game.status === 'completed' ? 'secondary' : 'outline'}
            data-testid={`badge-game-status-${game.status}`}
          >
            {game.status}
          </Badge>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Team Selection</CardTitle>
            <CardDescription>Select a team to view their data</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {teams.map((team) => (
                <Button
                  key={team.id}
                  variant={selectedTeamId === team.id ? 'default' : 'outline'}
                  onClick={() => setSelectedTeamId(team.id)}
                  data-testid={`button-select-team-${team.id}`}
                >
                  {team.name}
                  {team.isAI && <Badge variant="secondary" className="ml-2">AI</Badge>}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>

        {selectedTeam && (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-2xl">{selectedTeam.teamName}</CardTitle>
                  <CardDescription>
                    {selectedTeam.isAI ? 'AI-controlled team' : 'Human-controlled team'}
                  </CardDescription>
                </div>
                {selectedTeam.isAI && (
                  <div className="text-right">
                    <div className="text-sm text-muted-foreground">AI Configuration</div>
                    <div className="flex gap-2 mt-1">
                      <Badge variant="outline">{selectedTeam.aiPersonality || 'balanced'}</Badge>
                      <Badge variant="outline">{selectedTeam.aiDifficulty || 'medium'}</Badge>
                    </div>
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="kpis" className="w-full">
                <TabsList className="grid w-full grid-cols-4">
                  <TabsTrigger value="kpis">KPIs</TabsTrigger>
                  <TabsTrigger value="decisions">Decisions</TabsTrigger>
                  <TabsTrigger value="history">History</TabsTrigger>
                  <TabsTrigger value="info">Team Info</TabsTrigger>
                </TabsList>

                <TabsContent value="kpis" className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <Card>
                      <CardHeader className="pb-2">
                        <CardDescription>Revenue</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold">${selectedTeam.revenue?.toLocaleString() || '0'}</div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader className="pb-2">
                        <CardDescription>Service Level</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold">{((selectedTeam.serviceLevel || 0) * 100).toFixed(1)}%</div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader className="pb-2">
                        <CardDescription>Inventory Cost</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold">${selectedTeam.inventoryCost?.toLocaleString() || '0'}</div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader className="pb-2">
                        <CardDescription>Gross Margin</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold text-primary">{selectedTeam.grossMargin?.toFixed(1) || '0'}%</div>
                      </CardContent>
                    </Card>
                  </div>
                </TabsContent>

                <TabsContent value="decisions" className="space-y-4">
                  <div className="text-sm text-muted-foreground">
                    Decision history and details will be shown here
                  </div>
                </TabsContent>

                <TabsContent value="history" className="space-y-4">
                  <div className="text-sm text-muted-foreground">
                    Round-by-round performance history will be shown here
                  </div>
                </TabsContent>

                <TabsContent value="info" className="space-y-4">
                  <div className="space-y-2">
                    <div>
                      <span className="text-sm font-medium">Team ID:</span>
                      <span className="text-sm text-muted-foreground ml-2">{selectedTeam.id}</span>
                    </div>
                    <div>
                      <span className="text-sm font-medium">Game ID:</span>
                      <span className="text-sm text-muted-foreground ml-2">{selectedTeam.gameId}</span>
                    </div>
                    <div>
                      <span className="text-sm font-medium">Type:</span>
                      <span className="text-sm text-muted-foreground ml-2">
                        {selectedTeam.isAI ? 'AI Team' : 'Human Team'}
                      </span>
                    </div>
                  </div>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>All Teams Leaderboard</CardTitle>
            <CardDescription>Current standings based on composite score</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {[...teams]
                .sort((a, b) => (b.cumulativeScore || 0) - (a.cumulativeScore || 0))
                .map((team, index) => (
                  <div
                    key={team.id}
                    className="flex items-center justify-between p-3 rounded-lg border hover-elevate cursor-pointer"
                    onClick={() => setSelectedTeamId(team.id)}
                    data-testid={`leaderboard-team-${team.id}`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="text-2xl font-bold text-muted-foreground w-8">#{index + 1}</div>
                      <div>
                        <div className="font-semibold">{team.teamName}</div>
                        <div className="text-sm text-muted-foreground">
                          {team.isAI && 'AI • '}
                          Cumulative Score: {team.cumulativeScore?.toFixed(2) || '0.00'}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm text-muted-foreground">Revenue</div>
                      <div className="text-lg font-bold">${team.revenue?.toLocaleString() || '0'}</div>
                    </div>
                  </div>
                ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
