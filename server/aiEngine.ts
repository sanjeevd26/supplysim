import { storage } from "./storage";
import type { Region, Product, Location, Route, SalesHistory, Category, ProductionLine, InsertProductionDecision } from "@shared/schema";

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
  productionLines: ProductionLine[];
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
  priority: number;
}

interface TruckingDecision {
  gameId: string;
  teamId: string;
  round: number;
  tdp: number;
  fromLocationId: string;
  toLocationId: string;
  truckType: '30' | '60';
  numberOfTrucks: number;
}

/**
 * Load all necessary game data for AI decision making
 */
export async function loadAIContext(gameId: string, teamId: string, round: number): Promise<AIContext> {
  const [regions, products, locations, routes, productionLines, salesHistory, categories] = await Promise.all([
    storage.getRegionsByGame(gameId),
    storage.getProductsByGame(gameId),
    storage.getLocationsByGame(gameId),
    storage.getRoutesByGame(gameId),
    storage.getProductionLinesByGame(gameId),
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
    productionLines,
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
async function generateProduction(context: AIContext, forecasts: ForecastDecision[]): Promise<InsertProductionDecision[]> {
  const production: InsertProductionDecision[] = [];
  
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
 * - Only ship products that are actually produced or available at source
 * - Allocate trucks optimally (mix of 30 and 60-pallet trucks)
 * - Skip routes with zero demand to avoid gaps
 */
function generateDistribution(context: AIContext, forecasts: ForecastDecision[], production: InsertProductionDecision[]): DistributionDecision[] {
  const distribution: DistributionDecision[] = [];

  // Calculate initial demand by depot, product, and TDP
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

  // Track remaining (unmet) demand at each depot
  // Key: "depotName-productName-tdp" → remaining demand
  const remainingDemand = new Map<string, number>();
  
  // Initialize with forecast demand
  for (const [_, demands] of demandByDepotProductTDP) {
    for (const d of demands) {
      const key = `${d.depot}-${d.productName}-${d.tdp}`;
      remainingDemand.set(key, d.demand);
    }
  }

  // Track production quantities at factories
  // Key: "factoryId-tdp-productId" → quantity
  const productionQtyByFactoryTDP = new Map<string, number>();

  for (const prod of production) {
    const line = context.productionLines?.find(pl => pl.id === prod.productionLineId);
    if (!line) continue;
    
    const factory = context.locations.find(l => l.id === line.factoryId);
    if (!factory) continue;

    const key = `${factory.id}-${prod.tdp}-${prod.productId}`;
    const current = productionQtyByFactoryTDP.get(key) || 0;
    productionQtyByFactoryTDP.set(key, current + prod.quantity);
  }

  // Determine product reachability (which products CAN flow through network)
  // Use set semantics for reachability, quantity tracking for allocation
  const productsReachableAtLocationTDP = new Map<string, Set<string>>();

  // Initialize factories with their produced products
  for (const location of context.locations.filter(l => l.type === 'factory')) {
    for (let tdp = 1; tdp <= 3; tdp++) {
      const products = new Set<string>();
      for (const product of context.products) {
        const key = `${location.id}-${tdp}-${product.id}`;
        if (productionQtyByFactoryTDP.has(key)) {
          products.add(product.id);
        }
      }
      if (products.size > 0) {
        productsReachableAtLocationTDP.set(`${location.id}-${tdp}`, products);
      }
    }
  }

  // Propagate reachability through network (fixpoint)
  for (let tdp = 1; tdp <= 3; tdp++) {
    let changed = true;
    let iterations = 0;
    const maxIterations = context.locations.length;

    while (changed && iterations < maxIterations) {
      changed = false;
      iterations++;

      for (const route of context.routes) {
        const arrivalTdp = tdp + (route.leadTimeTDPs || 0);
        if (arrivalTdp > 3) continue;

        const fromKey = `${route.fromLocationId}-${tdp}`;
        const toKey = `${route.toLocationId}-${arrivalTdp}`;

        const fromProducts = productsReachableAtLocationTDP.get(fromKey);
        if (!fromProducts || fromProducts.size === 0) continue;

        if (!productsReachableAtLocationTDP.has(toKey)) {
          productsReachableAtLocationTDP.set(toKey, new Set());
        }

        const toProducts = productsReachableAtLocationTDP.get(toKey)!;
        const initialSize = toProducts.size;
        fromProducts.forEach(pid => toProducts.add(pid));

        if (toProducts.size > initialSize) {
          changed = true;
        }
      }
    }
  }

  // Track inventory at each location after inbound shipments
  // Key: "locationId-tdp-productId" → quantity
  const inventoryAtLocation = new Map<string, number>();

  // Initialize factories with their production
  for (const [key, qty] of productionQtyByFactoryTDP.entries()) {
    inventoryAtLocation.set(key, qty);
  }

  // Sort routes by topology: factory→hub, then hub→depot
  const factoryRoutes = context.routes.filter(r => {
    const from = context.locations.find(l => l.id === r.fromLocationId);
    return from?.type === 'factory';
  });
  const hubRoutes = context.routes.filter(r => {
    const from = context.locations.find(l => l.id === r.fromLocationId);
    return from?.type === 'hub';
  });
  const sortedRoutes = [...factoryRoutes, ...hubRoutes];

  // Create distribution decisions with topologically-ordered allocation
  for (const route of sortedRoutes) {
    const fromLocation = context.locations.find(l => l.id === route.fromLocationId);
    const toLocation = context.locations.find(l => l.id === route.toLocationId);
    
    if (!fromLocation || !toLocation) continue;

    for (let tdp = 1; tdp <= 3; tdp++) {
      // Check product reachability at source
      const reachKey = `${fromLocation.id}-${tdp}`;
      const reachableProducts = productsReachableAtLocationTDP.get(reachKey);
      if (!reachableProducts || reachableProducts.size === 0) continue;

      // For each reachable product
      for (const productId of reachableProducts) {
        const product = context.products.find(p => p.id === productId);
        if (!product) continue;

        // Calculate REMAINING (unmet) demand based on destination type
        // IMPORTANT: Use ARRIVAL TDP (accounting for lead time)
        const arrivalTdpForDemand = tdp + (route.leadTimeTDPs || 0);
        let requiredCapacity = 0;

        if (toLocation.type === 'depot') {
          // Use remaining demand at this depot at arrival TDP
          if (arrivalTdpForDemand <= 3) {
            const key = `${toLocation.name}-${product.name}-${arrivalTdpForDemand}`;
            requiredCapacity = remainingDemand.get(key) || 0;
          }
        } else if (toLocation.type === 'hub') {
          // Recursively aggregate REMAINING demand from all downstream depots
          if (arrivalTdpForDemand <= 3) {
            const visited = new Set<string>();
            const aggregateRemainingDemandAtTdp = (hubId: string, atTdp: number): number => {
              if (visited.has(hubId) || atTdp > 3) return 0;
              visited.add(hubId);

              let totalDemand = 0;
              const downstreamRoutes = context.routes.filter(r => r.fromLocationId === hubId);
              
              for (const downRoute of downstreamRoutes) {
                const destLoc = context.locations.find(l => l.id === downRoute.toLocationId);
                if (!destLoc) continue;

                const downstreamArrivalTdp = atTdp + (downRoute.leadTimeTDPs || 0);
                if (downstreamArrivalTdp > 3) continue;

                if (destLoc.type === 'depot') {
                  // Use remaining demand at depot at cumulative arrival TDP
                  const key = `${destLoc.name}-${product.name}-${downstreamArrivalTdp}`;
                  totalDemand += remainingDemand.get(key) || 0;
                } else if (destLoc.type === 'hub') {
                  // Recursive hub remaining demand at cumulative arrival TDP
                  totalDemand += aggregateRemainingDemandAtTdp(destLoc.id, downstreamArrivalTdp);
                }
              }
              return totalDemand;
            };

            requiredCapacity = aggregateRemainingDemandAtTdp(toLocation.id, arrivalTdpForDemand);
          }
        }

        // Skip if no demand (avoid creating gap entries)
        if (requiredCapacity === 0) continue;

        // Get available inventory at source location
        const sourceKey = `${fromLocation.id}-${tdp}-${productId}`;
        const availableSupply = inventoryAtLocation.get(sourceKey) || 0;

        // Skip if no supply available
        if (availableSupply === 0) continue;

        // Cap requested quantity by available supply
        const cappedQuantity = Math.min(requiredCapacity, availableSupply);

        // Add modest safety buffer (10%) but cap to BOTH supply AND remaining demand
        // CRITICAL: Ensures inventory consumption = demand decrement (no excess buffer!)
        const bufferedQuantity = Math.min(
          Math.round(cappedQuantity * 1.10),
          availableSupply,
          requiredCapacity // Don't ship more than remaining demand
        );

        // Calculate arrival TDP (accounting for lead time)
        const arrivalTdp = tdp + (route.leadTimeTDPs || 0);
        
        // Decrement remaining demand and get ACTUAL amount decremented
        // CRITICAL: Ship only what we can decrement from demand!
        let actualShipment = bufferedQuantity;
        
        if (toLocation.type === 'depot') {
          // Direct depot delivery
          const demandKey = `${toLocation.name}-${product.name}-${arrivalTdp}`;
          const currentRemaining = remainingDemand.get(demandKey) || 0;
          actualShipment = Math.min(bufferedQuantity, currentRemaining);
          remainingDemand.set(demandKey, currentRemaining - actualShipment);
        } else if (toLocation.type === 'hub') {
          // Hub delivery - recursively decrement downstream depot demand
          const visited = new Set<string>();
          const decrementDownstreamDemand = (hubId: string, amountToDistribute: number, currentArrivalTdp: number): number => {
            if (visited.has(hubId) || amountToDistribute <= 0 || currentArrivalTdp > 3) return 0;
            visited.add(hubId);

            const downstreamRoutes = context.routes.filter(r => r.fromLocationId === hubId);
            let totalDownstreamDemand = 0;
            const destinations: Array<{ 
              type: 'depot' | 'hub', 
              id: string, 
              name: string, 
              demand: number,
              route: typeof downstreamRoutes[0]
            }> = [];

            // Calculate total downstream demand at the ARRIVAL TDP (including nested hubs)
            for (const downRoute of downstreamRoutes) {
              const destLoc = context.locations.find(l => l.id === downRoute.toLocationId);
              if (!destLoc) continue;

              const downstreamArrivalTdp = currentArrivalTdp + (downRoute.leadTimeTDPs || 0);
              if (downstreamArrivalTdp > 3) continue; // Product won't arrive in time

              if (destLoc.type === 'depot') {
                const demandKey = `${destLoc.name}-${product.name}-${downstreamArrivalTdp}`;
                const demand = remainingDemand.get(demandKey) || 0;
                destinations.push({ type: 'depot', id: destLoc.id, name: destLoc.name, demand, route: downRoute });
                totalDownstreamDemand += demand;
              } else if (destLoc.type === 'hub') {
                // Recursive hub demand at cumulative arrival TDP
                const hubDemand = aggregateRemainingDemand(destLoc.id, downstreamArrivalTdp);
                destinations.push({ type: 'hub', id: destLoc.id, name: destLoc.name, demand: hubDemand, route: downRoute });
                totalDownstreamDemand += hubDemand;
              }
            }

            // Distribute the shipment using deterministic allocation (no rounding errors!)
            let totalAllocated = 0;
            let remaining = amountToDistribute;
            
            if (totalDownstreamDemand > 0) {
              // Sort destinations to ensure deterministic allocation order
              destinations.sort((a, b) => {
                if (a.type !== b.type) return a.type === 'depot' ? -1 : 1; // depots first
                return a.name.localeCompare(b.name);
              });

              for (let i = 0; i < destinations.length; i++) {
                const dest = destinations[i];
                const proportion = dest.demand / totalDownstreamDemand;
                
                // Deterministic allocation: last item gets remaining to avoid rounding errors
                const allocated = (i === destinations.length - 1) 
                  ? remaining 
                  : Math.floor(amountToDistribute * proportion);
                
                if (allocated <= 0) continue;
                
                const downstreamArrivalTdp = currentArrivalTdp + (dest.route.leadTimeTDPs || 0);
                
                if (dest.type === 'depot') {
                  // Direct depot - decrement its demand at arrival TDP
                  const demandKey = `${dest.name}-${product.name}-${downstreamArrivalTdp}`;
                  const currentRemaining = remainingDemand.get(demandKey) || 0;
                  const actualDecrement = Math.min(allocated, currentRemaining);
                  remainingDemand.set(demandKey, currentRemaining - actualDecrement);
                  totalAllocated += actualDecrement;
                  remaining -= actualDecrement;
                } else if (dest.type === 'hub') {
                  // Recursive hub - decrement its downstream depots with cumulative arrival TDP
                  const hubAllocated = decrementDownstreamDemand(dest.id, allocated, downstreamArrivalTdp);
                  totalAllocated += hubAllocated;
                  remaining -= hubAllocated;
                }
              }
            }
            return totalAllocated;
          };

          // Helper function to aggregate remaining demand at a specific arrival TDP
          const aggregateRemainingDemand = (hubId: string, currentTdp: number): number => {
            const visited2 = new Set<string>();
            const aggregate = (hId: string, atTdp: number): number => {
              if (visited2.has(hId) || atTdp > 3) return 0;
              visited2.add(hId);

              let totalDemand = 0;
              const downstreamRoutes = context.routes.filter(r => r.fromLocationId === hId);
              
              for (const downRoute of downstreamRoutes) {
                const destLoc = context.locations.find(l => l.id === downRoute.toLocationId);
                if (!destLoc) continue;

                const downstreamTdp = atTdp + (downRoute.leadTimeTDPs || 0);
                if (downstreamTdp > 3) continue;

                if (destLoc.type === 'depot') {
                  const key = `${destLoc.name}-${product.name}-${downstreamTdp}`;
                  totalDemand += remainingDemand.get(key) || 0;
                } else if (destLoc.type === 'hub') {
                  totalDemand += aggregate(destLoc.id, downstreamTdp);
                }
              }
              return totalDemand;
            };
            return aggregate(hubId, currentTdp);
          };

          // Hub delivery returns actual amount decremented
          actualShipment = decrementDownstreamDemand(toLocation.id, bufferedQuantity, arrivalTdp);
        }

        // Skip if no actual shipment (demand was already satisfied)
        if (actualShipment === 0) continue;

        // Deduct ACTUAL shipment from source inventory
        inventoryAtLocation.set(sourceKey, availableSupply - actualShipment);

        // Add ACTUAL shipment to destination inventory at arrival TDP
        if (arrivalTdp <= 3) {
          const destKey = `${toLocation.id}-${arrivalTdp}-${productId}`;
          const currentDest = inventoryAtLocation.get(destKey) || 0;
          inventoryAtLocation.set(destKey, currentDest + actualShipment);
        }

        // Convert units to pallets using product's pallet size
        const requiredPallets = Math.ceil(actualShipment / product.palletSize);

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
          quantityRequested: actualShipment, // Actual quantity shipped (not buffered!)
          truck30Count: Math.max(0, truck30Count),
          truck60Count: Math.max(0, truck60Count),
          priority: distribution.length + 1, // Sequential priority for each distribution decision
        });
      }
    }
  }

  return distribution;
}

/**
 * Generate trucking bookings based on distribution decisions
 * 
 * This function calculates how many trucks (30-pallet and 60-pallet) are needed
 * for each route and TDP based on the distribution quantities.
 * 
 * Important: quantityRequested is in units, not pallets. We need to convert using
 * each product's pallet size to get the actual number of pallets needed.
 */
function generateTrucking(context: AIContext, distributionDecisions: DistributionDecision[]): TruckingDecision[] {
  const trucking: TruckingDecision[] = [];
  
  // Create a product lookup map for pallet sizes
  const productPalletSizes = new Map<string, number>();
  for (const product of context.products) {
    productPalletSizes.set(product.id, product.palletSize || 100); // Default to 100 units per pallet
  }
  
  // Group distribution by route and TDP, converting units to pallets
  const routeTDPGroups = new Map<string, { fromLocationId: string; toLocationId: string; tdp: number; totalPallets: number }>();
  
  for (const dist of distributionDecisions) {
    const key = `${dist.fromLocationId}-${dist.toLocationId}-${dist.tdp}`;
    const palletSize = productPalletSizes.get(dist.productId) || 100;
    const pallets = Math.ceil(dist.quantityRequested / palletSize);
    
    const existing = routeTDPGroups.get(key);
    if (existing) {
      existing.totalPallets += pallets;
    } else {
      routeTDPGroups.set(key, {
        fromLocationId: dist.fromLocationId,
        toLocationId: dist.toLocationId,
        tdp: dist.tdp,
        totalPallets: pallets,
      });
    }
  }
  
  // For each route-TDP, calculate optimal truck mix
  for (const [_, group] of Array.from(routeTDPGroups.entries())) {
    const totalPallets = group.totalPallets;
    
    if (totalPallets <= 0) continue;
    
    // Optimization: use 60-pallet trucks for large quantities, 30-pallet for smaller
    // 60-pallet trucks are typically more cost-effective per pallet
    const TRUCK_60_CAPACITY = 60;
    const TRUCK_30_CAPACITY = 30;
    
    // Calculate optimal mix: maximize 60-pallet trucks, use 30-pallet for remainder
    const truck60Count = Math.floor(totalPallets / TRUCK_60_CAPACITY);
    const remainingAfter60 = totalPallets - (truck60Count * TRUCK_60_CAPACITY);
    const truck30Count = Math.ceil(remainingAfter60 / TRUCK_30_CAPACITY);
    
    // Add 60-pallet truck booking if needed
    if (truck60Count > 0) {
      trucking.push({
        gameId: context.gameId,
        teamId: context.teamId,
        round: context.round,
        tdp: group.tdp,
        fromLocationId: group.fromLocationId,
        toLocationId: group.toLocationId,
        truckType: '60',
        numberOfTrucks: truck60Count,
      });
    }
    
    // Add 30-pallet truck booking if needed
    if (truck30Count > 0) {
      trucking.push({
        gameId: context.gameId,
        teamId: context.teamId,
        round: context.round,
        tdp: group.tdp,
        fromLocationId: group.fromLocationId,
        toLocationId: group.toLocationId,
        truckType: '30',
        numberOfTrucks: truck30Count,
      });
    }
  }
  
  return trucking;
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
  const distributionDecisions = generateDistribution(context, forecasts, production);
  const truckingDecisions = generateTrucking(context, distributionDecisions);

  if (isDev) {
    console.log(`[AI Engine] Generated: ${forecasts.length} forecasts, ${pricing.length} pricing decisions, ${production.length} production decisions, ${distributionDecisions.length} distribution decisions, ${truckingDecisions.length} trucking bookings`);
  }

  // Save all decisions to database
  await Promise.all([
    ...forecasts.map(f => storage.upsertForecast(f)),
    ...pricing.map(p => storage.upsertPricing(p)),
    ...production.map(p => storage.upsertProductionDecision(p)),
    ...distributionDecisions.map(d => storage.upsertDistribution(d)),
    ...truckingDecisions.map(t => storage.upsertTruckBooking(t)),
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
  const distributionDecisions = generateDistribution(context, forecasts, production);
  const truckingDecisions = generateTrucking(context, distributionDecisions);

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

    // Generate trucking for enhanced distribution
    const enhancedTrucking = generateTrucking(context, enhanced.distribution.map(d => ({
      ...d,
      gameId,
      teamId,
      round,
    })) as DistributionDecision[]);

    if (isDev) {
      console.log(`[AI Engine + Gemini] AI Reasoning: ${enhanced.reasoning}`);
      console.log(`[AI Engine + Gemini] Enhanced: ${enhanced.forecasts.length} forecasts, ${enhanced.pricing.length} pricing decisions, ${production.length} production decisions, ${enhanced.distribution.length} distribution decisions, ${enhancedTrucking.length} trucking bookings`);
    }

    // Save enhanced decisions to database
    await Promise.all([
      ...enhanced.forecasts.map(f => storage.upsertForecast({
        gameId,
        teamId,
        round,
        tdp4: f.tdp4 || 0,
        tdp5: f.tdp5 || 0,
        tdp6: f.tdp6 || 0,
        tdp7: f.tdp7 || 0,
        tdp8: f.tdp8 || 0,
        tdp9: f.tdp9 || 0,
        ...f
      })),
      ...enhanced.pricing.map(p => storage.upsertPricing({
        gameId,
        teamId,
        round,
        ...p
      })),
      ...production.map(p => storage.upsertProductionDecision(p)),
      ...enhanced.distribution.map((d, idx) => storage.upsertDistribution({
        gameId,
        teamId,
        round,
        priority: idx + 1,
        ...d
      })),
      ...enhancedTrucking.map(t => storage.upsertTruckBooking(t)),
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
      ...truckingDecisions.map(t => storage.upsertTruckBooking(t)),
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
