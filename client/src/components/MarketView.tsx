import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendingUp, Users, DollarSign, Package } from "lucide-react";

interface MarketData {
  totalRevenue: number;
  totalDemand: number;
  avgServiceLevel: number;
  avgForecastAccuracy: number;
  avgGrossMargin: number;
  avgDaysOnHand: number;
  avgCapacityUtilization: number;
  avgCostToServe: number;
  avgPriceRealization: number;
  avgSpotReliance: number;
  teamCount: number;
}

interface TeamResult {
  teamId: string;
  teamName: string;
  isAI: boolean;
  revenue: number;
  serviceLevel: number;
  grossMargin: number;
  marketShare: number;
  zScore: number;
}

interface MarketViewProps {
  round: number;
  marketData: MarketData;
  teamResults: TeamResult[];
}

export function MarketView({ round, marketData, teamResults }: MarketViewProps) {
  const sortedByRevenue = [...teamResults].sort((a, b) => b.revenue - a.revenue);
  const sortedByScore = [...teamResults].sort((a, b) => b.zScore - a.zScore);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold mb-2">Market Overview - Round {round}</h2>
        <p className="text-sm text-muted-foreground">Industry-wide performance metrics and competitive landscape</p>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Market Revenue</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-market-revenue">
              ${(marketData.totalRevenue / 1000000).toFixed(1)}M
            </div>
            <p className="text-xs text-muted-foreground">{marketData.teamCount} competitors</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Service Level</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-market-service">
              {marketData.avgServiceLevel.toFixed(1)}%
            </div>
            <p className="text-xs text-muted-foreground">Market average</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Gross Margin</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-market-margin">
              {marketData.avgGrossMargin.toFixed(1)}%
            </div>
            <p className="text-xs text-muted-foreground">Industry standard</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Forecast Accuracy</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-market-forecast">
              {marketData.avgForecastAccuracy.toFixed(1)}%
            </div>
            <p className="text-xs text-muted-foreground">Planning precision</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Revenue Leaderboard</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {sortedByRevenue.map((team, index) => (
                <div key={team.teamId} className="flex items-center justify-between" data-testid={`leaderboard-revenue-${team.teamId}`}>
                  <div className="flex items-center gap-3">
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                      index === 0 ? 'bg-yellow-500 text-white' : 
                      index === 1 ? 'bg-gray-400 text-white' : 
                      index === 2 ? 'bg-orange-600 text-white' : 
                      'bg-muted text-muted-foreground'
                    }`}>
                      {index + 1}
                    </div>
                    <div>
                      <p className="font-medium">{team.teamName}</p>
                      <p className="text-xs text-muted-foreground">{team.isAI ? 'AI Team' : 'Human Team'}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-bold">${(team.revenue / 1000000).toFixed(2)}M</p>
                    <p className="text-xs text-muted-foreground">{team.marketShare.toFixed(1)}% share</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Performance Rankings (Z-Score)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {sortedByScore.map((team, index) => (
                <div key={team.teamId} className="flex items-center justify-between" data-testid={`leaderboard-score-${team.teamId}`}>
                  <div className="flex items-center gap-3">
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                      index === 0 ? 'bg-yellow-500 text-white' : 
                      index === 1 ? 'bg-gray-400 text-white' : 
                      index === 2 ? 'bg-orange-600 text-white' : 
                      'bg-muted text-muted-foreground'
                    }`}>
                      {index + 1}
                    </div>
                    <div>
                      <p className="font-medium">{team.teamName}</p>
                      <p className="text-xs text-muted-foreground">
                        {team.serviceLevel.toFixed(0)}% SL | {team.grossMargin.toFixed(0)}% GM
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-bold">{team.zScore.toFixed(2)}</p>
                    <p className="text-xs text-muted-foreground">Composite score</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Market Operational Metrics</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-5 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Days on Hand</p>
              <p className="text-xl font-bold" data-testid="text-market-doh">{marketData.avgDaysOnHand.toFixed(1)}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Capacity Utilization</p>
              <p className="text-xl font-bold" data-testid="text-market-capacity">{marketData.avgCapacityUtilization.toFixed(1)}%</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Cost to Serve</p>
              <p className="text-xl font-bold" data-testid="text-market-cost-serve">${marketData.avgCostToServe.toFixed(2)}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Price Realization</p>
              <p className="text-xl font-bold" data-testid="text-market-price">{marketData.avgPriceRealization.toFixed(1)}%</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Spot Reliance</p>
              <p className="text-xl font-bold" data-testid="text-market-spot">{marketData.avgSpotReliance.toFixed(1)}%</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
