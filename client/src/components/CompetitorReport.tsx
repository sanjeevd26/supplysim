import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Users, DollarSign, PieChart, Tag } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

interface CompetitorReportProps {
  gameId: string;
  round: number;
}

export function CompetitorReport({ gameId, round }: CompetitorReportProps) {
  const { data: report, isLoading, error } = useQuery({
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

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          Loading competitor report...
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-red-600">
          Failed to load competitor report. Please try again.
        </CardContent>
      </Card>
    );
  }

  if (!report) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          No competitor data available for this round
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold mb-2">Competitor Analysis - Round {round}</h2>
        <p className="text-sm text-muted-foreground">Comparative performance across all teams</p>
      </div>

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
          <Card>
            <CardHeader>
              <CardTitle>Key Performance Indicators</CardTitle>
            </CardHeader>
            <CardContent>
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
                      <TableHead className="text-right" data-testid="header-score">Score</TableHead>
                      <TableHead className="text-right" data-testid="header-rank">Rank</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {report.kpis?.map((kpi: any, idx: number) => (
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
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="financials">
          <Card>
            <CardHeader>
              <CardTitle>Income Statement - Consolidated</CardTitle>
              <p className="text-sm text-muted-foreground">All amounts in millions</p>
            </CardHeader>
            <CardContent>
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
                    {report.incomeStatements?.map((stmt: any, idx: number) => (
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
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="market-share">
          <Card>
            <CardHeader>
              <CardTitle>Market Share (%) by Region and Category</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead data-testid="header-region-ms">Region</TableHead>
                      <TableHead data-testid="header-category-ms">Category</TableHead>
                      {report.kpis?.map((kpi: any, idx: number) => (
                        <TableHead key={kpi.teamId} className="text-right" data-testid={`header-team-ms-${idx}`}>
                          {kpi.teamName}
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {report.marketShareBreakdown?.map((row: any, idx: number) => (
                      <TableRow key={idx} data-testid={`row-market-share-${idx}`} className={row.region === 'Grand Total' ? 'font-bold border-t-2' : ''}>
                        <TableCell data-testid={`cell-region-ms-${idx}`}>{row.region}</TableCell>
                        <TableCell data-testid={`cell-category-ms-${idx}`}>{row.category}</TableCell>
                        {report.kpis?.map((kpi: any, teamIdx: number) => (
                          <TableCell key={kpi.teamId} className="text-right" data-testid={`cell-team-ms-${idx}-${teamIdx}`}>
                            {row[kpi.teamName] || '-'}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="pricing">
          <Card>
            <CardHeader>
              <CardTitle>Price ($) by Region, Category, and Product</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead data-testid="header-region-price">Region</TableHead>
                      <TableHead data-testid="header-category-price">Category</TableHead>
                      <TableHead data-testid="header-product-price">Product</TableHead>
                      {report.kpis?.map((kpi: any, idx: number) => (
                        <TableHead key={kpi.teamId} className="text-right" data-testid={`header-team-price-${idx}`}>
                          {kpi.teamName}
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {report.priceBreakdown?.map((row: any, idx: number) => (
                      <TableRow key={idx} data-testid={`row-pricing-${idx}`}>
                        <TableCell data-testid={`cell-region-price-${idx}`}>{row.region}</TableCell>
                        <TableCell data-testid={`cell-category-price-${idx}`}>{row.category}</TableCell>
                        <TableCell data-testid={`cell-product-price-${idx}`}>{row.product}</TableCell>
                        {report.kpis?.map((kpi: any, teamIdx: number) => (
                          <TableCell key={kpi.teamId} className="text-right" data-testid={`cell-team-price-${idx}-${teamIdx}`}>
                            {typeof row[kpi.teamName] === 'number' ? `$${row[kpi.teamName]}` : row[kpi.teamName] || '-'}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
