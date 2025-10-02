import { storage } from "./storage";
import { simulateRound, createRoundResult } from "./simulation";
import { broadcastToGame } from "./ws";
import { generateAIDecisionsWithGemini } from "./aiEngine";
import type { Team } from "@shared/schema";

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

  // Process each team's round
  for (const team of teams) {
    await processTeamRound(gameId, team, currentRound);
  }

  // Broadcast round completed
  broadcastToGame(gameId, {
    type: 'round_completed',
    gameId,
    round: currentRound,
  });

  // Check if game is complete
  if (currentRound >= game.totalRounds) {
    const updatedGame = await storage.updateGame(gameId, { status: 'completed' });
    if (updatedGame) {
      broadcastToGame(gameId, {
        type: 'game_updated',
        gameId,
        game: updatedGame,
      });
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
    }
  }
}

async function processTeamRound(gameId: string, team: Team, round: number): Promise<void> {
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

  // If team is AI and has no decisions, generate them using Gemini-enhanced AI engine
  if (team.isAI && (forecasts.length === 0 || pricing.length === 0 || distribution.length === 0)) {
    await generateAIDecisionsWithGemini(gameId, team.id, round);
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
