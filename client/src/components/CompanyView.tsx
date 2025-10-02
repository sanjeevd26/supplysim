import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendingUp, TrendingDown, Minus, DollarSign, Package, Target, Truck, Factory, PieChart } from "lucide-react";

interface TeamResult {
  teamId: string;
  teamName: string;
  isAI: boolean;
  revenue: number;
  cogs: number;
  serviceLevel: number;
  forecastAccuracy: number;
  inventoryCost: number;
  distributionCost: number;
  grossProfit: number;
  grossMargin: number;
  daysOnHand: number;
  marketShare: number;
  capacityUtilization: number;
  costToServe: number;
  priceRealization: number;
  spotReliance: number;
  zScore: number;
}

interface MarketData {
  avgServiceLevel: number;
  avgForecastAccuracy: number;
  avgGrossMargin: number;
  avgDaysOnHand: number;
  avgCapacityUtilization: number;
  avgCostToServe: number;
  avgPriceRealization: number;
  avgSpotReliance: number;
}

interface CompanyViewProps {
  round: number;
  teamResult: TeamResult;
  marketData: MarketData;
}

function ComparisonIndicator({ value, marketAvg }: { value: number; marketAvg: number }) {
  const diff = value - marketAvg;
  const isPositive = diff > 0;
  const isNeutral = Math.abs(diff) < 0.1;

  if (isNeutral) {
    return (
      <div className="flex items-center gap-1 text-muted-foreground">
        <Minus className="h-3 w-3" />
        <span className="text-xs">At market</span>
      </div>
    );
  }

  return (
    <div className={`flex items-center gap-1 ${isPositive ? 'text-green-600' : 'text-red-600'}`}>
      {isPositive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
      <span className="text-xs">
        {isPositive ? '+' : ''}{diff.toFixed(1)}% vs market
      </span>
    </div>
  );
}

export function CompanyView({ round, teamResult, marketData }: CompanyViewProps) {
  const totalCosts = teamResult.cogs + teamResult.inventoryCost + teamResult.distributionCost;
  const netProfit = teamResult.revenue - totalCosts;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold mb-2">{teamResult.teamName} - Round {round} Performance</h2>
        <p className="text-sm text-muted-foreground">Detailed performance analysis and market comparison</p>
      </div>

      <Card className="bg-primary/5 border-primary/20">
        <CardContent className="py-4">
          <div className="grid grid-cols-4 gap-6">
            <div>
              <p className="text-sm text-muted-foreground">Revenue</p>
              <p className="text-3xl font-bold text-primary" data-testid="text-company-revenue">
                ${(teamResult.revenue / 1000000).toFixed(2)}M
              </p>
              <p className="text-xs text-muted-foreground mt-1">{teamResult.marketShare.toFixed(1)}% market share</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Gross Profit</p>
              <p className="text-3xl font-bold" data-testid="text-company-gross-profit">
                ${(teamResult.grossProfit / 1000000).toFixed(2)}M
              </p>
              <p className="text-xs text-muted-foreground mt-1">{teamResult.grossMargin.toFixed(1)}% margin</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Net Profit</p>
              <p className="text-3xl font-bold" data-testid="text-company-net-profit">
                ${(netProfit / 1000000).toFixed(2)}M
              </p>
              <p className="text-xs text-muted-foreground mt-1">{((netProfit / teamResult.revenue) * 100).toFixed(1)}% margin</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Z-Score Rank</p>
              <p className="text-3xl font-bold" data-testid="text-company-zscore">
                {teamResult.zScore.toFixed(2)}
              </p>
              <p className="text-xs text-muted-foreground mt-1">Composite performance</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Package className="h-4 w-4" />
              Service & Accuracy Metrics
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="flex justify-between items-start mb-1">
                <p className="text-sm font-medium">Service Level</p>
                <p className="text-xl font-bold" data-testid="text-company-service-level">
                  {teamResult.serviceLevel.toFixed(1)}%
                </p>
              </div>
              <ComparisonIndicator value={teamResult.serviceLevel} marketAvg={marketData.avgServiceLevel} />
            </div>
            <div>
              <div className="flex justify-between items-start mb-1">
                <p className="text-sm font-medium">Forecast Accuracy</p>
                <p className="text-xl font-bold" data-testid="text-company-forecast-accuracy">
                  {teamResult.forecastAccuracy.toFixed(1)}%
                </p>
              </div>
              <ComparisonIndicator value={teamResult.forecastAccuracy} marketAvg={marketData.avgForecastAccuracy} />
            </div>
            <div>
              <div className="flex justify-between items-start mb-1">
                <p className="text-sm font-medium">Days on Hand</p>
                <p className="text-xl font-bold" data-testid="text-company-doh">
                  {teamResult.daysOnHand.toFixed(1)}
                </p>
              </div>
              <ComparisonIndicator value={teamResult.daysOnHand} marketAvg={marketData.avgDaysOnHand} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Factory className="h-4 w-4" />
              Operational Efficiency
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="flex justify-between items-start mb-1">
                <p className="text-sm font-medium">Capacity Utilization</p>
                <p className="text-xl font-bold" data-testid="text-company-capacity-util">
                  {teamResult.capacityUtilization.toFixed(1)}%
                </p>
              </div>
              <ComparisonIndicator value={teamResult.capacityUtilization} marketAvg={marketData.avgCapacityUtilization} />
            </div>
            <div>
              <div className="flex justify-between items-start mb-1">
                <p className="text-sm font-medium">Cost to Serve</p>
                <p className="text-xl font-bold" data-testid="text-company-cost-serve">
                  ${teamResult.costToServe.toFixed(2)}
                </p>
              </div>
              <ComparisonIndicator value={-teamResult.costToServe} marketAvg={-marketData.avgCostToServe} />
            </div>
            <div>
              <div className="flex justify-between items-start mb-1">
                <p className="text-sm font-medium">Spot Reliance</p>
                <p className="text-xl font-bold" data-testid="text-company-spot-reliance">
                  {teamResult.spotReliance.toFixed(1)}%
                </p>
              </div>
              <ComparisonIndicator value={-teamResult.spotReliance} marketAvg={-marketData.avgSpotReliance} />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <DollarSign className="h-4 w-4" />
            Financial Breakdown
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-sm">Revenue</span>
              <span className="font-bold" data-testid="text-company-revenue-detail">
                ${(teamResult.revenue / 1000000).toFixed(2)}M
              </span>
            </div>
            <div className="flex justify-between items-center text-red-600">
              <span className="text-sm">Cost of Goods Sold</span>
              <span className="font-medium" data-testid="text-company-cogs">
                -${(teamResult.cogs / 1000000).toFixed(2)}M
              </span>
            </div>
            <div className="border-t pt-2 flex justify-between items-center">
              <span className="text-sm font-medium">Gross Profit</span>
              <span className="font-bold" data-testid="text-company-gross-profit-detail">
                ${(teamResult.grossProfit / 1000000).toFixed(2)}M
              </span>
            </div>
            <div className="flex justify-between items-center text-red-600">
              <span className="text-sm">Inventory Holding Cost</span>
              <span className="font-medium" data-testid="text-company-inventory-cost">
                -${(teamResult.inventoryCost / 1000000).toFixed(2)}M
              </span>
            </div>
            <div className="flex justify-between items-center text-red-600">
              <span className="text-sm">Distribution Cost</span>
              <span className="font-medium" data-testid="text-company-distribution-cost">
                -${(teamResult.distributionCost / 1000000).toFixed(2)}M
              </span>
            </div>
            <div className="border-t pt-2 flex justify-between items-center">
              <span className="font-medium">Net Profit</span>
              <span className={`font-bold ${netProfit >= 0 ? 'text-green-600' : 'text-red-600'}`} data-testid="text-company-net-profit-detail">
                ${(netProfit / 1000000).toFixed(2)}M
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Target className="h-4 w-4" />
            Pricing & Market Position
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-6">
            <div>
              <p className="text-sm text-muted-foreground">Price Realization</p>
              <p className="text-2xl font-bold" data-testid="text-company-price-realization">
                {teamResult.priceRealization.toFixed(1)}%
              </p>
              <ComparisonIndicator value={teamResult.priceRealization} marketAvg={marketData.avgPriceRealization} />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Gross Margin</p>
              <p className="text-2xl font-bold" data-testid="text-company-gross-margin">
                {teamResult.grossMargin.toFixed(1)}%
              </p>
              <ComparisonIndicator value={teamResult.grossMargin} marketAvg={marketData.avgGrossMargin} />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Market Share</p>
              <p className="text-2xl font-bold" data-testid="text-company-market-share">
                {teamResult.marketShare.toFixed(1)}%
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                ${(teamResult.revenue / 1000000).toFixed(1)}M revenue
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
