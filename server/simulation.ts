import type { 
  Team, 
  Forecast, 
  Pricing, 
  Distribution, 
  RoundResult, 
  InsertRoundResult,
  SalesHistory,
  Region,
  Product 
} from "@shared/schema";

// Simulation constants
const BASE_DEMAND = 1000; // Base demand per region/product
const DEMAND_VARIANCE = 0.2; // ±20% variance
const BASE_PRICE = 50; // Base price per unit
const PRICE_ELASTICITY = -1.5; // Demand decreases 1.5% per 1% price increase
const PROMOTION_EFFECTIVENESS = 0.0001; // Demand increase per $ of promotion
const UNIT_COST = 30; // Cost to produce one unit
const INVENTORY_HOLDING_COST = 2; // Cost per unit per period
const TRUCK_30_CAPACITY = 30;
const TRUCK_60_CAPACITY = 60;
const TRUCK_30_COST = 500;
const TRUCK_60_COST = 800;
const TARGET_SERVICE_LEVEL = 95; // Target 95% service level

// Volatility ranges by product type and region
// Products are indexed 0-5: [PC1, PC2, PC3, N1, N2, N3]
const VOLATILITY_MAP: { [key: string]: { min: number; max: number } } = {
  // Developed market (Novaria - Region 0)
  'developed-0': { min: 0.10, max: 0.20 }, // PC Product 1: Low volatility
  'developed-1': { min: 0.10, max: 0.20 }, // PC Product 2: Low volatility
  'developed-2': { min: 0.30, max: 0.40 }, // PC Product 3: High volatility
  'developed-3': { min: 0.10, max: 0.20 }, // N Product 1: Low volatility
  'developed-4': { min: 0.20, max: 0.30 }, // N Product 2: Medium volatility
  'developed-5': { min: 0.30, max: 0.40 }, // N Product 3: High volatility
  // Emerging market (Lalaland - Region 1)
  'emerging-0': { min: 0.20, max: 0.30 }, // PC Product 1: Medium volatility
  'emerging-1': { min: 0.30, max: 0.40 }, // PC Product 2: High volatility
  'emerging-2': { min: 0.30, max: 0.40 }, // PC Product 3: High volatility
  'emerging-3': { min: 0.30, max: 0.40 }, // N Product 1: High volatility
  'emerging-4': { min: 0.30, max: 0.40 }, // N Product 2: High volatility
  'emerging-5': { min: 0.30, max: 0.40 }, // N Product 3: High volatility
};

// Get volatility range for a product based on market type and product index
function getVolatilityRange(marketType: 'developed' | 'emerging', productIndex: number): { min: number; max: number } {
  const key = `${marketType}-${productIndex}`;
  return VOLATILITY_MAP[key] || { min: 0.20, max: 0.30 }; // Default medium volatility
}

interface DemandResult {
  region: string;
  product: string;
  actualDemand: number;
  forecast: number;
  forecastAccuracy: number;
}

interface SimulationResult {
  revenue: number;
  totalCost: number;
  productionCost: number;
  inventoryCost: number;
  transportationCost: number;
  promotionCost: number;
  serviceLevel: number;
  grossMargin: number;
  demandResults: DemandResult[];
  unmetDemand: number;
  totalDemand: number;
}

// Generate actual market demand based on sales history
function generateActualDemand(
  depotId: string,
  productId: string,
  tdp: number,
  round: number,
  salesHistory: SalesHistory[],
  teamCount: number,
  marketType: 'developed' | 'emerging',
  productIndex: number,
  pricing?: Pricing
): number {
  // Calculate which historical month to use based on current round
  // Round 1 = Month 1, Round 2 = Month 2, etc.
  // We look at the same month from the most recent year in history
  const targetMonth = ((round - 1) % 12) + 1; // Convert round to month (1-12)
  
  // Find historical sales for this depot-product-tdp combination
  const historicalRecord = salesHistory.find(
    h => h.depotId === depotId && 
         h.productId === productId && 
         h.month === targetMonth && 
         h.tdp === tdp
  );

  // If no historical data, fall back to base demand
  if (!historicalRecord) {
    const seasonalFactor = 1 + 0.1 * Math.sin((round / 12) * 2 * Math.PI);
    return Math.round(BASE_DEMAND * seasonalFactor);
  }

  // Apply demand generation formula:
  // historical_sales × num_teams × (1 + random(5-10%))
  const marketGapMultiplier = 1 + (0.05 + Math.random() * 0.05); // Random 5-10% increase
  let demand = historicalRecord.units * teamCount * marketGapMultiplier;

  // Apply volatility/forecast error based on product and region
  const volatilityRange = getVolatilityRange(marketType, productIndex);
  // Pick a random volatility value within the range
  const volatility = volatilityRange.min + Math.random() * (volatilityRange.max - volatilityRange.min);
  // Apply as random variance: demand × (1 ± volatility)
  const volatilityMultiplier = 1 + (Math.random() * 2 - 1) * volatility; // Random between (1-volatility) and (1+volatility)
  demand *= volatilityMultiplier;

  // Apply price elasticity effect if pricing is provided
  if (pricing) {
    // Guard against zero units to avoid division by zero
    if (historicalRecord.units > 0) {
      const avgHistoricalPrice = historicalRecord.revenue / historicalRecord.units;
      const priceRatio = pricing.price / avgHistoricalPrice;
      const priceEffect = Math.pow(priceRatio, PRICE_ELASTICITY);
      demand *= priceEffect;
    } else {
      // If no historical units, use BASE_PRICE as reference
      const priceRatio = pricing.price / BASE_PRICE;
      const priceEffect = Math.pow(priceRatio, PRICE_ELASTICITY);
      demand *= priceEffect;
    }

    // Promotion effect
    demand += pricing.promotionBudget * PROMOTION_EFFECTIVENESS;
  }

  return Math.round(Math.max(0, demand));
}

