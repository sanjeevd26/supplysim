import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { HelpTooltip } from "@/components/HelpTooltip";
import { DetailedData } from "./DetailedData";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Eye, EyeOff } from "lucide-react";
import type { Game, Team, User } from "@shared/schema";

interface UnifiedAnalyticsProps {
  gameId: string;
  myTeam: Team | undefined;
  game: Game;
  user: User;
}

export function UnifiedAnalytics({ gameId, myTeam, game, user }: UnifiedAnalyticsProps) {
  const [selectedRound, setSelectedRound] = useState<string>("1");
  const [viewType, setViewType] = useState<string>("round");
  const [selectedTeamId, setSelectedTeamId] = useState<string>(myTeam?.id || "");
  const { toast } = useToast();
  const isAdmin = user.role?.toLowerCase() === 'admin';

  const { data: teams = [] } = useQuery<Team[]>({
    queryKey: ['/api/games', gameId, 'teams'],
    enabled: !!gameId,
  });

  const { data: results = [], isLoading: resultsLoading } = useQuery({
    queryKey: ['/api/games', gameId, 'results', selectedRound, viewType],
    queryFn: async () => {
      const url = viewType === "consolidated" 
        ? `/api/games/${gameId}/results?round=${selectedRound}&consolidated=true`
        : `/api/games/${gameId}/results?round=${selectedRound}`;
      const res = await fetch(url, { credentials: 'include' });
      if (!res.ok) {
        if (res.status === 403) return [];
        throw new Error('Failed to fetch results');
      }
      return res.json();
    },
    enabled: !!gameId && parseInt(selectedRound) > 0,
  });

  // Get publication status for the selected round (admin only)
  const { data: publicationStatus } = useQuery({
    queryKey: ['/api/games', gameId, 'publication-status'],
    queryFn: async () => {
      const res = await fetch(`/api/games/${gameId}/publication-status`, {
        credentials: 'include'
      });
      if (!res.ok) throw new Error('Failed to fetch publication status');
      return res.json();
    },
    enabled: !!gameId && isAdmin,
  });

  const publishMutation = useMutation({
    mutationFn: async ({ round, publish }: { round: number; publish: boolean }) => {
      const res = await apiRequest("POST", `/api/games/${gameId}/rounds/${round}/publish`, {
        publish,
      });
      return res.json();
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/games", gameId, "publication-status"] });
      queryClient.invalidateQueries({ queryKey: ["/api/games", gameId, "results"] });
      queryClient.invalidateQueries({ queryKey: ["/api/games", gameId, "analytics"] });
      toast({
        title: variables.publish ? "Results Published" : "Results Unpublished",
        description: `Round ${variables.round} results are now ${variables.publish ? "visible to" : "hidden from"} players.`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update publication status",
        variant: "destructive",
      });
    },
  });

  const roundOptions = Array.from({ length: game.currentRound }, (_, i) => i + 1);
  const displayTeamId = isAdmin ? selectedTeamId : myTeam?.id;
  const displayTeam = teams.find(t => t.id === displayTeamId);

  const getTeamName = (teamId: string) => {
    const team = teams.find(t => t.id === teamId);
    return team?.teamName || 'Unknown Team';
  };

  const sortedResults = [...results].sort((a: any, b: any) => b.zScore - a.zScore);
  
  // Get KPIs from results data for the selected team
  const teamResult = results.find((r: any) => r.teamId === displayTeamId);
  const teamKPIs = teamResult || {
    score: 0,
    revenue: 0,
    serviceLevel: 0,
    forecastAccuracy: 0,
    grossMargin: 0,
    daysOnHand: 0,
  };

  // Helper function to get performance-based background color
  const getPerformanceColor = (metric: string, value: number, allValues: number[]) => {
    const max = Math.max(...allValues);
    const min = Math.min(...allValues);
    const avg = allValues.reduce((a, b) => a + b, 0) / allValues.length;
    
    // Metrics where higher is better
    const higherIsBetter = ['revenue', 'score', 'zScore', 'serviceLevel', 'forecastAccuracy', 'grossMargin', 'marketShare', 'capacityUtilization', 'projectedServiceLevel', 'truckUtilization'];
    // Metrics where lower is better
    const lowerIsBetter = ['spotReliance', 'daysOnHand'];
    
    if (higherIsBetter.includes(metric)) {
      if (value >= avg * 1.1 || value === max) return 'bg-green-50';
      if (value <= avg * 0.9 || value === min) return 'bg-red-50';
    } else if (lowerIsBetter.includes(metric)) {
      if (value <= avg * 0.9 || value === min) return 'bg-green-50';
      if (value >= avg * 1.1 || value === max) return 'bg-red-50';
    }
    
    return '';
  };

  const roundNum = parseInt(selectedRound);
  const isPublished = publicationStatus?.rounds?.[roundNum]?.isPublished || false;
  const hasResults = results.length > 0;

  return (
    <div className="space-y-6">
      {/* Round Filter */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium">Round:</label>
            <Select value={selectedRound} onValueChange={setSelectedRound}>
              <SelectTrigger className="w-32" data-testid="select-round">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {roundOptions.map(round => (
                  <SelectItem key={round} value={String(round)} data-testid={`option-round-${round}`}>
                    Round {round}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium">View:</label>
            <Select value={viewType} onValueChange={setViewType}>
              <SelectTrigger className="w-48" data-testid="select-view-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="round" data-testid="option-view-round">Single Round</SelectItem>
                <SelectItem value="consolidated" data-testid="option-view-consolidated">Consolidated till Round</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Admin Publish Button */}
        {isAdmin && hasResults && (
          <div className="flex items-center gap-2">
            <Badge variant={isPublished ? "default" : "secondary"}>
              {isPublished ? "Published" : "Not Published"}
            </Badge>
            <Button
              variant={isPublished ? "outline" : "default"}
              size="sm"
              onClick={() => publishMutation.mutate({ round: roundNum, publish: !isPublished })}
              disabled={publishMutation.isPending}
              data-testid="button-toggle-publish"
            >
              {isPublished ? (
                <>
                  <EyeOff className="h-4 w-4 mr-2" />
                  Unpublish Results
                </>
              ) : (
                <>
                  <Eye className="h-4 w-4 mr-2" />
                  Publish Results
                </>
              )}
            </Button>
          </div>
        )}
      </div>

      <Tabs defaultValue="company" className="w-full">
        <TabsList className={`grid w-full ${isAdmin ? 'grid-cols-3' : 'grid-cols-2'}`}>
          <TabsTrigger value="company" data-testid="tab-company-report">Company Performance</TabsTrigger>
          <TabsTrigger value="competitor" data-testid="tab-competitor-report">Competitive Analysis</TabsTrigger>
          {isAdmin && <TabsTrigger value="detailed" data-testid="tab-detailed-data">Detailed Reports</TabsTrigger>}
        </TabsList>

        <TabsContent value="company" className="mt-6 space-y-6">
          {displayTeam && (
            <div className="space-y-4">
              <Card className="bg-primary/5 border-primary/20">
                <CardContent className="py-4">
                  <div className="flex items-center gap-2">
                    <div>
                      <p className="text-sm text-muted-foreground">Team Ranking Score</p>
                      <p className="text-4xl font-bold text-primary" data-testid="text-cumulative-score">
                        {(displayTeam.cumulativeScore || 0).toFixed(2)}
                      </p>
                    </div>
                    <HelpTooltip 
                      content="Your composite ranking score measures overall performance across key supply chain metrics. Higher scores indicate better performance compared to competitors."
                      testId="help-ranking-score"
                    />
                  </div>
                </CardContent>
              </Card>

              <Accordion type="single" collapsible defaultValue="financial" className="space-y-4">
                <AccordionItem value="financial" data-testid="accordion-financial">
                  <AccordionTrigger className="hover:no-underline" data-testid="accordion-trigger-financial">
                    <div className="flex flex-col items-start text-left">
                      <div className="font-semibold">Financial Performance</div>
                      <div className="text-sm text-muted-foreground font-normal">
                        Revenue, gross margin, and market share metrics
                      </div>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent>
                    <div className="pt-4 grid grid-cols-3 gap-4">
                      <Card>
                        <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                          <CardTitle className="text-sm font-medium text-muted-foreground">Revenue</CardTitle>
                          <HelpTooltip content="Total sales revenue generated from sold products. Higher revenue indicates strong sales performance." testId="help-revenue" />
                        </CardHeader>
                        <CardContent>
                          <p className="text-2xl font-bold" data-testid="text-kpi-revenue">${((displayTeam.revenue || 0) / 1000000).toFixed(1)}M</p>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                          <CardTitle className="text-sm font-medium text-muted-foreground">Gross Margin</CardTitle>
                          <HelpTooltip content="Profit margin after subtracting cost of goods sold. Higher margins indicate efficient pricing and cost management. Target 20-40%." testId="help-gross-margin" />
                        </CardHeader>
                        <CardContent>
                          <p className="text-2xl font-bold" data-testid="text-kpi-gross-margin">{(displayTeam.grossMargin || 0).toFixed(1)}%</p>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                          <CardTitle className="text-sm font-medium text-muted-foreground">Market Share</CardTitle>
                          <HelpTooltip content="Your percentage of total market sales. Higher market share indicates competitive strength and brand preference." testId="help-market-share" />
                        </CardHeader>
                        <CardContent>
                          <p className="text-2xl font-bold" data-testid="text-kpi-market-share">{(displayTeam.marketShare || 0).toFixed(1)}%</p>
                        </CardContent>
                      </Card>
                    </div>
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="operational" data-testid="accordion-operational">
                  <AccordionTrigger className="hover:no-underline" data-testid="accordion-trigger-operational">
                    <div className="flex flex-col items-start text-left">
                      <div className="font-semibold">Operational Metrics</div>
                      <div className="text-sm text-muted-foreground font-normal">
                        Capacity utilization, service level projection, and logistics efficiency
                      </div>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent>
                    <div className="pt-4 grid grid-cols-3 gap-4">
                      <Card>
                        <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                          <CardTitle className="text-sm font-medium text-muted-foreground">Capacity Utilization</CardTitle>
                          <HelpTooltip content="Percentage of production capacity being used. Target 80-90%. Under-utilization wastes resources, over-utilization (>95%) risks quality issues." testId="help-capacity-utilization" />
                        </CardHeader>
                        <CardContent>
                          <p className="text-2xl font-bold" data-testid="text-kpi-capacity-utilization">{(displayTeam.capacityUtilization || 0).toFixed(1)}%</p>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                          <CardTitle className="text-sm font-medium text-muted-foreground">Projected Service Level</CardTitle>
                          <HelpTooltip content="Ratio of starting inventory for next round to average demand per TDP. Higher values indicate better ability to meet future demand." testId="help-projected-service-level" />
                        </CardHeader>
                        <CardContent>
                          <p className="text-2xl font-bold" data-testid="text-kpi-projected-service-level">{(displayTeam.projectedServiceLevel || 0).toFixed(1)}%</p>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                          <CardTitle className="text-sm font-medium text-muted-foreground">Truck Utilization</CardTitle>
                          <HelpTooltip content="Percentage of booked truck capacity actually used. Higher utilization indicates efficient logistics planning and minimal waste." testId="help-truck-utilization" />
                        </CardHeader>
                        <CardContent>
                          <p className="text-2xl font-bold" data-testid="text-kpi-truck-utilization">{(displayTeam.truckUtilization || 0).toFixed(1)}%</p>
                        </CardContent>
                      </Card>
                    </div>
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="service" data-testid="accordion-service">
                  <AccordionTrigger className="hover:no-underline" data-testid="accordion-trigger-service">
                    <div className="flex flex-col items-start text-left">
                      <div className="font-semibold">Service & Accuracy</div>
                      <div className="text-sm text-muted-foreground font-normal">
                        Customer service, forecast accuracy, inventory management, and spot reliance
                      </div>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent>
                    <div className="pt-4 grid grid-cols-4 gap-4">
                      <Card>
                        <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                          <CardTitle className="text-sm font-medium text-muted-foreground">Service Level</CardTitle>
                          <HelpTooltip content="Percentage of customer demand fulfilled on time. Aim for 95%+ service level to maintain customer satisfaction and market share." testId="help-service-level" />
                        </CardHeader>
                        <CardContent>
                          <p className="text-2xl font-bold" data-testid="text-kpi-service-level">{(displayTeam.serviceLevel || 0).toFixed(1)}%</p>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                          <CardTitle className="text-sm font-medium text-muted-foreground">Forecast Accuracy</CardTitle>
                          <HelpTooltip content="How accurately your forecasts predict actual demand. Higher accuracy (85-95%) leads to better inventory planning and reduced costs." testId="help-forecast-accuracy" />
                        </CardHeader>
                        <CardContent>
                          <p className="text-2xl font-bold" data-testid="text-kpi-forecast-accuracy">{(displayTeam.forecastAccuracy || 0).toFixed(1)}%</p>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                          <CardTitle className="text-sm font-medium text-muted-foreground">Days on Hand</CardTitle>
                          <HelpTooltip content="Average days of inventory on hand. Target 15-30 days. Too low risks stockouts, too high increases holding costs." testId="help-days-on-hand" />
                        </CardHeader>
                        <CardContent>
                          <p className="text-2xl font-bold" data-testid="text-kpi-days-on-hand">{(displayTeam.daysOnHand || 0).toFixed(1)}</p>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                          <CardTitle className="text-sm font-medium text-muted-foreground">Spot Reliance</CardTitle>
                          <HelpTooltip content="Percentage of demand met through spot purchases. Lower is better. High spot reliance indicates poor planning and increases costs." testId="help-spot-reliance" />
                        </CardHeader>
                        <CardContent>
                          <p className="text-2xl font-bold" data-testid="text-kpi-spot-reliance">{(displayTeam.spotReliance || 0).toFixed(1)}%</p>
                        </CardContent>
                      </Card>
                    </div>
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </div>
          )}
        </TabsContent>

        <TabsContent value="competitor" className="mt-6 space-y-6">
          {resultsLoading ? (
            <Card>
              <CardContent className="py-8 text-center">
                <p className="text-muted-foreground">Loading results...</p>
              </CardContent>
            </Card>
          ) : !results || results.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center">
                <p className="text-muted-foreground">No results available for this selection yet.</p>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Performance Comparison Table */}
              <Card>
                <CardHeader>
                  <CardTitle>Team Performance Comparison</CardTitle>
                  <p className="text-sm text-muted-foreground">
                    {viewType === "consolidated" 
                      ? `Consolidated Performance till Round ${selectedRound}` 
                      : `Round ${selectedRound} Performance Comparison`}
                  </p>
                </CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="font-semibold w-40">Metric</TableHead>
                          {sortedResults.map((result: any, index: number) => {
                            const team = teams.find(t => t.id === result.teamId);
                            return (
                              <TableHead key={result.id} className="text-center min-w-[120px]" data-testid={`header-team-${result.teamId}`}>
                                <div className="flex flex-col items-center gap-0.5">
                                  <div className="text-lg font-bold">#{index + 1}</div>
                                  <div className="font-semibold text-sm">{getTeamName(result.teamId)}</div>
                                  <div className="text-xs text-muted-foreground">{team?.isAI ? 'AI' : 'Human'}</div>
                                </div>
                              </TableHead>
                            );
                          })}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        <TableRow>
                          <TableCell className="font-medium">Revenue</TableCell>
                          {sortedResults.map((result: any) => {
                            const values = sortedResults.map(r => r.revenue);
                            const bgColor = getPerformanceColor('revenue', result.revenue, values);
                            return (
                              <TableCell key={`revenue-${result.id}`} className={`text-center ${bgColor}`} data-testid={`cell-revenue-${result.teamId}`}>
                                ${(result.revenue / 1000000).toFixed(2)}M
                              </TableCell>
                            );
                          })}
                        </TableRow>
                        <TableRow>
                          <TableCell className="font-medium">Z-Score Composite</TableCell>
                          {sortedResults.map((result: any) => {
                            const values = sortedResults.map(r => r.zScore);
                            const bgColor = getPerformanceColor('zScore', result.zScore, values);
                            return (
                              <TableCell key={`zscore-${result.id}`} className={`text-center ${bgColor}`} data-testid={`cell-zscore-${result.teamId}`}>
                                {result.zScore.toFixed(2)}
                              </TableCell>
                            );
                          })}
                        </TableRow>
                        <TableRow>
                          <TableCell className="font-medium">Service Level</TableCell>
                          {sortedResults.map((result: any) => {
                            const values = sortedResults.map(r => r.serviceLevel);
                            const bgColor = getPerformanceColor('serviceLevel', result.serviceLevel, values);
                            return (
                              <TableCell key={`service-${result.id}`} className={`text-center ${bgColor}`} data-testid={`cell-service-level-${result.teamId}`}>
                                {result.serviceLevel.toFixed(1)}%
                              </TableCell>
                            );
                          })}
                        </TableRow>
                        <TableRow>
                          <TableCell className="font-medium">Forecast Accuracy</TableCell>
                          {sortedResults.map((result: any) => {
                            const values = sortedResults.map(r => r.forecastAccuracy);
                            const bgColor = getPerformanceColor('forecastAccuracy', result.forecastAccuracy, values);
                            return (
                              <TableCell key={`forecast-${result.id}`} className={`text-center ${bgColor}`} data-testid={`cell-forecast-accuracy-${result.teamId}`}>
                                {result.forecastAccuracy.toFixed(1)}%
                              </TableCell>
                            );
                          })}
                        </TableRow>
                        <TableRow>
                          <TableCell className="font-medium">Gross Margin</TableCell>
                          {sortedResults.map((result: any) => {
                            const values = sortedResults.map(r => r.grossMargin);
                            const bgColor = getPerformanceColor('grossMargin', result.grossMargin, values);
                            return (
                              <TableCell key={`margin-${result.id}`} className={`text-center ${bgColor}`} data-testid={`cell-gross-margin-${result.teamId}`}>
                                {result.grossMargin.toFixed(1)}%
                              </TableCell>
                            );
                          })}
                        </TableRow>
                        <TableRow>
                          <TableCell className="font-medium">Market Share</TableCell>
                          {sortedResults.map((result: any) => {
                            const values = sortedResults.map(r => r.marketShare);
                            const bgColor = getPerformanceColor('marketShare', result.marketShare, values);
                            return (
                              <TableCell key={`market-${result.id}`} className={`text-center ${bgColor}`} data-testid={`cell-market-share-${result.teamId}`}>
                                {result.marketShare.toFixed(1)}%
                              </TableCell>
                            );
                          })}
                        </TableRow>
                        <TableRow>
                          <TableCell className="font-medium">Days on Hand</TableCell>
                          {sortedResults.map((result: any) => {
                            const values = sortedResults.map(r => r.daysOnHand);
                            const bgColor = getPerformanceColor('daysOnHand', result.daysOnHand, values);
                            return (
                              <TableCell key={`doh-${result.id}`} className={`text-center ${bgColor}`} data-testid={`cell-days-on-hand-${result.teamId}`}>
                                {result.daysOnHand.toFixed(1)}
                              </TableCell>
                            );
                          })}
                        </TableRow>
                        <TableRow>
                          <TableCell className="font-medium">Capacity Utilization</TableCell>
                          {sortedResults.map((result: any) => {
                            const values = sortedResults.map(r => r.capacityUtilization);
                            const bgColor = getPerformanceColor('capacityUtilization', result.capacityUtilization, values);
                            return (
                              <TableCell key={`capacity-${result.id}`} className={`text-center ${bgColor}`} data-testid={`cell-capacity-utilization-${result.teamId}`}>
                                {result.capacityUtilization.toFixed(1)}%
                              </TableCell>
                            );
                          })}
                        </TableRow>
                        <TableRow>
                          <TableCell className="font-medium">Projected Service Level</TableCell>
                          {sortedResults.map((result: any) => {
                            const values = sortedResults.map(r => r.projectedServiceLevel);
                            const bgColor = getPerformanceColor('projectedServiceLevel', result.projectedServiceLevel, values);
                            return (
                              <TableCell key={`projected-${result.id}`} className={`text-center ${bgColor}`} data-testid={`cell-projected-service-level-${result.teamId}`}>
                                {result.projectedServiceLevel.toFixed(1)}%
                              </TableCell>
                            );
                          })}
                        </TableRow>
                        <TableRow>
                          <TableCell className="font-medium">Truck Utilization</TableCell>
                          {sortedResults.map((result: any) => {
                            const values = sortedResults.map(r => r.truckUtilization);
                            const bgColor = getPerformanceColor('truckUtilization', result.truckUtilization, values);
                            return (
                              <TableCell key={`truck-${result.id}`} className={`text-center ${bgColor}`} data-testid={`cell-truck-utilization-${result.teamId}`}>
                                {result.truckUtilization.toFixed(1)}%
                              </TableCell>
                            );
                          })}
                        </TableRow>
                        <TableRow>
                          <TableCell className="font-medium">Spot Reliance</TableCell>
                          {sortedResults.map((result: any) => {
                            const values = sortedResults.map(r => r.spotReliance);
                            const bgColor = getPerformanceColor('spotReliance', result.spotReliance, values);
                            return (
                              <TableCell key={`spot-${result.id}`} className={`text-center ${bgColor}`} data-testid={`cell-spot-reliance-${result.teamId}`}>
                                {result.spotReliance.toFixed(1)}%
                              </TableCell>
                            );
                          })}
                        </TableRow>
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>

              {/* Cost and Operational Analysis */}
              <div className="grid grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Cost Breakdown</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Team</TableHead>
                          <TableHead className="text-right">Production</TableHead>
                          <TableHead className="text-right">Fixed Costs</TableHead>
                          <TableHead className="text-right">Variable</TableHead>
                          <TableHead className="text-right">Total COGS</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {sortedResults.slice(0, 5).map((result: any) => {
                          const variableCosts = (result.distributionCost || 0) + (result.inventoryCost || 0);
                          return (
                            <TableRow key={`cost-${result.id}`}>
                              <TableCell>{getTeamName(result.teamId)}</TableCell>
                              <TableCell className="text-right">
                                ${((result.productionCost || 0) / 1000).toFixed(0)}K
                              </TableCell>
                              <TableCell className="text-right">
                                ${((result.fixedCost || 0) / 1000).toFixed(0)}K
                              </TableCell>
                              <TableCell className="text-right">
                                ${(variableCosts / 1000).toFixed(0)}K
                              </TableCell>
                              <TableCell className="text-right font-medium">
                                ${(result.cogs / 1000).toFixed(0)}K
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Operational Metrics</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Team</TableHead>
                          <TableHead className="text-right">Capacity Util.</TableHead>
                          <TableHead className="text-right">Truck Util.</TableHead>
                          <TableHead className="text-right">Spot Reliance</TableHead>
                          <TableHead className="text-right">Z-Score</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {sortedResults.slice(0, 5).map((result: any) => (
                          <TableRow key={`ops-${result.id}`}>
                            <TableCell>{getTeamName(result.teamId)}</TableCell>
                            <TableCell className="text-right">
                              {result.capacityUtilization.toFixed(1)}%
                            </TableCell>
                            <TableCell className="text-right">
                              {result.truckUtilization.toFixed(1)}%
                            </TableCell>
                            <TableCell className="text-right">
                              {result.spotReliance.toFixed(1)}%
                            </TableCell>
                            <TableCell className="text-right">
                              <Badge variant={result.zScore > 0 ? "default" : "secondary"}>
                                {result.zScore.toFixed(2)}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </div>

              {/* Round Summary */}
              <Card>
                <CardHeader>
                  <CardTitle>
                    {viewType === "consolidated" 
                      ? `Summary - Consolidated till Round ${selectedRound}` 
                      : `Round ${selectedRound} Summary`}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-4 gap-4">
                    <div>
                      <p className="text-sm text-muted-foreground">Total Market Revenue</p>
                      <p className="text-2xl font-bold">
                        ${(sortedResults.reduce((sum: number, r: any) => sum + r.revenue, 0) / 1000000).toFixed(1)}M
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Average Gross Margin</p>
                      <p className="text-2xl font-bold">
                        {(sortedResults.reduce((sum: number, r: any) => sum + r.grossMargin, 0) / sortedResults.length).toFixed(1)}%
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Best Service Level</p>
                      <p className="text-2xl font-bold">
                        {Math.max(...sortedResults.map((r: any) => r.serviceLevel)).toFixed(1)}%
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Top Z-Score</p>
                      <p className="text-2xl font-bold">
                        {sortedResults[0]?.zScore.toFixed(2)}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>

        {isAdmin && (
          <TabsContent value="detailed" className="mt-6">
            <DetailedData 
              gameId={gameId}
              currentRound={game.currentRound}
              teams={teams}
            />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
