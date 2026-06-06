import type { 
  Team,
  Forecast,
  Pricing,
  Distribution,
  SalesHistory,
  Region,
  Product,
  RoundResult
} from "@shared/schema";
import { generatePerfectForecastWithAI, prepareHistoricalContext } from "./forecastEngine";

// Constants for competitive demand allocation
const MARKET_EXPANSION_MAX = 0.08; // Maximum 8% market expansion from promotions
const MARKET_EXPANSION_SENSITIVITY = 0.00001; // How much promotion spending expands the market
const GENERAL_FORECAST_ERROR_MIN = 0.20; // ±20% base forecast error
const GENERAL_FORECAST_ERROR_MAX = 0.30; // ±30% base forecast error

// Volatility ranges by product type and region (from simulation.ts)
const VOLATILITY_MAP: { [key: string]: { min: number; max: number } } = {
  'developed-0': { min: 0.10, max: 0.20 },
  'developed-1': { min: 0.10, max: 0.20 },
  'developed-2': { min: 0.30, max: 0.40 },
  'developed-3': { min: 0.10, max: 0.20 },
  'developed-4': { min: 0.20, max: 0.30 },
  'developed-5': { min: 0.30, max: 0.40 },
  'emerging-0': { min: 0.20, max: 0.30 },
  'emerging-1': { min: 0.30, max: 0.40 },
  'emerging-2': { min: 0.30, max: 0.40 },
  'emerging-3': { min: 0.30, max: 0.40 },
  'emerging-4': { min: 0.30, max: 0.40 },
  'emerging-5': { min: 0.30, max: 0.40 },
};

interface TeamDecisions {
  teamId: string;
  team: Team;
  forecasts: Forecast[];
  pricing: Pricing[];
  distribution: Distribution[];
  previousRevenue: number;
}

interface MarketDemand {
  region: string;
  product: string;
  regionId: string;
  productId: string;
  marketType: 'developed' | 'emerging';
  productIndex: number;
  totalMarketDemand: number; // After expansion and errors
  baseMarketDemand: number; // Before errors
}

interface TeamAllocation {
  teamId: string;
  region: string;
  product: string;
  allocatedDemand: number;
  forecast: number;
  price: number;
  promotionBudget: number;
}

/**
 * Phase 2: Calculate total market demand for a region-product combination
 * This creates the "pie" that teams will compete for
 * Uses AI to generate "perfect forecast" then applies error models
 */
async function calculateTotalMarketDemand(
  region: Region,
  product: Product,
  productIndex: number,
  round: number,
  salesHistory: SalesHistory[],
  teamCount: number,
  depots: { id: string; name: string }[]
): Promise<number> {
  // Step 2.1 & 2.2: Use AI to generate "perfect" forecast based on scaled market history
  const context = prepareHistoricalContext(salesHistory, region, product, teamCount, round);
  let perfectForecast = await generatePerfectForecastWithAI(context);

  // Step 2.3: Apply two-part error model to the perfect forecast
  // Part 1: General forecast error (±20-30%)
  const generalError = GENERAL_FORECAST_ERROR_MIN + 
    Math.random() * (GENERAL_FORECAST_ERROR_MAX - GENERAL_FORECAST_ERROR_MIN);
  const generalErrorMultiplier = 1 + (Math.random() * 2 - 1) * generalError;
  
  // Part 2: Product-specific volatility
  const volatilityKey = `${region.marketType}-${productIndex}`;
  const volatilityRange = VOLATILITY_MAP[volatilityKey] || { min: 0.20, max: 0.30 };
  const volatility = volatilityRange.min + Math.random() * (volatilityRange.max - volatilityRange.min);
  const volatilityMultiplier = 1 + (Math.random() * 2 - 1) * volatility;

  // Apply both error layers to the perfect forecast
  let totalMarketDemand = perfectForecast * generalErrorMultiplier * volatilityMultiplier;

  return Math.round(Math.max(0, totalMarketDemand));
}

/**
 * Phase 3.1: Calculate market expansion from collective promotion intensity
 * Uses average intensity (spend / revenue) across teams, not absolute spend,
 * so a team can't expand the market simply by having a large revenue base.
 */
function calculateMarketExpansion(
  teamDecisions: TeamDecisions[],
  region: string,
  product: string
): number {
  let totalIntensity = 0;
  let count = 0;
  for (const decision of teamDecisions) {
    const pricing = decision.pricing.find(
      p => p.region === region && p.product === product
    );
    if (pricing) {
      const spend = pricing.promotionBudget || 0;
      // Use intensity (spend / revenue); teams with no history treated as 0 intensity
      const intensity = decision.previousRevenue > 0
        ? spend / decision.previousRevenue
        : 0;
      totalIntensity += intensity;
      count++;
    }
  }

  if (count === 0) return 1;
  const avgIntensity = totalIntensity / count;

  // Scale: avg intensity of 0.10 (10% of revenue) → ~4% market expansion
  // Capped at MARKET_EXPANSION_MAX (8%)
  const expansionFactor = Math.min(MARKET_EXPANSION_MAX, avgIntensity * 0.4);

  return 1 + expansionFactor;
}

