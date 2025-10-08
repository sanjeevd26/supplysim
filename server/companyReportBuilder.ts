import type { 
  ProductionResult, 
  DistributionResultDB, 
  SalesResultDB,
  Region,
  Product,
  Category,
  Location,
  Route,
  Forecast,
  Pricing
} from "@shared/schema";

interface ReportInput {
  teamId: string;
  round: number;
  productionResults: ProductionResult[];
  distributionResults: DistributionResultDB[];
  salesResults: SalesResultDB[];
  regions: Region[];
  products: Product[];
  categories: Category[];
  locations: Location[];
  routes: Route[];
  forecasts: Forecast[];
  pricing: Pricing[];
}

export function buildCompanyReport(input: ReportInput) {
  const {
    round,
    productionResults,
    distributionResults,
    salesResults,
    regions,
    products,
    categories,
    locations,
    forecasts,
    pricing
  } = input;

  // Helper: Get location by ID
  const getLocation = (id: string) => locations.find(l => l.id === id);
  
  // Helper: Get product by ID
  const getProduct = (id: string) => products.find(p => p.id === id);
  
  // Helper: Get category by ID
  const getCategory = (id: string) => categories.find(c => c.id === id);
  
  // Helper: Get region by ID
  const getRegion = (id: string) => regions.find(r => r.id === id);

  // Calculate region-level aggregations from sales results
  const regionKPIs = calculateRegionKPIs(salesResults, locations, products, regions, forecasts);
  
  // Calculate region-level income statement
  const regionIncomeStatement = calculateRegionIncomeStatement(
    salesResults, 
    productionResults,
    distributionResults,
    locations, 
    products, 
    regions,
    pricing
  );
  
  // Calculate market share by category/product/region
  const marketShare = calculateMarketShare(salesResults, locations, products, categories, regions);
  
  // Calculate service level by category/product/region
  const serviceLevel = calculateServiceLevel(salesResults, locations, products, categories, regions);
  
  // Calculate forecast accuracy by category/product/region
  const forecastAccuracy = calculateForecastAccuracy(salesResults, forecasts, locations, products, categories, regions, round);
  
  // Raw operational data tables
  const productionTable = buildProductionTable(productionResults, locations, products);
  const distributionDispatchTable = buildDistributionDispatchTable(distributionResults, locations, products);
  const distributionReceiptsTable = buildDistributionReceiptsTable(distributionResults, locations, products);
  const salesTable = buildSalesTable(salesResults, locations, products);

  return {
    regionKPIs,
    regionIncomeStatement,
    marketShare,
    serviceLevel,
    forecastAccuracy,
    production: productionTable,
    distributionDispatch: distributionDispatchTable,
    distributionReceipts: distributionReceiptsTable,
    sales: salesTable
  };
}

function calculateRegionKPIs(
  salesResults: SalesResultDB[],
  locations: Location[],
  products: Product[],
  regions: Region[],
  forecasts: Forecast[]
) {
  const regionData: any = {};

  // Initialize regions
  regions.forEach(region => {
    regionData[region.id] = {
      regionName: region.name,
      ebitMargin: 0,
      serviceLevel: 0,
      marketShare: 0,
      inventoryDOH: 0,
      forecastAccuracy: 0,
      totalRevenue: 0,
      totalDemanded: 0,
      totalFulfilled: 0,
      totalForecast: 0,
      totalActual: 0
    };
  });

  // Aggregate sales by region
  salesResults.forEach(sale => {
    const location = locations.find(l => l.id === sale.depotId);
    if (!location) return;
    
    const region = regions.find(r => r.id === location.regionId);
    if (!region) return;

    const data = regionData[region.id];
    data.totalRevenue += sale.revenue;
    data.totalDemanded += sale.demandedUnits;
    data.totalFulfilled += sale.fulfilledUnits;
  });

  // Aggregate forecasts by region
  forecasts.forEach(forecast => {
    const location = locations.find(l => l.name === forecast.depot);
    if (!location) return;
    
    const region = regions.find(r => r.id === location.regionId);
    if (!region) return;

    const data = regionData[region.id];
    // Forecasts are stored with TDP columns (tdp1-tdp9), sum them
    data.totalForecast += (forecast.tdp1 + forecast.tdp2 + forecast.tdp3);
  });

  // Calculate service level for each region
  Object.values(regionData).forEach((data: any) => {
    data.serviceLevel = data.totalDemanded > 0 
      ? (data.totalFulfilled / data.totalDemanded) * 100 
      : 0;
  });

  // Calculate forecast accuracy (will need actual vs forecast comparison)
  salesResults.forEach(sale => {
    const location = locations.find(l => l.id === sale.depotId);
    if (!location) return;
    
    const region = regions.find(r => r.id === location.regionId);
    if (!region) return;

    const data = regionData[region.id];
    data.totalActual += sale.demandedUnits;
  });

  Object.values(regionData).forEach((data: any) => {
    if (data.totalActual > 0) {
      const accuracy = 100 - Math.abs(data.totalActual - data.totalForecast) / data.totalActual * 100;
      data.forecastAccuracy = Math.max(0, Math.min(100, accuracy));
    } else if (data.totalForecast === 0 && data.totalActual === 0) {
      // Perfect accuracy when both are zero
      data.forecastAccuracy = 100;
    }
  });

  return Object.values(regionData);
}

