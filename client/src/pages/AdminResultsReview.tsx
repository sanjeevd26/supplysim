import { useParams, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ArrowLeft, Eye, CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export default function AdminResultsReview() {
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

  // Fetch round results for the processed round
  // After processing, currentRound is advanced, so we need to query the previous round
  const processedRound = game?.currentRound ? game.currentRound - 1 : 0;
  
  console.log('[AdminResultsReview] Game:', game);
  console.log('[AdminResultsReview] Current Round:', game?.currentRound);
  console.log('[AdminResultsReview] Processed Round:', processedRound);
  console.log('[AdminResultsReview] Query enabled:', !!gameId && !!game && !!processedRound && processedRound > 0);
  
  const { data: roundResults = [] } = useQuery<any[]>({
    queryKey: ["/api/games", gameId, "results", processedRound],
    queryFn: async () => {
      console.log('[AdminResultsReview] Fetching results for round:', processedRound);
      const res = await fetch(`/api/games/${gameId}/results?round=${processedRound}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to fetch results");
      const data = await res.json();
      console.log('[AdminResultsReview] Results:', data);
      return data;
    },
    enabled: !!gameId && !!game && !!processedRound && processedRound > 0,
  });
  
  console.log('[AdminResultsReview] Round Results:', roundResults);

  const publishResultsMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/games/${gameId}/publish-results`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/games", gameId] });
      toast({
        title: "Results Published",
        description: "Round results are now visible to all players.",
      });
      navigate(`/game/${gameId}`);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to publish results",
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
            <CardTitle>Game Not Found</CardTitle>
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

  // Build team results summary
  const teamSummary = teams.map((team: any) => {
    const result = roundResults.find((r: any) => r.teamId === team.id && r.round === processedRound);
    
    return {
      team,
      revenue: result?.revenue || 0,
      cost: result?.cost || 0,
      profit: result?.profit || 0,
      serviceLevel: result?.serviceLevel || 0,
      hasResults: !!result,
    };
  });

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  const formatPercentage = (value: number) => {
    return `${(value * 100).toFixed(1)}%`;
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => navigate(`/game/${gameId}/submissions`)}
                data-testid="button-back-submissions"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <div>
                <h1 className="font-bold text-lg">Admin Results Review</h1>
                <p className="text-xs text-muted-foreground">
                  {game.name} - Round {processedRound} of {game.totalRounds}
                </p>
              </div>
            </div>
            <Badge variant="secondary">
              <Eye className="h-3 w-3 mr-1" />
              Admin Preview
            </Badge>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 max-w-7xl">
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Round {processedRound} Results Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Team</TableHead>
                    <TableHead className="text-right">Revenue</TableHead>
                    <TableHead className="text-right">Cost</TableHead>
                    <TableHead className="text-right">Profit</TableHead>
                    <TableHead className="text-right">Service Level</TableHead>
                    <TableHead className="text-center">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {teamSummary.map((summary) => (
                    <TableRow key={summary.team.id} data-testid={`result-row-${summary.team.id}`}>
                      <TableCell className="font-medium">{summary.team.teamName}</TableCell>
                      <TableCell className="text-right">{formatCurrency(summary.revenue)}</TableCell>
                      <TableCell className="text-right">{formatCurrency(summary.cost)}</TableCell>
                      <TableCell className="text-right">
                        <span className={summary.profit >= 0 ? "text-primary" : "text-destructive"}>
                          {formatCurrency(summary.profit)}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">{formatPercentage(summary.serviceLevel)}</TableCell>
                      <TableCell className="text-center">
                        {summary.hasResults ? (
                          <CheckCircle2 className="h-5 w-5 text-primary inline" />
                        ) : (
                          <span className="text-xs text-muted-foreground">No data</span>
                        )}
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
            <CardTitle>Publish Results</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="p-4 border rounded-lg bg-primary/10 border-primary">
              <div className="flex items-start gap-3">
                <Eye className="h-5 w-5 text-primary mt-0.5" />
                <div>
                  <p className="font-medium text-sm">Results Ready for Review</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Round {processedRound} has been processed. Review the results above, then publish them to make them visible to all players.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t">
              <Button
                variant="outline"
                onClick={() => navigate(`/game/${gameId}/submissions`)}
                data-testid="button-back"
              >
                Back to Submissions
              </Button>
              <Button
                size="lg"
                onClick={() => publishResultsMutation.mutate()}
                disabled={publishResultsMutation.isPending}
                data-testid="button-publish-to-players"
              >
                <CheckCircle2 className="h-4 w-4 mr-2" />
                {publishResultsMutation.isPending ? "Publishing..." : "Publish to Players"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
