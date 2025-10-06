import { storage } from "./storage";
import type { Region, Product, Location, Route, SalesHistory, Category } from "@shared/schema";

/**
 * Enhanced AI Decision Engine
 * 
 * This engine generates intelligent decisions for AI teams by:
 * 1. Analyzing historical sales data patterns
 * 2. Understanding the actual supply chain network topology
 * 3. Considering regional market dynamics
 * 4. Applying supply chain optimization algorithms
 */

interface AIContext {
  gameId: string;
  teamId: string;
  round: number;
  regions: Region[];
  products: Product[];
  locations: Location[];
  routes: Route[];
  salesHistory: SalesHistory[];
  categories: Category[];
}

interface ForecastDecision {
  gameId: string;
  teamId: string;
  round: number;
  region: string;
  depot: string;
  product: string;
  tdp1: number;
  tdp2: number;
  tdp3: number;
  tdp4: number;
  tdp5: number;
  tdp6: number;
  tdp7: number;
  tdp8: number;
  tdp9: number;
}

interface ProductionDecision {
  gameId: string;
  teamId: string;
  round: number;
  productionLineId: string;
  productId: string;
  tdp: number; // 1, 2, or 3
  quantity: number;
}

interface PricingDecision {
  gameId: string;
  teamId: string;
  round: number;
  region: string;
  product: string;
  price: number;
  promotionBudget: number;
}

interface DistributionDecision {
  gameId: string;
  teamId: string;
  round: number;
  tdp: number;
  fromLocation: string;
  toLocation: string;
  fromLocationId: string;
  toLocationId: string;
  productId: string;
  quantityRequested: number;
  truck30Count: number;
  truck60Count: number;
}

/**
 * Load all necessary game data for AI decision making
 */
export async function loadAIContext(gameId: string, teamId: string, round: number): Promise<AIContext> {
  const [regions, products, locations, routes, salesHistory, categories] = await Promise.all([
    storage.getRegionsByGame(gameId),
    storage.getProductsByGame(gameId),
    storage.getLocationsByGame(gameId),
    storage.getRoutesByGame(gameId),
    storage.getSalesHistoryByGame(gameId),
    storage.getCategoriesByGame(gameId),
  ]);

  return {
    gameId,
    teamId,
    round,
    regions,
    products,
    locations,
    routes,
    salesHistory,
    categories,
  };
}

/**
 * Analyze sales history to forecast demand
 * 
 * Uses statistical analysis of historical TDP-level sales:
 * - Identifies seasonal trends
 * - Calculates average demand per TDP
 * - Applies growth factors
 * - Adjusts for market conditions
 */
function analyzeSalesHistory(
  context: AIContext,
  depotId: string,
  productId: string
): { avgTDPs: number[]; trend: number } {
  // Filter sales history for this depot and product
  const relevantHistory = context.salesHistory.filter(
    h => h.depotId === depotId && h.productId === productId
  );

  if (relevantHistory.length === 0) {
    // No history available - use conservative estimate
    return { avgTDPs: Array(9).fill(500), trend: 1.0 };
  }

  // Calculate average sales per TDP across all historical data
  const tdpSales = relevantHistory.map(h => h.units);
  const avgSales = tdpSales.reduce((sum, val) => sum + val, 0) / tdpSales.length;

  // Detect trend (compare recent vs older data)
  let trend = 1.0;
  if (relevantHistory.length >= 2) {
    const midPoint = Math.floor(relevantHistory.length / 2);
    const recentSales = relevantHistory.slice(midPoint);
    const olderSales = relevantHistory.slice(0, midPoint);
    
    if (recentSales.length > 0 && olderSales.length > 0) {
      const recentAvg = recentSales.reduce((sum, h) => sum + h.units, 0) / recentSales.length;
      const olderAvg = olderSales.reduce((sum, h) => sum + h.units, 0) / olderSales.length;
      
      if (olderAvg > 0 && !isNaN(recentAvg) && !isNaN(olderAvg)) {
        trend = recentAvg / olderAvg;
      }
    }
  }

  // Calculate 9-TDP rolling horizon forecast (3 months = 9 TDPs)
  const avgTDPs: number[] = [];
  for (let tdpOffset = 0; tdpOffset < 9; tdpOffset++) {
    // Apply seasonal factor based on absolute TDP position
    const absoluteTDP = (context.round - 1) * 3 + tdpOffset + 1;
    const seasonalFactor = 1 + 0.15 * Math.sin((absoluteTDP / 36) * 2 * Math.PI);
    
    // Apply slight decay over the 9-TDP horizon (0% to 5% decay)
    const decayFactor = 1 - (tdpOffset * 0.005);
    
    const forecast = Math.round(avgSales * trend * seasonalFactor * decayFactor);
    const safeForecast = isNaN(forecast) || forecast < 0 ? 500 : forecast;
    avgTDPs.push(safeForecast);
  }
  
  return { avgTDPs, trend };
}

