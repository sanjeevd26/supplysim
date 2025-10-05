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
): { avgTDP1: number; avgTDP2: number; avgTDP3: number; trend: number } {
  // Filter sales history for this depot and product
  const relevantHistory = context.salesHistory.filter(
    h => h.depotId === depotId && h.productId === productId
  );

  if (relevantHistory.length === 0) {
    // No history available - use conservative estimate
    return { avgTDP1: 500, avgTDP2: 500, avgTDP3: 500, trend: 1.0 };
  }

  // Calculate average sales per TDP across all historical data
  const tdpSales = relevantHistory.map(h => h.units);
  const avgSales = tdpSales.reduce((sum, val) => sum + val, 0) / tdpSales.length;

  // Detect trend (compare recent vs older data)
  // Need at least 2 records to calculate a trend
  let trend = 1.0;
  if (relevantHistory.length >= 2) {
    const midPoint = Math.floor(relevantHistory.length / 2);
    const recentSales = relevantHistory.slice(midPoint);
    const olderSales = relevantHistory.slice(0, midPoint);
    
    // Only calculate if both slices have data
    if (recentSales.length > 0 && olderSales.length > 0) {
      const recentAvg = recentSales.reduce((sum, h) => sum + h.units, 0) / recentSales.length;
      const olderAvg = olderSales.reduce((sum, h) => sum + h.units, 0) / olderSales.length;
      
      // Guard against division by zero
      if (olderAvg > 0 && !isNaN(recentAvg) && !isNaN(olderAvg)) {
        trend = recentAvg / olderAvg;
      }
    }
  }

  // Apply seasonal factor based on round number
  const seasonalFactor = 1 + 0.15 * Math.sin((context.round / 12) * 2 * Math.PI);

  // Calculate forecasts with growth trend and seasonality
  const baseForecast = Math.round(avgSales * trend * seasonalFactor);
  
  // Final safety check - ensure no NaN values
  const safeForecast = isNaN(baseForecast) || baseForecast < 0 ? 500 : baseForecast;
  
  return {
    avgTDP1: safeForecast,
    avgTDP2: Math.round(safeForecast * 0.95), // Slight decay over TDPs
    avgTDP3: Math.round(safeForecast * 0.90),
    trend,
  };
}

/**
 * Generate demand forecasts for all depot-product combinations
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
        tdp1: Math.round(analysis.avgTDP1 * variation),
        tdp2: Math.round(analysis.avgTDP2 * variation),
        tdp3: Math.round(analysis.avgTDP3 * variation),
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
  const distributionDecisions = generateDistribution(context, forecasts);

  if (isDev) {
    console.log(`[AI Engine] Generated: ${forecasts.length} forecasts, ${pricing.length} pricing decisions, ${distributionDecisions.length} distribution decisions`);
  }

  // Save all decisions to database
  await Promise.all([
    ...forecasts.map(f => storage.upsertForecast(f)),
    ...pricing.map(p => storage.upsertPricing(p)),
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
      console.log(`[AI Engine + Gemini] Enhanced: ${enhanced.forecasts.length} forecasts, ${enhanced.pricing.length} pricing decisions, ${enhanced.distribution.length} distribution decisions`);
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
