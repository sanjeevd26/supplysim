import { useEffect, useState } from "react";
import { useLocation, useParams } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ArrowLeft, BarChart3, Download, TrendingUp, HelpCircle, BookOpen, GraduationCap, FileText, ClipboardList, Network, Play, Lock, Eye, SkipForward } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useWebSocket } from "@/lib/useWebSocket";
import { useToast } from "@/hooks/use-toast";
import type { Game, Team, User } from "@shared/schema";
import ForecastForm from "@/components/ForecastForm";
import PricingForm from "@/components/PricingForm";
import ProductionForm from "@/components/ProductionForm";
import DistributionForm from "@/components/DistributionForm";
import { NotificationCenter } from "@/components/NotificationCenter";
import { HelpTooltip } from "@/components/HelpTooltip";
import { Tutorial, useTutorial } from "@/components/Tutorial";
import { StrategyGuide } from "@/components/StrategyGuide";
import { CountdownTimer } from "@/components/CountdownTimer";

export default function Game() {
  const [, navigate] = useLocation();
  const params = useParams();
  const gameId = params.gameId;
  const [myTeamId, setMyTeamId] = useState<string | null>(null);
  const [joinAttempted, setJoinAttempted] = useState(false);
  const [openDialog, setOpenDialog] = useState<'forecast' | 'pricing' | 'production' | 'distribution' | null>(null);
  const [isExportingCSV, setIsExportingCSV] = useState(false);
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [showStrategyGuide, setShowStrategyGuide] = useState(false);
  const { toast } = useToast();
  const ws = useWebSocket();
  const { showTutorial, setShowTutorial, startTutorial } = useTutorial();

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

  const { data: participants = [] } = useQuery<any[]>({
    queryKey: ['/api/games', gameId, 'participants'],
    queryFn: async () => {
      const res = await apiRequest('GET', `/api/games/${gameId}/participants`);
      return await res.json();
    },
    enabled: !!gameId,
  });

  const myParticipant = participants.find(p => p.userId === user?.id);
  const actualTeamId = myParticipant?.teamId || myTeamId;
  const myTeam = teams.find(t => t.id === actualTeamId);

  const autoJoinMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', `/api/games/${gameId}/auto-join`, {
        playerName: user?.username,
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || 'Failed to join game');
      }
      return await res.json();
    },
    onSuccess: (participant) => {
      setMyTeamId(participant.teamId);
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'participants'] });
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'teams'] });
      setJoinAttempted(true);
    },
    onError: (error: Error) => {
      console.error('Failed to join game:', error.message);
      toast({ 
        title: 'Cannot join game', 
        description: error.message,
        variant: 'destructive',
      });
      setJoinAttempted(true);
    },
  });

  const startGameMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', `/api/games/${gameId}/start`);
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || 'Failed to start game');
      }
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId] });
      toast({ title: 'Game started!' });
    },
    onError: (error: any) => {
      toast({ 
        title: 'Failed to start game', 
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  // Round lifecycle mutations (Admin only)
  const startRoundMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', `/api/games/${gameId}/start-round`);
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || 'Failed to start round');
      }
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId] });
      toast({ title: 'Round started!', description: 'Players can now submit decisions.' });
    },
    onError: (error: any) => {
      toast({ title: 'Failed to start round', description: error.message, variant: 'destructive' });
    },
  });

  const lockRoundMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', `/api/games/${gameId}/lock-round`);
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || 'Failed to lock round');
      }
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId] });
      toast({ title: 'Round locked!', description: 'Players can no longer submit decisions.' });
    },
    onError: (error: any) => {
      toast({ title: 'Failed to lock round', description: error.message, variant: 'destructive' });
    },
  });

  const publishResultsMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', `/api/games/${gameId}/publish-results`);
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || 'Failed to publish results');
      }
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId] });
      toast({ title: 'Results published!', description: 'Players can now view results.' });
    },
    onError: (error: any) => {
      toast({ title: 'Failed to publish results', description: error.message, variant: 'destructive' });
    },
  });

  const nextRoundMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', `/api/games/${gameId}/next-round`);
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || 'Failed to move to next round');
      }
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId] });
      toast({ title: 'Moved to next round!', description: 'Players can now view briefing.' });
    },
    onError: (error: any) => {
      toast({ title: 'Failed to move to next round', description: error.message, variant: 'destructive' });
    },
  });

  const processRoundMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', `/api/games/${gameId}/process-round`);
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || 'Failed to process round');
      }
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId] });
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'teams'] });
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'participants'] });
      toast({ title: 'Round processed successfully!' });
    },
    onError: (error: any) => {
      toast({ 
        title: 'Failed to process round', 
        description: error.message,
        variant: 'destructive',
      });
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
    if (!gameId || !user || teams.length === 0) return;
    
    if (myParticipant?.teamId) {
      // User has a participant record - always sync to that team
      if (myTeamId !== myParticipant.teamId) {
        setMyTeamId(myParticipant.teamId);
      }
    } else if (user.role !== 'admin' && !joinAttempted && !autoJoinMutation.isPending) {
      // Non-admin users without a participant - auto-join game (once)
      // The backend handles finding/creating teams atomically
      setJoinAttempted(true);
      autoJoinMutation.mutate();
    }
  }, [gameId, user, teams, participants, myParticipant, myTeamId, joinAttempted, autoJoinMutation]);

  const handleExportCSV = async (round: number) => {
    setIsExportingCSV(true);
    try {
      const response = await fetch(`/api/games/${gameId}/export/csv?round=${round}`, {
        credentials: 'include',
      });
      
      if (!response.ok) {
        throw new Error('Failed to export CSV');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `round-${round}-results.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast({
        title: 'Export successful',
        description: 'CSV file has been downloaded',
      });
    } catch (error) {
      toast({
        title: 'Export failed',
        description: 'Failed to download CSV file',
        variant: 'destructive',
      });
    } finally {
      setIsExportingCSV(false);
    }
  };

  const handleExportExcel = async (round: number) => {
    setIsExportingExcel(true);
    try {
      const response = await fetch(`/api/games/${gameId}/export/excel?round=${round}`, {
        credentials: 'include',
      });
      
      if (!response.ok) {
        throw new Error('Failed to export Excel');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `round-${round}-results.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast({
        title: 'Export successful',
        description: 'Excel file has been downloaded',
      });
    } catch (error) {
      toast({
        title: 'Export failed',
        description: 'Failed to download Excel file',
        variant: 'destructive',
      });
    } finally {
      setIsExportingExcel(false);
    }
  };

  if (!gameId) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-muted-foreground">Game ID not found</p>
      </div>
    );
  }

  // Allow admins to view without a team, require team for players
  const needsTeam = user?.role !== 'admin';
  if (gameLoading || !game || (needsTeam && !actualTeamId)) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    );
  }

  // Handle round-status based routing for players
  if (user?.role !== 'admin') {
    if (game.roundStatus === 'briefing') {
      // Redirect to briefing page
      navigate(`/game/${gameId}/briefing`);
      return null;
    } else if (game.roundStatus === 'decision') {
      // Allow access to decision center
      // This is the default view
    } else if (game.roundStatus === 'locked') {
      // Show locked message - players can't access game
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
    } else if (game.roundStatus === 'results') {
      // Redirect to analytics page
      navigate(`/game/${gameId}/analytics`);
      return null;
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button 
              variant="ghost" 
              size="icon"
              onClick={() => window.location.href = '/lobby'}
              data-testid="button-back-lobby"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <h1 className="font-bold text-lg">{game.name}</h1>
              <p className="text-xs text-muted-foreground">
                Round {game.currentRound} of {game.totalRounds} • {game.roundStatus}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {/* Countdown Timer for active rounds */}
            {game.roundStatus === 'decision' && game.roundEndsAt && (
              <CountdownTimer endTime={typeof game.roundEndsAt === 'string' ? game.roundEndsAt : new Date(game.roundEndsAt).toISOString()} />
            )}

            {/* Player navigation - always accessible when game has started */}
            {game.currentRound >= 1 && myTeam && (
              <>
                <Button 
                  variant="outline"
                  onClick={() => navigate(`/game/${gameId}/briefing`)}
                  data-testid="button-game-briefing"
                >
                  <FileText className="h-4 w-4 mr-2" />
                  Briefing
                </Button>
                <Button 
                  variant="default"
                  onClick={() => navigate(`/game/${gameId}/decisions`)}
                  data-testid="button-decision-center"
                >
                  <ClipboardList className="h-4 w-4 mr-2" />
                  Decision Center
                </Button>
              </>
            )}

            {/* Admin Round Lifecycle Controls */}
            {user?.role === 'admin' && (
              <>
                {game.roundStatus === 'briefing' && (
                  <Button 
                    onClick={() => startRoundMutation.mutate()} 
                    disabled={startRoundMutation.isPending}
                    data-testid="button-start-round"
                  >
                    <Play className="h-4 w-4 mr-2" />
                    {startRoundMutation.isPending ? 'Starting...' : 'Start Round'}
                  </Button>
                )}
                {game.roundStatus === 'decision' && (
                  <Button 
                    onClick={() => lockRoundMutation.mutate()} 
                    disabled={lockRoundMutation.isPending}
                    variant="destructive"
                    data-testid="button-lock-round"
                  >
                    <Lock className="h-4 w-4 mr-2" />
                    {lockRoundMutation.isPending ? 'Locking...' : 'Lock Round'}
                  </Button>
                )}
                {game.roundStatus === 'locked' && (
                  <>
                    <Button 
                      onClick={() => processRoundMutation.mutate()}
                      disabled={processRoundMutation.isPending}
                      data-testid="button-process-round"
                    >
                      {processRoundMutation.isPending ? 'Processing...' : 'Process Round'}
                    </Button>
                    <Button 
                      onClick={() => publishResultsMutation.mutate()} 
                      disabled={publishResultsMutation.isPending}
                      data-testid="button-publish-results"
                    >
                      <Eye className="h-4 w-4 mr-2" />
                      {publishResultsMutation.isPending ? 'Publishing...' : 'Publish Results'}
                    </Button>
                  </>
                )}
                {game.roundStatus === 'results' && (
                  <Button 
                    onClick={() => nextRoundMutation.mutate()} 
                    disabled={nextRoundMutation.isPending}
                    data-testid="button-next-round"
                  >
                    <SkipForward className="h-4 w-4 mr-2" />
                    {nextRoundMutation.isPending ? 'Moving...' : 'Next Round'}
                  </Button>
                )}
                <Button 
                  variant="outline"
                  onClick={() => navigate(`/game/${gameId}/network`)}
                  data-testid="button-network-management"
                >
                  <Network className="h-4 w-4 mr-2" />
                  Network
                </Button>
              </>
            )}
            
            {/* Analytics and Results (all users when results are available after Round 1) */}
            {((game.currentRound === 1 && game.roundStatus === 'results') || game.currentRound > 1) && (
              <>
                <Button 
                  variant="outline" 
                  onClick={() => navigate(`/game/${gameId}/analytics`)}
                  data-testid="button-analytics-game"
                >
                  <TrendingUp className="h-4 w-4 mr-2" />
                  Analytics
                </Button>
                {game.currentRound > 1 && (
                  <Button 
                    variant="outline" 
                    onClick={() => navigate(`/game/${gameId}/results/${game.currentRound - 1}`)}
                    data-testid="button-view-results"
                  >
                    <BarChart3 className="h-4 w-4 mr-2" />
                    View Last Round Results
                  </Button>
                )}
              </>
            )}

            {/* Export buttons (admin only) */}
            {game.currentRound > 1 && user?.role === 'admin' && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleExportCSV(game.currentRound - 1)}
                  disabled={isExportingCSV}
                  data-testid="button-export-csv-current"
                >
                  <Download className="h-4 w-4 mr-2" />
                  {isExportingCSV ? 'Exporting...' : 'Export CSV'}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleExportExcel(game.currentRound - 1)}
                  disabled={isExportingExcel}
                  data-testid="button-export-excel-current"
                >
                  <Download className="h-4 w-4 mr-2" />
                  {isExportingExcel ? 'Exporting...' : 'Export Excel'}
                </Button>
              </>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" data-testid="button-help-menu">
                  <HelpCircle className="h-5 w-5" />
                  <span className="sr-only">Help</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" data-testid="menu-help-dropdown">
                <DropdownMenuItem onClick={startTutorial} data-testid="menu-item-start-tutorial">
                  <GraduationCap className="mr-2 h-4 w-4" />
                  Start Tutorial
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setShowStrategyGuide(true)} data-testid="menu-item-strategy-guide">
                  <BookOpen className="mr-2 h-4 w-4" />
                  Strategy Guide
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => window.open('/game-rules', '_blank')} data-testid="menu-item-game-rules">
                  <FileText className="mr-2 h-4 w-4" />
                  Game Rules
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <NotificationCenter />
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 max-w-6xl">
        {myTeam && (
          <div className="space-y-4 mb-6">
            <Card className="bg-primary/5 border-primary/20">
              <CardContent className="py-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div>
                      <p className="text-sm text-muted-foreground">Team Ranking Score (Z-Score Composite)</p>
                      <p className="text-4xl font-bold text-primary" data-testid="text-cumulative-score">
                        {(myTeam.cumulativeScore || 0).toFixed(2)}
                      </p>
                    </div>
                    <HelpTooltip 
                      content="Your composite ranking score is a weighted Z-score across key KPIs. Higher scores indicate better overall performance. This measures how efficiently you're managing your supply chain compared to competitors."
                      testId="help-ranking-score"
                    />
                  </div>
                  <div className="text-right text-sm text-muted-foreground">
                    <p>Efficiency-Focused: Gross Margin (30%), Service Level (20%),</p>
                    <p>Forecast Accuracy (15%), Revenue (15%), DOH (10%), Market Share (10%)</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <div className="grid grid-cols-5 gap-4">
              <Card>
                <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Revenue</CardTitle>
                  <HelpTooltip content="Total sales revenue generated from sold products. Higher revenue indicates strong sales performance." testId="help-revenue" />
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold" data-testid="text-kpi-revenue">${((myTeam.revenue || 0) / 1000000).toFixed(1)}M</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Service Level</CardTitle>
                  <HelpTooltip content="Percentage of customer demand fulfilled on time. Aim for 95%+ service level to maintain customer satisfaction and market share." testId="help-service-level" />
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold" data-testid="text-kpi-service-level">{(myTeam.serviceLevel || 0).toFixed(1)}%</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Forecast Accuracy</CardTitle>
                  <HelpTooltip content="How accurately your forecasts predict actual demand. Higher accuracy (85-95%) leads to better inventory planning and reduced costs." testId="help-forecast-accuracy" />
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold" data-testid="text-kpi-forecast-accuracy">{(myTeam.forecastAccuracy || 0).toFixed(1)}%</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Gross Margin</CardTitle>
                  <HelpTooltip content="Profit margin after subtracting cost of goods sold. Higher margins indicate efficient pricing and cost management. Target 20-40%." testId="help-gross-margin" />
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold" data-testid="text-kpi-gross-margin">{(myTeam.grossMargin || 0).toFixed(1)}%</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Days on Hand</CardTitle>
                  <HelpTooltip content="Average days of inventory on hand. Target 15-30 days. Too low risks stockouts, too high increases holding costs." testId="help-days-on-hand" />
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold" data-testid="text-kpi-days-on-hand">{(myTeam.daysOnHand || 0).toFixed(1)}</p>
                </CardContent>
              </Card>
            </div>
            <div className="grid grid-cols-5 gap-4">
              <Card>
                <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Market Share</CardTitle>
                  <HelpTooltip content="Your percentage of total market sales. Higher market share indicates competitive strength and brand preference." testId="help-market-share" />
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold" data-testid="text-kpi-market-share">{(myTeam.marketShare || 0).toFixed(1)}%</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Capacity Utilization</CardTitle>
                  <HelpTooltip content="Percentage of production capacity being used. Target 80-90%. Under-utilization wastes resources, over-utilization (>95%) risks quality issues." testId="help-capacity-utilization" />
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold" data-testid="text-kpi-capacity-utilization">{(myTeam.capacityUtilization || 0).toFixed(1)}%</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Cost-to-Serve</CardTitle>
                  <HelpTooltip content="Average cost to deliver products to customers. Lower costs indicate efficient distribution and logistics management." testId="help-cost-to-serve" />
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold" data-testid="text-kpi-cost-to-serve">${(myTeam.costToServe || 0).toFixed(2)}</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Price Realization</CardTitle>
                  <HelpTooltip content="Percentage of list price actually received. Higher realization indicates effective pricing power and minimal discounting." testId="help-price-realization" />
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold" data-testid="text-kpi-price-realization">{(myTeam.priceRealization || 0).toFixed(1)}%</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Spot Reliance</CardTitle>
                  <HelpTooltip content="Percentage of demand met through spot purchases. Lower is better. High spot reliance indicates poor planning and increases costs." testId="help-spot-reliance" />
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold" data-testid="text-kpi-spot-reliance">{(myTeam.spotReliance || 0).toFixed(1)}%</p>
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {game.status === 'in-progress' && myTeam && (
          <Card>
            <CardHeader>
              <CardTitle>Game Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Submit your decisions for Round {game.currentRound}
              </p>
              <div className="flex flex-wrap gap-2">
                <div className="flex items-center gap-1">
                  <Button variant="outline" onClick={() => setOpenDialog('forecast')} data-testid="button-forecast">
                    Submit Forecast
                  </Button>
                  <HelpTooltip content="Predict future demand for each product and region. Accurate forecasts improve inventory planning and reduce costs." testId="help-forecast-button" />
                </div>
                <div className="flex items-center gap-1">
                  <Button variant="outline" onClick={() => setOpenDialog('pricing')} data-testid="button-pricing">
                    Set Pricing
                  </Button>
                  <HelpTooltip content="Set product prices for each region. Balance competitiveness with profitability to maximize revenue and margin." testId="help-pricing-button" />
                </div>
                <div className="flex items-center gap-1">
                  <Button variant="outline" onClick={() => setOpenDialog('production')} data-testid="button-production">
                    Plan Production
                  </Button>
                  <HelpTooltip content="Schedule manufacturing across production facilities. Optimize capacity utilization while meeting demand forecasts." testId="help-production-button" />
                </div>
                <div className="flex items-center gap-1">
                  <Button variant="outline" onClick={() => setOpenDialog('distribution')} data-testid="button-distribution">
                    Plan Distribution
                  </Button>
                  <HelpTooltip content="Optimize product movement from factories to regions. Minimize transportation costs while maintaining service levels." testId="help-distribution-button" />
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {game.status === 'waiting' && (
          <Card>
            <CardContent className="py-8 text-center">
              <p className="text-muted-foreground">Waiting for game to start...</p>
            </CardContent>
          </Card>
        )}

        {game.status === 'completed' && (
          <Card>
            <CardContent className="py-8 text-center">
              <p className="text-lg font-semibold mb-2">Game Completed!</p>
              <p className="text-muted-foreground">Check the final results</p>
            </CardContent>
          </Card>
        )}
      </main>

      <Dialog open={openDialog === 'forecast'} onOpenChange={(open) => !open && setOpenDialog(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Submit Forecast</DialogTitle>
          </DialogHeader>
          {myTeam && <ForecastForm gameId={gameId!} teamId={myTeam.id} round={game.currentRound} />}
        </DialogContent>
      </Dialog>

      <Dialog open={openDialog === 'pricing'} onOpenChange={(open) => !open && setOpenDialog(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Set Pricing</DialogTitle>
          </DialogHeader>
          {myTeam && <PricingForm gameId={gameId!} teamId={myTeam.id} round={game.currentRound} />}
        </DialogContent>
      </Dialog>

      <Dialog open={openDialog === 'production'} onOpenChange={(open) => !open && setOpenDialog(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Plan Production</DialogTitle>
          </DialogHeader>
          {myTeam && <ProductionForm gameId={gameId!} teamId={myTeam.id} round={game.currentRound} />}
        </DialogContent>
      </Dialog>

      <Dialog open={openDialog === 'distribution'} onOpenChange={(open) => !open && setOpenDialog(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Plan Distribution</DialogTitle>
          </DialogHeader>
          {myTeam && <DistributionForm gameId={gameId!} teamId={myTeam.id} round={game.currentRound} />}
        </DialogContent>
      </Dialog>

      <Tutorial open={showTutorial} onOpenChange={setShowTutorial} />
      
      <StrategyGuide open={showStrategyGuide} onOpenChange={setShowStrategyGuide} />
    </div>
  );
}