/**
 * Generate demand forecasts for all depot-product combinations
 * Generates 9-TDP rolling horizon forecast (3 months ahead)
 */
function generateForecasts(context: AIContext): ForecastDecision[] {
  const forecasts: ForecastDecision[] = [];
  const depots = context.locations.filter(l => l.type === 'depot');

  for (const depot of depots) {
    for (const product of context.products) {
      const analysis = analyzeSalesHistory(context, depot.id, product.id);
      
      // Add some strategic variation (±10%) to avoid predictable patterns
      const variation = 0.9 + Math.random() * 0.2;

      // Find region name
      const region = context.regions.find(r => r.id === depot.regionId);
      if (!region) continue;

      forecasts.push({
        gameId: context.gameId,
        teamId: context.teamId,
        round: context.round,
        region: region.name,
        depot: depot.name,
        product: product.name,
        tdp1: Math.round(analysis.avgTDPs[0] * variation),
        tdp2: Math.round(analysis.avgTDPs[1] * variation),
        tdp3: Math.round(analysis.avgTDPs[2] * variation),
        tdp4: Math.round(analysis.avgTDPs[3] * variation),
        tdp5: Math.round(analysis.avgTDPs[4] * variation),
        tdp6: Math.round(analysis.avgTDPs[5] * variation),
        tdp7: Math.round(analysis.avgTDPs[6] * variation),
        tdp8: Math.round(analysis.avgTDPs[7] * variation),
        tdp9: Math.round(analysis.avgTDPs[8] * variation),
      });
    }
  }

  return forecasts;
}

/**
 * Generate competitive pricing decisions
 * 
 * Strategy:
 * - Base price on product suggested retail price
 * - Adjust for regional market dynamics (GDP, population)
 * - Apply competitive pricing (slight discount)
 * - Allocate promotion budget based on market size
 */
function generatePricing(context: AIContext): PricingDecision[] {
  const pricing: PricingDecision[] = [];

  for (const region of context.regions) {
    for (const product of context.products) {
      // Start with product's base price
      let basePrice = product.basePrice;

      // Adjust for regional market type
      const marketMultiplier = region.marketType === 'developed' ? 1.2 : 1.0;
      basePrice *= marketMultiplier;

      // Apply competitive pricing (5-10% markup from base)
      const competitiveFactor = 1.05 + Math.random() * 0.05;
      const finalPrice = basePrice * competitiveFactor;

      // Calculate promotion budget based on market size (GDP)
      // Allocate roughly 2% of expected revenue to promotions
      const expectedVolume = context.salesHistory
        .filter(h => h.productId === product.id)
        .reduce((sum, h) => sum + h.units, 0) / Math.max(1, context.salesHistory.length / 36); // Average per TDP
      
      const promotionBudget = expectedVolume * finalPrice * 0.02;

      pricing.push({
        gameId: context.gameId,
        teamId: context.teamId,
        round: context.round,
        region: region.name,
        product: product.name,
        price: Math.round(finalPrice * 100) / 100, // Round to 2 decimals
        promotionBudget: Math.round(promotionBudget),
      });
    }
  }

  return pricing;
}

