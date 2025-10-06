import type {
  RoundResult,
  SalesResultDB,
  Pricing,
  Region,
  Category,
  Product,
  Location
} from "@shared/schema";

interface CompetitorReportInput {
  round: number;
  roundResults: RoundResult[];
  teamNames: Record<string, string>;
  salesResults: SalesResultDB[];
  pricing: Pricing[];
  regions: Region[];
  categories: Category[];
  products: Product[];
  locations: Location[];
}

interface TeamKPIs {
  teamId: string;
  teamName: string;
  ebitMargin: number;
  serviceLevel: number;
  marketShare: number;
  inventoryDOH: number;
  forecastAccuracy: number;
  score: number;
  rank: number;
}

interface TeamIncomeStatement {
  teamId: string;
  teamName: string;
  grossRevenue: number;
  promotions: number;
  netRevenue: number;
  cogs: number;
  grossProfit: number;
  grossMargin: number;
  operatingExpenses: number;
  ebit: number;
  ebitMargin: number;
}

interface MarketShareBreakdown {
  region: string;
  category: string;
  [teamName: string]: string | number;
}

interface PriceBreakdown {
  region: string;
  category: string;
  product: string;
  [teamName: string]: string | number;
}

export function buildCompetitorReport(input: CompetitorReportInput) {
  const {
    round,
    roundResults,
    teamNames,
    salesResults,
    pricing,
    regions,
    categories,
    products,
    locations
  } = input;

  // Build KPI table
  const kpis: TeamKPIs[] = roundResults.map(result => ({
    teamId: result.teamId,
    teamName: teamNames[result.teamId] || 'Unknown',
    ebitMargin: calculateEBITMargin(result),
    serviceLevel: result.serviceLevel,
    marketShare: result.marketShare,
    inventoryDOH: result.daysOnHand,
    forecastAccuracy: result.forecastAccuracy,
    score: result.zScore,
    rank: 0 // Will be calculated after sorting
  }));

  // Sort by score and assign ranks
  kpis.sort((a, b) => b.score - a.score);
  kpis.forEach((kpi, index) => {
    kpi.rank = index + 1;
  });

  // Build income statement table
  const incomeStatements: TeamIncomeStatement[] = roundResults.map(result => {
    const ebit = result.revenue - result.cogs - result.inventoryCost - result.distributionCost;
    return {
      teamId: result.teamId,
      teamName: teamNames[result.teamId] || 'Unknown',
      grossRevenue: result.revenue + getPromotionCost(result.teamId, pricing),
      promotions: getPromotionCost(result.teamId, pricing),
      netRevenue: result.revenue,
      cogs: result.cogs + result.distributionCost,
      grossProfit: result.grossProfit,
      grossMargin: result.grossMargin,
      operatingExpenses: result.inventoryCost,
      ebit,
      ebitMargin: calculateEBITMargin(result)
    };
  });

  // Build market share breakdown by region/category
  const marketShareBreakdown = buildMarketShareBreakdown(
    salesResults,
    teamNames,
    regions,
    categories,
    products,
    locations
  );

  // Build price breakdown by region/category/product
  const priceBreakdown = buildPriceBreakdown(
    pricing,
    teamNames,
    regions,
    categories,
    products
  );

  return {
    round,
    kpis,
    incomeStatements,
    marketShareBreakdown,
    priceBreakdown
  };
}

function calculateEBITMargin(result: RoundResult): number {
  const ebit = result.revenue - result.cogs - result.inventoryCost - result.distributionCost;
  return result.revenue > 0 ? (ebit / result.revenue) * 100 : 0;
}

function getPromotionCost(teamId: string, pricing: Pricing[]): number {
  return pricing
    .filter(p => p.teamId === teamId)
    .reduce((sum, p) => sum + p.promotionBudget, 0);
}

