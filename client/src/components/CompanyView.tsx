import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendingUp, TrendingDown, Minus, DollarSign, Package, Target, Truck, Factory, PieChart, BarChart, Activity } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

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
  projectedServiceLevel: number;
  truckUtilization: number;
  spotReliance: number;
  zScore: number;
}

interface MarketData {
  avgServiceLevel: number;
  avgForecastAccuracy: number;
  avgGrossMargin: number;
  avgDaysOnHand: number;
  avgCapacityUtilization: number;
  avgProjectedServiceLevel: number;
  avgTruckUtilization: number;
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

interface DetailedReport {
  regionKPIs?: any[];
  regionIncomeStatement?: any[];
  marketShare?: any[];
  serviceLevel?: any[];
  forecastAccuracy?: any[];
  productionTable?: any[];
  distributionDispatchTable?: any[];
  distributionReceiptsTable?: any[];
  salesTable?: any[];
}

export function CompanyView({ round, teamResult, marketData }: CompanyViewProps) {
  const totalCosts = teamResult.cogs + teamResult.inventoryCost + teamResult.distributionCost;
  const netProfit = teamResult.revenue - totalCosts;

  // Fetch detailed report data
  const { data: detailedReport, isLoading: reportLoading } = useQuery<DetailedReport>({
    queryKey: [`/api/teams/${teamResult.teamId}/detailed-results?round=${round}`],
    enabled: !!teamResult.teamId && !!round
  });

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
                <p className="text-sm font-medium">Projected Service Level</p>
                <p className="text-xl font-bold" data-testid="text-company-projected-service-level">
                  {teamResult.projectedServiceLevel.toFixed(1)}%
                </p>
              </div>
              <ComparisonIndicator value={teamResult.projectedServiceLevel} marketAvg={marketData.avgProjectedServiceLevel} />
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
              <p className="text-sm text-muted-foreground">Truck Utilization</p>
              <p className="text-2xl font-bold" data-testid="text-company-truck-utilization">
                {teamResult.truckUtilization.toFixed(1)}%
              </p>
              <ComparisonIndicator value={teamResult.truckUtilization} marketAvg={marketData.avgTruckUtilization} />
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

      {reportLoading && (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            Loading detailed report...
          </CardContent>
        </Card>
      )}

      {detailedReport && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart className="h-4 w-4" />
              Detailed Performance Analysis
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="regions" className="w-full">
              <TabsList className="grid w-full grid-cols-5">
                <TabsTrigger value="regions" data-testid="tab-regions">Regions</TabsTrigger>
                <TabsTrigger value="breakdown" data-testid="tab-breakdown">Breakdowns</TabsTrigger>
                <TabsTrigger value="production" data-testid="tab-production">Production</TabsTrigger>
                <TabsTrigger value="distribution" data-testid="tab-distribution">Distribution</TabsTrigger>
                <TabsTrigger value="sales" data-testid="tab-sales">Sales</TabsTrigger>
              </TabsList>

              <TabsContent value="regions" className="space-y-6">
                {/* Region KPIs */}
                <div>
                  <h3 className="text-lg font-semibold mb-3">Regional KPIs</h3>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead data-testid="header-region">Region</TableHead>
                          <TableHead className="text-right" data-testid="header-forecast">Forecast</TableHead>
                          <TableHead className="text-right" data-testid="header-demanded">Demanded</TableHead>
                          <TableHead className="text-right" data-testid="header-fulfilled">Fulfilled</TableHead>
                          <TableHead className="text-right" data-testid="header-service-level">Service Level</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {detailedReport.regionKPIs?.map((region: any, idx: number) => (
                          <TableRow key={idx} data-testid={`row-region-kpi-${idx}`}>
                            <TableCell className="font-medium" data-testid={`cell-region-${idx}`}>{region.region}</TableCell>
                            <TableCell className="text-right" data-testid={`cell-forecast-${idx}`}>{region.totalForecast.toLocaleString()}</TableCell>
                            <TableCell className="text-right" data-testid={`cell-demanded-${idx}`}>{region.totalDemanded.toLocaleString()}</TableCell>
                            <TableCell className="text-right" data-testid={`cell-fulfilled-${idx}`}>{region.totalFulfilled.toLocaleString()}</TableCell>
                            <TableCell className="text-right" data-testid={`cell-service-level-${idx}`}>{region.serviceLevel.toFixed(1)}%</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>

                {/* Region Income Statement */}
                <div>
                  <h3 className="text-lg font-semibold mb-3">Regional Financials</h3>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead data-testid="header-region-financials">Region</TableHead>
                          <TableHead className="text-right" data-testid="header-gross-revenue">Gross Revenue</TableHead>
                          <TableHead className="text-right" data-testid="header-promo-cost">Promo Cost</TableHead>
                          <TableHead className="text-right" data-testid="header-net-revenue">Net Revenue</TableHead>
                          <TableHead className="text-right" data-testid="header-cogs">COGS</TableHead>
                          <TableHead className="text-right" data-testid="header-gross-profit">Gross Profit</TableHead>
                          <TableHead className="text-right" data-testid="header-margin">Margin %</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {detailedReport.regionIncomeStatement?.map((region: any, idx: number) => (
                          <TableRow key={idx} data-testid={`row-region-financials-${idx}`}>
                            <TableCell className="font-medium" data-testid={`cell-region-fin-${idx}`}>{region.region}</TableCell>
                            <TableCell className="text-right" data-testid={`cell-gross-revenue-${idx}`}>${(region.grossRevenue / 1000).toFixed(0)}K</TableCell>
                            <TableCell className="text-right text-red-600" data-testid={`cell-promo-cost-${idx}`}>-${(region.promotionCost / 1000).toFixed(0)}K</TableCell>
                            <TableCell className="text-right" data-testid={`cell-net-revenue-${idx}`}>${(region.netRevenue / 1000).toFixed(0)}K</TableCell>
                            <TableCell className="text-right text-red-600" data-testid={`cell-cogs-${idx}`}>-${(region.cogs / 1000).toFixed(0)}K</TableCell>
                            <TableCell className="text-right font-medium" data-testid={`cell-gross-profit-${idx}`}>${(region.grossProfit / 1000).toFixed(0)}K</TableCell>
                            <TableCell className="text-right" data-testid={`cell-margin-${idx}`}>{region.grossMarginPercent.toFixed(1)}%</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="breakdown" className="space-y-6">
                {/* Market Share Breakdown */}
                <div>
                  <h3 className="text-lg font-semibold mb-3">Market Share by Category/Product/Region</h3>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead data-testid="header-category">Category</TableHead>
                          <TableHead data-testid="header-product">Product</TableHead>
                          <TableHead data-testid="header-region-ms">Region</TableHead>
                          <TableHead className="text-right" data-testid="header-fulfilled-ms">Fulfilled</TableHead>
                          <TableHead className="text-right" data-testid="header-demanded-ms">Demanded</TableHead>
                          <TableHead className="text-right" data-testid="header-market-share">Market Share</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {detailedReport.marketShare?.map((item: any, idx: number) => (
                          <TableRow key={idx} data-testid={`row-market-share-${idx}`}>
                            <TableCell data-testid={`cell-category-ms-${idx}`}>{item.category}</TableCell>
                            <TableCell data-testid={`cell-product-ms-${idx}`}>{item.product}</TableCell>
                            <TableCell data-testid={`cell-region-ms-${idx}`}>{item.region}</TableCell>
                            <TableCell className="text-right" data-testid={`cell-fulfilled-ms-${idx}`}>{item.fulfilled.toLocaleString()}</TableCell>
                            <TableCell className="text-right" data-testid={`cell-demanded-ms-${idx}`}>{item.demanded.toLocaleString()}</TableCell>
                            <TableCell className="text-right font-medium" data-testid={`cell-market-share-${idx}`}>{item.marketShare.toFixed(1)}%</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>

                {/* Service Level Breakdown */}
                <div>
                  <h3 className="text-lg font-semibold mb-3">Service Level by Category/Product/Region</h3>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead data-testid="header-category-sl">Category</TableHead>
                          <TableHead data-testid="header-product-sl">Product</TableHead>
                          <TableHead data-testid="header-region-sl">Region</TableHead>
                          <TableHead className="text-right" data-testid="header-fulfilled-sl">Fulfilled</TableHead>
                          <TableHead className="text-right" data-testid="header-demanded-sl">Demanded</TableHead>
                          <TableHead className="text-right" data-testid="header-service-level-sl">Service Level</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {detailedReport.serviceLevel?.map((item: any, idx: number) => (
                          <TableRow key={idx} data-testid={`row-service-level-${idx}`}>
                            <TableCell data-testid={`cell-category-sl-${idx}`}>{item.category}</TableCell>
                            <TableCell data-testid={`cell-product-sl-${idx}`}>{item.product}</TableCell>
                            <TableCell data-testid={`cell-region-sl-${idx}`}>{item.region}</TableCell>
                            <TableCell className="text-right" data-testid={`cell-fulfilled-sl-${idx}`}>{item.fulfilled.toLocaleString()}</TableCell>
                            <TableCell className="text-right" data-testid={`cell-demanded-sl-${idx}`}>{item.demanded.toLocaleString()}</TableCell>
                            <TableCell className="text-right font-medium" data-testid={`cell-service-level-sl-${idx}`}>{item.serviceLevel.toFixed(1)}%</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>

                {/* Forecast Accuracy Breakdown */}
                <div>
                  <h3 className="text-lg font-semibold mb-3">Forecast Accuracy by Category/Product/Region</h3>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead data-testid="header-category-fa">Category</TableHead>
                          <TableHead data-testid="header-product-fa">Product</TableHead>
                          <TableHead data-testid="header-region-fa">Region</TableHead>
                          <TableHead className="text-right" data-testid="header-forecast-fa">Forecast</TableHead>
                          <TableHead className="text-right" data-testid="header-actual-fa">Actual</TableHead>
                          <TableHead className="text-right" data-testid="header-accuracy-fa">Accuracy</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {detailedReport.forecastAccuracy?.map((item: any, idx: number) => (
                          <TableRow key={idx} data-testid={`row-forecast-accuracy-${idx}`}>
                            <TableCell data-testid={`cell-category-fa-${idx}`}>{item.category}</TableCell>
                            <TableCell data-testid={`cell-product-fa-${idx}`}>{item.product}</TableCell>
                            <TableCell data-testid={`cell-region-fa-${idx}`}>{item.region}</TableCell>
                            <TableCell className="text-right" data-testid={`cell-forecast-fa-${idx}`}>{item.forecast.toLocaleString()}</TableCell>
                            <TableCell className="text-right" data-testid={`cell-actual-fa-${idx}`}>{item.actual.toLocaleString()}</TableCell>
                            <TableCell className="text-right font-medium" data-testid={`cell-accuracy-fa-${idx}`}>{item.forecastAccuracy.toFixed(1)}%</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="production" className="space-y-4">
                <h3 className="text-lg font-semibold mb-3">Production Results by TDP</h3>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead data-testid="header-tdp-prod">TDP</TableHead>
                        <TableHead data-testid="header-factory">Factory</TableHead>
                        <TableHead data-testid="header-product-prod">Product</TableHead>
                        <TableHead className="text-right" data-testid="header-planned">Planned</TableHead>
                        <TableHead className="text-right" data-testid="header-produced">Produced</TableHead>
                        <TableHead className="text-right" data-testid="header-efficiency-loss">Efficiency Loss</TableHead>
                        <TableHead className="text-center" data-testid="header-changeover">Changeover</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {detailedReport.productionTable?.map((item: any, idx: number) => (
                        <TableRow key={idx} data-testid={`row-production-${idx}`}>
                          <TableCell data-testid={`cell-tdp-prod-${idx}`}>TDP {item.tdp}</TableCell>
                          <TableCell data-testid={`cell-factory-${idx}`}>{item.factory}</TableCell>
                          <TableCell data-testid={`cell-product-prod-${idx}`}>{item.product}</TableCell>
                          <TableCell className="text-right" data-testid={`cell-planned-${idx}`}>{item.plannedQuantity.toLocaleString()}</TableCell>
                          <TableCell className="text-right font-medium" data-testid={`cell-produced-${idx}`}>{item.producedQuantity.toLocaleString()}</TableCell>
                          <TableCell className="text-right text-red-600" data-testid={`cell-efficiency-loss-${idx}`}>{item.efficiencyLoss}</TableCell>
                          <TableCell className="text-center" data-testid={`cell-changeover-${idx}`}>{item.changeoverApplied ? 'Yes' : 'No'}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </TabsContent>

              <TabsContent value="distribution" className="space-y-6">
                {/* Distribution Dispatch */}
                <div>
                  <h3 className="text-lg font-semibold mb-3">Distribution Dispatch by TDP</h3>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead data-testid="header-tdp-dist">TDP</TableHead>
                          <TableHead data-testid="header-product-dist">Product</TableHead>
                          <TableHead data-testid="header-from">From</TableHead>
                          <TableHead data-testid="header-to">To</TableHead>
                          <TableHead className="text-right" data-testid="header-quantity">Quantity</TableHead>
                          <TableHead className="text-right" data-testid="header-truck30">30T</TableHead>
                          <TableHead className="text-right" data-testid="header-truck60">60T</TableHead>
                          <TableHead className="text-right" data-testid="header-spot30">Spot 30T</TableHead>
                          <TableHead className="text-right" data-testid="header-spot60">Spot 60T</TableHead>
                          <TableHead className="text-right" data-testid="header-cost-dist">Cost</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {detailedReport.distributionDispatchTable?.map((item: any, idx: number) => (
                          <TableRow key={idx} data-testid={`row-distribution-dispatch-${idx}`}>
                            <TableCell data-testid={`cell-tdp-dist-${idx}`}>TDP {item.tdp}</TableCell>
                            <TableCell data-testid={`cell-product-dist-${idx}`}>{item.product}</TableCell>
                            <TableCell data-testid={`cell-from-${idx}`}>{item.from}</TableCell>
                            <TableCell data-testid={`cell-to-${idx}`}>{item.to}</TableCell>
                            <TableCell className="text-right" data-testid={`cell-quantity-${idx}`}>{item.quantityShipped.toLocaleString()}</TableCell>
                            <TableCell className="text-right" data-testid={`cell-truck30-${idx}`}>{item.truck30Count}</TableCell>
                            <TableCell className="text-right" data-testid={`cell-truck60-${idx}`}>{item.truck60Count}</TableCell>
                            <TableCell className="text-right" data-testid={`cell-spot30-${idx}`}>{item.spotBookedTruck30}</TableCell>
                            <TableCell className="text-right" data-testid={`cell-spot60-${idx}`}>{item.spotBookedTruck60}</TableCell>
                            <TableCell className="text-right" data-testid={`cell-cost-dist-${idx}`}>${item.totalCost.toLocaleString()}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>

                {/* Distribution Receipts */}
                <div>
                  <h3 className="text-lg font-semibold mb-3">Distribution Receipts by TDP</h3>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead data-testid="header-tdp-receipt">TDP</TableHead>
                          <TableHead data-testid="header-product-receipt">Product</TableHead>
                          <TableHead data-testid="header-from-receipt">From</TableHead>
                          <TableHead data-testid="header-to-receipt">To</TableHead>
                          <TableHead className="text-right" data-testid="header-quantity-receipt">Quantity</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {detailedReport.distributionReceiptsTable?.map((item: any, idx: number) => (
                          <TableRow key={idx} data-testid={`row-distribution-receipt-${idx}`}>
                            <TableCell data-testid={`cell-tdp-receipt-${idx}`}>TDP {item.tdp}</TableCell>
                            <TableCell data-testid={`cell-product-receipt-${idx}`}>{item.product}</TableCell>
                            <TableCell data-testid={`cell-from-receipt-${idx}`}>{item.from}</TableCell>
                            <TableCell data-testid={`cell-to-receipt-${idx}`}>{item.to}</TableCell>
                            <TableCell className="text-right" data-testid={`cell-quantity-receipt-${idx}`}>{item.quantityReceived.toLocaleString()}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="sales" className="space-y-4">
                <h3 className="text-lg font-semibold mb-3">Sales Results by TDP</h3>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead data-testid="header-tdp-sales">TDP</TableHead>
                        <TableHead data-testid="header-location">Location</TableHead>
                        <TableHead data-testid="header-product-sales">Product</TableHead>
                        <TableHead className="text-right" data-testid="header-demanded-sales">Demanded</TableHead>
                        <TableHead className="text-right" data-testid="header-fulfilled-sales">Fulfilled</TableHead>
                        <TableHead className="text-right" data-testid="header-lost-sales">Lost Sales</TableHead>
                        <TableHead className="text-right" data-testid="header-revenue-sales">Revenue</TableHead>
                        <TableHead className="text-right" data-testid="header-service-level-sales">Service Level</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {detailedReport.salesTable?.map((item: any, idx: number) => (
                        <TableRow key={idx} data-testid={`row-sales-${idx}`}>
                          <TableCell data-testid={`cell-tdp-sales-${idx}`}>TDP {item.tdp}</TableCell>
                          <TableCell data-testid={`cell-location-${idx}`}>{item.location}</TableCell>
                          <TableCell data-testid={`cell-product-sales-${idx}`}>{item.product}</TableCell>
                          <TableCell className="text-right" data-testid={`cell-demanded-sales-${idx}`}>{item.demandedUnits.toLocaleString()}</TableCell>
                          <TableCell className="text-right font-medium" data-testid={`cell-fulfilled-sales-${idx}`}>{item.fulfilledUnits.toLocaleString()}</TableCell>
                          <TableCell className="text-right text-red-600" data-testid={`cell-lost-sales-${idx}`}>{item.lostSales.toLocaleString()}</TableCell>
                          <TableCell className="text-right" data-testid={`cell-revenue-sales-${idx}`}>${item.revenue.toLocaleString()}</TableCell>
                          <TableCell className="text-right" data-testid={`cell-service-level-sales-${idx}`}>{item.serviceLevel.toFixed(1)}%</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
