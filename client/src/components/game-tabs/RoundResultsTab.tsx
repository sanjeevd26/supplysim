import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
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

interface RoundResultsTabProps {
  gameId: string;
  round: number;
}

function kpiColor(value: number, good: number, bad: number, higherIsBetter = true): string {
  if (higherIsBetter) {
    if (value >= good) return "text-green-600 dark:text-green-400";
    if (value >= bad) return "text-yellow-600 dark:text-yellow-400";
    return "text-red-600 dark:text-red-400";
  } else {
    if (value <= good) return "text-green-600 dark:text-green-400";
    if (value <= bad) return "text-yellow-600 dark:text-yellow-400";
    return "text-red-600 dark:text-red-400";
  }
}

function TrendIcon({ current, previous }: { current: number; previous: number | undefined }) {
  if (previous === undefined) return null;
  const delta = current - previous;
  if (Math.abs(delta) < 0.01) return <Minus className="inline h-3 w-3 text-muted-foreground ml-1" />;
  if (delta > 0) return <TrendingUp className="inline h-3 w-3 text-green-500 ml-1" />;
  return <TrendingDown className="inline h-3 w-3 text-red-500 ml-1" />;
}

export function RoundResultsTab({ gameId, round }: RoundResultsTabProps) {
  const { data: results = [], isLoading } = useQuery({
    queryKey: ['/api/games', gameId, 'results', round],
    queryFn: async () => {
      const res = await fetch(`/api/games/${gameId}/results?round=${round}`, { credentials: 'include' });
      if (!res.ok) {
        if (res.status === 403) return [];
        throw new Error('Failed to fetch results');
      }
      return res.json();
    },
    enabled: !!gameId,
  });

  const { data: previousResults = [] } = useQuery({
    queryKey: ['/api/games', gameId, 'results', round - 1],
    queryFn: async () => {
      if (round <= 1) return [];
      const res = await fetch(`/api/games/${gameId}/results?round=${round - 1}`, { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!gameId && round > 1,
  });

  const { data: teams = [] } = useQuery<any[]>({
    queryKey: ['/api/games', gameId, 'teams'],
    enabled: !!gameId,
  });

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <p className="text-muted-foreground">Loading round results...</p>
        </CardContent>
      </Card>
    );
  }

  if (!results || results.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <p className="text-muted-foreground">No results available for Round {round} yet.</p>
          <p className="text-sm text-muted-foreground mt-1">Results are published by the admin after each round is processed.</p>
        </CardContent>
      </Card>
    );
  }

  const getTeamName = (teamId: string) => teams.find((t: any) => t.id === teamId)?.teamName || 'Unknown Team';
  const getPreviousResult = (teamId: string) => previousResults.find((r: any) => r.teamId === teamId);
  const sortedResults = [...results].sort((a: any, b: any) => b.zScore - a.zScore);

  const totalRevenue = sortedResults.reduce((sum: number, r: any) => sum + r.revenue, 0);
  const avgServiceLevel = sortedResults.reduce((sum: number, r: any) => sum + r.serviceLevel, 0) / sortedResults.length;
  const avgForecastAccuracy = sortedResults.reduce((sum: number, r: any) => sum + r.forecastAccuracy, 0) / sortedResults.length;
  const avgGrossMargin = sortedResults.reduce((sum: number, r: any) => sum + r.grossMargin, 0) / sortedResults.length;

  return (
    <div className="space-y-6">
      {/* Round Summary KPI cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Total Market Revenue</p>
            <p className="text-2xl font-bold mt-1">${(totalRevenue / 1000000).toFixed(1)}M</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Avg Service Level</p>
            <p className={`text-2xl font-bold mt-1 ${kpiColor(avgServiceLevel, 95, 85)}`}>
              {avgServiceLevel.toFixed(1)}%
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Avg Forecast Accuracy</p>
            <p className={`text-2xl font-bold mt-1 ${kpiColor(avgForecastAccuracy, 85, 70)}`}>
              {avgForecastAccuracy.toFixed(1)}%
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Avg Gross Margin</p>
            <p className={`text-2xl font-bold mt-1 ${kpiColor(avgGrossMargin, 40, 20)}`}>
              {avgGrossMargin.toFixed(1)}%
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main leaderboard */}
      <Card>
        <CardHeader>
          <CardTitle>Round {round} Leaderboard</CardTitle>
          <CardDescription>
            Teams ranked by composite Z-score.{" "}
            {round > 1 && <span className="text-muted-foreground">Trend arrows show change vs Round {round - 1}.</span>}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">Rank</TableHead>
                  <TableHead>Team</TableHead>
                  <TableHead className="text-right">Z-Score</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                  <TableHead className="text-right">Gross Margin</TableHead>
                  <TableHead className="text-right">Service Level</TableHead>
                  <TableHead className="text-right">Forecast Acc.</TableHead>
                  <TableHead className="text-right">Days on Hand</TableHead>
                  <TableHead className="text-right">Market Share</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedResults.map((result: any, index: number) => {
                  const prev = getPreviousResult(result.teamId);
                  return (
                    <TableRow key={result.id} data-testid={`row-result-${result.teamId}`}>
                      <TableCell className="font-medium">
                        <Badge variant={index === 0 ? "default" : index < 3 ? "secondary" : "outline"}>
                          #{index + 1}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-medium">{getTeamName(result.teamId)}</TableCell>
                      <TableCell className="text-right font-semibold">
                        <span className={result.zScore >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}>
                          {result.zScore >= 0 ? "+" : ""}{result.zScore.toFixed(3)}
                        </span>
                        <TrendIcon current={result.zScore} previous={prev?.zScore} />
                      </TableCell>
                      <TableCell className="text-right">
                        ${(result.revenue / 1000000).toFixed(2)}M
                        <TrendIcon current={result.revenue} previous={prev?.revenue} />
                      </TableCell>
                      <TableCell className="text-right">
                        <span className={kpiColor(result.grossMargin, 40, 20)}>
                          {result.grossMargin.toFixed(1)}%
                        </span>
                        <TrendIcon current={result.grossMargin} previous={prev?.grossMargin} />
                      </TableCell>
                      <TableCell className="text-right">
                        <span className={kpiColor(result.serviceLevel, 95, 85)}>
                          {result.serviceLevel.toFixed(1)}%
                        </span>
                        <TrendIcon current={result.serviceLevel} previous={prev?.serviceLevel} />
                      </TableCell>
                      <TableCell className="text-right">
                        <span className={kpiColor(result.forecastAccuracy, 85, 70)}>
                          {result.forecastAccuracy.toFixed(1)}%
                        </span>
                        <TrendIcon current={result.forecastAccuracy} previous={prev?.forecastAccuracy} />
                      </TableCell>
                      <TableCell className="text-right">
                        <span className={kpiColor(result.daysOnHand, 45, 30, false)}>
                          {result.daysOnHand.toFixed(0)}d
                        </span>
                        <TrendIcon current={-result.daysOnHand} previous={prev ? -prev.daysOnHand : undefined} />
                      </TableCell>
                      <TableCell className="text-right">
                        {result.marketShare.toFixed(1)}%
                        <TrendIcon current={result.marketShare} previous={prev?.marketShare} />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Cost & Ops breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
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
                  <TableHead className="text-right">Inventory</TableHead>
                  <TableHead className="text-right">Distribution</TableHead>
                  <TableHead className="text-right">Gross Profit</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedResults.map((result: any) => (
                  <TableRow key={`cost-${result.id}`}>
                    <TableCell className="text-sm">{getTeamName(result.teamId)}</TableCell>
                    <TableCell className="text-right text-sm">${(result.productionCost / 1000).toFixed(0)}K</TableCell>
                    <TableCell className="text-right text-sm">${(result.inventoryCost / 1000).toFixed(0)}K</TableCell>
                    <TableCell className="text-right text-sm">${(result.distributionCost / 1000).toFixed(0)}K</TableCell>
                    <TableCell className="text-right text-sm">
                      <span className={result.grossProfit >= 0 ? "text-green-600 dark:text-green-400 font-medium" : "text-red-600 dark:text-red-400 font-medium"}>
                        ${(result.grossProfit / 1000000).toFixed(2)}M
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Operational Efficiency</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Team</TableHead>
                  <TableHead className="text-right">Capacity Util.</TableHead>
                  <TableHead className="text-right">Truck Util.</TableHead>
                  <TableHead className="text-right">Spot Reliance</TableHead>
                  <TableHead className="text-right">Proj. SL</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedResults.map((result: any) => (
                  <TableRow key={`ops-${result.id}`}>
                    <TableCell className="text-sm">{getTeamName(result.teamId)}</TableCell>
                    <TableCell className="text-right text-sm">
                      <span className={kpiColor(result.capacityUtilization, 80, 60)}>
                        {result.capacityUtilization.toFixed(1)}%
                      </span>
                    </TableCell>
                    <TableCell className="text-right text-sm">
                      <span className={kpiColor(result.truckUtilization, 80, 60)}>
                        {result.truckUtilization.toFixed(1)}%
                      </span>
                    </TableCell>
                    <TableCell className="text-right text-sm">
                      <span className={kpiColor(result.spotReliance, 10, 30, false)}>
                        {result.spotReliance.toFixed(1)}%
                      </span>
                    </TableCell>
                    <TableCell className="text-right text-sm">
                      <span className={kpiColor(result.projectedServiceLevel, 95, 80)}>
                        {result.projectedServiceLevel.toFixed(1)}%
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Color legend */}
      <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-green-500 inline-block" /> Good performance</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-yellow-500 inline-block" /> Needs attention</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500 inline-block" /> Poor performance</span>
        <span className="flex items-center gap-1"><TrendingUp className="h-3 w-3 text-green-500" /> Improved vs last round</span>
        <span className="flex items-center gap-1"><TrendingDown className="h-3 w-3 text-red-500" /> Declined vs last round</span>
      </div>
    </div>
  );
}
