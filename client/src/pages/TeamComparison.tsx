import { useState, useMemo } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Trophy, Medal, Award } from "lucide-react";
import { NotificationCenter } from "@/components/NotificationCenter";
import type { Game } from "@shared/schema";

interface TeamResult {
  teamId: string;
  teamName: string;
  isAI: boolean;
  revenue: number;
  serviceLevel: number;
  forecastAccuracy: number;
  grossMargin: number;
  daysOnHand: number;
  marketShare: number;
  capacityUtilization: number;
  projectedServiceLevel: number;
  truckUtilization: number;
  spotReliance: number;
  zScore: number;
}

interface ComparisonData {
  round: number;
  totalRounds: number;
  teams: TeamResult[];
  rankings: Array<{ teamId: string; rank: number }>;
}

interface MetricConfig {
  key: keyof TeamResult;
  label: string;
  format: (value: number) => string;
  higherIsBetter: boolean;
}

const metrics: MetricConfig[] = [
  { key: 'revenue', label: 'Revenue', format: (v) => `$${(v / 1000000).toFixed(2)}M`, higherIsBetter: true },
  { key: 'zScore', label: 'Composite Score', format: (v) => v.toFixed(2), higherIsBetter: true },
  { key: 'serviceLevel', label: 'Service Level', format: (v) => `${v.toFixed(1)}%`, higherIsBetter: true },
  { key: 'forecastAccuracy', label: 'Forecast Accuracy', format: (v) => `${v.toFixed(1)}%`, higherIsBetter: true },
  { key: 'grossMargin', label: 'Gross Margin', format: (v) => `${v.toFixed(1)}%`, higherIsBetter: true },
  { key: 'marketShare', label: 'Market Share', format: (v) => `${v.toFixed(1)}%`, higherIsBetter: true },
  { key: 'daysOnHand', label: 'Days on Hand', format: (v) => v.toFixed(1), higherIsBetter: false },
  { key: 'capacityUtilization', label: 'Capacity Utilization', format: (v) => `${v.toFixed(1)}%`, higherIsBetter: true },
  { key: 'projectedServiceLevel', label: 'Projected Service Level', format: (v) => `${v.toFixed(1)}%`, higherIsBetter: true },
  { key: 'truckUtilization', label: 'Truck Utilization', format: (v) => `${v.toFixed(1)}%`, higherIsBetter: true },
  { key: 'spotReliance', label: 'Spot Reliance', format: (v) => `${v.toFixed(1)}%`, higherIsBetter: false },
];

function getColorForValue(value: number, min: number, max: number, higherIsBetter: boolean): string {
  if (min === max) return 'bg-muted';
  
  const normalizedValue = (value - min) / (max - min);
  const percentage = higherIsBetter ? normalizedValue : 1 - normalizedValue;
  
  if (percentage >= 0.8) return 'bg-green-100 dark:bg-green-950';
  if (percentage >= 0.6) return 'bg-green-50 dark:bg-green-900/50';
  if (percentage >= 0.4) return 'bg-yellow-50 dark:bg-yellow-900/50';
  if (percentage >= 0.2) return 'bg-orange-50 dark:bg-orange-900/50';
  return 'bg-red-100 dark:bg-red-950';
}

function getRankBadge(rank: number) {
  if (rank === 1) {
    return <Trophy className="h-5 w-5 text-yellow-500" data-testid="icon-rank-1" />;
  } else if (rank === 2) {
    return <Medal className="h-5 w-5 text-gray-400" data-testid="icon-rank-2" />;
  } else if (rank === 3) {
    return <Award className="h-5 w-5 text-orange-600" data-testid="icon-rank-3" />;
  }
  return <span className="text-sm text-muted-foreground">#{rank}</span>;
}

