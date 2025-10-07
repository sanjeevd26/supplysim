import { useEffect, useState } from "react";
import { useLocation, useParams } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock, FileText, ClipboardList, LayoutDashboard, LogOut, Pause, Play, ClipboardCheck, Lock, Unlock, ArrowLeft } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useWebSocket } from "@/lib/useWebSocket";
import { useToast } from "@/hooks/use-toast";
import type { Game, Team, User } from "@shared/schema";
import { DashboardTab } from "@/components/game-tabs/DashboardTab";
import { CountdownTimer } from "@/components/CountdownTimer";
import RoundPublicationManager from "@/components/RoundPublicationManager";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AnalyticsTab } from "@/components/game-tabs/AnalyticsTab";
import { ComparisonTab } from "@/components/game-tabs/ComparisonTab";
import { RoundResultsTab } from "@/components/game-tabs/RoundResultsTab";

export default function Game() {
  const [, navigate] = useLocation();
  const params = useParams();
  const gameId = params.gameId;
  const { toast } = useToast();
  const ws = useWebSocket();
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);

  const { data: game, isLoading: gameLoading } = useQuery<Game>({
    queryKey: ['/api/games', gameId],
    enabled: !!gameId,
  });

  const { data: user } = useQuery<User>({
    queryKey: ['/api/user'],
  });

  const { data: teams = [] } = useQuery<Team[]>({
    queryKey: ['/api/games', gameId, 'teams'],
    enabled: !!gameId,
  });

  const { data: participants = [] } = useQuery<any[]>({
    queryKey: ['/api/games', gameId, 'participants'],
    enabled: !!gameId,
  });

  const { data: round1Results = [], isError: round1Error } = useQuery<any[]>({
    queryKey: ['/api/games', gameId, 'results', 1],
    queryFn: async () => {
      if (!gameId) return [];
      
      const res = await fetch(`/api/games/${gameId}/results?round=1`, {
        credentials: 'include',
      });
      
      if (!res.ok) {
        if (res.status === 403) {
          // Results not published yet - return empty array
          console.log('Round 1 results not published yet');
          return [];
        }
        if (res.status === 400) {
          // Missing round parameter or other bad request
          console.error('Bad request for results:', await res.text());
          return [];
        }
        throw new Error('Failed to fetch results');
      }
      return res.json();
    },
    enabled: !!gameId,
    retry: false,
  });

  const isAdmin = user?.role === 'admin';
  const myParticipant = participants.find(p => p.userId === user?.id);
  const myTeam = isAdmin 
    ? teams.find(t => t.id === selectedTeamId) || teams[0]
    : teams.find(t => t.id === myParticipant?.teamId);

  // Auto-select first team for admins
  useEffect(() => {
    if (isAdmin && teams.length > 0 && !selectedTeamId) {
      setSelectedTeamId(teams[0].id);
    }
  }, [isAdmin, teams, selectedTeamId]);
  
  const hasRound1Results = round1Results && round1Results.length > 0;

  // WebSocket connection for game updates
  useEffect(() => {
    if (!gameId || !ws) return;

    // Admins join as observers, players join with their participant ID
    if (isAdmin) {
      ws.joinGameAsObserver(gameId);
    } else if (myParticipant) {
      ws.joinGame(gameId, myParticipant.id);
    }

    const unsubscribe = ws.subscribe((message) => {
      if (message.type === 'game_updated' && message.gameId === gameId) {
        queryClient.invalidateQueries({ queryKey: ['/api/games', gameId] });
      }
      if (message.type === 'observer_joined' || message.type === 'joined') {
        console.log('Successfully joined game');
      }
    });

    return () => {
      if (isAdmin) {
        ws.leaveObserver(gameId);
      } else if (myParticipant) {
        ws.leaveGame(gameId, myParticipant.id);
      }
      unsubscribe();
    };
  }, [gameId, ws, isAdmin, myParticipant]);

  const handleLogout = async () => {
    await apiRequest('POST', '/api/logout');
    window.location.href = '/login';
  };

  const pauseTimerMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', `/api/games/${gameId}/pause-timer`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId] });
      toast({ title: "Timer paused" });
    },
  });

  const resumeTimerMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', `/api/games/${gameId}/resume-timer`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId] });
      toast({ title: "Timer resumed" });
    },
  });

  const lockRoundMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', `/api/games/${gameId}/lock-round`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId] });
      toast({ 
        title: "Round Locked",
        description: "Players can no longer submit decisions. You can now review submissions and process results."
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to lock round",
        variant: "destructive",
      });
    },
  });

  const startRoundMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', `/api/games/${gameId}/start-round`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId] });
      toast({ 
        title: "Round Started",
        description: "The decision phase has begun. Players can now submit their decisions."
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to start round",
        variant: "destructive",
      });
    },
  });

  if (!gameId) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-muted-foreground">Game ID not found</p>
      </div>
    );
  }

  if (gameLoading || !game) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    );
  }

  // Briefing Phase - Show briefing and "Start Round" button for admin
  if (game.roundStatus === 'briefing') {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle>Round {game.currentRound} - Briefing Phase</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-muted-foreground">
              {isAdmin 
                ? "Players can review the game briefing. When ready, start the round to begin the decision phase."
                : "Review the game briefing before the round starts. Your admin will begin the decision phase shortly."}
            </p>
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                onClick={() => navigate(`/game/${gameId}/briefing`)}
                data-testid="button-view-briefing"
              >
                <FileText className="h-4 w-4 mr-2" />
                View Briefing
              </Button>
              {isAdmin && (
                <Button
                  size="lg"
                  onClick={() => startRoundMutation.mutate()}
                  disabled={startRoundMutation.isPending}
                  data-testid="button-start-round"
                >
                  <Play className="h-4 w-4 mr-2" />
                  {startRoundMutation.isPending ? 'Starting...' : 'Start Round'}
                </Button>
              )}
              <Button
                variant="outline"
                onClick={() => navigate(`/lobby`)}
                data-testid="button-back-lobby-briefing"
              >
                Back to Lobby
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (game.roundStatus === 'locked') {
    if (!isAdmin) {
      return (
        <div className="min-h-screen bg-background flex items-center justify-center">
          <Card className="max-w-md">
            <CardHeader>
              <CardTitle>Round Locked</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">
                The round has ended and decisions are being processed. 
                Please wait for the admin to publish results before accessing the game again.
              </p>
            </CardContent>
          </Card>
        </div>
      );
    } else {
      // Admin view during locked phase
      return (
        <div className="min-h-screen bg-background flex items-center justify-center">
          <Card className="max-w-2xl">
            <CardHeader>
              <CardTitle>Round {game.currentRound} - Locked for Processing</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-muted-foreground">
                The round has been locked. Review team submissions and process results when ready.
              </p>
              <div className="flex items-center gap-3">
                <Button
                  size="lg"
                  onClick={() => navigate(`/game/${gameId}/submissions`)}
                  data-testid="button-review-submissions"
                >
                  <ClipboardCheck className="h-4 w-4 mr-2" />
                  Review Submissions & Process Results
                </Button>
                <Button
                  variant="outline"
                  onClick={() => navigate(`/lobby`)}
                  data-testid="button-back-lobby"
                >
                  Back to Lobby
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      );
    }
  }

  // Show admin review state - admin reviews results before publishing
  if (game.roundStatus === 'admin_review') {
    if (isAdmin) {
      // Mutation to publish results
      const publishResultsMutation = useMutation({
        mutationFn: async () => {
          const res = await apiRequest("POST", `/api/games/${gameId}/publish-results`, {});
          return res.json();
        },
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ["/api/games", gameId] });
          queryClient.invalidateQueries({ queryKey: ["/api/games", gameId, "results"] });
          queryClient.invalidateQueries({ queryKey: ["/api/games", gameId, "publication-status"] });
          toast({
            title: "Results Published",
            description: `Round ${game.currentRound} results are now visible to all players.`,
          });
        },
        onError: (error: Error) => {
          toast({
            title: "Error",
            description: error.message || "Failed to publish results",
            variant: "destructive",
          });
        },
      });

      return (
        <div className="min-h-screen bg-background flex items-center justify-center">
          <Card className="max-w-2xl">
            <CardHeader>
              <CardTitle>Round {game.currentRound} - Admin Review</CardTitle>
              <Badge variant="secondary" className="w-fit">Results Ready for Review</Badge>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-muted-foreground">
                Round {game.currentRound} results have been processed and are ready for your review. 
                Review the results carefully before publishing them to players.
              </p>
              <div className="p-4 border rounded-lg bg-muted/50">
                <h3 className="font-medium mb-2">Review Process:</h3>
                <ol className="space-y-1 text-sm text-muted-foreground">
                  <li>1. Review detailed results for accuracy</li>
                  <li>2. Check team rankings and scores</li>
                  <li>3. Verify all metrics are calculated correctly</li>
                  <li>4. Publish results when satisfied</li>
                </ol>
              </div>
              
              {/* Show results preview */}
              <DashboardTab 
                game={game}
                myTeam={myTeam} // Show first team's data for admin
              />
              
              <div className="flex items-center gap-3">
                <Button
                  size="lg"
                  onClick={() => publishResultsMutation.mutate()}
                  disabled={publishResultsMutation.isPending}
                  data-testid="button-publish-results"
                >
                  <Unlock className="h-4 w-4 mr-2" />
                  {publishResultsMutation.isPending ? "Publishing..." : "Publish Results to Players"}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => navigate(`/lobby`)}
                  data-testid="button-back-lobby"
                >
                  Back to Lobby
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      );
    } else {
      // Player view during admin review phase
      return (
        <div className="min-h-screen bg-background flex items-center justify-center">
          <Card className="max-w-md">
            <CardHeader>
              <CardTitle>Results Under Review</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">
                Round {game.currentRound} has been processed and is currently under admin review.
                Results will be available once the admin publishes them.
              </p>
              <Button
                variant="outline"
                className="mt-4"
                onClick={() => navigate(`/lobby`)}
                data-testid="button-back-lobby"
              >
                Back to Lobby
              </Button>
            </CardContent>
          </Card>
        </div>
      );
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button 
                variant="ghost" 
                size="icon"
                onClick={() => navigate('/lobby')}
                data-testid="button-back-lobby"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <h1 className="text-2xl font-bold">SupplySim AI</h1>
              
              {game.roundStatus === 'decision' && game.roundEndsAt && (
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Clock className="h-4 w-4" />
                    <span>Time Remaining</span>
                    <CountdownTimer 
                      endTime={typeof game.roundEndsAt === 'string' ? game.roundEndsAt : new Date(game.roundEndsAt).toISOString()} 
                      isPaused={game.isTimerPaused || false}
                      pausedTimeRemaining={game.pausedTimeRemaining}
                    />
                  </div>
                  {isAdmin && (
                    <>
                      {game.isTimerPaused ? (
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={() => resumeTimerMutation.mutate()}
                          disabled={resumeTimerMutation.isPending}
                          data-testid="button-resume-timer"
                        >
                          <Play className="h-4 w-4 mr-1" />
                          Resume
                        </Button>
                      ) : (
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={() => pauseTimerMutation.mutate()}
                          disabled={pauseTimerMutation.isPending}
                          data-testid="button-pause-timer"
                        >
                          <Pause className="h-4 w-4 mr-1" />
                          Pause
                        </Button>
                      )}
                      <Button 
                        size="sm" 
                        onClick={() => lockRoundMutation.mutate()}
                        disabled={lockRoundMutation.isPending}
                        data-testid="button-lock-round"
                      >
                        <Lock className="h-4 w-4 mr-1" />
                        Lock Round
                      </Button>
                    </>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              {hasRound1Results && (
                <>
                  <TabButton
                    active={true}
                    onClick={() => navigate(`/game/${gameId}`)}
                    icon={<LayoutDashboard className="h-4 w-4" />}
                    label="Dashboard"
                    testId="tab-dashboard"
                  />
                  <TabButton
                    active={false}
                    onClick={() => navigate(`/game/${gameId}/analytics`)}
                    icon={<LayoutDashboard className="h-4 w-4" />}
                    label="Analytics"
                    testId="tab-analytics"
                  />
                  <TabButton
                    active={false}
                    onClick={() => navigate(`/game/${gameId}/comparison`)}
                    icon={<LayoutDashboard className="h-4 w-4" />}
                    label="Comparison"
                    testId="tab-comparison"
                  />
                  {game.currentRound > 1 && (
                    <TabButton
                      active={false}
                      onClick={() => navigate(`/game/${gameId}/results/${game.currentRound - 1}`)}
                      icon={<FileText className="h-4 w-4" />}
                      label={`Round ${game.currentRound - 1} Results`}
                      testId="tab-results"
                    />
                  )}
                </>
              )}
              <TabButton
                active={false}
                onClick={() => navigate(`/game/${gameId}/decisions`)}
                icon={<ClipboardList className="h-4 w-4" />}
                label="Decision Centre"
                testId="tab-decision"
              />
              <TabButton
                active={false}
                onClick={() => navigate(`/game/${gameId}/briefing`)}
                icon={<FileText className="h-4 w-4" />}
                label="Briefing"
                testId="tab-briefing"
              />
              
              <div className="ml-4 flex items-center gap-2">
                <span className="text-sm text-muted-foreground">{user?.email}</span>
                <Button variant="ghost" size="icon" onClick={handleLogout} data-testid="button-logout">
                  <LogOut className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 space-y-6">
        {isAdmin && (
          <>
            <div className="grid md:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Team Selection</CardTitle>
                  <CardDescription>Select a team to view their dashboard</CardDescription>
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
                        {team.teamName}
                        {team.isAI && <Badge variant="secondary" className="ml-2">AI</Badge>}
                      </Button>
                    ))}
                  </div>
                </CardContent>
              </Card>
              
              <RoundPublicationManager 
                gameId={gameId!} 
                currentRound={game.currentRound}
              />
            </div>
          </>
        )}
        
        {hasRound1Results ? (
          <Tabs defaultValue="overview" className="w-full">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="overview" data-testid="tab-dashboard-overview">Overview</TabsTrigger>
              <TabsTrigger value="analytics" data-testid="tab-dashboard-analytics">Analytics</TabsTrigger>
              <TabsTrigger value="comparison" data-testid="tab-dashboard-comparison">Comparison</TabsTrigger>
              <TabsTrigger value="results" data-testid="tab-dashboard-results">Round 1 Results</TabsTrigger>
            </TabsList>
            <TabsContent value="overview" className="mt-6">
              <DashboardTab game={game} myTeam={myTeam} />
            </TabsContent>
            <TabsContent value="analytics" className="mt-6">
              <AnalyticsTab gameId={gameId!} teamId={myTeam?.id} />
            </TabsContent>
            <TabsContent value="comparison" className="mt-6">
              <ComparisonTab gameId={gameId!} />
            </TabsContent>
            <TabsContent value="results" className="mt-6">
              <RoundResultsTab gameId={gameId!} round={1} />
            </TabsContent>
          </Tabs>
        ) : (
          <Card>
            <CardContent className="py-8 text-center">
              <p className="text-muted-foreground">Dashboard will be available after Round 1 results are published.</p>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}

interface TabButtonProps {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  testId?: string;
}

function TabButton({ active, onClick, icon, label, testId }: TabButtonProps) {
  return (
    <Button
      variant={active ? 'default' : 'ghost'}
      onClick={onClick}
      data-testid={testId}
      className={active ? '' : 'text-muted-foreground'}
    >
      {icon}
      <span className="ml-2">{label}</span>
    </Button>
  );
}
