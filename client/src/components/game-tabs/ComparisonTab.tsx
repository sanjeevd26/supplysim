import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

interface ComparisonTabProps {
  gameId: string;
}

export function ComparisonTab({ gameId }: ComparisonTabProps) {
  const { data: comparison, isLoading } = useQuery({
    queryKey: ['/api/games', gameId, 'comparison'],
    enabled: !!gameId,
  });

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <p className="text-muted-foreground">Loading comparison data...</p>
        </CardContent>
      </Card>
    );
  }

  if (!comparison || !comparison.teams) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <p className="text-muted-foreground">No comparison data available yet.</p>
        </CardContent>
      </Card>
    );
  }

  const sortedTeams = [...comparison.teams].sort((a, b) => b.ranking - a.ranking);

  const getTrendIcon = (value: number) => {
    if (value > 0) return <TrendingUp className="h-4 w-4 text-green-500" />;
    if (value < 0) return <TrendingDown className="h-4 w-4 text-red-500" />;
    return <Minus className="h-4 w-4 text-gray-400" />;
  };

  const formatCurrency = (value: number) => {
    return `$${(value / 1000000).toFixed(2)}M`;
  };

  const formatPercentage = (value: number) => {
    return `${value.toFixed(1)}%`;
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Team Rankings</CardTitle>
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
                <TableHead className="text-right">Market Share</TableHead>
                <TableHead className="text-right">Trend</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedTeams.map((team, index) => (
                <TableRow key={team.teamId} data-testid={`row-team-${team.teamId}`}>
                  <TableCell className="font-medium">
                    <Badge variant={index === 0 ? "default" : index < 3 ? "secondary" : "outline"}>
                      #{index + 1}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {team.teamName}
                      {team.isAI && <Badge variant="outline" className="text-xs">AI</Badge>}
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-semibold" data-testid={`text-score-${team.teamId}`}>
                    {team.cumulativeScore.toFixed(2)}
                  </TableCell>
                  <TableCell className="text-right" data-testid={`text-revenue-${team.teamId}`}>
                    {formatCurrency(team.revenue)}
                  </TableCell>
                  <TableCell className="text-right" data-testid={`text-margin-${team.teamId}`}>
                    {formatPercentage(team.grossMargin)}
                  </TableCell>
                  <TableCell className="text-right" data-testid={`text-service-${team.teamId}`}>
                    {formatPercentage(team.serviceLevel)}
                  </TableCell>
                  <TableCell className="text-right" data-testid={`text-market-${team.teamId}`}>
                    {formatPercentage(team.marketShare)}
                  </TableCell>
                  <TableCell className="text-right">
                    {getTrendIcon(team.rankChange || 0)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {comparison.marketStats && (
        <div className="grid grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Total Market Revenue</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold" data-testid="text-total-market-revenue">
                {formatCurrency(comparison.marketStats.totalRevenue)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Average Margin</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold" data-testid="text-avg-margin">
                {formatPercentage(comparison.marketStats.avgMargin)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Best Service Level</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold" data-testid="text-best-service">
                {formatPercentage(comparison.marketStats.bestServiceLevel)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Market Competition</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold" data-testid="text-competition">
                {comparison.marketStats.competitionLevel || "High"}
              </p>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}