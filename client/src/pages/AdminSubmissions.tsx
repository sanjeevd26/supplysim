import { useParams, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, CheckCircle2, XCircle, AlertTriangle, Play } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";

export default function AdminSubmissions() {
  const { gameId } = useParams<{ gameId: string }>();
  const [, navigate] = useLocation();
  const { toast } = useToast();

  const { data: game, isLoading: gameLoading } = useQuery({
    queryKey: ["/api/games", gameId],
  });

  const { data: teams = [], isLoading: teamsLoading } = useQuery<any[]>({
    queryKey: ["/api/games", gameId, "teams"],
    enabled: !!gameId,
  });

  const { data: participants = [] } = useQuery<any[]>({
    queryKey: ["/api/games", gameId, "participants"],
    enabled: !!gameId,
  });

  // Get submission status for each team
  const { data: submissions = [] } = useQuery<any[]>({
    queryKey: ["/api/games", gameId, "submissions"],
    enabled: !!gameId && !!game,
  });

  // Get all decisions for validation
  const { data: forecasts = [] } = useQuery<any[]>({
    queryKey: ["/api/games", gameId, "forecasts"],
    enabled: !!gameId,
  });

  const { data: marketingDecisions = [] } = useQuery<any[]>({
    queryKey: ["/api/games", gameId, "marketing"],
    enabled: !!gameId,
  });

  const { data: distributionDecisions = [] } = useQuery<any[]>({
    queryKey: ["/api/games", gameId, "distribution"],
    enabled: !!gameId,
  });

  const { data: truckBookings = [] } = useQuery<any[]>({
    queryKey: ["/api/games", gameId, "trucks"],
    enabled: !!gameId,
  });

  const { data: productionDecisions = [] } = useQuery<any[]>({
    queryKey: ["/api/games", gameId, "production"],
    enabled: !!gameId,
  });

  const generateAIMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/games/${gameId}/generate-ai-decisions`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/games", gameId, "submissions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/games", gameId, "forecasts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/games", gameId, "marketing"] });
      queryClient.invalidateQueries({ queryKey: ["/api/games", gameId, "distribution"] });
      toast({
        title: "AI Decisions Generated",
        description: "All AI teams have submitted their decisions for this round.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to generate AI decisions",
        variant: "destructive",
      });
    },
  });

  const processResultsMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/games/${gameId}/process-round`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/games", gameId] });
      toast({
        title: "Results Processed",
        description: "Round results have been calculated. Review them before publishing to players.",
      });
      navigate(`/game/${gameId}/results-review`);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to process results",
        variant: "destructive",
      });
    },
  });

  if (gameLoading || teamsLoading) {
    return (
      <div className="min-h-screen bg-background">
        <header className="border-b bg-card">
          <div className="container mx-auto px-4 py-3">
            <Skeleton className="h-8 w-64" />
          </div>
        </header>
        <main className="container mx-auto px-4 py-6">
          <Skeleton className="h-96 w-full" />
        </main>
      </div>
    );
  }

  if (!game) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <XCircle className="h-5 w-5" />
              Game Not Found
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Button onClick={() => navigate("/lobby")} data-testid="button-back-lobby">
              Back to Lobby
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Calculate submission stats for each team
  const teamStats = teams.map((team: any) => {
    const currentRound = game.currentRound;
    const submission = submissions.find((s: any) => s.teamId === team.id && s.round === currentRound);
    
    const teamForecasts = forecasts.filter((f: any) => f.teamId === team.id && f.round === currentRound);
    const teamMarketing = marketingDecisions.filter((m: any) => m.teamId === team.id && m.round === currentRound);
    const teamDistribution = distributionDecisions.filter((d: any) => d.teamId === team.id && d.round === currentRound);
    const teamTrucks = truckBookings.filter((t: any) => t.teamId === team.id && t.round === currentRound);
    const teamProduction = productionDecisions.filter((p: any) => p.teamId === team.id && p.round === currentRound);

    const isSubmitted = submission?.submitted || false;
    const submittedAt = submission?.submittedAt;

    return {
      team,
      isSubmitted,
      submittedAt,
      forecasts: teamForecasts.length,
      marketing: teamMarketing.length,
      distribution: teamDistribution.length,
      trucks: teamTrucks.length,
      production: teamProduction.length,
    };
  });

  const allSubmitted = teamStats.every((stat) => stat.isSubmitted);
  const submittedCount = teamStats.filter((stat) => stat.isSubmitted).length;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => navigate(`/game/${gameId}`)}
                data-testid="button-back-game"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <div>
                <h1 className="font-bold text-lg">Round Submissions Review</h1>
                <p className="text-xs text-muted-foreground">
                  {game.name} - Round {game.currentRound} of {game.totalRounds}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Badge variant={allSubmitted ? "default" : "secondary"}>
                {submittedCount}/{teams.length} Teams Submitted
              </Badge>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 max-w-7xl">
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Submission Status</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Team</TableHead>
                    <TableHead className="text-center">Status</TableHead>
                    <TableHead className="text-center">Forecasts</TableHead>
                    <TableHead className="text-center">Marketing</TableHead>
                    <TableHead className="text-center">Distribution</TableHead>
                    <TableHead className="text-center">Trucks</TableHead>
                    <TableHead className="text-center">Production</TableHead>
                    <TableHead>Submitted At</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {teamStats.map((stat) => (
                    <TableRow key={stat.team.id} data-testid={`team-row-${stat.team.id}`}>
                      <TableCell className="font-medium">{stat.team.teamName}</TableCell>
                      <TableCell className="text-center">
                        {stat.isSubmitted ? (
                          <CheckCircle2 className="h-5 w-5 text-primary inline" />
                        ) : (
                          <XCircle className="h-5 w-5 text-muted-foreground inline" />
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        {stat.forecasts > 0 ? (
                          <span className="text-sm">{stat.forecasts}</span>
                        ) : (
                          <span className="text-sm text-muted-foreground">0</span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        {stat.marketing > 0 ? (
                          <span className="text-sm">{stat.marketing}</span>
                        ) : (
                          <span className="text-sm text-muted-foreground">0</span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        {stat.distribution > 0 ? (
                          <span className="text-sm">{stat.distribution}</span>
                        ) : (
                          <span className="text-sm text-muted-foreground">0</span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        {stat.trucks > 0 ? (
                          <span className="text-sm">{stat.trucks}</span>
                        ) : (
                          <span className="text-sm text-muted-foreground">0</span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        {stat.production > 0 ? (
                          <span className="text-sm">{stat.production}</span>
                        ) : (
                          <span className="text-sm text-muted-foreground">0</span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {stat.submittedAt
                          ? new Date(stat.submittedAt).toLocaleString()
                          : "Not submitted"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Process Results</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {!allSubmitted && (
              <div className="p-4 border rounded-lg bg-yellow-50 dark:bg-yellow-950 border-yellow-200 dark:border-yellow-800">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 text-yellow-600 dark:text-yellow-400 mt-0.5" />
                  <div>
                    <p className="font-medium text-sm text-yellow-900 dark:text-yellow-100">
                      Not All Teams Have Submitted
                    </p>
                    <p className="text-xs text-yellow-800 dark:text-yellow-200 mt-1">
                      {submittedCount} out of {teams.length} teams have submitted their decisions. 
                      You can still process results, but teams who haven't submitted will use their current saved decisions.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {allSubmitted && (
              <div className="p-4 border rounded-lg bg-primary/10 border-primary">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="h-5 w-5 text-primary mt-0.5" />
                  <div>
                    <p className="font-medium text-sm">All Teams Have Submitted</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      All {teams.length} teams have submitted their decisions for Round {game.currentRound}. 
                      You can now process and publish the results.
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-3 pt-4 border-t">
              <Button
                variant="outline"
                onClick={() => generateAIMutation.mutate()}
                disabled={generateAIMutation.isPending}
                data-testid="button-generate-ai"
              >
                {generateAIMutation.isPending ? "Generating..." : "Generate AI Decisions"}
              </Button>
              <div className="flex items-center gap-3">
                <Button
                  variant="outline"
                  onClick={() => navigate(`/game/${gameId}`)}
                  data-testid="button-cancel"
                >
                  Back to Game
                </Button>
                <Button
                  size="lg"
                  onClick={() => processResultsMutation.mutate()}
                  disabled={processResultsMutation.isPending}
                  data-testid="button-process-results"
                >
                  <Play className="h-4 w-4 mr-2" />
                  {processResultsMutation.isPending ? "Processing..." : "Process Results"}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