/**
 * Generate production decisions for all factories and production lines
 * 
 * Strategy:
 * - Aggregate demand forecasts for TDP 1-3 (current round)
 * - Allocate production across factories with capacity tracking
 * - Respect production line constraints (never exceed capacity)
 * - Use priority-based allocation when capacity is limited
 */
async function generateProduction(context: AIContext, forecasts: ForecastDecision[]): Promise<ProductionDecision[]> {
  const production: ProductionDecision[] = [];
  
  // Get all production lines
  const productionLines = await storage.getProductionLinesByGame(context.gameId);
  if (productionLines.length === 0) {
    return production;
  }

  // Calculate total demand per product for TDP 1-3 (current round)
  const productDemandByTDP = new Map<string, Map<number, number>>();
  
  for (const forecast of forecasts) {
    const productName = forecast.product;
    if (!productDemandByTDP.has(productName)) {
      productDemandByTDP.set(productName, new Map());
    }
    
    const tdpMap = productDemandByTDP.get(productName)!;
    tdpMap.set(1, (tdpMap.get(1) || 0) + forecast.tdp1);
    tdpMap.set(2, (tdpMap.get(2) || 0) + forecast.tdp2);
    tdpMap.set(3, (tdpMap.get(3) || 0) + forecast.tdp3);
  }

  // Process each TDP separately to ensure capacity constraints
  for (let tdp = 1; tdp <= 3; tdp++) {
    // Track remaining capacity per production line for this TDP
    const remainingCapacity = new Map<string, number>();
    for (const line of productionLines) {
      remainingCapacity.set(line.id, line.capacityPerTDP || 10000);
    }

    // Build demand list: product demands sorted by priority (highest first)
    const demands: Array<{ productId: string; productName: string; demand: number }> = [];
    for (const product of context.products) {
      const tdpDemands = productDemandByTDP.get(product.name);
      const demand = tdpDemands?.get(tdp) || 0;
      if (demand > 0) {
        demands.push({ productId: product.id, productName: product.name, demand });
      }
    }
    
    // Sort by demand descending (prioritize high-demand products)
    demands.sort((a, b) => b.demand - a.demand);

    // Allocate production for each product
    for (const { productId, demand } of demands) {
      // Find all production lines that can produce this product
      const eligibleLines = productionLines.filter(l => l.productIds.includes(productId));
      if (eligibleLines.length === 0) continue;

      // Calculate total available capacity across all eligible lines
      const totalAvailableCapacity = eligibleLines.reduce(
        (sum, line) => sum + (remainingCapacity.get(line.id) || 0),
        0
      );

      // If no capacity available, skip this product
      if (totalAvailableCapacity === 0) continue;

      // Calculate how much we want to produce (with 10% safety buffer)
      const targetProduction = Math.round(demand * 1.1);

      // Allocate production proportionally across eligible lines based on their remaining capacity
      for (const line of eligibleLines) {
        const lineCapacity = remainingCapacity.get(line.id) || 0;
        if (lineCapacity === 0) continue;

        // Calculate this line's share based on its proportion of total available capacity
        const capacityShare = lineCapacity / totalAvailableCapacity;
        let allocatedQuantity = Math.round(targetProduction * capacityShare);

        // Cap at remaining capacity for this line
        allocatedQuantity = Math.min(allocatedQuantity, lineCapacity);

        if (allocatedQuantity > 0) {
          production.push({
            gameId: context.gameId,
            teamId: context.teamId,
            round: context.round,
            productionLineId: line.id,
            productId: productId,
            tdp: tdp,
            quantity: allocatedQuantity,
            priority: tdp,
          });

          // Subtract from remaining capacity
          remainingCapacity.set(line.id, lineCapacity - allocatedQuantity);
        }
      }
    }
  }

  return production;
}

/**
 * Generate distribution decisions (truck allocation per route)
 * 
 * Strategy:
 * - Calculate required capacity based on demand forecasts per TDP
 * - Allocate trucks optimally (mix of 30 and 60-pallet trucks)
 * - Consider route lead times
 * - Balance inventory across network
 * - Create decisions per TDP, per product, per route
 */