function calculateRegionIncomeStatement(
  salesResults: SalesResultDB[],
  productionResults: ProductionResult[],
  distributionResults: DistributionResultDB[],
  locations: Location[],
  products: Product[],
  regions: Region[],
  pricing: Pricing[]
) {
  const regionData: any = {};

  // Initialize regions
  regions.forEach(region => {
    regionData[region.id] = {
      regionName: region.name,
      grossRevenue: 0,
      promotionCost: 0,
      netRevenue: 0,
      cogs: 0,
      grossProfit: 0,
      grossMarginPercent: 0,
      operatingExpenses: 0,
      ebit: 0,
      ebitMarginPercent: 0
    };
  });

  // Calculate revenue by region
  salesResults.forEach(sale => {
    const location = locations.find(l => l.id === sale.depotId);
    if (!location) return;
    
    const region = regions.find(r => r.id === location.regionId);
    if (!region) return;

    const product = products.find(p => p.id === sale.productId);
    if (!product) return;

    const data = regionData[region.id];
    data.grossRevenue += sale.revenue;
    
    // COGS estimation: use product cost
    data.cogs += sale.fulfilledUnits * product.unitCost;
  });

  // Calculate promotion costs by region
  pricing.forEach(price => {
    const region = regions.find(r => r.name === price.region);
    if (!region) return;

    const data = regionData[region.id];
    data.promotionCost += price.promotionBudget;
  });

  // Calculate derived metrics
  Object.values(regionData).forEach((data: any) => {
    data.netRevenue = data.grossRevenue - data.promotionCost;
    data.grossProfit = data.netRevenue - data.cogs;
    data.grossMarginPercent = data.netRevenue > 0 
      ? (data.grossProfit / data.netRevenue) * 100 
      : 0;
    
    // Operating expenses estimation (distribution + inventory costs)
    // This is simplified - in real calc would need more detail
    data.operatingExpenses = 0; // Will calculate from distribution costs
    
    data.ebit = data.grossProfit - data.operatingExpenses;
    data.ebitMarginPercent = data.netRevenue > 0
      ? (data.ebit / data.netRevenue) * 100
      : 0;
  });

  // Add distribution costs to operating expenses
  distributionResults.forEach(dist => {
    const toLocation = locations.find(l => l.id === dist.toLocationId);
    if (!toLocation) return;
    
    const region = regions.find(r => r.id === toLocation.regionId);
    if (!region) return;

    const data = regionData[region.id];
    data.operatingExpenses += dist.totalTruckingCost;
    data.ebit = data.grossProfit - data.operatingExpenses;
    data.ebitMarginPercent = data.netRevenue > 0
      ? (data.ebit / data.netRevenue) * 100
      : 0;
  });

  return Object.values(regionData);
}

