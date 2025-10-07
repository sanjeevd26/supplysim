import { storage } from "./storage";
import { simulateRound, createRoundResult } from "./simulation";
import { broadcastToGame, sendNotification } from "./ws";
import { generateMLAIDecisions } from "./mlAIEngine";
import { generateCompetitiveMarketDemands, allocateCompetitiveDemand } from "./competitiveDemandEngine";
import type { Team, Forecast, Pricing, Distribution, RoundResult } from "@shared/schema";

export async function advanceRound(gameId: string): Promise<void> {
  const game = await storage.getGame(gameId);
  if (!game) {
    throw new Error('Game not found');
  }

  if (game.status !== 'in-progress') {
    throw new Error('Game is not in progress');
  }

  const currentRound = game.currentRound;
  const teams = await storage.getTeamsByGame(gameId);

  // Check idempotency - if any team already has results for this round, skip processing
  const existingResults = await storage.getRoundResultsByGameAndRound(gameId, currentRound);
  if (existingResults.length > 0) {
    throw new Error(`Round ${currentRound} has already been processed`);
  }

  // ====== NEW COMPETITIVE ALLOCATION FLOW ======
  
  // Step 1: Load game data (once for all teams)
  const salesHistory = await storage.getSalesHistoryByGame(gameId);
  const locations = await storage.getLocationsByGame(gameId);
  const products = await storage.getProductsByGame(gameId);
  const regions = await storage.getRegionsByGame(gameId);

  // Step 2: Generate AI decisions for AI teams that haven't made decisions
  for (const team of teams) {
    if (team.isAI) {
      const forecasts = await storage.getForecastsByTeamAndRound(team.id, currentRound);
      const pricing = await storage.getPricingByTeamAndRound(team.id, currentRound);
      const distribution = await storage.getDistributionByTeamAndRound(team.id, currentRound);
      
      if (forecasts.length === 0 || pricing.length === 0 || distribution.length === 0) {
        await generateMLAIDecisions(gameId, team.id, currentRound);
      }
    }
  }

  // Step 3: Collect all teams' decisions
  interface TeamDecisionData {
    teamId: string;
    team: Team;
    forecasts: Forecast[];
    pricing: Pricing[];
    distribution: Distribution[];
    previousRevenue: number;
  }

  const teamDecisions: TeamDecisionData[] = [];
  for (const team of teams) {
    const forecasts = await storage.getForecastsByTeamAndRound(team.id, currentRound);
    const pricing = await storage.getPricingByTeamAndRound(team.id, currentRound);
    const distribution = await storage.getDistributionByTeamAndRound(team.id, currentRound);

    // Skip teams that haven't made decisions
    if (forecasts.length === 0 || pricing.length === 0 || distribution.length === 0) {
      continue;
    }

    teamDecisions.push({
      teamId: team.id,
      team,
      forecasts,
      pricing,
      distribution,
      previousRevenue: team.revenue || 0
    });
  }

  // Step 4: Generate competitive market demands (Phase 2)
  const marketDemands = await generateCompetitiveMarketDemands(
    currentRound,
    salesHistory,
    teams.length,
    regions,
    products,
    locations
  );

  // Build maps for previous round pricing and revenue (for capping)
  const previousPriceMap = new Map<string, number>(); // key: teamId-region-product -> price
  const previousRevenueMap = new Map<string, number>(); // key: teamId-region-product -> revenue
  
  // Map depot IDs to regions
  const depotToRegion = new Map<string, string>();
  for (const location of locations) {
    if (location.type === 'depot') {
      depotToRegion.set(location.id, location.regionId);
    }
  }
  
  if (currentRound === 1) {
    // For Round 1, use historical sales data for revenue calculation
    // Get the most recent month's sales history (last month before game starts)
    // Since teams share historical data, we use it as a baseline for all teams
    
    // Aggregate historical revenue by region-product
    const historicalRevenueByRegionProduct = new Map<string, number>(); // key: region-product
    
    for (const sale of salesHistory) {
      const regionId = depotToRegion.get(sale.depotId);
      if (regionId) {
        const key = `${regionId}-${sale.productId}`;
        const currentRevenue = historicalRevenueByRegionProduct.get(key) || 0;
        historicalRevenueByRegionProduct.set(key, currentRevenue + sale.revenue);
      }
    }
    
    // Apply this baseline revenue to each team for Round 1 promotion cap
    // Divide equally among teams to create a fair starting point
    const teamCount = teams.length || 1;
    for (const team of teams) {
      for (const [regionProductKey, totalRevenue] of Array.from(historicalRevenueByRegionProduct.entries())) {
        const [regionId, productId] = regionProductKey.split('-');
        const teamKey = `${team.id}-${regionId}-${productId}`;
        // Each team gets an equal share of historical revenue as baseline
        previousRevenueMap.set(teamKey, totalRevenue / teamCount);
      }
    }
    
    // Also get historical prices for price capping
    const historicalPriceByRegionProduct = new Map<string, number>(); // key: region-product
    for (const sale of salesHistory) {
      const regionId = depotToRegion.get(sale.depotId);
      if (regionId && sale.units > 0) {
        const key = `${regionId}-${sale.productId}`;
        // Calculate price from revenue/units
        const price = sale.revenue / sale.units;
        historicalPriceByRegionProduct.set(key, price);
      }
    }
    
    // Apply historical prices to each team
    for (const team of teams) {
      for (const [regionProductKey, price] of Array.from(historicalPriceByRegionProduct.entries())) {
        const [regionId, productId] = regionProductKey.split('-');
        const teamKey = `${team.id}-${regionId}-${productId}`;
        previousPriceMap.set(teamKey, price);
      }
    }
  } else if (currentRound > 1) {
    // Get previous round's pricing
    for (const team of teams) {
      const previousPricing = await storage.getPricingByTeamAndRound(team.id, currentRound - 1);
      for (const prevPrice of previousPricing) {
        const key = `${prevPrice.teamId}-${prevPrice.region}-${prevPrice.product}`;
        previousPriceMap.set(key, prevPrice.price);
      }
    }
    
    // Get previous round's sales results to calculate revenue at product-region level
    const previousSalesResults = await storage.getSalesResultsByGameAndRound(gameId, currentRound - 1);
    
    // Aggregate revenue by team-region-product
    for (const sale of previousSalesResults) {
      const regionId = depotToRegion.get(sale.depotId);
      if (regionId) {
        const key = `${sale.teamId}-${regionId}-${sale.productId}`;
        const currentRevenue = previousRevenueMap.get(key) || 0;
        previousRevenueMap.set(key, currentRevenue + sale.revenue);
      }
    }
  }

  // Step 5: Allocate demand competitively among teams (Phase 3)
  const teamAllocations = allocateCompetitiveDemand(
    teamDecisions,
    marketDemands,
    salesHistory,
    currentRound,
    previousPriceMap.size > 0 ? previousPriceMap : undefined,
    previousRevenueMap.size > 0 ? previousRevenueMap : undefined
  );

  // Step 6: Process results for each team using their allocated demand
  for (const decision of teamDecisions) {
    await processTeamRoundWithAllocation(
      gameId,
      decision.team,
      currentRound,
      decision.forecasts,
      decision.pricing,
      decision.distribution,
      teamAllocations.filter(a => a.teamId === decision.teamId),
      salesHistory,
      teams.length,
      locations,
      regions,
      products
    );
  }

  // Broadcast round completed
  broadcastToGame(gameId, {
    type: 'round_completed',
    gameId,
    round: currentRound,
  });

  sendNotification(
    gameId,
    'results_ready',
    `Round ${currentRound} Results Available`,
    `The results for round ${currentRound} are now ready to view.`,
    `/game/${gameId}/results/${currentRound}`
  );

  // Check if game is complete
  if (currentRound >= game.totalRounds) {
    const updatedGame = await storage.updateGame(gameId, { status: 'completed' });
    if (updatedGame) {
      broadcastToGame(gameId, {
        type: 'game_updated',
        gameId,
        game: updatedGame,
      });
      
      sendNotification(
        gameId,
        'round_ended',
        'Game Completed',
        `The game has ended after ${game.totalRounds} rounds. Check the final results!`,
        `/game/${gameId}/results/${currentRound}`
      );
    }
  } else {
    // Advance to next round
    const nextRound = currentRound + 1;
    const updatedGame = await storage.updateGame(gameId, { currentRound: nextRound });
    if (updatedGame) {
      broadcastToGame(gameId, {
        type: 'game_updated',
        gameId,
        game: updatedGame,
      });
      
      sendNotification(
        gameId,
        'round_started',
        `Round ${nextRound} Has Started`,
        `Make your strategic decisions for round ${nextRound}.`,
        `/game/${gameId}`
      );
    }
  }
}