function generateDistribution(context: AIContext, forecasts: ForecastDecision[]): DistributionDecision[] {
  const distribution: DistributionDecision[] = [];

  // Calculate demand by depot, product, and TDP
  const demandByDepotProductTDP = new Map<string, { depot: string, productName: string, tdp: number, demand: number }[]>();
  
  for (const forecast of forecasts) {
    const key = `${forecast.depot}-${forecast.product}`;
    if (!demandByDepotProductTDP.has(key)) {
      demandByDepotProductTDP.set(key, []);
    }
    demandByDepotProductTDP.get(key)!.push(
      { depot: forecast.depot, productName: forecast.product, tdp: 1, demand: forecast.tdp1 },
      { depot: forecast.depot, productName: forecast.product, tdp: 2, demand: forecast.tdp2 },
      { depot: forecast.depot, productName: forecast.product, tdp: 3, demand: forecast.tdp3 }
    );
  }

  // For each route and product combination, create distribution decisions for each TDP
  for (const route of context.routes) {
    const fromLocation = context.locations.find(l => l.id === route.fromLocationId);
    const toLocation = context.locations.find(l => l.id === route.toLocationId);
    
    if (!fromLocation || !toLocation) continue;

    // Get products that flow through this route
    const routeProducts = context.products.filter(p => {
      // For now, assume all products flow through all routes
      // This could be optimized based on product categories and regions
      return true;
    });

    for (const product of routeProducts) {
      // Create distribution decision for each TDP
      for (let tdp = 1; tdp <= 3; tdp++) {
        let requiredCapacity = 0;

        // If route leads to a depot, use forecasted demand for that depot-product-TDP
        if (toLocation.type === 'depot') {
          const key = `${toLocation.name}-${product.name}`;
          const demands = demandByDepotProductTDP.get(key) || [];
          const tdpDemand = demands.find(d => d.tdp === tdp);
          requiredCapacity = tdpDemand ? tdpDemand.demand : 0;
        } 
        // If route leads to a hub, aggregate demand from downstream depots
        else if (toLocation.type === 'hub') {
          const downstreamRoutes = context.routes.filter(r => r.fromLocationId === toLocation.id);
          for (const downRoute of downstreamRoutes) {
            const depot = context.locations.find(l => l.id === downRoute.toLocationId);
            if (depot && depot.type === 'depot') {
              const key = `${depot.name}-${product.name}`;
              const demands = demandByDepotProductTDP.get(key) || [];
              const tdpDemand = demands.find(d => d.tdp === tdp);
              requiredCapacity += tdpDemand ? tdpDemand.demand : 0;
            }
          }
        }

        // Add safety buffer (15%)
        requiredCapacity = Math.round(requiredCapacity * 1.15);

        // Convert units to pallets using product's pallet size
        const requiredPallets = Math.ceil(requiredCapacity / product.palletSize);

        // Optimize truck mix (prefer 60-pallet trucks for efficiency)
        const truck60Count = Math.floor(requiredPallets / 60);
        const remainingCapacity = requiredPallets - (truck60Count * 60);
        const truck30Count = Math.ceil(remainingCapacity / 30);

        distribution.push({
          gameId: context.gameId,
          teamId: context.teamId,
          round: context.round,
          tdp: tdp,
          fromLocation: fromLocation.name,
          toLocation: toLocation.name,
          fromLocationId: fromLocation.id,
          toLocationId: toLocation.id,
          productId: product.id,
          quantityRequested: requiredCapacity,
          truck30Count: Math.max(0, truck30Count),
          truck60Count: Math.max(0, truck60Count),
        });
      }
    }
  }

  return distribution;
}

/**
 * Generate complete set of AI decisions for a round
 */
