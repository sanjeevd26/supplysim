import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendingUp, Users, DollarSign, Package, Tag, PieChart } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useQuery } from "@tanstack/react-query";

interface MarketData {
  totalRevenue: number;
  totalDemand: number;
  avgServiceLevel: number;
  avgForecastAccuracy: number;
  avgGrossMargin: number;
  avgDaysOnHand: number;
  avgCapacityUtilization: number;
  avgProjectedServiceLevel: number;
  avgTruckUtilization: number;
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
  gameId: string;
  round: number;
  marketData: MarketData;
  teamResults: TeamResult[];
}

export function MarketView({ gameId, round, marketData, teamResults }: MarketViewProps) {
  const sortedByRevenue = [...teamResults].sort((a, b) => b.revenue - a.revenue);
  const sortedByScore = [...teamResults].sort((a, b) => b.zScore - a.zScore);

  // Fetch detailed competitor report
  const { data: competitorReport, isLoading: reportLoading } = useQuery({
    queryKey: ['/api/games', gameId, 'competitor-report', 'round', round],
    queryFn: async () => {
      const res = await fetch(`/api/games/${gameId}/competitor-report?round=${round}`, {
        credentials: 'include'
      });
      if (!res.ok) throw new Error('Failed to fetch competitor report');
      return res.json();
    },
    enabled: !!gameId && !!round
  });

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
              <p className="text-sm text-muted-foreground">Projected Service Level</p>
              <p className="text-xl font-bold" data-testid="text-market-projected-service-level">{marketData.avgProjectedServiceLevel.toFixed(1)}%</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Truck Utilization</p>
              <p className="text-xl font-bold" data-testid="text-market-truck">{marketData.avgTruckUtilization.toFixed(1)}%</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Spot Reliance</p>
              <p className="text-xl font-bold" data-testid="text-market-spot">{marketData.avgSpotReliance.toFixed(1)}%</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Detailed Competitor Analysis */}
      {reportLoading ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            Loading detailed competitor analysis...
          </CardContent>
        </Card>
      ) : competitorReport ? (
        <Card>
          <CardHeader>
            <CardTitle>Detailed Competitor Analysis</CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="kpis" className="w-full">
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="kpis" data-testid="tab-kpis">
                  <Users className="h-4 w-4 mr-2" />
                  KPIs
                </TabsTrigger>
                <TabsTrigger value="financials" data-testid="tab-financials">
                  <DollarSign className="h-4 w-4 mr-2" />
                  Financials
                </TabsTrigger>
                <TabsTrigger value="market-share" data-testid="tab-market-share">
                  <PieChart className="h-4 w-4 mr-2" />
                  Market Share
                </TabsTrigger>
                <TabsTrigger value="pricing" data-testid="tab-pricing">
                  <Tag className="h-4 w-4 mr-2" />
                  Pricing
                </TabsTrigger>
              </TabsList>

              <TabsContent value="kpis">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead data-testid="header-team-kpi">Team</TableHead>
                        <TableHead className="text-right" data-testid="header-ebit-margin">EBIT Margin</TableHead>
                        <TableHead className="text-right" data-testid="header-service-level-kpi">Service Level</TableHead>
                        <TableHead className="text-right" data-testid="header-market-share-kpi">Market Share</TableHead>
                        <TableHead className="text-right" data-testid="header-inventory-doh">Inventory DOH</TableHead>
                        <TableHead className="text-right" data-testid="header-forecast-accuracy-kpi">Forecast Accuracy</TableHead>
                        <TableHead className="text-right" data-testid="header-score">Z-Score</TableHead>
                        <TableHead className="text-right" data-testid="header-rank">Rank</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {competitorReport.kpis?.map((kpi: any, idx: number) => (
                        <TableRow key={kpi.teamId} data-testid={`row-kpi-${idx}`}>
                          <TableCell className="font-medium" data-testid={`cell-team-kpi-${idx}`}>{kpi.teamName}</TableCell>
                          <TableCell className={`text-right ${kpi.ebitMargin < 0 ? 'text-red-600' : 'text-green-600'}`} data-testid={`cell-ebit-margin-${idx}`}>
                            {kpi.ebitMargin.toFixed(1)}%
                          </TableCell>
                          <TableCell className="text-right" data-testid={`cell-service-level-kpi-${idx}`}>{kpi.serviceLevel.toFixed(1)}%</TableCell>
                          <TableCell className="text-right" data-testid={`cell-market-share-kpi-${idx}`}>{kpi.marketShare.toFixed(1)}%</TableCell>
                          <TableCell className="text-right" data-testid={`cell-inventory-doh-${idx}`}>{kpi.inventoryDOH.toFixed(1)}</TableCell>
                          <TableCell className="text-right" data-testid={`cell-forecast-accuracy-kpi-${idx}`}>{kpi.forecastAccuracy.toFixed(1)}%</TableCell>
                          <TableCell className="text-right font-medium" data-testid={`cell-score-${idx}`}>{kpi.score.toFixed(2)}</TableCell>
                          <TableCell className="text-right font-bold" data-testid={`cell-rank-${idx}`}>#{kpi.rank}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </TabsContent>

              <TabsContent value="financials">
                <div>
                  <p className="text-sm text-muted-foreground mb-4">All amounts in millions</p>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead data-testid="header-team-fin">Team</TableHead>
                          <TableHead className="text-right" data-testid="header-gross-revenue-fin">Gross Revenue</TableHead>
                          <TableHead className="text-right" data-testid="header-promotions">Promotions</TableHead>
                          <TableHead className="text-right" data-testid="header-net-revenue-fin">Net Revenue</TableHead>
                          <TableHead className="text-right" data-testid="header-cogs-fin">COGS</TableHead>
                          <TableHead className="text-right" data-testid="header-gross-profit-fin">Gross Profit</TableHead>
                          <TableHead className="text-right" data-testid="header-gross-margin-fin">Gross Margin</TableHead>
                          <TableHead className="text-right" data-testid="header-operating-expenses">Operating Exp</TableHead>
                          <TableHead className="text-right" data-testid="header-ebit">EBIT</TableHead>
                          <TableHead className="text-right" data-testid="header-ebit-margin-fin">EBIT Margin</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {competitorReport.incomeStatements?.map((stmt: any, idx: number) => (
                          <TableRow key={stmt.teamId} data-testid={`row-financials-${idx}`}>
                            <TableCell className="font-medium" data-testid={`cell-team-fin-${idx}`}>{stmt.teamName}</TableCell>
                            <TableCell className="text-right" data-testid={`cell-gross-revenue-${idx}`}>
                              ${(stmt.grossRevenue / 1000000).toFixed(1)}M
                            </TableCell>
                            <TableCell className="text-right text-red-600" data-testid={`cell-promotions-${idx}`}>
                              ${(stmt.promotions / 1000000).toFixed(1)}M
                            </TableCell>
                            <TableCell className="text-right" data-testid={`cell-net-revenue-${idx}`}>
                              ${(stmt.netRevenue / 1000000).toFixed(1)}M
                            </TableCell>
                            <TableCell className="text-right text-red-600" data-testid={`cell-cogs-fin-${idx}`}>
                              ${(stmt.cogs / 1000000).toFixed(1)}M
                            </TableCell>
                            <TableCell className={`text-right ${stmt.grossProfit < 0 ? 'text-red-600' : 'text-green-600'}`} data-testid={`cell-gross-profit-fin-${idx}`}>
                              ${(stmt.grossProfit / 1000000).toFixed(1)}M
                            </TableCell>
                            <TableCell className={`text-right ${stmt.grossMargin < 0 ? 'text-red-600' : ''}`} data-testid={`cell-gross-margin-fin-${idx}`}>
                              {stmt.grossMargin.toFixed(1)}%
                            </TableCell>
                            <TableCell className="text-right text-red-600" data-testid={`cell-operating-exp-${idx}`}>
                              ${(stmt.operatingExpenses / 1000000).toFixed(1)}M
                            </TableCell>
                            <TableCell className={`text-right ${stmt.ebit < 0 ? 'text-red-600' : 'text-green-600'}`} data-testid={`cell-ebit-${idx}`}>
                              ${(stmt.ebit / 1000000).toFixed(1)}M
                            </TableCell>
                            <TableCell className={`text-right ${stmt.ebitMargin < 0 ? 'text-red-600' : 'text-green-600'}`} data-testid={`cell-ebit-margin-fin-${idx}`}>
                              {stmt.ebitMargin.toFixed(1)}%
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="market-share">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead data-testid="header-region-ms">Region</TableHead>
                        <TableHead data-testid="header-category-ms">Category</TableHead>
                        {competitorReport.kpis?.map((kpi: any, idx: number) => (
                          <TableHead key={kpi.teamId} className="text-right" data-testid={`header-team-ms-${idx}`}>
                            {kpi.teamName}
                          </TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {competitorReport.marketShareBreakdown?.map((row: any, idx: number) => (
                        <TableRow key={idx} data-testid={`row-market-share-${idx}`} className={row.region === 'Grand Total' ? 'font-bold border-t-2' : ''}>
                          <TableCell data-testid={`cell-region-ms-${idx}`}>{row.region}</TableCell>
                          <TableCell data-testid={`cell-category-ms-${idx}`}>{row.category}</TableCell>
                          {competitorReport.kpis?.map((kpi: any, teamIdx: number) => (
                            <TableCell key={kpi.teamId} className="text-right" data-testid={`cell-team-ms-${idx}-${teamIdx}`}>
                              {row[kpi.teamName] || '-'}
                            </TableCell>
                          ))}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </TabsContent>

              <TabsContent value="pricing">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead data-testid="header-region-price">Region</TableHead>
                        <TableHead data-testid="header-category-price">Category</TableHead>
                        <TableHead data-testid="header-product-price">Product</TableHead>
                        {competitorReport.kpis?.map((kpi: any, idx: number) => (
                          <TableHead key={kpi.teamId} className="text-right" data-testid={`header-team-price-${idx}`}>
                            {kpi.teamName}
                          </TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {competitorReport.priceBreakdown?.map((row: any, idx: number) => (
                        <TableRow key={idx} data-testid={`row-pricing-${idx}`}>
                          <TableCell data-testid={`cell-region-price-${idx}`}>{row.region}</TableCell>
                          <TableCell data-testid={`cell-category-price-${idx}`}>{row.category}</TableCell>
                          <TableCell data-testid={`cell-product-price-${idx}`}>{row.product}</TableCell>
                          {competitorReport.kpis?.map((kpi: any, teamIdx: number) => (
                            <TableCell key={kpi.teamId} className="text-right" data-testid={`cell-team-price-${idx}-${teamIdx}`}>
                              {typeof row[kpi.teamName] === 'number' ? `$${row[kpi.teamName]}` : row[kpi.teamName] || '-'}
                            </TableCell>
                          ))}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