/**
 * Process a team's round using competitively allocated demand
 */
async function processTeamRoundWithAllocation(
  gameId: string,
  team: Team,
  round: number,
  forecasts: Forecast[],
  pricing: Pricing[],
  distribution: Distribution[],
  allocations: Array<{ region: string; product: string; allocatedDemand: number; forecast: number; price: number; promotionBudget: number }>,
  salesHistory: any[],
  teamCount: number,
  locations: any[],
  regions: any[],
  products: any[]
): Promise<void> {
  // Build depot-product mapping (needed for simulation compatibility)
  const regionMarketTypeMap = new Map<string, 'developed' | 'emerging'>();
  for (const region of regions) {
    regionMarketTypeMap.set(region.id, region.marketType as 'developed' | 'emerging');
  }
  
  const depotProductMap = new Map<string, { depotId: string; productId: string; marketType: 'developed' | 'emerging' }>();
  for (const location of locations) {
    if (location.type === 'depot') {
      const marketType = regionMarketTypeMap.get(location.regionId) || 'emerging';
      for (const product of products) {
        const key = `${location.name}|${product.name}`;
        depotProductMap.set(key, {
          depotId: location.id,
          productId: product.id,
          marketType,
        });
      }
    }
  }

  // Use the simulation engine but with allocated demand instead of calculated demand
  const simulation = simulateRound(
    team,
    round,
    forecasts,
    pricing,
    distribution,
    salesHistory,
    teamCount,
    depotProductMap,
    regions,
    products
  );

  // Override demand results with allocated demand
  simulation.demandResults = allocations.map(alloc => ({
    region: alloc.region,
    product: alloc.product,
    actualDemand: alloc.allocatedDemand,
    forecast: alloc.forecast,
    forecastAccuracy: calculateForecastAccuracy(alloc.allocatedDemand, alloc.forecast)
  }));

  // Recalculate total demand from allocations
  simulation.totalDemand = allocations.reduce((sum, a) => sum + a.allocatedDemand, 0);
  
  // Recalculate unmet demand
  const { totalCapacity } = calculateTransportation(distribution);
  const fulfilled = Math.min(simulation.totalDemand, totalCapacity);
  simulation.unmetDemand = Math.max(0, simulation.totalDemand - totalCapacity);
  simulation.serviceLevel = simulation.totalDemand > 0 ? (fulfilled / simulation.totalDemand) * 100 : 100;

  // Recalculate revenue with allocated demand
  let revenue = 0;
  for (const alloc of allocations) {
    const fulfillmentRatio = simulation.totalDemand > 0 ? fulfilled / simulation.totalDemand : 0;
    const fulfilledForThisRegionProduct = alloc.allocatedDemand * fulfillmentRatio;
    revenue += fulfilledForThisRegionProduct * alloc.price;
  }
  simulation.revenue = revenue;

  // Recalculate gross margin
  const cogs = simulation.productionCost;
  simulation.grossMargin = revenue > 0 ? ((revenue - cogs) / revenue) * 100 : 0;

  // Create and save round result
  const result = createRoundResult(gameId, team, round, simulation);
  await storage.createRoundResult(result);
  
  // Update team KPIs
  await storage.updateTeam(team.id, {
    score: (team.score || 0) + result.score,
    revenue: (team.revenue || 0) + result.revenue,
    serviceLevel: result.serviceLevel,
    inventoryCost: result.inventoryCost,
    grossMargin: result.grossMargin,
  });
}

