import { useParams, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ArrowLeft, Eye, CheckCircle2, Package, TruckIcon, DollarSign } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useState, useEffect } from "react";
import type { Game } from "@shared/schema";

export default function AdminResultsReview() {
  const { gameId } = useParams<{ gameId: string }>();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [selectedTeam, setSelectedTeam] = useState<string | null>(null);

  const { data: game, isLoading: gameLoading } = useQuery<Game>({
    queryKey: ["/api/games", gameId],
  });

  const { data: teams = [], isLoading: teamsLoading } = useQuery<any[]>({
    queryKey: ["/api/games", gameId, "teams"],
    enabled: !!gameId,
  });

  // Auto-select first team when teams load
  useEffect(() => {
    if (teams.length > 0 && !selectedTeam) {
      setSelectedTeam(teams[0].id);
    }
  }, [teams, selectedTeam]);

  // Fetch round results for the processed round
  // After processing, currentRound is advanced, so we need to query the previous round
  const processedRound = game?.currentRound ? game.currentRound - 1 : 0;
  
  const { data: roundResults = [] } = useQuery<any[]>({
    queryKey: ["/api/games", gameId, "results", processedRound],
    queryFn: async () => {
      const res = await fetch(`/api/games/${gameId}/results?round=${processedRound}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to fetch results");
      return res.json();
    },
    enabled: !!gameId && !!game && !!processedRound && processedRound > 0,
  });

  // Fetch detailed results for selected team
  const { data: detailedResults, isLoading: detailedLoading, error: detailedError } = useQuery<{
    production: any[];
    distribution: any[];
    sales: any[];
  }>({
    queryKey: ["/api/teams", selectedTeam, "detailed-results", processedRound],
    queryFn: async () => {
      console.log('[AdminResultsReview] Fetching detailed results:', { selectedTeam, processedRound });
      const res = await fetch(`/api/teams/${selectedTeam}/detailed-results?round=${processedRound}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to fetch detailed results");
      const data = await res.json();
      console.log('[AdminResultsReview] Detailed results:', data);
      return data;
    },
    enabled: !!selectedTeam && !!processedRound && processedRound > 0,
  });

  // Debug logging
  console.log('[AdminResultsReview] State:', {
    selectedTeam,
    processedRound,
    teamsCount: teams.length,
    queryEnabled: !!selectedTeam && !!processedRound && processedRound > 0,
    detailedLoading,
    detailedError,
    hasData: !!detailedResults
  });

  const publishResultsMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/games/${gameId}/publish-results`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/games", gameId] });
      queryClient.invalidateQueries({ queryKey: [`/api/games/${gameId}/results?round=1`] });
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

  // Build team results summary with all KPIs
  const teamSummary = teams.map((team: any) => {
    const result = roundResults.find((r: any) => r.teamId === team.id && r.round === processedRound);
    
    return {
      team,
      result,
      revenue: result?.revenue || 0,
      cogs: result?.cogs || 0,
      grossProfit: result?.grossProfit || 0,
      grossMargin: result?.grossMargin || 0,
      serviceLevel: result?.serviceLevel || 0,
      forecastAccuracy: result?.forecastAccuracy || 0,
      inventoryCost: result?.inventoryCost || 0,
      distributionCost: result?.distributionCost || 0,
      daysOnHand: result?.daysOnHand || 0,
      marketShare: result?.marketShare || 0,
      capacityUtilization: result?.capacityUtilization || 0,
      projectedServiceLevel: result?.projectedServiceLevel || 0,
      truckUtilization: result?.truckUtilization || 100,
      spotReliance: result?.spotReliance || 0,
      score: result?.score || 0,
      zScore: result?.zScore || 0,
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
        <Tabs defaultValue="summary" className="space-y-4">
          <TabsList>
            <TabsTrigger value="summary" data-testid="tab-summary">Summary</TabsTrigger>
            <TabsTrigger value="production" data-testid="tab-production">
              <Package className="h-4 w-4 mr-2" />
              Production Details
            </TabsTrigger>
            <TabsTrigger value="distribution" data-testid="tab-distribution">
              <TruckIcon className="h-4 w-4 mr-2" />
              Distribution Details
            </TabsTrigger>
            <TabsTrigger value="sales" data-testid="tab-sales">
              <DollarSign className="h-4 w-4 mr-2" />
              Sales Details
            </TabsTrigger>
          </TabsList>

          <TabsContent value="summary" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Round {processedRound} Financial Results</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Team</TableHead>
                        <TableHead className="text-right">Revenue</TableHead>
                        <TableHead className="text-right">COGS</TableHead>
                        <TableHead className="text-right">Gross Profit</TableHead>
                        <TableHead className="text-right">Gross Margin</TableHead>
                        <TableHead className="text-right">Market Share</TableHead>
                        <TableHead className="text-center">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {teamSummary.map((summary) => (
                        <TableRow key={summary.team.id} data-testid={`result-row-${summary.team.id}`}>
                          <TableCell className="font-medium">{summary.team.teamName}</TableCell>
                          <TableCell className="text-right">{formatCurrency(summary.revenue)}</TableCell>
                          <TableCell className="text-right">{formatCurrency(summary.cogs)}</TableCell>
                          <TableCell className="text-right">
                            <span className={summary.grossProfit >= 0 ? "text-primary" : "text-destructive"}>
                              {formatCurrency(summary.grossProfit)}
                            </span>
                          </TableCell>
                          <TableCell className="text-right">{summary.grossMargin.toFixed(1)}%</TableCell>
                          <TableCell className="text-right">{summary.marketShare.toFixed(1)}%</TableCell>
                          <TableCell className="text-center">
                            {summary.hasResults ? (
                              <CheckCircle2 className="h-5 w-5 text-primary inline" data-testid={`status-success-${summary.team.id}`} />
                            ) : (
                              <span className="text-xs text-muted-foreground" data-testid={`status-no-data-${summary.team.id}`}>No data</span>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>

        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Cost Breakdown Details</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Team</TableHead>
                    <TableHead className="text-right">Production Cost</TableHead>
                    <TableHead className="text-right">Distribution Cost</TableHead>
                    <TableHead className="text-right">Inventory Cost</TableHead>
                    <TableHead className="text-right">Total COGS</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {teamSummary.map((summary) => {
                    const productionCost = summary.cogs - summary.distributionCost - summary.inventoryCost;
                    return (
                      <TableRow key={summary.team.id} data-testid={`cost-row-${summary.team.id}`}>
                        <TableCell className="font-medium">{summary.team.teamName}</TableCell>
                        <TableCell className="text-right">{formatCurrency(productionCost)}</TableCell>
                        <TableCell className="text-right">{formatCurrency(summary.distributionCost)}</TableCell>
                        <TableCell className="text-right">{formatCurrency(summary.inventoryCost)}</TableCell>
                        <TableCell className="text-right font-medium">{formatCurrency(summary.cogs)}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Operational Metrics</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Team</TableHead>
                    <TableHead className="text-right">Service Level</TableHead>
                    <TableHead className="text-right">Forecast Accuracy</TableHead>
                    <TableHead className="text-right">Days on Hand</TableHead>
                    <TableHead className="text-right">Projected Service Level</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {teamSummary.map((summary) => (
                    <TableRow key={summary.team.id} data-testid={`metrics-row-${summary.team.id}`}>
                      <TableCell className="font-medium">{summary.team.teamName}</TableCell>
                      <TableCell className="text-right">{summary.serviceLevel.toFixed(1)}%</TableCell>
                      <TableCell className="text-right">{summary.forecastAccuracy.toFixed(1)}%</TableCell>
                      <TableCell className="text-right">{summary.daysOnHand.toFixed(1)} days</TableCell>
                      <TableCell className="text-right">{summary.projectedServiceLevel.toFixed(1)}%</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Advanced KPIs</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Team</TableHead>
                    <TableHead className="text-right">Capacity Utilization</TableHead>
                    <TableHead className="text-right">Truck Utilization</TableHead>
                    <TableHead className="text-right">Spot Reliance</TableHead>
                    <TableHead className="text-right">Z-Score</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {teamSummary.map((summary) => (
                    <TableRow key={summary.team.id} data-testid={`kpi-row-${summary.team.id}`}>
                      <TableCell className="font-medium">{summary.team.teamName}</TableCell>
                      <TableCell className="text-right">{summary.capacityUtilization.toFixed(1)}%</TableCell>
                      <TableCell className="text-right">{summary.truckUtilization.toFixed(1)}%</TableCell>
                      <TableCell className="text-right">{summary.spotReliance.toFixed(1)}%</TableCell>
                      <TableCell className="text-right font-medium">{summary.zScore.toFixed(3)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

          </TabsContent>

          <TabsContent value="production" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Production Details - Round {processedRound}</CardTitle>
                  <select
                    className="px-3 py-1 border rounded-md text-sm"
                    value={selectedTeam || ''}
                    onChange={(e) => setSelectedTeam(e.target.value)}
                    data-testid="select-team-production"
                  >
                    <option value="">Select a team...</option>
                    {teams.map((team: any) => (
                      <option key={team.id} value={team.id}>{team.teamName}</option>
                    ))}
                  </select>
                </div>
              </CardHeader>
              <CardContent>
                {!selectedTeam ? (
                  <p className="text-muted-foreground text-center py-8">Select a team to view production details</p>
                ) : !detailedResults?.production.length ? (
                  <p className="text-muted-foreground text-center py-8">No production data available</p>
                ) : (
                  <div className="rounded-md border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>TDP</TableHead>
                          <TableHead>Product</TableHead>
                          <TableHead>Factory</TableHead>
                          <TableHead className="text-right">Requested</TableHead>
                          <TableHead className="text-right">Produced</TableHead>
                          <TableHead className="text-right">Efficiency Loss</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {detailedResults.production.map((prod: any, idx: number) => (
                          <TableRow key={idx} data-testid={`production-row-${idx}`}>
                            <TableCell>{prod.tdp}</TableCell>
                            <TableCell>{prod.productId}</TableCell>
                            <TableCell>{prod.factoryId}</TableCell>
                            <TableCell className="text-right">{prod.requestedQuantity}</TableCell>
                            <TableCell className="text-right">{prod.producedQuantity}</TableCell>
                            <TableCell className="text-right">{prod.efficiencyLoss.toFixed(1)}%</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="distribution" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Distribution Details - Round {processedRound}</CardTitle>
                  <select
                    className="px-3 py-1 border rounded-md text-sm"
                    value={selectedTeam || ''}
                    onChange={(e) => setSelectedTeam(e.target.value)}
                    data-testid="select-team-distribution"
                  >
                    <option value="">Select a team...</option>
                    {teams.map((team: any) => (
                      <option key={team.id} value={team.id}>{team.teamName}</option>
                    ))}
                  </select>
                </div>
              </CardHeader>
              <CardContent>
                {!selectedTeam ? (
                  <p className="text-muted-foreground text-center py-8">Select a team to view distribution details</p>
                ) : !detailedResults?.distribution.length ? (
                  <p className="text-muted-foreground text-center py-8">No distribution data available</p>
                ) : (
                  <div className="rounded-md border overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>TDP</TableHead>
                          <TableHead>Product</TableHead>
                          <TableHead>From → To</TableHead>
                          <TableHead className="text-right">Requested</TableHead>
                          <TableHead className="text-right">Shipped</TableHead>
                          <TableHead className="text-right">Trucks Used</TableHead>
                          <TableHead className="text-right">Trucking Cost</TableHead>
                          <TableHead className="text-center">Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {detailedResults.distribution.map((dist: any, idx: number) => (
                          <TableRow key={idx} data-testid={`distribution-row-${idx}`}>
                            <TableCell>{dist.tdp}</TableCell>
                            <TableCell>{dist.productId}</TableCell>
                            <TableCell className="text-xs">{dist.fromLocationId} → {dist.toLocationId}</TableCell>
                            <TableCell className="text-right">{dist.quantityRequested}</TableCell>
                            <TableCell className="text-right">{dist.quantityShipped}</TableCell>
                            <TableCell className="text-right text-xs">30P:{dist.actualTruck30Used} / 60P:{dist.actualTruck60Used}</TableCell>
                            <TableCell className="text-right">{formatCurrency(dist.totalTruckingCost)}</TableCell>
                            <TableCell className="text-center">
                              {dist.fulfilled ? (
                                <Badge variant="secondary" className="text-xs">Fulfilled</Badge>
                              ) : (
                                <Badge variant="destructive" className="text-xs">Partial</Badge>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="sales" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Sales Details - Round {processedRound}</CardTitle>
                  <select
                    className="px-3 py-1 border rounded-md text-sm"
                    value={selectedTeam || ''}
                    onChange={(e) => setSelectedTeam(e.target.value)}
                    data-testid="select-team-sales"
                  >
                    <option value="">Select a team...</option>
                    {teams.map((team: any) => (
                      <option key={team.id} value={team.id}>{team.teamName}</option>
                    ))}
                  </select>
                </div>
              </CardHeader>
              <CardContent>
                {!selectedTeam ? (
                  <p className="text-muted-foreground text-center py-8">Select a team to view sales details</p>
                ) : !detailedResults?.sales.length ? (
                  <p className="text-muted-foreground text-center py-8">No sales data available</p>
                ) : (
                  <div className="rounded-md border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>TDP</TableHead>
                          <TableHead>Product</TableHead>
                          <TableHead>Depot</TableHead>
                          <TableHead className="text-right">Demanded</TableHead>
                          <TableHead className="text-right">Fulfilled</TableHead>
                          <TableHead className="text-right">Lost Sales</TableHead>
                          <TableHead className="text-right">Revenue</TableHead>
                          <TableHead className="text-right">Service Level</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {detailedResults.sales.map((sale: any, idx: number) => (
                          <TableRow key={idx} data-testid={`sales-row-${idx}`}>
                            <TableCell>{sale.tdp}</TableCell>
                            <TableCell>{sale.productId}</TableCell>
                            <TableCell>{sale.depotId}</TableCell>
                            <TableCell className="text-right">{sale.demandedUnits}</TableCell>
                            <TableCell className="text-right">{sale.fulfilledUnits}</TableCell>
                            <TableCell className="text-right text-destructive">{sale.lostSales}</TableCell>
                            <TableCell className="text-right">{formatCurrency(sale.revenue)}</TableCell>
                            <TableCell className="text-right">{sale.serviceLevel.toFixed(1)}%</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <Card className="mt-6">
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
