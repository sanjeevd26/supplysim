import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

interface RoundResultsTabProps {
  gameId: string;
  round: number;
}

export function RoundResultsTab({ gameId, round }: RoundResultsTabProps) {
  const { data: results = [], isLoading } = useQuery({
    queryKey: ['/api/games', gameId, 'results', round],
    queryFn: async () => {
      const res = await fetch(`/api/games/${gameId}/results?round=${round}`, {
        credentials: 'include',
      });
      if (!res.ok) {
        if (res.status === 403) {
          return [];
        }
        throw new Error('Failed to fetch results');
      }
      return res.json();
    },
    enabled: !!gameId,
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
        </CardContent>
      </Card>
    );
  }

  const getTeamName = (teamId: string) => {
    const team = teams.find((t: any) => t.id === teamId);
    return team?.teamName || 'Unknown Team';
  };

  const sortedResults = [...results].sort((a: any, b: any) => b.score - a.score);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Round {round} Results - Team Performance</CardTitle>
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
                  <TableHead className="text-right">Projected Service Level</TableHead>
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
                      {result.projectedServiceLevel.toFixed(1)}%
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

      <Card>
        <CardHeader>
          <CardTitle>Round Summary</CardTitle>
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
    </div>
  );
}