// Helper functions
function calculateForecastAccuracy(actual: number, forecast: number): number {
  if (actual === 0 && forecast === 0) return 100;
  if (actual === 0 || forecast === 0) return 0;
  const error = Math.abs(actual - forecast) / actual;
  return Math.max(0, (1 - error) * 100);
}

function calculateTransportation(distribution: Distribution[]): { totalCapacity: number } {
  const TRUCK_30_CAPACITY = 30;
  const TRUCK_60_CAPACITY = 60;
  
  let totalCapacity = 0;
  for (const dist of distribution) {
    const capacity30 = (dist.truck30Count || 0) * TRUCK_30_CAPACITY;
    const capacity60 = (dist.truck60Count || 0) * TRUCK_60_CAPACITY;
    totalCapacity += capacity30 + capacity60;
  }
  return { totalCapacity };
}

// Old function kept for backward compatibility (not used)
async function processTeamRound_OLD(gameId: string, team: Team, round: number): Promise<void> {
  // Get team's decisions for this round
  const forecasts = await storage.getForecastsByTeamAndRound(team.id, round);
  const pricing = await storage.getPricingByTeamAndRound(team.id, round);
  const distribution = await storage.getDistributionByTeamAndRound(team.id, round);

  // Load simulation data (sales history, team count, depot-product mapping, regions, products)
  const salesHistory = await storage.getSalesHistoryByGame(gameId);
  const teams = await storage.getTeamsByGame(gameId);
  const teamCount = teams.length;
  
  // Build depot-product ID mapping from locations and products
  const locations = await storage.getLocationsByGame(gameId);
  const products = await storage.getProductsByGame(gameId);
  const regions = await storage.getRegionsByGame(gameId);
  
  // Build region ID to marketType mapping
  const regionMarketTypeMap = new Map<string, 'developed' | 'emerging'>();
  for (const region of regions) {
    regionMarketTypeMap.set(region.id, region.marketType as 'developed' | 'emerging');
  }
  
  const depotProductMap = new Map<string, { depotId: string; productId: string; marketType: 'developed' | 'emerging' }>();
  
  for (const location of locations) {
    if (location.type === 'depot') {
      const marketType = regionMarketTypeMap.get(location.regionId) || 'emerging';
      for (const product of products) {
        const key = `${location.name}|${product.name}`;
        depotProductMap.set(key, {
          depotId: location.id,
          productId: product.id,
          marketType,
        });
      }
    }
  }

  // If team is AI and has no decisions, generate them using ML AI engine
  if (team.isAI && (forecasts.length === 0 || pricing.length === 0 || distribution.length === 0)) {
    await generateMLAIDecisions(gameId, team.id, round);
    // Re-fetch decisions after generating
    const newForecasts = await storage.getForecastsByTeamAndRound(team.id, round);
    const newPricing = await storage.getPricingByTeamAndRound(team.id, round);
    const newDistribution = await storage.getDistributionByTeamAndRound(team.id, round);
    
    // Run simulation with AI decisions
    const simulation = simulateRound(team, round, newForecasts, newPricing, newDistribution, salesHistory, teamCount, depotProductMap, regions, products);
    const result = createRoundResult(gameId, team, round, simulation);
    await storage.createRoundResult(result);
    
    // Update team KPIs
    await storage.updateTeam(team.id, {
      score: (team.score || 0) + result.score,
      revenue: (team.revenue || 0) + result.revenue,
      serviceLevel: result.serviceLevel,
      inventoryCost: result.inventoryCost,
      grossMargin: result.grossMargin,
    });
  } else if (forecasts.length > 0 && pricing.length > 0 && distribution.length > 0) {
    // Run simulation with team's decisions
    const simulation = simulateRound(team, round, forecasts, pricing, distribution, salesHistory, teamCount, depotProductMap, regions, products);
    const result = createRoundResult(gameId, team, round, simulation);
    await storage.createRoundResult(result);
    
    // Update team KPIs
    await storage.updateTeam(team.id, {
      score: (team.score || 0) + result.score,
      revenue: (team.revenue || 0) + result.revenue,
      serviceLevel: result.serviceLevel,
      inventoryCost: result.inventoryCost,
      grossMargin: result.grossMargin,
    });
  }
  // If team has no decisions and is not AI, skip (they get no points)
}
