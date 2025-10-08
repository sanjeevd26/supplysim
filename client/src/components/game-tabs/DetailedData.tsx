import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Download, FileSpreadsheet } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import * as XLSX from 'xlsx';

interface DetailedDataProps {
  gameId: string;
  currentRound: number;
  teams: Array<{ id: string; teamName: string; isAI: boolean }>;
}

export function DetailedData({ gameId, currentRound, teams }: DetailedDataProps) {
  const [selectedRound, setSelectedRound] = useState(currentRound > 0 ? currentRound : 1);
  const [selectedTeam, setSelectedTeam] = useState<string>("all");

  // Only fetch if we have valid rounds
  const hasValidRounds = currentRound > 0;

  const { data: detailedData, isLoading } = useQuery({
    queryKey: ['/api/games', gameId, 'detailed-data', selectedRound, selectedTeam],
    queryFn: async () => {
      const params = new URLSearchParams({
        round: String(selectedRound)
      });
      if (selectedTeam !== "all") {
        params.append('teamId', selectedTeam);
      }
      const res = await fetch(`/api/games/${gameId}/detailed-data?${params}`, {
        credentials: 'include'
      });
      if (!res.ok) throw new Error('Failed to fetch detailed data');
      return res.json();
    },
    enabled: hasValidRounds
  });

  const downloadAsExcel = () => {
    if (!detailedData) return;

    const wb = XLSX.utils.book_new();

    // For each team
    detailedData.teams.forEach((team: any) => {
      const sheetName = team.teamName.substring(0, 30); // Excel sheet name limit

      // Create a combined worksheet with all team data
      const wsData: any[] = [];
      
      // Add team header
      wsData.push([`Team: ${team.teamName}`, '', '', '', '']);
      wsData.push([`Round: ${detailedData.round}`, '', '', '', '']);
      wsData.push([]);

      // Forecasts
      if (team.forecasts && team.forecasts.length > 0) {
        wsData.push(['FORECASTS']);
        wsData.push(['Depot', 'Product', 'TDP 1', 'TDP 2', 'TDP 3', 'Total']);
        team.forecasts.forEach((f: any) => {
          wsData.push([f.depot, f.product, f.tdp1, f.tdp2, f.tdp3, f.total]);
        });
        wsData.push([]);
      }

      // Pricing
      if (team.pricing && team.pricing.length > 0) {
        wsData.push(['PRICING']);
        wsData.push(['Region', 'Product', 'Price', 'Promotion Budget']);
        team.pricing.forEach((p: any) => {
          wsData.push([p.region, p.product, p.price, p.promotionBudget]);
        });
        wsData.push([]);
      }

      // Production
      if (team.production && team.production.length > 0) {
        wsData.push(['PRODUCTION PLANS']);
        wsData.push(['Factory', 'Product', 'Quantity', 'Priority']);
        team.production.forEach((p: any) => {
          wsData.push([p.factory, p.product, p.quantity, p.priority]);
        });
        wsData.push([]);
      }

      // Distribution
      if (team.distribution && team.distribution.length > 0) {
        wsData.push(['DISTRIBUTION PLANS']);
        wsData.push(['From', 'To', 'Product', 'Quantity']);
        team.distribution.forEach((d: any) => {
          wsData.push([d.from, d.to, d.product, d.quantity]);
        });
        wsData.push([]);
      }

      // Trucking
      if (team.trucking && team.trucking.length > 0) {
        wsData.push(['TRUCKING']);
        wsData.push(['From', 'To', '30T Trucks', '60T Trucks', 'Total Capacity']);
        team.trucking.forEach((t: any) => {
          wsData.push([t.from, t.to, t.truck30Count, t.truck60Count, t.totalCapacity]);
        });
        wsData.push([]);
      }

      // Production Results
      if (team.productionResults && team.productionResults.length > 0) {
        wsData.push(['PRODUCTION RESULTS']);
        wsData.push(['TDP', 'Factory', 'Product', 'Planned', 'Produced', 'Efficiency Loss', 'Changeover Applied']);
        team.productionResults.forEach((p: any) => {
          wsData.push([p.tdp, p.factory, p.product, p.plannedQuantity, p.producedQuantity, p.efficiencyLoss, p.changeoverApplied]);
        });
        wsData.push([]);
      }

      // Distribution Results
      if (team.distributionResults && team.distributionResults.length > 0) {
        wsData.push(['DISTRIBUTION RESULTS']);
        wsData.push(['TDP', 'From', 'To', 'Product', 'Dispatched', 'Arrived', 'Transit Loss', 'Arrival TDP']);
        team.distributionResults.forEach((d: any) => {
          wsData.push([d.tdp, d.from, d.to, d.product, d.dispatchedQuantity, d.arrivedQuantity, d.transitLoss, d.arrivalTdp]);
        });
        wsData.push([]);
      }

      // Sales Results (KEY DATA FOR SERVICE LEVEL)
      if (team.salesResults && team.salesResults.length > 0) {
        wsData.push(['SALES RESULTS (SERVICE LEVEL CALCULATION)']);
        wsData.push(['TDP', 'Depot', 'Product', 'Demanded Units', 'Fulfilled Units', 'Lost Sales', 'Revenue', 'Service Level']);
        team.salesResults.forEach((s: any) => {
          wsData.push([s.tdp, s.depot, s.product, s.demandedUnits, s.fulfilledUnits, s.lostSales, s.revenue, s.serviceLevel]);
        });
        wsData.push([]);
      }

      const ws = XLSX.utils.aoa_to_sheet(wsData);
      XLSX.utils.book_append_sheet(wb, ws, sheetName);
    });

    // Add reference data sheet
    const refData: any[] = [
      ['REFERENCE DATA'],
      [],
      ['REGIONS'],
      ['ID', 'Name', 'Market Type'],
      ...detailedData.reference.regions.map((r: any) => [r.id, r.name, r.marketType]),
      [],
      ['PRODUCTS'],
      ['ID', 'Name', 'Category ID'],
      ...detailedData.reference.products.map((p: any) => [p.id, p.name, p.categoryId]),
      [],
      ['CATEGORIES'],
      ['ID', 'Name'],
      ...detailedData.reference.categories.map((c: any) => [c.id, c.name]),
      [],
      ['LOCATIONS'],
      ['ID', 'Name', 'Type', 'Region ID'],
      ...detailedData.reference.locations.map((l: any) => [l.id, l.name, l.type, l.regionId])
    ];
    const refSheet = XLSX.utils.aoa_to_sheet(refData);
    XLSX.utils.book_append_sheet(wb, refSheet, 'Reference Data');

    // Download
    const fileName = selectedTeam === "all" 
      ? `${detailedData.gameName}_Round${selectedRound}_AllTeams.xlsx`
      : `${detailedData.gameName}_Round${selectedRound}_${teams.find(t => t.id === selectedTeam)?.teamName}.xlsx`;
    
    XLSX.writeFile(wb, fileName);
  };

  // Show message when no rounds are available
  if (!hasValidRounds) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Detailed Data</CardTitle>
          <CardDescription>
            No data available yet. Detailed data will be available once the first round has been processed.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  if (isLoading || !detailedData) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Detailed Data</CardTitle>
          <CardDescription>Loading detailed data...</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Detailed Data Export</CardTitle>
              <CardDescription>
                Download comprehensive data including player decisions, engine calculations, and KPI inputs
              </CardDescription>
            </div>
            <Button 
              onClick={downloadAsExcel}
              data-testid="button-download-excel"
            >
              <FileSpreadsheet className="w-4 h-4 mr-2" />
              Download Excel
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4 mb-6">
            <div className="flex-1">
              <label className="text-sm font-medium mb-2 block">Round</label>
              <Select
                value={String(selectedRound)}
                onValueChange={(value) => setSelectedRound(Number(value))}
              >
                <SelectTrigger data-testid="select-round">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Array.from({ length: currentRound }, (_, i) => i + 1).map((round) => (
                    <SelectItem key={round} value={String(round)}>
                      Round {round}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex-1">
              <label className="text-sm font-medium mb-2 block">Team</label>
              <Select
                value={selectedTeam}
                onValueChange={setSelectedTeam}
              >
                <SelectTrigger data-testid="select-team">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Teams</SelectItem>
                  {teams.map((team) => (
                    <SelectItem key={team.id} value={team.id}>
                      {team.teamName} {team.isAI && "(AI)"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="text-sm text-muted-foreground space-y-2">
            <p><strong>Data includes:</strong></p>
            <ul className="list-disc list-inside space-y-1 ml-2">
              <li>Player Decisions: Forecasts, Pricing, Production, Distribution, Trucking</li>
              <li>Engine Results: Production output, Distribution movements, Sales & Demand allocation</li>
              <li>KPI Inputs: Demanded vs Fulfilled units, Service Level calculations</li>
              <li>Reference Data: Regions, Products, Categories, Locations</li>
            </ul>
            <p className="mt-4">
              <strong>Note:</strong> The sales results tab shows "Demanded Units" (team-specific allocated demand) 
              and "Fulfilled Units" (actual sales). Service Level = (Fulfilled / Demanded) × 100%
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Preview of data */}
      <Card>
        <CardHeader>
          <CardTitle>Data Preview</CardTitle>
          <CardDescription>
            Showing data for {selectedTeam === "all" ? "all teams" : teams.find(t => t.id === selectedTeam)?.teamName}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="sales" className="w-full">
            <TabsList className="grid w-full grid-cols-5">
              <TabsTrigger value="sales">Sales</TabsTrigger>
              <TabsTrigger value="forecasts">Forecasts</TabsTrigger>
              <TabsTrigger value="pricing">Pricing</TabsTrigger>
              <TabsTrigger value="production">Production</TabsTrigger>
              <TabsTrigger value="distribution">Distribution</TabsTrigger>
            </TabsList>

            <TabsContent value="sales" className="space-y-4">
              {detailedData.teams.map((team: any) => (
                <div key={team.teamId}>
                  <h4 className="font-medium mb-2">{team.teamName}</h4>
                  <div className="rounded-md border overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-muted">
                        <tr>
                          <th className="p-2 text-left">TDP</th>
                          <th className="p-2 text-left">Depot</th>
                          <th className="p-2 text-left">Product</th>
                          <th className="p-2 text-right">Demanded</th>
                          <th className="p-2 text-right">Fulfilled</th>
                          <th className="p-2 text-right">Lost Sales</th>
                          <th className="p-2 text-right">Service Level</th>
                        </tr>
                      </thead>
                      <tbody>
                        {team.salesResults?.map((s: any, idx: number) => (
                          <tr key={idx} className="border-t">
                            <td className="p-2">{s.tdp}</td>
                            <td className="p-2">{s.depot}</td>
                            <td className="p-2">{s.product}</td>
                            <td className="p-2 text-right">{s.demandedUnits}</td>
                            <td className="p-2 text-right">{s.fulfilledUnits}</td>
                            <td className="p-2 text-right">{s.lostSales}</td>
                            <td className="p-2 text-right">{s.serviceLevel}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </TabsContent>

            <TabsContent value="forecasts" className="space-y-4">
              {detailedData.teams.map((team: any) => (
                <div key={team.teamId}>
                  <h4 className="font-medium mb-2">{team.teamName}</h4>
                  <div className="rounded-md border overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-muted">
                        <tr>
                          <th className="p-2 text-left">Depot</th>
                          <th className="p-2 text-left">Product</th>
                          <th className="p-2 text-right">TDP 1</th>
                          <th className="p-2 text-right">TDP 2</th>
                          <th className="p-2 text-right">TDP 3</th>
                          <th className="p-2 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {team.forecasts?.map((f: any, idx: number) => (
                          <tr key={idx} className="border-t">
                            <td className="p-2">{f.depot}</td>
                            <td className="p-2">{f.product}</td>
                            <td className="p-2 text-right">{f.tdp1}</td>
                            <td className="p-2 text-right">{f.tdp2}</td>
                            <td className="p-2 text-right">{f.tdp3}</td>
                            <td className="p-2 text-right font-medium">{f.total}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </TabsContent>

            <TabsContent value="pricing" className="space-y-4">
              {detailedData.teams.map((team: any) => (
                <div key={team.teamId}>
                  <h4 className="font-medium mb-2">{team.teamName}</h4>
                  <div className="rounded-md border overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-muted">
                        <tr>
                          <th className="p-2 text-left">Region</th>
                          <th className="p-2 text-left">Product</th>
                          <th className="p-2 text-right">Price</th>
                          <th className="p-2 text-right">Promotion Budget</th>
                        </tr>
                      </thead>
                      <tbody>
                        {team.pricing?.map((p: any, idx: number) => (
                          <tr key={idx} className="border-t">
                            <td className="p-2">{p.region}</td>
                            <td className="p-2">{p.product}</td>
                            <td className="p-2 text-right">${p.price}</td>
                            <td className="p-2 text-right">${p.promotionBudget}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </TabsContent>

            <TabsContent value="production" className="space-y-4">
              {detailedData.teams.map((team: any) => (
                <div key={team.teamId}>
                  <h4 className="font-medium mb-2">{team.teamName}</h4>
                  <div className="rounded-md border overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-muted">
                        <tr>
                          <th className="p-2 text-left">TDP</th>
                          <th className="p-2 text-left">Factory</th>
                          <th className="p-2 text-left">Product</th>
                          <th className="p-2 text-right">Planned</th>
                          <th className="p-2 text-right">Produced</th>
                          <th className="p-2 text-right">Efficiency Loss</th>
                        </tr>
                      </thead>
                      <tbody>
                        {team.productionResults?.map((p: any, idx: number) => (
                          <tr key={idx} className="border-t">
                            <td className="p-2">{p.tdp}</td>
                            <td className="p-2">{p.factory}</td>
                            <td className="p-2">{p.product}</td>
                            <td className="p-2 text-right">{p.plannedQuantity}</td>
                            <td className="p-2 text-right">{p.producedQuantity}</td>
                            <td className="p-2 text-right">{p.efficiencyLoss}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </TabsContent>

            <TabsContent value="distribution" className="space-y-4">
              {detailedData.teams.map((team: any) => (
                <div key={team.teamId}>
                  <h4 className="font-medium mb-2">{team.teamName}</h4>
                  <div className="rounded-md border overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-muted">
                        <tr>
                          <th className="p-2 text-left">TDP</th>
                          <th className="p-2 text-left">From</th>
                          <th className="p-2 text-left">To</th>
                          <th className="p-2 text-left">Product</th>
                          <th className="p-2 text-right">Dispatched</th>
                          <th className="p-2 text-right">Arrived</th>
                          <th className="p-2 text-right">Transit Loss</th>
                        </tr>
                      </thead>
                      <tbody>
                        {team.distributionResults?.map((d: any, idx: number) => (
                          <tr key={idx} className="border-t">
                            <td className="p-2">{d.tdp}</td>
                            <td className="p-2">{d.from}</td>
                            <td className="p-2">{d.to}</td>
                            <td className="p-2">{d.product}</td>
                            <td className="p-2 text-right">{d.dispatchedQuantity}</td>
                            <td className="p-2 text-right">{d.arrivedQuantity}</td>
                            <td className="p-2 text-right">{d.transitLoss}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
