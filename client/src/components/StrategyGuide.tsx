import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface StrategyGuideProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function StrategyGuide({ open, onOpenChange }: StrategyGuideProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto" data-testid="dialog-strategy-guide">
        <DialogHeader>
          <DialogTitle>Strategy Guide</DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="forecasting" className="w-full">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="forecasting" data-testid="tab-forecasting">
              Forecasting
            </TabsTrigger>
            <TabsTrigger value="pricing" data-testid="tab-pricing">
              Pricing
            </TabsTrigger>
            <TabsTrigger value="inventory" data-testid="tab-inventory">
              Inventory
            </TabsTrigger>
            <TabsTrigger value="production" data-testid="tab-production">
              Production
            </TabsTrigger>
            <TabsTrigger value="distribution" data-testid="tab-distribution">
              Distribution
            </TabsTrigger>
          </TabsList>

          <TabsContent value="forecasting" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Forecasting Best Practices</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <h4 className="font-medium mb-2">Analyze Historical Trends</h4>
                  <p className="text-sm text-muted-foreground">
                    Review sales history to identify patterns, seasonality, and growth trends. 
                    Use past performance as a baseline for future predictions.
                  </p>
                </div>
                <div>
                  <h4 className="font-medium mb-2">Account for Market Conditions</h4>
                  <p className="text-sm text-muted-foreground">
                    Consider external factors like competitor actions, economic conditions, and 
                    promotional activities that may impact demand.
                  </p>
                </div>
                <div>
                  <h4 className="font-medium mb-2">Balance Accuracy and Responsiveness</h4>
                  <p className="text-sm text-muted-foreground">
                    Avoid over-forecasting (excess inventory costs) and under-forecasting 
                    (lost sales, poor service levels). Aim for 85-95% forecast accuracy.
                  </p>
                </div>
                <div>
                  <h4 className="font-medium mb-2">Regional Variations</h4>
                  <p className="text-sm text-muted-foreground">
                    Different regions may have different demand patterns. Tailor forecasts to 
                    each region's characteristics rather than using a one-size-fits-all approach.
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="pricing" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Pricing Strategy</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <h4 className="font-medium mb-2">Understand Price Elasticity</h4>
                  <p className="text-sm text-muted-foreground">
                    Higher prices increase margins but may reduce demand. Lower prices can 
                    capture market share but hurt profitability. Find the optimal balance.
                  </p>
                </div>
                <div>
                  <h4 className="font-medium mb-2">Competitive Positioning</h4>
                  <p className="text-sm text-muted-foreground">
                    Monitor competitor pricing and position yourself strategically. Premium 
                    pricing works when you deliver superior value; value pricing captures 
                    price-sensitive customers.
                  </p>
                </div>
                <div>
                  <h4 className="font-medium mb-2">Regional Price Differentiation</h4>
                  <p className="text-sm text-muted-foreground">
                    Different regions may have different willingness to pay. Adjust prices 
                    based on local market conditions, competition, and customer segments.
                  </p>
                </div>
                <div>
                  <h4 className="font-medium mb-2">Impact on KPIs</h4>
                  <p className="text-sm text-muted-foreground">
                    Pricing affects Revenue, Gross Margin, Market Share, and Truck Utilization. 
                    Track these metrics to evaluate your pricing effectiveness.
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="inventory" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Inventory Management</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <h4 className="font-medium mb-2">Optimize Days on Hand (DOH)</h4>
                  <p className="text-sm text-muted-foreground">
                    Target 15-30 days of inventory. Too low increases stockout risk (poor service 
                    level), too high increases holding costs and reduces cash flow.
                  </p>
                </div>
                <div>
                  <h4 className="font-medium mb-2">Balance Service Level and Costs</h4>
                  <p className="text-sm text-muted-foreground">
                    High service levels (95%+) require more inventory but satisfy customers. 
                    Lower levels reduce costs but risk lost sales and market share.
                  </p>
                </div>
                <div>
                  <h4 className="font-medium mb-2">Strategic Positioning</h4>
                  <p className="text-sm text-muted-foreground">
                    Position inventory closer to demand centers to reduce lead times and 
                    improve service levels. Use distribution centers effectively.
                  </p>
                </div>
                <div>
                  <h4 className="font-medium mb-2">Avoid Spot Market Reliance</h4>
                  <p className="text-sm text-muted-foreground">
                    Frequent spot purchases indicate poor planning and increase costs. 
                    Minimize spot reliance through better forecasting and production planning.
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="production" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Production Planning</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <h4 className="font-medium mb-2">Maximize Capacity Utilization</h4>
                  <p className="text-sm text-muted-foreground">
                    Aim for 80-90% capacity utilization. Under-utilization wastes resources, 
                    over-utilization (&gt;95%) risks quality issues and inflexibility.
                  </p>
                </div>
                <div>
                  <h4 className="font-medium mb-2">Align with Demand Forecast</h4>
                  <p className="text-sm text-muted-foreground">
                    Production should closely match forecasted demand plus safety stock. 
                    Overproduction increases inventory costs, underproduction causes stockouts.
                  </p>
                </div>
                <div>
                  <h4 className="font-medium mb-2">Consider Lead Times</h4>
                  <p className="text-sm text-muted-foreground">
                    Plan production accounting for manufacturing and distribution lead times. 
                    Start production early enough to meet demand deadlines.
                  </p>
                </div>
                <div>
                  <h4 className="font-medium mb-2">Optimize Production Costs</h4>
                  <p className="text-sm text-muted-foreground">
                    Different facilities may have different cost structures. Allocate production 
                    to minimize total costs while meeting demand and capacity constraints.
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="distribution" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Distribution Optimization</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <h4 className="font-medium mb-2">Optimize Projected Service Level</h4>
                  <p className="text-sm text-muted-foreground">
                    Ratio of starting inventory for next round to average demand per TDP. Higher values indicate better ability to meet future demand.
                    Optimize transportation routes and modes to ensure adequate inventory positioning.
                  </p>
                </div>
                <div>
                  <h4 className="font-medium mb-2">Truck Utilization</h4>
                  <p className="text-sm text-muted-foreground">
                    Choose between 30-pallet and 60-pallet trucks based on shipment size. 
                    Larger trucks are more economical for bulk shipments, smaller ones for 
                    frequent, smaller deliveries.
                  </p>
                </div>
                <div>
                  <h4 className="font-medium mb-2">Network Design</h4>
                  <p className="text-sm text-muted-foreground">
                    Use distribution centers strategically to reduce direct shipping costs 
                    from factories. Balance hub costs against transportation savings.
                  </p>
                </div>
                <div>
                  <h4 className="font-medium mb-2">Service Level Impact</h4>
                  <p className="text-sm text-muted-foreground">
                    Faster distribution improves service levels but increases costs. Find the 
                    right balance based on customer expectations and competitive positioning.
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
