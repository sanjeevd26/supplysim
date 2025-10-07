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

          {/* Company KPIs */}
          {displayTeam && (
            <div className="space-y-6">
              <Card className="bg-primary/5 border-primary/20">
                <CardContent className="py-4">
                  <div className="text-center">
                    <p className="text-sm text-muted-foreground mb-2">
                      {displayTeam?.teamName || 'Select a team'} - {viewType === "consolidated" ? `Consolidated Performance till Round ${selectedRound}` : `Round ${selectedRound} Performance`}
                    </p>
                    <p className="text-4xl font-bold text-primary" data-testid="text-team-score">
                      Score: {(teamKPIs.score || 0).toFixed(2)}
                    </p>
                  </div>
                </CardContent>
              </Card>

              <div className="grid grid-cols-5 gap-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Revenue</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-bold" data-testid="text-kpi-revenue">
                      ${((teamKPIs.revenue || 0) / 1000000).toFixed(1)}M
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Service Level</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-bold" data-testid="text-kpi-service-level">
                      {(teamKPIs.serviceLevel || 0).toFixed(1)}%
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Forecast Accuracy</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-bold" data-testid="text-kpi-forecast-accuracy">
                      {(teamKPIs.forecastAccuracy || 0).toFixed(1)}%
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Gross Margin</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-bold" data-testid="text-kpi-gross-margin">
                      {(teamKPIs.grossMargin || 0).toFixed(1)}%
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Days on Hand</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-bold" data-testid="text-kpi-doh">
                      {(teamKPIs.daysOnHand || 0).toFixed(0)}
                    </p>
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
              {/* Team Performance Table */}
              <Card>
                <CardHeader>
                  <CardTitle>
                    {viewType === "consolidated" 
                      ? `Consolidated Performance till Round ${selectedRound}` 
                      : `Round ${selectedRound} Results - Team Performance`}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-16">Rank</TableHead>
                          <TableHead>Team</TableHead>
                          <TableHead className="text-right">Score</TableHead>
                          <TableHead className="text-right">Revenue</TableHead>
                          <TableHead className="text-right">COGS</TableHead>
                          <TableHead className="text-right">Gross Profit</TableHead>
                          <TableHead className="text-right">Gross Margin</TableHead>
                          <TableHead className="text-right">Service Level</TableHead>
                          <TableHead className="text-right">Forecast Acc.</TableHead>
                          <TableHead className="text-right">DOH</TableHead>
                          <TableHead className="text-right">Market Share</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {sortedResults.map((result: any, index: number) => (
                          <TableRow key={result.id} data-testid={`row-result-${result.teamId}`}>
                            <TableCell className="font-medium">
                              <Badge variant={index === 0 ? "default" : index < 3 ? "secondary" : "outline"}>
                                #{index + 1}
                              </Badge>
                            </TableCell>
                            <TableCell>{getTeamName(result.teamId)}</TableCell>
                            <TableCell className="text-right font-semibold">
                              {result.score.toLocaleString()}
                            </TableCell>
                            <TableCell className="text-right">
                              ${(result.revenue / 1000000).toFixed(2)}M
                            </TableCell>
                            <TableCell className="text-right">
                              ${(result.cogs / 1000000).toFixed(2)}M
                            </TableCell>
                            <TableCell className="text-right">
                              ${(result.grossProfit / 1000000).toFixed(2)}M
                            </TableCell>
                            <TableCell className="text-right">
                              {result.grossMargin.toFixed(1)}%
                            </TableCell>
                            <TableCell className="text-right">
                              {result.serviceLevel.toFixed(1)}%
                            </TableCell>
                            <TableCell className="text-right">
                              {result.forecastAccuracy.toFixed(1)}%
                            </TableCell>
                            <TableCell className="text-right">
                              {result.daysOnHand.toFixed(1)}
                            </TableCell>
                            <TableCell className="text-right">
                              {result.marketShare.toFixed(1)}%
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>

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