export async function generateAIDecisions(gameId: string, teamId: string, round: number): Promise<void> {
  // Load all game context
  const context = await loadAIContext(gameId, teamId, round);

  // Debug logging (only in development)
  const isDev = process.env.NODE_ENV !== 'production';
  if (isDev) {
    console.log(`[AI Engine] Generating decisions for Team ${teamId} Round ${round}`);
    console.log(`[AI Engine] Context: ${context.regions.length} regions, ${context.products.length} products, ${context.locations.length} locations, ${context.routes.length} routes, ${context.salesHistory.length} sales records`);
  }

  // Generate all decisions using real game data
  const forecasts = generateForecasts(context);
  const pricing = generatePricing(context);
  const production = await generateProduction(context, forecasts);
  const distributionDecisions = generateDistribution(context, forecasts);

  if (isDev) {
    console.log(`[AI Engine] Generated: ${forecasts.length} forecasts, ${pricing.length} pricing decisions, ${production.length} production decisions, ${distributionDecisions.length} distribution decisions`);
  }

  // Save all decisions to database
  await Promise.all([
    ...forecasts.map(f => storage.upsertForecast(f)),
    ...pricing.map(p => storage.upsertPricing(p)),
    ...production.map(p => storage.upsertProductionDecision(p)),
    ...distributionDecisions.map(d => storage.upsertDistribution(d)),
  ]);

  // Automatically create submission record for AI team
  await storage.upsertRoundSubmission({
    gameId,
    teamId,
    round,
    submitted: true,
  });

  if (isDev) {
    console.log(`[AI Engine] Decisions saved and submitted successfully`);
  }
}

/**
 * Generate decisions with Gemini AI enhancement
 * 
 * This function uses Gemini AI to provide strategic reasoning on top of algorithmic decisions
 */
export async function generateAIDecisionsWithGemini(
  gameId: string, 
  teamId: string, 
  round: number
): Promise<void> {
  // Load all game context
  const context = await loadAIContext(gameId, teamId, round);

  // Debug logging (only in development)
  const isDev = process.env.NODE_ENV !== 'production';
  if (isDev) {
    console.log(`[AI Engine + Gemini] Generating enhanced decisions for Team ${teamId} Round ${round}`);
  }

  // Generate algorithmic decisions first
  const forecasts = generateForecasts(context);
  const pricing = generatePricing(context);
  const production = await generateProduction(context, forecasts);
  const distributionDecisions = generateDistribution(context, forecasts);

  // Try to enhance with Gemini AI
  try {
    const { enhanceDecisionsWithGemini } = await import('./geminiService');
    
    const enhanced = await enhanceDecisionsWithGemini(
      context,
      {
        forecasts,
        pricing,
        distribution: distributionDecisions
      }
    );

    if (isDev) {
      console.log(`[AI Engine + Gemini] AI Reasoning: ${enhanced.reasoning}`);
      console.log(`[AI Engine + Gemini] Enhanced: ${enhanced.forecasts.length} forecasts, ${enhanced.pricing.length} pricing decisions, ${production.length} production decisions, ${enhanced.distribution.length} distribution decisions`);
    }

    // Save enhanced decisions to database
    await Promise.all([
      ...enhanced.forecasts.map(f => storage.upsertForecast({
        gameId,
        teamId,
        round,
        ...f
      })),
      ...enhanced.pricing.map(p => storage.upsertPricing({
        gameId,
        teamId,
        round,
        ...p
      })),
      ...production.map(p => storage.upsertProductionDecision(p)),
      ...enhanced.distribution.map(d => storage.upsertDistribution({
        gameId,
        teamId,
        round,
        ...d
      })),
    ]);

    // Automatically create submission record for AI team
    await storage.upsertRoundSubmission({
      gameId,
      teamId,
      round,
      submitted: true,
    });

    if (isDev) {
      console.log(`[AI Engine + Gemini] Enhanced decisions saved and submitted successfully`);
    }
  } catch (error) {
    // Fallback to algorithmic decisions if Gemini fails
    if (isDev) {
      console.log(`[AI Engine + Gemini] Gemini unavailable, using algorithmic decisions`);
    }
    
    await Promise.all([
      ...forecasts.map(f => storage.upsertForecast(f)),
      ...pricing.map(p => storage.upsertPricing(p)),
      ...production.map(p => storage.upsertProductionDecision(p)),
      ...distributionDecisions.map(d => storage.upsertDistribution(d)),
    ]);

    // Automatically create submission record for AI team
    await storage.upsertRoundSubmission({
      gameId,
      teamId,
      round,
      submitted: true,
    });
  }
}
