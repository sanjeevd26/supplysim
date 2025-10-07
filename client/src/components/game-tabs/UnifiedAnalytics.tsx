import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { HelpTooltip } from "@/components/HelpTooltip";
import { 
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, 
  Tooltip, Legend, ResponsiveContainer, RadarChart, PolarGrid, 
  PolarAngleAxis, PolarRadiusAxis, Radar 
} from "recharts";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import type { Game, Team } from "@shared/schema";

interface UnifiedAnalyticsProps {
  gameId: string;
  myTeam: Team | undefined;
  game: Game;
}

export function UnifiedAnalytics({ gameId, myTeam, game }: UnifiedAnalyticsProps) {
  const { data: analytics, isLoading: analyticsLoading } = useQuery({
    queryKey: ['/api/games', gameId, 'analytics'],
    enabled: !!gameId,
  });

  const { data: comparison, isLoading: comparisonLoading } = useQuery({
    queryKey: ['/api/games', gameId, 'comparison', game.currentRound],
    queryFn: async () => {
      const res = await fetch(`/api/games/${gameId}/comparison?round=${game.currentRound}`, {
        credentials: "include",
      });
      if (!res.ok) {
        throw new Error(`${res.status}: ${res.statusText}`);
      }
      return res.json();
    },
    enabled: !!gameId && game.currentRound > 0,
  });

  if (analyticsLoading || comparisonLoading) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <p className="text-muted-foreground">Loading analytics...</p>
        </CardContent>
      </Card>
    );
  }

  const teamData = (analytics as any)?.teams?.find((t: any) => t.teamId === myTeam?.id);
  const trendData = teamData?.trends || [];
  const performanceData = teamData?.performance || {};

  return (
    <div className="space-y-6">
      <Tabs defaultValue="company" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="company" data-testid="tab-company-report">Company Report</TabsTrigger>
          <TabsTrigger value="competitor" data-testid="tab-competitor-report">Competitor Report</TabsTrigger>
        </TabsList>

        <TabsContent value="company" className="mt-6 space-y-6">
          {/* Company KPI Overview */}
          {myTeam && (
            <>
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
                        content="Your composite ranking score is a weighted Z-score across key KPIs. Higher scores indicate better overall performance."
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

              {/* Key Performance Indicators */}
              <div className="grid grid-cols-5 gap-4">
                <Card>
                  <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Revenue</CardTitle>
                    <HelpTooltip content="Total sales revenue generated from sold products." testId="help-revenue" />
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-bold" data-testid="text-kpi-revenue">
                      ${((myTeam.revenue || 0) / 1000000).toFixed(1)}M
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Service Level</CardTitle>
                    <HelpTooltip content="Percentage of customer demand fulfilled on time. Aim for 95%+ service level." testId="help-service-level" />
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-bold" data-testid="text-kpi-service-level">
                      {(myTeam.serviceLevel || 0).toFixed(1)}%
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Forecast Accuracy</CardTitle>
                    <HelpTooltip content="How accurately your forecasts predict actual demand. Higher accuracy leads to better planning." testId="help-forecast-accuracy" />
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-bold" data-testid="text-kpi-forecast-accuracy">
                      {(myTeam.forecastAccuracy || 0).toFixed(1)}%
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Gross Margin</CardTitle>
                    <HelpTooltip content="Profit margin after subtracting cost of goods sold. Target 20-40%." testId="help-gross-margin" />
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-bold" data-testid="text-kpi-gross-margin">
                      {(myTeam.grossMargin || 0).toFixed(1)}%
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Days on Hand</CardTitle>
                    <HelpTooltip content="Average inventory days on hand. Lower is better (target 30-60 days)." testId="help-doh" />
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-bold" data-testid="text-kpi-doh">
                      {(myTeam.daysOnHand || 0).toFixed(0)}
                    </p>
                  </CardContent>
                </Card>
              </div>

              {/* Performance Trends */}
              <div className="grid grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Revenue & Margin Trends</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <LineChart data={trendData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="round" />
                        <YAxis yAxisId="left" />
                        <YAxis yAxisId="right" orientation="right" />
                        <Tooltip />
                        <Legend />
                        <Line yAxisId="left" type="monotone" dataKey="revenue" stroke="#8b5cf6" name="Revenue ($M)" strokeWidth={2} />
                        <Line yAxisId="right" type="monotone" dataKey="grossMargin" stroke="#10b981" name="Gross Margin %" strokeWidth={2} />
                      </LineChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Service Level & Forecast Accuracy</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <LineChart data={trendData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="round" />
                        <YAxis />
                        <Tooltip formatter={(value: number) => `${value.toFixed(1)}%`} />
                        <Legend />
                        <Line type="monotone" dataKey="serviceLevel" stroke="#3b82f6" name="Service Level %" strokeWidth={2} />
                        <Line type="monotone" dataKey="forecastAccuracy" stroke="#f59e0b" name="Forecast Accuracy %" strokeWidth={2} />
                      </LineChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Inventory Metrics</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={trendData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="round" />
                        <YAxis />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="daysOnHand" fill="#8b5cf6" name="Days on Hand" />
                        <Bar dataKey="inventoryCost" fill="#ec4899" name="Inventory Cost ($K)" />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Market Performance</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <LineChart data={trendData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="round" />
                        <YAxis />
                        <Tooltip formatter={(value: number) => `${value.toFixed(1)}%`} />
                        <Legend />
                        <Line type="monotone" dataKey="marketShare" stroke="#10b981" name="Market Share %" strokeWidth={2} />
                        <Line type="monotone" dataKey="capacityUtilization" stroke="#f59e0b" name="Capacity Utilization %" strokeWidth={2} />
                      </LineChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              </div>

              {/* Performance Radar */}
              {performanceData && Object.keys(performanceData).length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle>Performance Overview</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={400}>
                      <RadarChart data={[performanceData]}>
                        <PolarGrid />
                        <PolarAngleAxis dataKey="metric" />
                        <PolarRadiusAxis angle={90} domain={[0, 100]} />
                        <Radar name="Performance" dataKey="value" stroke="#8b5cf6" fill="#8b5cf6" fillOpacity={0.6} />
                        <Tooltip />
                      </RadarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </TabsContent>

        <TabsContent value="competitor" className="mt-6 space-y-6">
          {(comparison as any)?.teams && (
            <>
              {/* Competitor Rankings Table */}
              <Card>
                <CardHeader>
                  <CardTitle>Team Rankings & Performance</CardTitle>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-16">Rank</TableHead>
                        <TableHead>Team</TableHead>
                        <TableHead className="text-right">Score</TableHead>
                        <TableHead className="text-right">Revenue</TableHead>
                        <TableHead className="text-right">Gross Margin</TableHead>
                        <TableHead className="text-right">Service Level</TableHead>
                        <TableHead className="text-right">Forecast Accuracy</TableHead>
                        <TableHead className="text-right">Market Share</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {[...(comparison as any).teams]
                        .sort((a: any, b: any) => b.ranking - a.ranking)
                        .map((team: any, index: number) => (
                          <TableRow key={team.teamId} className={team.teamId === myTeam?.id ? 'bg-primary/10' : ''}>
                            <TableCell className="font-medium">{index + 1}</TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                {team.teamName}
                                {team.isAI && <Badge variant="secondary">AI</Badge>}
                                {team.teamId === myTeam?.id && <Badge variant="default">You</Badge>}
                              </div>
                            </TableCell>
                            <TableCell className="text-right font-medium">{team.ranking.toFixed(2)}</TableCell>
                            <TableCell className="text-right">${(team.revenue / 1000000).toFixed(2)}M</TableCell>
                            <TableCell className="text-right">{team.grossMargin.toFixed(1)}%</TableCell>
                            <TableCell className="text-right">{team.serviceLevel.toFixed(1)}%</TableCell>
                            <TableCell className="text-right">{team.forecastAccuracy.toFixed(1)}%</TableCell>
                            <TableCell className="text-right">{team.marketShare.toFixed(1)}%</TableCell>
                          </TableRow>
                        ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              {/* Competitive Metrics Charts */}
              <div className="grid grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Revenue Comparison</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={[...(comparison as any).teams].sort((a: any, b: any) => b.revenue - a.revenue)}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="teamName" angle={-45} textAnchor="end" height={80} />
                        <YAxis />
                        <Tooltip formatter={(value: number) => `$${(value / 1000000).toFixed(2)}M`} />
                        <Bar dataKey="revenue" fill="#8b5cf6" />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Gross Margin Comparison</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={[...(comparison as any).teams].sort((a: any, b: any) => b.grossMargin - a.grossMargin)}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="teamName" angle={-45} textAnchor="end" height={80} />
                        <YAxis />
                        <Tooltip formatter={(value: number) => `${value.toFixed(1)}%`} />
                        <Bar dataKey="grossMargin" fill="#10b981" />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Service Level Comparison</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={[...(comparison as any).teams].sort((a: any, b: any) => b.serviceLevel - a.serviceLevel)}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="teamName" angle={-45} textAnchor="end" height={80} />
                        <YAxis domain={[0, 100]} />
                        <Tooltip formatter={(value: number) => `${value.toFixed(1)}%`} />
                        <Bar dataKey="serviceLevel" fill="#3b82f6" />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Market Share Distribution</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={[...(comparison as any).teams].sort((a: any, b: any) => b.marketShare - a.marketShare)}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="teamName" angle={-45} textAnchor="end" height={80} />
                        <YAxis />
                        <Tooltip formatter={(value: number) => `${value.toFixed(1)}%`} />
                        <Bar dataKey="marketShare" fill="#f59e0b" />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              </div>
            </>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