// Calculate forecast accuracy
function calculateForecastAccuracy(actual: number, forecast: number): number {
  // Perfect accuracy when both are zero
  if (actual === 0 && forecast === 0) return 100;
  // Zero accuracy when only one is zero
  if (actual === 0 || forecast === 0) return 0;
  
  const error = Math.abs(actual - forecast) / actual;
  return Math.max(0, (1 - error) * 100);
}

// Calculate demand and forecast accuracy at TDP level
export function calculateDemand(
  round: number,
  forecasts: Forecast[],
  pricing: Pricing[],
  salesHistory: SalesHistory[],
  teamCount: number,
  depotProductMap: Map<string, { depotId: string; productId: string }>,
  regions: Region[],
  products: Product[]
): DemandResult[] {
  const regionProductDemand = new Map<string, { demand: number; forecast: number }>();

  // Create mappings for depot -> region marketType and product -> index
  const depotToMarketType = new Map<string, 'developed' | 'emerging'>();
  const productToIndex = new Map<string, number>();
  
  // Build product index map (products are ordered: PC1, PC2, PC3, N1, N2, N3)
  products.forEach((product, index) => {
    productToIndex.set(product.id, index);
  });

  // Process each forecast entry (which has depot-product-region info)
  for (const forecastEntry of forecasts) {
    // Find depot and product IDs from the name mapping
    const key = `${forecastEntry.depot}|${forecastEntry.product}`;
    const ids = depotProductMap.get(key);
    
    if (!ids) continue; // Skip if we can't find IDs

    // Get market type for this depot's region (cache it for efficiency)
    let marketType: 'developed' | 'emerging' = depotToMarketType.get(ids.depotId) || 'emerging';
    if (!depotToMarketType.has(ids.depotId)) {
      // Find the region for this forecast
      const region = regions.find(r => r.name === forecastEntry.region);
      marketType = (region?.marketType as 'developed' | 'emerging') || 'emerging';
      depotToMarketType.set(ids.depotId, marketType);
    }

    // Get product index
    const productIndex = productToIndex.get(ids.productId) ?? 0;

    // Get pricing for this region/product
    const price = pricing.find(
      p => p.region === forecastEntry.region && p.product === forecastEntry.product
    );

    // Generate demand for each TDP
    const demandTDP1 = generateActualDemand(
      ids.depotId, ids.productId, 1, round, salesHistory, teamCount, marketType, productIndex, price
    );
    const demandTDP2 = generateActualDemand(
      ids.depotId, ids.productId, 2, round, salesHistory, teamCount, marketType, productIndex, price
    );
    const demandTDP3 = generateActualDemand(
      ids.depotId, ids.productId, 3, round, salesHistory, teamCount, marketType, productIndex, price
    );

    const totalDemand = demandTDP1 + demandTDP2 + demandTDP3;
    const totalForecast = forecastEntry.tdp1 + forecastEntry.tdp2 + forecastEntry.tdp3;

    // Aggregate to region-product level
    const regionProductKey = `${forecastEntry.region}|${forecastEntry.product}`;
    const existing = regionProductDemand.get(regionProductKey);
    if (existing) {
      existing.demand += totalDemand;
      existing.forecast += totalForecast;
    } else {
      regionProductDemand.set(regionProductKey, {
        demand: totalDemand,
        forecast: totalForecast,
      });
    }
  }

  // Convert map to results array
  const results: DemandResult[] = [];
  for (const [key, data] of Array.from(regionProductDemand.entries())) {
    const [region, product] = key.split('|');
    const accuracy = calculateForecastAccuracy(data.demand, data.forecast);

    results.push({
      region,
      product,
      actualDemand: data.demand,
      forecast: data.forecast,
      forecastAccuracy: accuracy,
    });
  }

  return results;
}

// Calculate transportation capacity and costs
function calculateTransportation(distribution: Distribution[]): {
  totalCapacity: number;
  transportationCost: number;
} {
  let totalCapacity = 0;
  let transportationCost = 0;

  for (const dist of distribution) {
    const capacity30 = (dist.truck30Count || 0) * TRUCK_30_CAPACITY;
    const capacity60 = (dist.truck60Count || 0) * TRUCK_60_CAPACITY;
    totalCapacity += capacity30 + capacity60;

    const cost30 = (dist.truck30Count || 0) * TRUCK_30_COST;
    const cost60 = (dist.truck60Count || 0) * TRUCK_60_COST;
    transportationCost += cost30 + cost60;
  }

  return { totalCapacity, transportationCost };
}

