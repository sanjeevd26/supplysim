import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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

  const roundOptions = Array.from({ length: game.currentRound }, (_, i) => i + 1);
  const isAdmin = user.role?.toLowerCase() === 'admin';
  const displayTeamId = isAdmin ? selectedTeamId : myTeam?.id;
  const displayTeam = teams.find(t => t.id === displayTeamId);

  const getTeamName = (teamId: string) => {
    const team = teams.find(t => t.id === teamId);
    return team?.teamName || 'Unknown Team';
  };

  const sortedResults = [...results].sort((a: any, b: any) => b.score - a.score);
  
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

  return (
    <div className="space-y-6">
      {/* Round Filter */}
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

      <Tabs defaultValue="company" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="company" data-testid="tab-company-report">Company Report</TabsTrigger>
          <TabsTrigger value="competitor" data-testid="tab-competitor-report">Competitor Report</TabsTrigger>
        </TabsList>

        <TabsContent value="company" className="mt-6 space-y-6">
          {/* Team Filter for Admins */}
          {isAdmin && (
            <Card>
              <CardHeader className="pb-4">
                <CardTitle>Team Selection</CardTitle>
              </CardHeader>
              <CardContent>
                <Select value={selectedTeamId} onValueChange={setSelectedTeamId}>
                  <SelectTrigger className="w-64" data-testid="select-team">
                    <SelectValue placeholder="Select a team" />
                  </SelectTrigger>
                  <SelectContent>
                    {teams.map(team => (
                      <SelectItem key={team.id} value={team.id} data-testid={`option-team-${team.id}`}>
                        {team.teamName} {team.isAI ? '(AI)' : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </CardContent>
            </Card>
          )}

          {/* Company KPIs from Dashboard */}
          {displayTeam && (
            <div className="space-y-4">
              <Card className="bg-primary/5 border-primary/20">
                <CardContent className="py-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div>
                        <p className="text-sm text-muted-foreground">Team Ranking Score (Z-Score Composite)</p>
                        <p className="text-4xl font-bold text-primary" data-testid="text-cumulative-score">
                          {(displayTeam.cumulativeScore || 0).toFixed(2)}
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
                    <p className="text-2xl font-bold" data-testid="text-kpi-revenue">${((displayTeam.revenue || 0) / 1000000).toFixed(1)}M</p>
                  </CardContent>
                </Card>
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
                    <CardTitle className="text-sm font-medium text-muted-foreground">Gross Margin</CardTitle>
                    <HelpTooltip content="Profit margin after subtracting cost of goods sold. Higher margins indicate efficient pricing and cost management. Target 20-40%." testId="help-gross-margin" />
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-bold" data-testid="text-kpi-gross-margin">{(displayTeam.grossMargin || 0).toFixed(1)}%</p>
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
              </div>
              
              <div className="grid grid-cols-5 gap-4">
                <Card>
                  <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Market Share</CardTitle>
                    <HelpTooltip content="Your percentage of total market sales. Higher market share indicates competitive strength and brand preference." testId="help-market-share" />
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-bold" data-testid="text-kpi-market-share">{(displayTeam.marketShare || 0).toFixed(1)}%</p>
                  </CardContent>
                </Card>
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
                    <CardTitle className="text-sm font-medium text-muted-foreground">Cost-to-Serve</CardTitle>
                    <HelpTooltip content="Average cost to deliver products to customers. Lower costs indicate efficient distribution and logistics management." testId="help-cost-to-serve" />
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-bold" data-testid="text-kpi-cost-to-serve">${(displayTeam.costToServe || 0).toFixed(2)}</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Price Realization</CardTitle>
                    <HelpTooltip content="Percentage of list price actually received. Higher realization indicates effective pricing power and minimal discounting." testId="help-price-realization" />
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-bold" data-testid="text-kpi-price-realization">{(displayTeam.priceRealization || 0).toFixed(1)}%</p>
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
              {/* Team Performance - KPI Cards */}
              <div className="space-y-8">
                {sortedResults.map((result: any, index: number) => (
                  <div key={result.id} className="space-y-4">
                    <div className="flex items-center gap-3">
                      <Badge variant={index === 0 ? "default" : index < 3 ? "secondary" : "outline"} className="text-base px-3 py-1">
                        #{index + 1}
                      </Badge>
                      <h3 className="text-xl font-semibold" data-testid={`text-team-name-${result.teamId}`}>
                        {getTeamName(result.teamId)}
                      </h3>
                    </div>
                    
                    {/* Highlighted Team Ranking Score */}
                    <Card className="bg-primary/5 border-primary/20">
                      <CardContent className="py-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div>
                              <p className="text-sm text-muted-foreground">Team Ranking Score</p>
                              <p className="text-3xl font-bold text-primary" data-testid={`text-score-${result.teamId}`}>
                                {result.score.toLocaleString()}
                              </p>
                            </div>
                            <HelpTooltip 
                              content="Overall performance score based on balanced assessment of revenue, service level, and cost efficiency. Higher score indicates better overall performance."
                              testId={`help-score-${result.teamId}`}
                            />
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                    
                    {/* First row of 5 KPIs */}
                    <div className="grid grid-cols-5 gap-4">
                      <Card>
                        <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                          <CardTitle className="text-sm font-medium text-muted-foreground">Revenue</CardTitle>
                          <HelpTooltip content="Total sales revenue generated. Driven by market demand, pricing strategy, and service level performance." testId={`help-revenue-${result.teamId}`} />
                        </CardHeader>
                        <CardContent>
                          <p className="text-2xl font-bold" data-testid={`text-revenue-${result.teamId}`}>${(result.revenue / 1000000).toFixed(2)}M</p>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                          <CardTitle className="text-sm font-medium text-muted-foreground">Service Level</CardTitle>
                          <HelpTooltip content="Percentage of customer demand fulfilled on time. Aim for 95%+ service level to maintain customer satisfaction and market share." testId={`help-service-level-${result.teamId}`} />
                        </CardHeader>
                        <CardContent>
                          <p className="text-2xl font-bold" data-testid={`text-service-level-${result.teamId}`}>{result.serviceLevel.toFixed(1)}%</p>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                          <CardTitle className="text-sm font-medium text-muted-foreground">Forecast Accuracy</CardTitle>
                          <HelpTooltip content="How accurately your forecasts predict actual demand. Higher accuracy (85-95%) leads to better inventory planning and reduced costs." testId={`help-forecast-accuracy-${result.teamId}`} />
                        </CardHeader>
                        <CardContent>
                          <p className="text-2xl font-bold" data-testid={`text-forecast-accuracy-${result.teamId}`}>{result.forecastAccuracy.toFixed(1)}%</p>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                          <CardTitle className="text-sm font-medium text-muted-foreground">Gross Margin</CardTitle>
                          <HelpTooltip content="Profit margin after subtracting cost of goods sold. Higher margins indicate efficient pricing and cost management. Target 20-40%." testId={`help-gross-margin-${result.teamId}`} />
                        </CardHeader>
                        <CardContent>
                          <p className="text-2xl font-bold" data-testid={`text-gross-margin-${result.teamId}`}>{result.grossMargin.toFixed(1)}%</p>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                          <CardTitle className="text-sm font-medium text-muted-foreground">Days on Hand</CardTitle>
                          <HelpTooltip content="Average days of inventory on hand. Target 15-30 days. Too low risks stockouts, too high increases holding costs." testId={`help-days-on-hand-${result.teamId}`} />
                        </CardHeader>
                        <CardContent>
                          <p className="text-2xl font-bold" data-testid={`text-days-on-hand-${result.teamId}`}>{result.daysOnHand.toFixed(1)}</p>
                        </CardContent>
                      </Card>
                    </div>
                    
                    {/* Second row of 5 KPIs */}
                    <div className="grid grid-cols-5 gap-4">
                      <Card>
                        <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                          <CardTitle className="text-sm font-medium text-muted-foreground">Market Share</CardTitle>
                          <HelpTooltip content="Your percentage of total market sales. Higher market share indicates competitive strength and brand preference." testId={`help-market-share-${result.teamId}`} />
                        </CardHeader>
                        <CardContent>
                          <p className="text-2xl font-bold" data-testid={`text-market-share-${result.teamId}`}>{result.marketShare.toFixed(1)}%</p>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                          <CardTitle className="text-sm font-medium text-muted-foreground">Capacity Utilization</CardTitle>
                          <HelpTooltip content="Percentage of production capacity being used. Target 80-90%. Under-utilization wastes resources, over-utilization (>95%) risks quality issues." testId={`help-capacity-utilization-${result.teamId}`} />
                        </CardHeader>
                        <CardContent>
                          <p className="text-2xl font-bold" data-testid={`text-capacity-utilization-${result.teamId}`}>{result.capacityUtilization.toFixed(1)}%</p>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                          <CardTitle className="text-sm font-medium text-muted-foreground">Cost-to-Serve</CardTitle>
                          <HelpTooltip content="Average cost to deliver products to customers. Lower costs indicate efficient distribution and logistics management." testId={`help-cost-to-serve-${result.teamId}`} />
                        </CardHeader>
                        <CardContent>
                          <p className="text-2xl font-bold" data-testid={`text-cost-to-serve-${result.teamId}`}>${result.costToServe.toFixed(2)}</p>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                          <CardTitle className="text-sm font-medium text-muted-foreground">Price Realization</CardTitle>
                          <HelpTooltip content="Percentage of list price actually received. Higher realization indicates effective pricing power and minimal discounting." testId={`help-price-realization-${result.teamId}`} />
                        </CardHeader>
                        <CardContent>
                          <p className="text-2xl font-bold" data-testid={`text-price-realization-${result.teamId}`}>{result.priceRealization.toFixed(1)}%</p>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                          <CardTitle className="text-sm font-medium text-muted-foreground">Spot Reliance</CardTitle>
                          <HelpTooltip content="Percentage of demand met through spot purchases. Lower is better. High spot reliance indicates poor planning and increases costs." testId={`help-spot-reliance-${result.teamId}`} />
                        </CardHeader>
                        <CardContent>
                          <p className="text-2xl font-bold" data-testid={`text-spot-reliance-${result.teamId}`}>{result.spotReliance.toFixed(1)}%</p>
                        </CardContent>
                      </Card>
                    </div>
                  </div>
                ))}
              </div>

              {/* Cost and Operational Analysis */}
              <div className="grid grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Cost Analysis</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Team</TableHead>
                          <TableHead className="text-right">Inventory Cost</TableHead>
                          <TableHead className="text-right">Distribution Cost</TableHead>
                          <TableHead className="text-right">Cost to Serve</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {sortedResults.slice(0, 5).map((result: any) => (
                          <TableRow key={`cost-${result.id}`}>
                            <TableCell>{getTeamName(result.teamId)}</TableCell>
                            <TableCell className="text-right">
                              ${(result.inventoryCost / 1000).toFixed(0)}K
                            </TableCell>
                            <TableCell className="text-right">
                              ${(result.distributionCost / 1000).toFixed(0)}K
                            </TableCell>
                            <TableCell className="text-right">
                              ${result.costToServe.toFixed(2)}
                            </TableCell>
                          </TableRow>
                        ))}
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
                          <TableHead className="text-right">Price Real.</TableHead>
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
                              {result.priceRealization.toFixed(1)}%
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
                      <p className="text-sm text-muted-foreground">Top Score</p>
                      <p className="text-2xl font-bold">
                        {sortedResults[0]?.score.toLocaleString()}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