function calculateMarketShare(
  salesResults: SalesResultDB[],
  locations: Location[],
  products: Product[],
  categories: Category[],
  regions: Region[]
) {
  // Market share calculation requires total market demand
  // For now, we'll calculate relative share (this team's sales as % of total)
  // In a real multi-team scenario, this would sum all teams' sales
  
  const breakdown: any = {};

  salesResults.forEach(sale => {
    const location = locations.find(l => l.id === sale.depotId);
    if (!location) return;
    
    const region = regions.find(r => r.id === location.regionId);
    const product = products.find(p => p.id === sale.productId);
    if (!region || !product) return;
    
    const category = categories.find(c => c.id === product.categoryId);
    if (!category) return;

    const key = `${category.name}|${product.name}|${region.name}`;
    if (!breakdown[key]) {
      breakdown[key] = {
        category: category.name,
        product: product.name,
        region: region.name,
        fulfilled: 0,
        demanded: 0
      };
    }
    
    breakdown[key].fulfilled += sale.fulfilledUnits;
    breakdown[key].demanded += sale.demandedUnits;
  });

  // Calculate total fulfilled units across all categories/products/regions
  const totalFulfilled = Object.values(breakdown).reduce((sum: number, item: any) => sum + item.fulfilled, 0);

  // Market share represents proportion of our total business from each segment
  return Object.values(breakdown).map((item: any) => ({
    ...item,
    marketShare: totalFulfilled > 0 ? (item.fulfilled / totalFulfilled) * 100 : 0
  }));
}

function calculateServiceLevel(
  salesResults: SalesResultDB[],
  locations: Location[],
  products: Product[],
  categories: Category[],
  regions: Region[]
) {
  const breakdown: any = {};

  salesResults.forEach(sale => {
    const location = locations.find(l => l.id === sale.depotId);
    if (!location) return;
    
    const region = regions.find(r => r.id === location.regionId);
    const product = products.find(p => p.id === sale.productId);
    if (!region || !product) return;
    
    const category = categories.find(c => c.id === product.categoryId);
    if (!category) return;

    const key = `${category.name}|${product.name}|${region.name}`;
    if (!breakdown[key]) {
      breakdown[key] = {
        category: category.name,
        product: product.name,
        region: region.name,
        fulfilled: 0,
        demanded: 0
      };
    }
    
    breakdown[key].fulfilled += sale.fulfilledUnits;
    breakdown[key].demanded += sale.demandedUnits;
  });

  return Object.values(breakdown).map((item: any) => ({
    ...item,
    serviceLevel: item.demanded > 0 ? (item.fulfilled / item.demanded) * 100 : 0
  }));
}

function calculateForecastAccuracy(
  salesResults: SalesResultDB[],
  forecasts: Forecast[],
  locations: Location[],
  products: Product[],
  categories: Category[],
  regions: Region[],
  round: number
) {
  const breakdown: any = {};

  // Helper to get TDP column value based on TDP number
  const getTdpValue = (forecast: Forecast, tdp: number): number => {
    const tdpKey = `tdp${tdp}` as keyof Forecast;
    return (forecast[tdpKey] as number) || 0;
  };

  // Map round to TDP range: Round 1 = TDPs 1-3, Round 2 = TDPs 4-6, Round 3 = TDPs 7-9
  const startTdp = (round - 1) * 3 + 1;
  const endTdp = Math.min(startTdp + 2, 9); // Cap at tdp9
  const tdpsForRound = [];
  for (let t = startTdp; t <= endTdp; t++) {
    tdpsForRound.push(t);
  }

  // Aggregate forecasts - sum TDP columns corresponding to current round's window
  forecasts.forEach(forecast => {
    const location = locations.find(l => l.name === forecast.depot);
    if (!location) return;
    
    const region = regions.find(r => r.id === location.regionId);
    const product = products.find(p => p.name === forecast.product);
    if (!region || !product) return;
    
    const category = categories.find(c => c.id === product.categoryId);
    if (!category) return;

    const key = `${category.name}|${product.name}|${region.name}`;
    if (!breakdown[key]) {
      breakdown[key] = {
        category: category.name,
        product: product.name,
        region: region.name,
        forecast: 0,
        actual: 0
      };
    }
    
    // Sum forecasts across the TDP window for this round
    for (const tdp of tdpsForRound) {
      breakdown[key].forecast += getTdpValue(forecast, tdp);
    }
  });

  // Aggregate actuals - only include sales from TDPs in the round's window
  // Seed from sales to catch unforecasted items
  salesResults.forEach(sale => {
    // Only aggregate sales from TDPs in this round's window
    if (!tdpsForRound.includes(sale.tdp)) return;
    
    const location = locations.find(l => l.id === sale.depotId);
    if (!location) return;
    
    const region = regions.find(r => r.id === location.regionId);
    const product = products.find(p => p.id === sale.productId);
    if (!region || !product) return;
    
    const category = categories.find(c => c.id === product.categoryId);
    if (!category) return;

    const key = `${category.name}|${product.name}|${region.name}`;
    
    // Initialize if not already present from forecasts
    if (!breakdown[key]) {
      breakdown[key] = {
        category: category.name,
        product: product.name,
        region: region.name,
        forecast: 0,
        actual: 0
      };
    }
    
    breakdown[key].actual += sale.demandedUnits;
  });

  return Object.values(breakdown).map((item: any) => {
    let accuracy = 0;
    if (item.actual > 0) {
      accuracy = 100 - Math.abs(item.actual - item.forecast) / item.actual * 100;
    } else if (item.forecast === 0 && item.actual === 0) {
      accuracy = 100; // Perfect accuracy when both are zero
    }
    return {
      ...item,
      forecastAccuracy: Math.max(0, Math.min(100, accuracy))
    };
  });
}