// Run simulation for a team's round
export function simulateRound(
  team: Team,
  round: number,
  forecasts: Forecast[],
  pricing: Pricing[],
  distribution: Distribution[],
  salesHistory: SalesHistory[],
  teamCount: number,
  depotProductMap: Map<string, { depotId: string; productId: string }>,
  regions: Region[],
  products: Product[]
): SimulationResult {
  // Calculate demand
  const demandResults = calculateDemand(round, forecasts, pricing, salesHistory, teamCount, depotProductMap, regions, products);
  const totalDemand = demandResults.reduce((sum, d) => sum + d.actualDemand, 0);

  // Calculate transportation
  const { totalCapacity, transportationCost } = calculateTransportation(distribution);

  // Production equals truck capacity (we produce what we can transport)
  const productionUnits = totalCapacity;
  
  // Calculate supply fulfillment
  const fulfilled = Math.min(totalDemand, productionUnits);
  const unmetDemand = Math.max(0, totalDemand - productionUnits);
  const serviceLevel = totalDemand > 0 ? (fulfilled / totalDemand) * 100 : 100;

  // Calculate revenue (only fulfilled demand generates revenue)
  let revenue = 0;
  for (const demandResult of demandResults) {
    const price = pricing.find(
      p => p.region === demandResult.region && p.product === demandResult.product
    );
    
    // Use base price as fallback if pricing not set
    const unitPrice = price ? price.price : BASE_PRICE;
    const fulfillmentRatio = totalDemand > 0 ? fulfilled / totalDemand : 0;
    const fulfilledForThisRegion = demandResult.actualDemand * fulfillmentRatio;
    revenue += fulfilledForThisRegion * unitPrice;
  }

  // Calculate production cost (COGS) - we produce all capacity
  const productionCost = productionUnits * UNIT_COST;

  // Calculate inventory cost (inventory = produced - fulfilled)
  const inventoryUnits = Math.max(0, productionUnits - fulfilled);
  const inventoryCost = inventoryUnits * INVENTORY_HOLDING_COST;

  // Calculate promotion cost
  const promotionCost = pricing.reduce((sum, p) => sum + (p.promotionBudget || 0), 0);

  // Total cost
  const totalCost = productionCost + inventoryCost + transportationCost + promotionCost;

  // Gross margin = (Revenue - COGS) / Revenue
  const cogs = productionCost;
  const grossMargin = revenue > 0 ? ((revenue - cogs) / revenue) * 100 : 0;

  return {
    revenue,
    totalCost,
    productionCost,
    inventoryCost,
    transportationCost,
    promotionCost,
    serviceLevel,
    grossMargin,
    demandResults,
    unmetDemand,
    totalDemand,
  };
}

// Calculate score based on weighted KPIs
export function calculateScore(result: SimulationResult): number {
  // Scoring weights
  const SERVICE_LEVEL_WEIGHT = 0.35;
  const GROSS_MARGIN_WEIGHT = 0.35;
  const EFFICIENCY_WEIGHT = 0.30; // Based on inventory optimization

  // Service level score (0-100)
  const serviceLevelScore = result.serviceLevel;

  // Gross margin score (normalize to 0-100)
  const grossMarginScore = Math.max(0, Math.min(100, result.grossMargin));

  // Efficiency score (lower inventory cost is better)
  const targetInventoryUnits = result.totalDemand * 0.1; // 10% buffer is optimal
  const targetInventoryCost = targetInventoryUnits * INVENTORY_HOLDING_COST;
  const inventoryEfficiency = targetInventoryCost > 0 
    ? Math.max(0, 100 - Math.abs(result.inventoryCost - targetInventoryCost) / targetInventoryCost * 100)
    : (result.inventoryCost === 0 ? 100 : 0);

  // Weighted total score
  const totalScore = 
    serviceLevelScore * SERVICE_LEVEL_WEIGHT +
    grossMarginScore * GROSS_MARGIN_WEIGHT +
    inventoryEfficiency * EFFICIENCY_WEIGHT;

  return Math.round(totalScore);
}

// Create round result from simulation
export function createRoundResult(
  gameId: string,
  team: Team,
  round: number,
  simulation: SimulationResult
): InsertRoundResult {
  const score = calculateScore(simulation);
  const grossProfit = simulation.revenue - simulation.totalCost;

  return {
    gameId,
    teamId: team.id,
    round,
    revenue: simulation.revenue,
    cogs: simulation.productionCost, // COGS = production cost only
    serviceLevel: simulation.serviceLevel,
    inventoryCost: simulation.inventoryCost,
    distributionCost: simulation.transportationCost,
    grossProfit,
    grossMargin: simulation.grossMargin,
    score,
  };
}