export default function TeamComparison() {
  const params = useParams();
  const [, navigate] = useLocation();
  const gameId = params.gameId;
  const [selectedRound, setSelectedRound] = useState<number>(1);
  const [sortBy, setSortBy] = useState<'teamName' | 'rank'>('rank');

  const { data: game } = useQuery<Game>({
    queryKey: [`/api/games/${gameId}`],
    enabled: !!gameId,
  });

  const { data: comparisonData, isLoading } = useQuery<ComparisonData>({
    queryKey: [`/api/games/${gameId}/comparison`, selectedRound],
    queryFn: async () => {
      const res = await fetch(`/api/games/${gameId}/comparison?round=${selectedRound}`, {
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to fetch comparison data');
      return res.json();
    },
    enabled: !!gameId && selectedRound > 0,
  });

  const sortedTeams = useMemo(() => {
    if (!comparisonData) return [];
    
    const teamsWithRank = comparisonData.teams.map(team => ({
      ...team,
      rank: comparisonData.rankings.find(r => r.teamId === team.teamId)?.rank || 999,
    }));

    if (sortBy === 'rank') {
      return teamsWithRank.sort((a, b) => a.rank - b.rank);
    } else {
      return teamsWithRank.sort((a, b) => a.teamName.localeCompare(b.teamName));
    }
  }, [comparisonData, sortBy]);

  if (!gameId) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-muted-foreground">Game ID not found</p>
      </div>
    );
  }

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
              <h1 className="font-bold text-lg">{game?.name} - Team Comparison</h1>
              <p className="text-xs text-muted-foreground">
                Compare team performance across all key metrics
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <label className="text-sm text-muted-foreground">Round:</label>
              <Select
                value={selectedRound.toString()}
                onValueChange={(value) => setSelectedRound(parseInt(value))}
              >
                <SelectTrigger className="w-32" data-testid="select-round">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {game && Array.from({ length: game.currentRound }, (_, i) => i + 1).map((round) => (
                    <SelectItem key={round} value={round.toString()}>
                      Round {round}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <NotificationCenter />
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6">
        {isLoading || !comparisonData ? (
          <div className="flex items-center justify-center py-12">
            <p className="text-muted-foreground">Loading comparison data...</p>
          </div>
        ) : (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Round {comparisonData.round} Performance Comparison</CardTitle>
                <div className="flex items-center gap-2">
                  <label className="text-sm text-muted-foreground">Sort by:</label>
                  <Select value={sortBy} onValueChange={(value: any) => setSortBy(value)}>
                    <SelectTrigger className="w-32" data-testid="select-sort">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="rank">Rank</SelectItem>
                      <SelectItem value="teamName">Team Name</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse" data-testid="table-comparison">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left p-3 font-medium sticky left-0 bg-background z-10">
                        Metric
                      </th>
                      {sortedTeams.map((team) => (
                        <th 
                          key={team.teamId} 
                          className="text-center p-3 min-w-[140px]"
                          data-testid={`header-team-${team.teamId}`}
                        >
                          <div className="flex flex-col items-center gap-1">
                            <div className="flex items-center gap-2">
                              {getRankBadge(team.rank)}
                            </div>
                            <div className="font-medium">{team.teamName}</div>
                            <div className="text-xs text-muted-foreground">
                              {team.isAI ? 'AI Team' : 'Human'}
                            </div>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {metrics.map((metric) => {
                      const values = sortedTeams.map(t => t[metric.key] as number);
                      const min = Math.min(...values);
                      const max = Math.max(...values);

                      return (
                        <tr key={metric.key} className="border-b hover-elevate">
                          <td className="p-3 font-medium sticky left-0 bg-background z-10">
                            {metric.label}
                          </td>
                          {sortedTeams.map((team) => {
                            const value = team[metric.key] as number;
                            const colorClass = getColorForValue(value, min, max, metric.higherIsBetter);
                            
                            return (
                              <td
                                key={team.teamId}
                                className={`text-center p-3 ${colorClass}`}
                                data-testid={`cell-${metric.key}-${team.teamId}`}
                              >
                                {metric.format(value)}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="mt-6 flex items-center gap-4 text-sm text-muted-foreground">
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-green-100 dark:bg-green-950 border" />
                  <span>Best Performance</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-yellow-50 dark:bg-yellow-900/50 border" />
                  <span>Average Performance</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-red-100 dark:bg-red-950 border" />
                  <span>Poor Performance</span>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
