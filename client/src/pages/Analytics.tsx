import { useState } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, ArrowUp, ArrowDown, TrendingUp, Trophy, Target } from "lucide-react";
import { NotificationCenter } from "@/components/NotificationCenter";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import type { Game } from "@shared/schema";

const CHART_COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
  "hsl(var(--primary))",
  "hsl(var(--secondary))",
  "hsl(var(--accent))",
];

const KPI_METRICS = [
  { value: "revenue", label: "Revenue" },
  { value: "serviceLevel", label: "Service Level" },
  { value: "grossMargin", label: "Gross Margin" },
  { value: "forecastAccuracy", label: "Forecast Accuracy" },
  { value: "inventoryCost", label: "Inventory Cost" },
  { value: "distributionCost", label: "Distribution Cost" },
  { value: "grossProfit", label: "Gross Profit" },
  { value: "marketShare", label: "Market Share" },
  { value: "capacityUtilization", label: "Capacity Utilization" },
];

export default function Analytics() {
  const params = useParams();
  const [, navigate] = useLocation();
  const gameId = params.gameId;
  const [selectedTeam, setSelectedTeam] = useState<string>("all");
  const [selectedMetric, setSelectedMetric] = useState<string>("revenue");

  const { data: game } = useQuery<Game>({
    queryKey: [`/api/games/${gameId}`],
    enabled: !!gameId,
  });

  const { data: analytics, isLoading } = useQuery({
    queryKey: [`/api/games/${gameId}/analytics`],
    queryFn: async () => {
      const res = await fetch(`/api/games/${gameId}/analytics`, {
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to fetch analytics');
      return res.json();
    },
    enabled: !!gameId,
  });

  if (!gameId) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-muted-foreground">Game ID not found</p>
      </div>
    );
  }

  if (isLoading || !analytics) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-muted-foreground">Loading analytics...</p>
      </div>
    );
  }

  // Prepare data for KPI trends chart
  const kpiTrendsData = (() => {
    const rounds: any[] = [];
    const maxRound = analytics.round;
    
    for (let r = 1; r <= maxRound; r++) {
      const roundData: any = { round: r };
      
      if (selectedTeam === "all") {
        // Show all teams
        analytics.teamTrends.forEach((team: any, index: number) => {
          const roundResult = team.rounds.find((rd: any) => rd.round === r);
          if (roundResult) {
            roundData[team.teamName] = roundResult[selectedMetric];
          }
        });
      } else {
        // Show only selected team
        const team = analytics.teamTrends.find((t: any) => t.teamId === selectedTeam);
        if (team) {
          const roundResult = team.rounds.find((rd: any) => rd.round === r);
          if (roundResult) {
            roundData[team.teamName] = roundResult[selectedMetric];
          }
        }
      }
      
      rounds.push(roundData);
    }
    
    return rounds;
  })();

  // Prepare data for cumulative score chart
  const cumulativeScoreData = (() => {
    const rounds: any[] = [];
    const maxRound = analytics.round;
    
    for (let r = 1; r <= maxRound; r++) {
      const roundData: any = { round: r };
      
      if (selectedTeam === "all") {
        analytics.cumulativeData.forEach((team: any) => {
          const roundResult = team.data.find((rd: any) => rd.round === r);
          if (roundResult) {
            roundData[team.teamName] = roundResult.cumulativeScore;
          }
        });
      } else {
        const team = analytics.cumulativeData.find((t: any) => t.teamId === selectedTeam);
        if (team) {
          const roundResult = team.data.find((rd: any) => rd.round === r);
          if (roundResult) {
            roundData[team.teamName] = roundResult.cumulativeScore;
          }
        }
      }
      
      rounds.push(roundData);
    }
    
    return rounds;
  })();

  // Get teams for line keys
  const teamsForChart = selectedTeam === "all" 
    ? analytics.teamTrends 
    : analytics.teamTrends.filter((t: any) => t.teamId === selectedTeam);

  // Get trend for selected metric
  const getTrendIndicator = (teamId: string) => {
    const trend = analytics.trends.find((t: any) => t.teamId === teamId);
    if (!trend) return null;

    const metricTrendKey = `${selectedMetric}Trend`;
    const trendValue = trend[metricTrendKey];
    
    if (trendValue === undefined || trendValue === 0) return null;

    return {
      value: trendValue,
      isPositive: trendValue > 0,
    };
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between">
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
              <h1 className="font-bold text-lg">{game?.name} - Advanced Analytics</h1>
              <p className="text-xs text-muted-foreground">
                Comprehensive performance insights through Round {analytics.round}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <NotificationCenter />
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 max-w-7xl">
        {/* Controls */}
        <div className="flex flex-wrap gap-4 mb-6">
          <div className="flex-1 min-w-[200px]">
            <label className="text-sm font-medium mb-2 block">Team Filter</label>
            <Select value={selectedTeam} onValueChange={setSelectedTeam}>
              <SelectTrigger data-testid="select-team-filter">
                <SelectValue placeholder="Select team" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Teams</SelectItem>
                {analytics.teamTrends.map((team: any) => (
                  <SelectItem key={team.teamId} value={team.teamId}>
                    {team.teamName} {team.isAI ? "(AI)" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex-1 min-w-[200px]">
            <label className="text-sm font-medium mb-2 block">Metric to Display</label>
            <Select value={selectedMetric} onValueChange={setSelectedMetric}>
              <SelectTrigger data-testid="select-metric">
                <SelectValue placeholder="Select metric" />
              </SelectTrigger>
              <SelectContent>
                {KPI_METRICS.map((metric) => (
                  <SelectItem key={metric.value} value={metric.value}>
                    {metric.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Key Insights */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Top Revenue</CardTitle>
              <Trophy className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {analytics.insights.bestRevenue ? (
                <>
                  <div className="text-2xl font-bold" data-testid="text-best-revenue-value">
                    ${analytics.insights.bestRevenue.value.toLocaleString()}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1" data-testid="text-best-revenue-team">
                    {analytics.insights.bestRevenue.teamName}
                  </p>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">No data</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Top Service Level</CardTitle>
              <Target className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {analytics.insights.bestServiceLevel ? (
                <>
                  <div className="text-2xl font-bold" data-testid="text-best-service-value">
                    {analytics.insights.bestServiceLevel.value.toFixed(1)}%
                  </div>
                  <p className="text-xs text-muted-foreground mt-1" data-testid="text-best-service-team">
                    {analytics.insights.bestServiceLevel.teamName}
                  </p>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">No data</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Top Margin</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {analytics.insights.bestMargin ? (
                <>
                  <div className="text-2xl font-bold" data-testid="text-best-margin-value">
                    {analytics.insights.bestMargin.value.toFixed(1)}%
                  </div>
                  <p className="text-xs text-muted-foreground mt-1" data-testid="text-best-margin-team">
                    {analytics.insights.bestMargin.teamName}
                  </p>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">No data</p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* KPI Trends Line Chart */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>KPI Trends Over Time</CardTitle>
            <CardDescription>
              {KPI_METRICS.find(m => m.value === selectedMetric)?.label} performance across rounds
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={400}>
              <LineChart data={kpiTrendsData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="round" 
                  label={{ value: 'Round', position: 'insideBottom', offset: -5 }}
                />
                <YAxis 
                  label={{ value: KPI_METRICS.find(m => m.value === selectedMetric)?.label || '', angle: -90, position: 'insideLeft' }}
                />
                <Tooltip />
                <Legend />
                {teamsForChart.map((team: any, index: number) => (
                  <Line
                    key={team.teamId}
                    type="monotone"
                    dataKey={team.teamName}
                    stroke={CHART_COLORS[index % CHART_COLORS.length]}
                    strokeWidth={2}
                    dot={{ r: 3 }}
                    activeDot={{ r: 5 }}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Team Performance Bar Chart */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Team Performance Comparison</CardTitle>
            <CardDescription>
              Latest round ({analytics.round}) performance across teams
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={400}>
              <BarChart data={analytics.teamComparison}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="teamName" 
                  angle={-45}
                  textAnchor="end"
                  height={100}
                />
                <YAxis 
                  label={{ value: KPI_METRICS.find(m => m.value === selectedMetric)?.label || '', angle: -90, position: 'insideLeft' }}
                />
                <Tooltip />
                <Legend />
                <Bar 
                  dataKey={selectedMetric} 
                  fill="hsl(var(--primary))"
                  name={KPI_METRICS.find(m => m.value === selectedMetric)?.label}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Cumulative Score Area Chart */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Cumulative Score Progression</CardTitle>
            <CardDescription>
              Total score accumulation over all rounds
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={400}>
              <AreaChart data={cumulativeScoreData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="round" 
                  label={{ value: 'Round', position: 'insideBottom', offset: -5 }}
                />
                <YAxis 
                  label={{ value: 'Cumulative Score', angle: -90, position: 'insideLeft' }}
                />
                <Tooltip />
                <Legend />
                {teamsForChart.map((team: any, index: number) => (
                  <Area
                    key={team.teamId}
                    type="monotone"
                    dataKey={team.teamName}
                    fill={CHART_COLORS[index % CHART_COLORS.length]}
                    stroke={CHART_COLORS[index % CHART_COLORS.length]}
                    fillOpacity={0.3}
                  />
                ))}
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Trend Indicators */}
        <Card>
          <CardHeader>
            <CardTitle>Performance Trends</CardTitle>
            <CardDescription>
              Change from previous round for {KPI_METRICS.find(m => m.value === selectedMetric)?.label}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {analytics.teamTrends.map((team: any) => {
                const trend = getTrendIndicator(team.teamId);
                return (
                  <div 
                    key={team.teamId} 
                    className="p-4 border rounded-md"
                    data-testid={`trend-card-${team.teamId}`}
                  >
                    <div className="font-medium">{team.teamName}</div>
                    {team.isAI && (
                      <span className="text-xs text-muted-foreground">(AI)</span>
                    )}
                    {trend && (
                      <div className={`flex items-center gap-1 mt-2 ${trend.isPositive ? 'text-green-600' : 'text-red-600'}`}>
                        {trend.isPositive ? (
                          <ArrowUp className="h-4 w-4" data-testid={`icon-trend-up-${team.teamId}`} />
                        ) : (
                          <ArrowDown className="h-4 w-4" data-testid={`icon-trend-down-${team.teamId}`} />
                        )}
                        <span className="font-semibold" data-testid={`text-trend-value-${team.teamId}`}>
                          {Math.abs(trend.value).toFixed(1)}%
                        </span>
                      </div>
                    )}
                    {!trend && (
                      <div className="text-sm text-muted-foreground mt-2">
                        No trend data
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