/**
 * Phase 3.2: Calculate promotion intensity for a team
 * Promotion Intensity = Promotion Spend / Previous Round Revenue
 */
function calculatePromotionIntensity(
  promotionSpend: number,
  previousRevenue: number
): number {
  if (previousRevenue === 0) {
    return promotionSpend > 0 ? 1.0 : 0;
  }
  return promotionSpend / previousRevenue;
}

/**
 * Phase 3.2: Calculate price factor for a team
 * Lower price relative to average = higher factor
 */
function calculatePriceFactor(
  teamPrice: number,
  averagePrice: number,
  historicalAveragePrice: number
): number {
  if (averagePrice === 0) return 1.0;
  
  // Compare to both current average and historical average
  const currentPriceRatio = teamPrice / averagePrice;
  const historicalPriceRatio = historicalAveragePrice > 0 
    ? teamPrice / historicalAveragePrice 
    : 1.0;
  
  // Lower price = higher factor (inverse relationship)
  // Price 10% below average gives ~1.1x factor
  const currentFactor = 2 - currentPriceRatio;
  const historicalFactor = 2 - historicalPriceRatio;
  
  // Average the two factors
  return (currentFactor + historicalFactor) / 2;
}

/**
 * Phase 3.3: Allocate demand among teams using weighted competitive factors
 */
