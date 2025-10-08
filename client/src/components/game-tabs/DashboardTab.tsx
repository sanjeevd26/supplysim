import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { HelpTooltip } from "@/components/HelpTooltip";
import type { Game, Team } from "@shared/schema";

interface DashboardTabProps {
  game: Game;
  myTeam: Team | undefined;
}

export function DashboardTab({ game, myTeam }: DashboardTabProps) {

  return (
    <div className="space-y-4">
      {myTeam && (
        <>
          <Card className="bg-primary/5 border-primary/20">
            <CardContent className="py-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div>
                    <p className="text-sm text-muted-foreground">Team Ranking Score (Z-Score Composite)</p>
                    <p className="text-4xl font-bold text-primary" data-testid="text-cumulative-score">
                      {(myTeam.cumulativeScore || 0).toFixed(2)}
                    </p>
                  </div>
                  <HelpTooltip 
                    content="Your composite ranking score is a weighted Z-score across key KPIs. Higher scores indicate better overall performance. This measures how efficiently you're managing your supply chain compared to competitors."
                    testId="help-ranking-score"
                  />
                </div>
                <div className="text-right text-sm text-muted-foreground">
                  <p>Efficiency-Focused: Gross Margin (30%), Service Level (20%),</p>
                  <p>Forecast Accuracy (15%), Revenue (15%), DOH (10%), Market Share (10%)</p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <div className="grid grid-cols-5 gap-4">
            <Card>
              <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                <CardTitle className="text-sm font-medium text-muted-foreground">Revenue</CardTitle>
                <HelpTooltip content="Total sales revenue generated from sold products. Higher revenue indicates strong sales performance." testId="help-revenue" />
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold" data-testid="text-kpi-revenue">${((myTeam.revenue || 0) / 1000000).toFixed(1)}M</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                <CardTitle className="text-sm font-medium text-muted-foreground">Service Level</CardTitle>
                <HelpTooltip content="Percentage of customer demand fulfilled on time. Aim for 95%+ service level to maintain customer satisfaction and market share." testId="help-service-level" />
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold" data-testid="text-kpi-service-level">{(myTeam.serviceLevel || 0).toFixed(1)}%</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                <CardTitle className="text-sm font-medium text-muted-foreground">Forecast Accuracy</CardTitle>
                <HelpTooltip content="How accurately your forecasts predict actual demand. Higher accuracy (85-95%) leads to better inventory planning and reduced costs." testId="help-forecast-accuracy" />
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold" data-testid="text-kpi-forecast-accuracy">{(myTeam.forecastAccuracy || 0).toFixed(1)}%</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                <CardTitle className="text-sm font-medium text-muted-foreground">Gross Margin</CardTitle>
                <HelpTooltip content="Profit margin after subtracting cost of goods sold. Higher margins indicate efficient pricing and cost management. Target 20-40%." testId="help-gross-margin" />
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold" data-testid="text-kpi-gross-margin">{(myTeam.grossMargin || 0).toFixed(1)}%</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                <CardTitle className="text-sm font-medium text-muted-foreground">Days on Hand</CardTitle>
                <HelpTooltip content="Average days of inventory on hand. Target 15-30 days. Too low risks stockouts, too high increases holding costs." testId="help-days-on-hand" />
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold" data-testid="text-kpi-days-on-hand">{(myTeam.daysOnHand || 0).toFixed(1)}</p>
              </CardContent>
            </Card>
          </div>
          
          <div className="grid grid-cols-5 gap-4">
            <Card>
              <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                <CardTitle className="text-sm font-medium text-muted-foreground">Market Share</CardTitle>
                <HelpTooltip content="Your percentage of total market sales. Higher market share indicates competitive strength and brand preference." testId="help-market-share" />
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold" data-testid="text-kpi-market-share">{(myTeam.marketShare || 0).toFixed(1)}%</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                <CardTitle className="text-sm font-medium text-muted-foreground">Capacity Utilization</CardTitle>
                <HelpTooltip content="Percentage of production capacity being used. Target 80-90%. Under-utilization wastes resources, over-utilization (>95%) risks quality issues." testId="help-capacity-utilization" />
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold" data-testid="text-kpi-capacity-utilization">{(myTeam.capacityUtilization || 0).toFixed(1)}%</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                <CardTitle className="text-sm font-medium text-muted-foreground">Projected Service Level</CardTitle>
                <HelpTooltip content="Ratio of starting inventory for next round to average demand per TDP. Higher values indicate better ability to meet future demand." testId="help-projected-service-level" />
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold" data-testid="text-kpi-projected-service-level">{(myTeam.projectedServiceLevel || 0).toFixed(1)}%</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                <CardTitle className="text-sm font-medium text-muted-foreground">Truck Utilization</CardTitle>
                <HelpTooltip content="Percentage of booked truck capacity actually used. Higher utilization indicates efficient logistics planning and minimal waste." testId="help-truck-utilization" />
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold" data-testid="text-kpi-truck-utilization">{(myTeam.truckUtilization || 0).toFixed(1)}%</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2 flex flex-row items-center justify-between gap-1 space-y-0">
                <CardTitle className="text-sm font-medium text-muted-foreground">Spot Reliance</CardTitle>
                <HelpTooltip content="Percentage of demand met through spot purchases. Lower is better. High spot reliance indicates poor planning and increases costs." testId="help-spot-reliance" />
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold" data-testid="text-kpi-spot-reliance">{(myTeam.spotReliance || 0).toFixed(1)}%</p>
              </CardContent>
            </Card>
          </div>
        </>
      )}

      {game.status === 'waiting' && (
        <Card>
          <CardContent className="py-8 text-center">
            <p className="text-muted-foreground">Waiting for game to start...</p>
          </CardContent>
        </Card>
      )}

      {game.status === 'completed' && (
        <Card>
          <CardContent className="py-8 text-center">
            <p className="text-lg font-semibold mb-2">Game Completed!</p>
            <p className="text-muted-foreground">Check the final results</p>
          </CardContent>
        </Card>
      )}

    </div>
  );
}
