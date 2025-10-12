import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Download, ArrowLeft } from "lucide-react";
import type { Game, Region, Location, Product, Category, ProductionLine, Route, SalesHistory } from "@shared/schema";
import { generateNamesForGame } from "@shared/nameGenerator";
import { useMemo } from "react";
import MatrixNetworkDiagram from "@/components/MatrixNetworkDiagram";
import { useLocation, useParams } from "wouter";

interface StartingInventoryItem {
  locationId: string;
  locationName: string;
  locationType: string;
  regionId: string;
  regionName: string;
  productId: string;
  productName: string;
  categoryId: string;
  categoryName: string;
  quantity: number;
}

export default function Briefing() {
  const [, setLocation] = useLocation();
  const { gameId } = useParams<{ gameId: string }>();

  // Get the specific game by ID from route parameter
  const { data: userGame } = useQuery<Game>({
    queryKey: [`/api/games/${gameId}`],
    enabled: !!gameId,
  });

  // Generate company name deterministically from game ID
  const companyName = useMemo(() => {
    if (!userGame?.id) return 'Brightside Corporation';
    return generateNamesForGame(userGame.id).companyName;
  }, [userGame?.id]);

  // Extract founder's first name from company name (e.g., "BrightSide Corporation" -> "Bright")
  const founderFirstName = useMemo(() => {
    const baseName = companyName.replace(' Corporation', '');
    return baseName.replace(/([A-Z][a-z]+).*/, '$1');
  }, [companyName]);

  const { data: regions } = useQuery<Region[]>({
    queryKey: [`/api/games/${gameId}/regions`],
    enabled: !!gameId,
  });

  const { data: locations } = useQuery<Location[]>({
    queryKey: [`/api/games/${gameId}/locations`],
    enabled: !!gameId,
  });

  const { data: products } = useQuery<Product[]>({
    queryKey: [`/api/games/${gameId}/products`],
    enabled: !!gameId,
  });

  const { data: categories } = useQuery<Category[]>({
    queryKey: [`/api/games/${gameId}/categories`],
    enabled: !!gameId,
  });

  const { data: productionLines } = useQuery<ProductionLine[]>({
    queryKey: [`/api/games/${gameId}/production-lines`],
    enabled: !!gameId,
  });

  const { data: routes } = useQuery<Route[]>({
    queryKey: [`/api/games/${gameId}/routes`],
    enabled: !!gameId,
  });

  const { data: salesHistory } = useQuery<SalesHistory[]>({
    queryKey: [`/api/games/${gameId}/sales-history`],
    enabled: !!gameId,
  });

  const { data: startingInventory = [] } = useQuery<StartingInventoryItem[]>({
    queryKey: [`/api/games/${gameId}/starting-inventory`],
    enabled: !!gameId,
  });

  if (!userGame) {
    return (
      <div className="container mx-auto p-6">
        <Card>
          <CardHeader>
            <CardTitle>No Active Game</CardTitle>
            <CardDescription>You are not currently participating in any active game.</CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  const getLocationName = (locationId: string) => {
    return locations?.find(l => l.id === locationId)?.name || 'Unknown';
  };

  const getRegionName = (regionId: string) => {
    return regions?.find(r => r.id === regionId)?.name || 'Unknown';
  };

  const getCategoryName = (categoryId: string) => {
    return categories?.find(c => c.id === categoryId)?.name || 'Unknown';
  };

  const getProductName = (productId: string) => {
    return products?.find(p => p.id === productId)?.name || 'Unknown';
  };

  const factories = locations?.filter(l => l.type === 'factory') || [];
  const hubs = locations?.filter(l => l.type === 'hub') || [];
  const depots = locations?.filter(l => l.type === 'depot') || [];

  // Calculate financial data from sales history
  const calculateFinancials = () => {
    if (!salesHistory || !products || !categories) return [];

    const years = [1, 2, 3];
    const financialData: any[] = [];

    years.forEach(year => {
      const yearSales = salesHistory.filter(s => s.year === year);
      
      regions?.forEach(region => {
        categories.forEach(category => {
          const categorySales = yearSales.filter(s => {
            const depot = locations?.find(l => l.id === s.depotId);
            const product = products.find(p => p.id === s.productId);
            return depot?.regionId === region.id && product?.categoryId === category.id;
          });

          const revenue = categorySales.reduce((sum, s) => sum + s.revenue, 0);
          
          if (revenue > 0) {
            financialData.push({
              year,
              region: region.name,
              category: category.name,
              revenue: Math.round(revenue / 1000000), // Convert to millions
            });
          }
        });
      });
    });

    return financialData;
  };

  const financials = calculateFinancials();

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button 
              variant="ghost" 
              size="icon"
              onClick={() => setLocation('/')}
              data-testid="button-back-lobby"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div className="text-xl font-bold text-primary">SupplySim AI</div>
          </div>
        </div>
      </header>

      <div className="container mx-auto p-6 max-w-7xl">
        <div className="mb-6">
          <h1 className="text-3xl font-bold" data-testid="text-briefing-title">Game Briefing</h1>
        </div>

      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList>
          <TabsTrigger value="overview" data-testid="tab-overview">Overview</TabsTrigger>
          <TabsTrigger value="corporate" data-testid="tab-corporate">Corporate</TabsTrigger>
          <TabsTrigger value="regions" data-testid="tab-regions">Regions</TabsTrigger>
          <TabsTrigger value="operations" data-testid="tab-operations">Operations</TabsTrigger>
          <TabsTrigger value="data" data-testid="tab-data">Data</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Welcome to SupplySim AI!</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-muted-foreground">
                SupplySim AI is a simulation game that allows participants to experience the challenges of managing a supply chain. The game is played by teams of players who represent different roles in managing the supply chain of an organization, such as Demand Planner, Supply Planner, Inventory Planner, Distribution Planner, Factory Planner and so on.
              </p>
              <p className="text-muted-foreground">
                The goal of the game is to minimize costs and maximize profits while meeting customer demand. Players must make decisions about inventory levels, production rates, and transportation schedules. They must also deal with unexpected events, such as changes in demand or disruptions to the supply chain.
              </p>
              <p className="text-muted-foreground">
                SupplySim AI is a valuable tool for learning about the complex dynamics of supply chains. It can help players to develop skills in planning, forecasting, and decision-making. The game can also be used to explore the benefits of collaboration and cooperation in supply chains.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Gameplay</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-muted-foreground">
                Welcome to the world of supply chain management! In this new multiplayer game, you will be tasked with managing the supply chain for a large company. You will need to make decisions about production, inventory, transportation, and marketing in order to keep your company profitable.
              </p>
              <p className="text-muted-foreground">
                The game is played over a series of {userGame.totalRounds} rounds ({userGame.totalRounds} months). In each round, you will be given a set of tasks to complete. You will need to use your knowledge of supply chain management to complete these tasks as efficiently as possible. There are 8 teams participating in the game, each representing a company in the market. All teams start at the same level; however, you can quickly differentiate your company in the market based on your decisions in Supply Chain Strategy, Planning and Operations.
              </p>
              <p className="font-semibold text-foreground">
                The game is scored based on your performance across a wide range of Supply Chain KPIs. The team with the highest score at the end of the game wins!
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Corporate Tab */}
        <TabsContent value="corporate" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Your New Role</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">
                Welcome to {companyName}. You are taking over from the previous supply chain management team of {companyName}'s Personal Care category and have been given a year to transform their current Supply Chain Management with a management review after each month (1 round of simulation). In order to set you up for success, we have provided you with all the necessary financial and background information on the company you are now leading.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Company Background</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">
                {companyName} is a listed consumer products company of significant size, with a long global history. Founded in 1960 by {founderFirstName} {companyName.replace(' Corporation', '')} and headquartered in {regions?.find(r => r.marketType === 'developed')?.capital || 'Aethelgard'}, {companyName.replace(' Corporation', '')} employs 28,700 people worldwide and has historically grown via the acquisition of smaller CPG companies. The {companyName.replace(' Corporation', '')} family currently still owns 23%, while the rest of the shares are owned by international institutional investors and individual shareholders. As ownership of the company is fragmented, and in light of the company recently falling below expectations, activist shareholders have shown interest in acquiring an equity stake in {companyName}.
              </p>
              <p className="text-muted-foreground mt-4">
                {companyName.replace(' Corporation', '')} is primarily active in the {regions?.find(r => r.marketType === 'developed')?.name || 'Aethelgard'} region, a developed market with stable government and regulatory bodies, and to a lesser extent in {regions?.find(r => r.marketType === 'emerging')?.name || 'Veridia Expanse'}, an emerging market with high growth potential, which it entered two decades ago. Considering the macro-economics and per-capita income in the markets, {companyName.replace(' Corporation', '')} caters to a much wider population in {regions?.find(r => r.marketType === 'developed')?.name || 'Aethelgard'} compared to {regions?.find(r => r.marketType === 'emerging')?.name || 'Veridia Expanse'}, where the price sensitivity is higher and local players have a strong presence because of that.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Objective</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">
                In the past few months, {companyName.replace(' Corporation', '')}'s previous SC management team has been struggling to keep the Demand – Supply balance. While some of the products in their portfolio have low service levels, some have high inventories as well.
              </p>
              <p className="text-muted-foreground mt-4">
                They have been replaced because of this non-performance and the management expects you to turn it around in the next {userGame.totalRounds} months. This is due to a perceived lack of innovation in managing the supply chain, a stagnating economy in {regions?.find(r => r.marketType === 'developed')?.name || 'Aethelgard'} and disappointing growth in {regions?.find(r => r.marketType === 'emerging')?.name || 'Veridia Expanse'} inspite of a robust growing market.
              </p>
              <p className="text-muted-foreground mt-4">
                The declining sales volume in {regions?.find(r => r.marketType === 'developed')?.name || 'Aethelgard'} is primarily due to economic uncertainty leading to increased price sensitivity of consumers. These value conscious consumers and reduced brand loyalty have made it harder for large incumbent Consumer Products companies such as {companyName.replace(' Corporation', '')} to maintain market share. In addition, {companyName.replace(' Corporation', '')} has experienced increased competitive pressures from discounters, value-for-money private labels, and local, niche craft companies. However, the growth forecasts in {regions?.find(r => r.marketType === 'emerging')?.name || 'Veridia Expanse'} are encouraging and the market is expected to exhibit strong growth in the upcoming years.
              </p>
            </CardContent>
          </Card>

          {financials.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Financials (Last 3 Years)</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Region</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead className="text-right">Year 1</TableHead>
                      <TableHead className="text-right">Year 2</TableHead>
                      <TableHead className="text-right">Year 3</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {regions?.map(region => (
                      categories?.map(category => {
                        const year1 = financials.find(f => f.year === 1 && f.region === region.name && f.category === category.name)?.revenue || 0;
                        const year2 = financials.find(f => f.year === 2 && f.region === region.name && f.category === category.name)?.revenue || 0;
                        const year3 = financials.find(f => f.year === 3 && f.region === region.name && f.category === category.name)?.revenue || 0;
                        
                        if (year1 || year2 || year3) {
                          return (
                            <TableRow key={`${region.id}-${category.id}`}>
                              <TableCell>{region.name}</TableCell>
                              <TableCell>{category.name}</TableCell>
                              <TableCell className="text-right">{year1}</TableCell>
                              <TableCell className="text-right">{year2}</TableCell>
                              <TableCell className="text-right">{year3}</TableCell>
                            </TableRow>
                          );
                        }
                        return null;
                      })
                    ))}
                  </TableBody>
                </Table>
                <p className="text-sm text-muted-foreground mt-2">Gross Revenue in million $</p>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Product Categories</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground mb-4">
                {companyName.replace(' Corporation', '')} is a large global manufacturer and supplier of consumer goods designed to be sold through both brick-and-mortar and online retail channels. The company makes a variety of products within two overall categories: {categories?.map(c => c.name).join(' and ')}. These products are sold both in {regions?.find(r => r.marketType === 'developed')?.name || 'Aethelgard'} and {regions?.find(r => r.marketType === 'emerging')?.name || 'Veridia Expanse'}.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {categories?.map(category => (
                  <div 
                    key={category.id} 
                    className={`p-4 rounded-lg ${category.name === 'Personal Care' ? 'bg-blue-50 dark:bg-blue-950' : 'bg-green-50 dark:bg-green-950'}`}
                  >
                    <h3 className="font-semibold text-lg mb-3 text-center">{category.name}</h3>
                    <div className="space-y-2">
                      {products?.filter(p => p.categoryId === category.id).map(product => (
                        <div key={product.id} className="bg-background p-2 rounded text-center">
                          {product.name}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Regions Tab */}
        <TabsContent value="regions" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Regions of Operation</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {regions?.map(region => (
                  <div key={region.id} className="border rounded-lg p-6">
                    <h3 className="text-2xl font-semibold text-primary mb-4">{region.name}</h3>
                    <p className="text-muted-foreground mb-6">
                      {region.marketType === 'developed' 
                        ? `${region.name} is a bastion of technological innovation and economic stability, characterized by its sprawling metropolises and highly educated populace. Its advanced infrastructure and robust regulatory environment make it an ideal hub for high-value goods and services, despite its mature market.`
                        : `The ${region.name} is a land of untapped potential, undergoing rapid industrialization and urbanization. While its infrastructure is still developing, a burgeoning middle class and a young, eager workforce are driving unprecedented demand and offering significant growth opportunities for new ventures.`
                      }
                    </p>
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span className="font-medium">Market Type:</span>
                        <Badge variant={region.marketType === 'developed' ? 'default' : 'secondary'}>
                          {region.marketType === 'developed' ? 'Developed Market' : 'Emerging Market'}
                        </Badge>
                      </div>
                      <div className="flex justify-between">
                        <span className="font-medium">Population:</span>
                        <span>{region.population.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="font-medium">GDP:</span>
                        <span>${(region.gdp / 1000).toFixed(1)} Billion</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="font-medium">Per Capita Income:</span>
                        <span>${region.perCapitaIncome.toLocaleString()}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Operations Tab */}
        <TabsContent value="operations" className="space-y-6">
          <Accordion type="single" collapsible defaultValue="network" className="space-y-4">
            <AccordionItem value="network" data-testid="accordion-network">
              <AccordionTrigger className="hover:no-underline" data-testid="accordion-trigger-network">
                <div className="flex flex-col items-start text-left">
                  <div className="font-semibold">Distribution Network</div>
                  <div className="text-sm text-muted-foreground font-normal">
                    The network consists of Factories (production only), Hubs (inventory only), and Depots (inventory & sales)
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent>
                <div className="pt-4">
                  {locations && routes && categories && regions && productionLines && products ? (
                    <MatrixNetworkDiagram
                      locations={locations}
                      routes={routes}
                      categories={categories}
                      regions={regions}
                      productionLines={productionLines}
                      products={products}
                    />
                  ) : (
                    <div className="text-center text-muted-foreground py-8">
                      Loading network diagram...
                    </div>
                  )}
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="factory" data-testid="accordion-factory">
              <AccordionTrigger className="hover:no-underline" data-testid="accordion-trigger-factory">
                <div className="flex flex-col items-start text-left">
                  <div className="font-semibold">Factory Process & Capacities</div>
                  <div className="text-sm text-muted-foreground font-normal">
                    Production lines and capacity information for all factories
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent>
                <div className="pt-4 space-y-6">
                  {regions?.map(region => {
                    const regionFactories = factories.filter(f => f.regionId === region.id);
                    
                    return (
                      <div key={region.id}>
                        <h3 className="text-xl font-semibold mb-4">{region.name}</h3>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          {regionFactories.map(factory => {
                            const lines = productionLines?.filter(l => l.factoryId === factory.id)
                              .sort((a, b) => a.name.localeCompare(b.name)) || [];
                            
                            return (
                              <div key={factory.id} className="border rounded-lg p-4">
                                <h4 className="font-medium mb-3 text-center">{factory.name}</h4>
                                <div className="space-y-3">
                                  {lines.map((line) => {
                                    const isDedicated = line.productIds.length === 1;
                                    const lineNumber = line.name.replace('PL', 'Line ');
                                    
                                    return (
                                      <div key={line.id} className="border rounded p-3">
                                        <div className="flex justify-between items-center mb-2">
                                          <span className="font-medium text-sm">{lineNumber}</span>
                                          <Badge variant={isDedicated ? 'default' : 'secondary'} className="text-xs">
                                            {isDedicated ? 'Dedicated' : 'Flexible'}
                                          </Badge>
                                        </div>
                                        {line.productIds.map(productId => {
                                          const product = products?.find(p => p.id === productId);
                                          const category = categories?.find(c => c.id === product?.categoryId);
                                          
                                          return (
                                            <div key={productId} className="flex items-center justify-between text-sm mb-1">
                                              <span className={category?.name === 'Personal Care' ? 'text-blue-600 dark:text-blue-400' : 'text-green-600 dark:text-green-400'}>
                                                {getProductName(productId)}
                                              </span>
                                              <span className="text-muted-foreground">
                                                {line.capacityPerTDP.toLocaleString()} units/TDP
                                              </span>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="rules" data-testid="accordion-rules">
              <AccordionTrigger className="hover:no-underline" data-testid="accordion-trigger-rules">
                <div className="flex flex-col items-start text-left">
                  <div className="font-semibold">Game Rules & Constraints</div>
                  <div className="text-sm text-muted-foreground font-normal">
                    Important rules for forecasting, distribution, and production planning
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent>
                <div className="pt-4 space-y-6">
                  <div>
                    <h4 className="font-semibold mb-2">Forecasting</h4>
                    <ul className="list-disc pl-5 space-y-2 text-sm text-muted-foreground">
                      <li>The game will have {userGame.totalRounds} rounds, with each round being equivalent to 1 month in the simulation.</li>
                      <li>Each month is divided into 3 Ten Day Periods (TDPs), and the planning is done at TDP level.</li>
                      <li>Manufacturing happens at Factory level. Stock flows from Factories → Hubs → Depots. Sales to customers can only happen from the Depot level.</li>
                      <li>The forecast needs to be shared for 3 months in advance, i.e. for 9 TDPs. For e.g in Round 1, teams need to submit their forecast at Product-Depot level for 3 months ahead (TDPs 1-9).</li>
                      <li>Forecast submission is mandatory for all products, all TDPs applicable for the round and all depots even if the quantity is zero.</li>
                      <li>Teams can decide on Product price to get advantage over competitors, however beware of incurring losses.</li>
                      <li>Teams can also spend money on Promotions to increase demand for their products over the competition. Higher 'Promotional Intensity' (Promotion Spend vs. Previous Revenue) can help steal market share.</li>
                      <li>Product Price and Promotions must be provided at Product – Region level and has to be at monthly level.</li>
                      <li><span className="text-yellow-600 dark:text-yellow-400 font-semibold">Price Change Cap:</span> During results processing, price changes are automatically capped at ±15% from the previous round's price. While you can submit any price, extreme changes will be moderated to maintain market stability. For example, if your Round 1 price was $100, a Round 2 submission of $130 would be capped at $115 (15% increase) when calculating results.</li>
                      <li><span className="text-blue-600 dark:text-blue-400 font-semibold">Promotion Spend Cap:</span> Promotion budgets are automatically capped at 10% of the previous period's revenue for each Product-Region combination. For Round 1, this is based on historical sales data (each team gets an equal share of historical revenue as baseline). For subsequent rounds, it's based on your actual previous round performance. For example, if you earned $10,000 revenue for Product A in Region North in Round 1, your Round 2 promotion budget for that Product-Region would be capped at $1,000 (10% of $10,000).</li>
                    </ul>
                  </div>

                  <div>
                    <h4 className="font-semibold mb-2">Distribution</h4>
                    <ul className="list-disc pl-5 space-y-2 text-sm text-muted-foreground">
                      <li>The distribution plan should plan for stock transfers between locations as per the Distribution Network design.</li>
                      <li>The lead time for transportation between any two nodes is 1 TDP.</li>
                      <li>There are 2 types of trucks: 30 Pallet (30P) and 60 Pallet (60P). The 60P trucks are more cost-effective for large shipments.</li>
                      <li>Teams must book trucks in advance using the Trucking Plan. If distribution requirements exceed the booked capacity on a given lane, the system will automatically acquire the necessary trucks "on the spot" but at <span className="text-red-600 dark:text-red-400 font-semibold">double (2x) the standard cost</span>. Careful planning is key to controlling transportation costs.</li>
                      <li>Changes to distribution network are not allowed at this stage. Inter-region distribution is not allowed at this stage.</li>
                      <li>Distribution Plan has to be submitted only for the next month (i.e. 3 TDPs).</li>
                    </ul>
                  </div>

                  <div>
                    <h4 className="font-semibold mb-2">Production</h4>
                    <ul className="list-disc pl-5 space-y-2 text-sm text-muted-foreground">
                      <li>The production process is split into 3 stages: Processing, Blending and Packing. However, the process is not continuous and takes place simultaneously as a combined Production Line.</li>
                      <li>There are limitations in terms of products which can be produced on each Production Line.</li>
                      <li>The production cycle runs for a TDP. Goods produced in TDP 'n' are available at the start of TDP 'n+1'.</li>
                      <li>On 'flexible' production lines, if more than one unique product type is produced within the same TDP (across all teams' plans), a <span className="text-orange-600 dark:text-orange-400 font-semibold">3% changeover loss</span> is applied to the output of all products on that line for that TDP.</li>
                      <li>Production line capacities shown for each product represent the full line capacity - what it would produce if only that product was made. For example, if a flexible line has 10,000 units/TDP capacity and produces 2 products, each product shows 10,000 units/TDP (not 5,000 each).</li>
                      <li>New Production Lines or adding capacity to existing Production Lines is not possible at this stage.</li>
                      <li>Production Plan has to be submitted only for the next month (i.e. 3 TDPs).</li>
                    </ul>
                  </div>
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </TabsContent>

        {/* Data Tab */}
        <TabsContent value="data" className="space-y-6">
          <Accordion type="single" collapsible defaultValue="sales-history" className="space-y-4">
            <AccordionItem value="sales-history" data-testid="accordion-sales-history">
              <AccordionTrigger className="hover:no-underline" data-testid="accordion-trigger-sales-history">
                <div className="flex flex-col items-start text-left">
                  <div className="font-semibold">Historical Sales Data</div>
                  <div className="text-sm text-muted-foreground font-normal">
                    Sales history for the past three years, broken down by Ten Day Period (TDP) and Depot
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent>
                <div className="pt-4">
                  <div className="flex justify-end mb-4">
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => {
                        if (!salesHistory || !locations || !products || !regions) return;
                        
                        const csvData = salesHistory.map(sale => {
                          const depot = locations.find(l => l.id === sale.depotId);
                          const product = products.find(p => p.id === sale.productId);
                          return {
                            Year: sale.year,
                            Month: sale.month,
                            TDP: sale.tdp,
                            Region: depot ? getRegionName(depot.regionId) : 'N/A',
                            Depot: getLocationName(sale.depotId),
                            Category: getCategoryName(product?.categoryId || ''),
                            Product: getProductName(sale.productId),
                            'Units Sold': sale.units
                          };
                        });
                        
                        const headers = Object.keys(csvData[0] || {});
                        const csvContent = [
                          headers.join(','),
                          ...csvData.map(row => headers.map(h => row[h as keyof typeof row]).join(','))
                        ].join('\n');
                        
                        const blob = new Blob([csvContent], { type: 'text/csv' });
                        const url = window.URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = 'historical-sales-data.csv';
                        a.click();
                        window.URL.revokeObjectURL(url);
                      }}
                      data-testid="button-download-sales-data"
                    >
                      <Download className="h-4 w-4 mr-2" />
                      Download as CSV
                    </Button>
                  </div>
                  <div className="max-h-96 overflow-y-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Year</TableHead>
                          <TableHead>Month</TableHead>
                          <TableHead>TDP</TableHead>
                          <TableHead>Region</TableHead>
                          <TableHead>Depot</TableHead>
                          <TableHead>Category</TableHead>
                          <TableHead>Product</TableHead>
                          <TableHead className="text-right">Units Sold</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {salesHistory?.slice(0, 100).map((sale, idx) => {
                          const depot = locations?.find(l => l.id === sale.depotId);
                          
                          return (
                            <TableRow key={idx}>
                              <TableCell>{sale.year}</TableCell>
                              <TableCell>{sale.month}</TableCell>
                              <TableCell>{sale.tdp}</TableCell>
                              <TableCell>{depot ? getRegionName(depot.regionId) : 'N/A'}</TableCell>
                              <TableCell>{getLocationName(sale.depotId)}</TableCell>
                              <TableCell>{getCategoryName(products?.find(p => p.id === sale.productId)?.categoryId || '')}</TableCell>
                              <TableCell>{getProductName(sale.productId)}</TableCell>
                              <TableCell className="text-right">{sale.units}</TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                  <p className="text-sm text-muted-foreground mt-2">Showing first 100 records</p>
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="starting-inventory" data-testid="accordion-starting-inventory">
              <AccordionTrigger className="hover:no-underline" data-testid="accordion-trigger-starting-inventory">
                <div className="flex flex-col items-start text-left">
                  <div className="font-semibold">Starting Inventory</div>
                  <div className="text-sm text-muted-foreground font-normal">
                    Initial inventory at all locations organized by region
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent>
                <div className="pt-4">
                  {locations && products && regions ? (() => {
                    const aggregatedData = new Map<string, number>();
                    if (startingInventory && startingInventory.length > 0) {
                      startingInventory.forEach(inv => {
                        const key = `${inv.regionId}-${inv.productId}-${inv.locationId}`;
                        aggregatedData.set(key, inv.quantity);
                      });
                    }
                    
                    return (
                      <div className="space-y-8">
                        {regions.map(region => {
                          const regionLocations = locations.filter(l => l.regionId === region.id);
                          if (regionLocations.length === 0) return null;
                          
                          return (
                            <div key={region.id}>
                              <Table>
                                <TableHeader>
                                  <TableRow>
                                    <TableHead>Region</TableHead>
                                    <TableHead>Product</TableHead>
                                    {regionLocations.map(location => (
                                      <TableHead key={location.id} className="text-right">
                                        {location.name}
                                      </TableHead>
                                    ))}
                                  </TableRow>
                                </TableHeader>
                                <TableBody>
                                  {products.map((product) => (
                                    <TableRow key={product.id}>
                                      <TableCell className="font-medium">{region.name}</TableCell>
                                      <TableCell>{product.name}</TableCell>
                                      {regionLocations.map(location => {
                                        const key = `${region.id}-${product.id}-${location.id}`;
                                        const quantity = aggregatedData.get(key) || 0;
                                        return (
                                          <TableCell key={location.id} className="text-right" data-testid={`text-inventory-${region.name}-${product.name}-${location.name}`}>
                                            {quantity.toLocaleString()}
                                          </TableCell>
                                        );
                                      })}
                                    </TableRow>
                                  ))}
                                </TableBody>
                              </Table>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })() : (
                    <div className="text-center text-muted-foreground py-8">
                      No inventory data available yet. Inventory will be recorded once the game starts.
                    </div>
                  )}
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="cost-information" data-testid="accordion-cost-information">
              <AccordionTrigger className="hover:no-underline" data-testid="accordion-trigger-cost-information">
                <div className="flex flex-col items-start text-left">
                  <div className="font-semibold">Cost Information</div>
                  <div className="text-sm text-muted-foreground font-normal">
                    Transportation costs, storage costs, and fixed facility costs
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent>
                <div className="pt-4 space-y-6">
                  <div>
                    <h4 className="font-semibold mb-3">Transportation Cost (Per Truck)</h4>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Route</TableHead>
                          <TableHead className="text-right">30P Cost</TableHead>
                          <TableHead className="text-right">60P Cost</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {routes && locations ? (
                          routes.map(route => (
                            <TableRow key={route.id}>
                              <TableCell>
                                {getLocationName(route.fromLocationId)} → {getLocationName(route.toLocationId)}
                              </TableCell>
                              <TableCell className="text-right">
                                ${route.truck30Cost?.toLocaleString() ?? '0'}
                              </TableCell>
                              <TableCell className="text-right">
                                ${route.truck60Cost?.toLocaleString() ?? '0'}
                              </TableCell>
                            </TableRow>
                          ))
                        ) : (
                          <TableRow>
                            <TableCell colSpan={3} className="text-center text-muted-foreground">
                              {!routes || !locations ? 'Loading route data...' : 'No route data available'}
                            </TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </div>

                  <div>
                    <h4 className="font-semibold mb-3">Storage Cost/Pallet/TDP</h4>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Location</TableHead>
                          <TableHead className="text-right">Storage Cost</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {locations ? (
                          locations.map(location => (
                            <TableRow key={location.id}>
                              <TableCell>{location.name}</TableCell>
                              <TableCell className="text-right">
                                ${location.storageCostPerPalletPerTDP.toFixed(2)}
                              </TableCell>
                            </TableRow>
                          ))
                        ) : (
                          <TableRow>
                            <TableCell colSpan={2} className="text-center text-muted-foreground">
                              Loading location data...
                            </TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </div>

                  <div>
                    <h4 className="font-semibold mb-3">Fixed Facility Costs (Per Round)</h4>
                    <p className="text-sm text-muted-foreground mb-3">
                      Overhead costs charged per round for each facility used by your team.
                    </p>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Facility Type</TableHead>
                          <TableHead className="text-right">Developed Region</TableHead>
                          <TableHead className="text-right">Emerging Region</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        <TableRow>
                          <TableCell>Factory</TableCell>
                          <TableCell className="text-right" data-testid="text-factory-fixed-cost-developed">
                            $50,000
                          </TableCell>
                          <TableCell className="text-right" data-testid="text-factory-fixed-cost-emerging">
                            $30,000
                          </TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell>Depot</TableCell>
                          <TableCell className="text-right" data-testid="text-depot-fixed-cost-developed">
                            $15,000
                          </TableCell>
                          <TableCell className="text-right" data-testid="text-depot-fixed-cost-emerging">
                            $10,000
                          </TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell>Hub</TableCell>
                          <TableCell className="text-right" data-testid="text-hub-fixed-cost-developed">
                            $8,000
                          </TableCell>
                          <TableCell className="text-right" data-testid="text-hub-fixed-cost-emerging">
                            $5,000
                          </TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </div>
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="pricing-production" data-testid="accordion-pricing-production">
              <AccordionTrigger className="hover:no-underline" data-testid="accordion-trigger-pricing-production">
                <div className="flex flex-col items-start text-left">
                  <div className="font-semibold">Pricing & Production Costs</div>
                  <div className="text-sm text-muted-foreground font-normal">
                    Product pricing and production cost information
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent>
                <div className="pt-4">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Region</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Product</TableHead>
                        <TableHead className="text-right">Last Sold Price</TableHead>
                        <TableHead className="text-right">Production Cost</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {regions?.map(region => 
                        products?.map(product => {
                          const category = categories?.find(c => c.id === product.categoryId);
                          
                          return (
                            <TableRow key={`${region.id}-${product.id}`}>
                              <TableCell>{region.name}</TableCell>
                              <TableCell>{category?.name}</TableCell>
                              <TableCell>{product.name}</TableCell>
                              <TableCell className="text-right">${product.basePrice}</TableCell>
                              <TableCell className="text-right">${product.unitCost.toFixed(1)}</TableCell>
                            </TableRow>
                          );
                        })
                      )}
                    </TableBody>
                  </Table>
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </TabsContent>
      </Tabs>
      </div>
    </div>
  );
}