function buildProductionTable(
  productionResults: ProductionResult[],
  locations: Location[],
  products: Product[]
) {
  return productionResults.map(prod => {
    const location = locations.find(l => l.id === prod.factoryId);
    const product = products.find(p => p.id === prod.productId);
    
    return {
      tdp: prod.tdp,
      factory: location?.name || 'Unknown',
      product: product?.name || 'Unknown',
      plannedQuantity: prod.plannedQuantity,
      producedQuantity: prod.producedQuantity,
      efficiencyLoss: prod.efficiencyLoss,
      changeoverApplied: prod.changeoverApplied
    };
  });
}

function buildDistributionDispatchTable(
  distributionResults: DistributionResultDB[],
  locations: Location[],
  products: Product[]
) {
  return distributionResults.map(dist => {
    const fromLocation = locations.find(l => l.id === dist.fromLocationId);
    const toLocation = locations.find(l => l.id === dist.toLocationId);
    const product = products.find(p => p.id === dist.productId);
    
    return {
      tdp: dist.tdp,
      product: product?.name || 'Unknown',
      from: fromLocation?.name || 'Unknown',
      to: toLocation?.name || 'Unknown',
      quantityShipped: dist.quantityShipped,
      truck30Count: dist.actualTruck30Used,
      truck60Count: dist.actualTruck60Used,
      spotBookedTruck30: dist.spotBookedTruck30,
      spotBookedTruck60: dist.spotBookedTruck60,
      totalCost: dist.totalTruckingCost
    };
  });
}

function buildDistributionReceiptsTable(
  distributionResults: DistributionResultDB[],
  locations: Location[],
  products: Product[]
) {
  return distributionResults.map(dist => {
    const fromLocation = locations.find(l => l.id === dist.fromLocationId);
    const toLocation = locations.find(l => l.id === dist.toLocationId);
    const product = products.find(p => p.id === dist.productId);
    
    return {
      tdp: dist.tdp,
      product: product?.name || 'Unknown',
      from: fromLocation?.name || 'Unknown',
      to: toLocation?.name || 'Unknown',
      quantityArriving: dist.quantityArriving,
      inTransitLoss: dist.inTransitLoss
    };
  });
}

function buildSalesTable(
  salesResults: SalesResultDB[],
  locations: Location[],
  products: Product[]
) {
  return salesResults.map(sale => {
    const location = locations.find(l => l.id === sale.depotId);
    const product = products.find(p => p.id === sale.productId);
    const serviceLevel = sale.demandedUnits > 0 
      ? (sale.fulfilledUnits / sale.demandedUnits) * 100 
      : 0;
    
    return {
      tdp: sale.tdp,
      location: location?.name || 'Unknown',
      product: product?.name || 'Unknown',
      demandedUnits: sale.demandedUnits,
      fulfilledUnits: sale.fulfilledUnits,
      lostSales: sale.lostSales,
      revenue: sale.revenue,
      serviceLevel
    };
  });
}