function buildMarketShareBreakdown(
  salesResults: SalesResultDB[],
  teamNames: Record<string, string>,
  regions: Region[],
  categories: Category[],
  products: Product[],
  locations: Location[]
): MarketShareBreakdown[] {
  // Group sales by region/category/team
  const breakdown: Record<string, any> = {};

  salesResults.forEach(sale => {
    const location = locations.find(l => l.id === sale.depotId);
    if (!location) return;

    const region = regions.find(r => r.id === location.regionId);
    const product = products.find(p => p.id === sale.productId);
    if (!region || !product) return;

    const category = categories.find(c => c.id === product.categoryId);
    if (!category) return;

    const key = `${region.name}|${category.name}`;
    if (!breakdown[key]) {
      breakdown[key] = {
        region: region.name,
        category: category.name,
        totalSales: 0,
        teamSales: {} as Record<string, number>
      };
    }

    breakdown[key].totalSales += sale.fulfilledUnits;
    if (!breakdown[key].teamSales[sale.teamId]) {
      breakdown[key].teamSales[sale.teamId] = 0;
    }
    breakdown[key].teamSales[sale.teamId] += sale.fulfilledUnits;
  });

  // Calculate overall market share per region
  const regionOverall: Record<string, any> = {};
  salesResults.forEach(sale => {
    const location = locations.find(l => l.id === sale.depotId);
    if (!location) return;

    const region = regions.find(r => r.id === location.regionId);
    if (!region) return;

    const key = `${region.name}|Overall`;
    if (!regionOverall[key]) {
      regionOverall[key] = {
        region: region.name,
        category: 'Overall',
        totalSales: 0,
        teamSales: {} as Record<string, number>
      };
    }

    regionOverall[key].totalSales += sale.fulfilledUnits;
    if (!regionOverall[key].teamSales[sale.teamId]) {
      regionOverall[key].teamSales[sale.teamId] = 0;
    }
    regionOverall[key].teamSales[sale.teamId] += sale.fulfilledUnits;
  });

  // Calculate grand total
  let grandTotalSales = 0;
  const grandTotalTeamSales: Record<string, number> = {};
  salesResults.forEach(sale => {
    grandTotalSales += sale.fulfilledUnits;
    if (!grandTotalTeamSales[sale.teamId]) {
      grandTotalTeamSales[sale.teamId] = 0;
    }
    grandTotalTeamSales[sale.teamId] += sale.fulfilledUnits;
  });

  // Convert to array format with market share percentages
  const result: MarketShareBreakdown[] = [];

  // Add region overall rows
  Object.values(regionOverall).forEach((item: any) => {
    const row: any = {
      region: item.region,
      category: item.category
    };
    Object.entries(teamNames).forEach(([teamId, teamName]) => {
      const teamSales = item.teamSales[teamId] || 0;
      row[teamName] = item.totalSales > 0 
        ? ((teamSales / item.totalSales) * 100).toFixed(1) + '%'
        : '0.0%';
    });
    result.push(row);
  });

  // Add category breakdown rows
  Object.values(breakdown).forEach((item: any) => {
    const row: any = {
      region: item.region,
      category: item.category
    };
    Object.entries(teamNames).forEach(([teamId, teamName]) => {
      const teamSales = item.teamSales[teamId] || 0;
      row[teamName] = item.totalSales > 0 
        ? ((teamSales / item.totalSales) * 100).toFixed(1) + '%'
        : '0.0%';
    });
    result.push(row);
  });

  // Add grand total row
  const grandTotalRow: any = {
    region: 'Grand Total',
    category: ''
  };
  Object.entries(teamNames).forEach(([teamId, teamName]) => {
    const teamSales = grandTotalTeamSales[teamId] || 0;
    grandTotalRow[teamName] = grandTotalSales > 0 
      ? ((teamSales / grandTotalSales) * 100).toFixed(1) + '%'
      : '0.0%';
  });
  result.push(grandTotalRow);

  return result;
}

function buildPriceBreakdown(
  pricing: Pricing[],
  teamNames: Record<string, string>,
  regions: Region[],
  categories: Category[],
  products: Product[]
): PriceBreakdown[] {
  const result: PriceBreakdown[] = [];

  // Group by region/category/product
  const grouped: Record<string, any> = {};

  pricing.forEach(price => {
    const region = regions.find(r => r.name === price.region);
    const product = products.find(p => p.name === price.product);
    if (!region || !product) return;

    const category = categories.find(c => c.id === product.categoryId);
    if (!category) return;

    const key = `${region.name}|${category.name}|${product.name}`;
    if (!grouped[key]) {
      grouped[key] = {
        region: region.name,
        category: category.name,
        product: product.name,
        teamPrices: {} as Record<string, number>
      };
    }

    grouped[key].teamPrices[price.teamId] = price.price;
  });

  // Convert to array format
  Object.values(grouped).forEach((item: any) => {
    const row: any = {
      region: item.region,
      category: item.category,
      product: item.product
    };
    Object.entries(teamNames).forEach(([teamId, teamName]) => {
      row[teamName] = item.teamPrices[teamId] || '-';
    });
    result.push(row);
  });

  return result;
}