export function allocateCompetitiveDemand(
  teamDecisions: TeamDecisions[],
  marketDemands: MarketDemand[],
  salesHistory: SalesHistory[],
  round: number,
  previousRoundPricing?: Map<string, number>, // key: teamId-region-product -> price
  previousRoundRevenue?: Map<string, number> // key: teamId-region-product -> revenue
): TeamAllocation[] {
  const allocations: TeamAllocation[] = [];

  // Process each region-product combination
  for (const market of marketDemands) {
    // Step 1: Calculate market expansion from collective promotion spending
    const expansionMultiplier = calculateMarketExpansion(
      teamDecisions,
      market.region,
      market.product
    );
    const expandedDemand = market.totalMarketDemand * expansionMultiplier;

    // Step 2: Calculate average price for this region-product
    const teamPrices: number[] = [];
    const teamPromotionIntensities: number[] = [];
    const teamData: Array<{
      decision: TeamDecisions;
      price: number;
      promotionSpend: number;
      promotionIntensity: number;
    }> = [];

    for (const decision of teamDecisions) {
      const pricing = decision.pricing.find(
        p => p.region === market.region && p.product === market.product
      );
      
      if (pricing) {
        let price = pricing.price;
        
        // Apply 15% price cap if we have previous round pricing
        if (previousRoundPricing && round > 1) {
          const prevPriceKey = `${decision.teamId}-${market.region}-${market.product}`;
          const previousPrice = previousRoundPricing.get(prevPriceKey);
          
          if (previousPrice) {
            // Cap price change to ±15%
            const maxPrice = previousPrice * 1.15;
            const minPrice = previousPrice * 0.85;
            
            if (price > maxPrice) {
              console.log(`[Competitive Demand] Team ${decision.team.teamName}, Product ${market.product}: Capping price from $${price.toFixed(2)} to $${maxPrice.toFixed(2)} (15% increase cap)`);
              price = maxPrice;
            } else if (price < minPrice) {
              console.log(`[Competitive Demand] Team ${decision.team.teamName}, Product ${market.product}: Capping price from $${price.toFixed(2)} to $${minPrice.toFixed(2)} (15% decrease cap)`);
              price = minPrice;
            }
          }
        }
        
        let promotionSpend = pricing.promotionBudget || 0;
        
        // Apply 10% promotion spend cap at product-region level if we have previous revenue
        // Round 1 has no previous revenue so no cap applies — teams are free to spend anything
        if (previousRoundRevenue && round > 1) {
          const prevRevenueKey = `${decision.teamId}-${market.region}-${market.product}`;
          const previousRevenue = previousRoundRevenue.get(prevRevenueKey) || 0;

          if (previousRevenue > 0) {
            // Cap promotion spend at 10% of previous round's revenue for this product-region
            const maxPromotionSpend = previousRevenue * 0.10;

            if (promotionSpend > maxPromotionSpend) {
              console.log(`[Competitive Demand] Team ${decision.team.teamName}, Product ${market.product}, Region ${market.region}: Capping promotion spend from $${promotionSpend.toFixed(2)} to $${maxPromotionSpend.toFixed(2)} (10% of previous revenue $${previousRevenue.toFixed(2)})`);
              promotionSpend = maxPromotionSpend;
            }
          }
          // If no previous revenue for this product-region (new market entry mid-game),
          // still allow uncapped spend — the team bears the risk with no history to cap against
        }
        
        const promotionIntensity = calculatePromotionIntensity(
          promotionSpend,
          decision.previousRevenue
        );

        teamPrices.push(price);
        teamPromotionIntensities.push(promotionIntensity);
        teamData.push({
          decision,
          price,
          promotionSpend,
          promotionIntensity
        });
      }
    }

    // Calculate averages
    const averagePrice = teamPrices.length > 0
      ? teamPrices.reduce((sum, p) => sum + p, 0) / teamPrices.length
      : 50; // fallback to base price

    const averagePromotionIntensity = teamPromotionIntensities.length > 0
      ? teamPromotionIntensities.reduce((sum, p) => sum + p, 0) / teamPromotionIntensities.length
      : 0;

    // Calculate historical average price
    const targetMonth = ((round - 1) % 12) + 1;
    let historicalRevenue = 0;
    let historicalUnits = 0;
    
    const historicalRecords = salesHistory.filter(
      h => h.productId === market.productId && h.month === targetMonth
    );
    for (const record of historicalRecords) {
      historicalRevenue += record.revenue;
      historicalUnits += record.units;
    }
    const historicalAveragePrice = historicalUnits > 0 
      ? historicalRevenue / historicalUnits 
      : 50;

    // Step 3: Calculate competitive factors for each team
    const teamFactors: Array<{ decision: TeamDecisions; combinedFactor: number; forecast: number }> = [];
    let totalFactors = 0;

    for (const data of teamData) {
      // Calculate individual factors
      const priceFactor = calculatePriceFactor(
        data.price,
        averagePrice,
        historicalAveragePrice
      );

      // Promotion factor based on intensity relative to market average
      const promotionFactor = averagePromotionIntensity > 0
        ? 1 + (data.promotionIntensity - averagePromotionIntensity) / averagePromotionIntensity
        : (data.promotionIntensity > 0 ? 1.5 : 1.0);

      // Apply weighted combination based on market type
      const priceWeight = market.marketType === 'developed' ? 0.6 : 0.7;
      const promotionWeight = market.marketType === 'developed' ? 0.4 : 0.3;

      const combinedFactor = Math.max(0.1, 
        (priceFactor * priceWeight) + (promotionFactor * promotionWeight)
      );

      // Get forecast for accuracy calculation
      const forecast = data.decision.forecasts.find(
        f => f.region === market.region && f.product === market.product
      );
      const totalForecast = forecast ? (forecast.tdp1 + forecast.tdp2 + forecast.tdp3) : 0;

      teamFactors.push({
        decision: data.decision,
        combinedFactor,
        forecast: totalForecast
      });

      totalFactors += combinedFactor;
    }

    // Step 4: Allocate demand proportionally to competitive factors
    for (const teamFactor of teamFactors) {
      const pricing = teamFactor.decision.pricing.find(
        p => p.region === market.region && p.product === market.product
      );

      const allocationShare = totalFactors > 0 
        ? teamFactor.combinedFactor / totalFactors 
        : 1 / teamFactors.length;

      allocations.push({
        teamId: teamFactor.decision.teamId,
        region: market.region,
        product: market.product,
        allocatedDemand: Math.round(expandedDemand * allocationShare),
        forecast: teamFactor.forecast,
        price: pricing?.price || 50,
        promotionBudget: pricing?.promotionBudget || 0
      });
    }
  }

  return allocations;
}

/**
 * Main function: Generate competitive market demands for all region-product combinations
 */
export async function generateCompetitiveMarketDemands(
  round: number,
  salesHistory: SalesHistory[],
  teamCount: number,
  regions: Region[],
  products: Product[],
  locations: Array<{ id: string; name: string; regionId: string; type: string }>
): Promise<MarketDemand[]> {
  const marketDemands: MarketDemand[] = [];
  const productToIndex = new Map<string, number>();
  
  // Build product index map
  products.forEach((product, index) => {
    productToIndex.set(product.id, index);
  });

  // Process each region-product combination
  for (const region of regions) {
    // Get depots for this region
    const depots = locations.filter(
      l => l.regionId === region.id && l.type === 'depot'
    );

    for (const product of products) {
      const productIndex = productToIndex.get(product.id) ?? 0;
      
      const totalDemand = await calculateTotalMarketDemand(
        region,
        product,
        productIndex,
        round,
        salesHistory,
        teamCount,
        depots
      );

      marketDemands.push({
        region: region.name,
        product: product.name,
        regionId: region.id,
        productId: product.id,
        marketType: region.marketType as 'developed' | 'emerging',
        productIndex,
        totalMarketDemand: totalDemand,
        baseMarketDemand: totalDemand
      });
    }
  }

  return marketDemands;
}
