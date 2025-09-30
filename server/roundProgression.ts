import { storage } from "./storage";
import { simulateRound, createRoundResult } from "./simulation";
import { broadcastToGame } from "./ws";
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
    broadcastToGame(gameId, {
      type: 'game_updated',
      gameId,
      game: updatedGame,
    });
  } else {
    // Advance to next round
    const nextRound = currentRound + 1;
    const updatedGame = await storage.updateGame(gameId, { currentRound: nextRound });
    broadcastToGame(gameId, {
      type: 'game_updated',
      gameId,
      game: updatedGame,
    });
  }
}

async function processTeamRound(gameId: string, team: Team, round: number): Promise<void> {
  // Get team's decisions for this round
  const forecasts = await storage.getForecastsByTeamAndRound(team.id, round);
  const pricing = await storage.getPricingByTeamAndRound(team.id, round);
  const distribution = await storage.getDistributionByTeamAndRound(team.id, round);

  // If team is AI and has no decisions, generate them
  if (team.isAI && (forecasts.length === 0 || pricing.length === 0 || distribution.length === 0)) {
    await generateAIDecisions(gameId, team.id, round);
    // Re-fetch decisions after generating
    const newForecasts = await storage.getForecastsByTeamAndRound(team.id, round);
    const newPricing = await storage.getPricingByTeamAndRound(team.id, round);
    const newDistribution = await storage.getDistributionByTeamAndRound(team.id, round);
    
    // Run simulation with AI decisions
    const simulation = simulateRound(team, round, newForecasts, newPricing, newDistribution);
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
    const simulation = simulateRound(team, round, forecasts, pricing, distribution);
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

async function generateAIDecisions(gameId: string, teamId: string, round: number): Promise<void> {
  // Define game constants
  const regions = ['North', 'South', 'East', 'West'];
  const depots = ['Depot A', 'Depot B'];
  const products = ['Product X', 'Product Y'];
  const routes = [
    { from: 'Factory', to: 'Depot A' },
    { from: 'Factory', to: 'Depot B' },
    { from: 'Depot A', to: 'North' },
    { from: 'Depot A', to: 'South' },
    { from: 'Depot B', to: 'East' },
    { from: 'Depot B', to: 'West' },
  ];

  // AI strategy: Moderate approach with slight randomness
  const baselineDemand = 1000;
  const seasonalFactor = 1 + Math.sin(round * Math.PI / 6) * 0.2; // Seasonal variation
  const randomFactor = 0.9 + Math.random() * 0.2; // ±10% random

  // Generate forecasts
  for (const region of regions) {
    for (const depot of depots) {
      for (const product of products) {
        const avgDemand = Math.round(baselineDemand * seasonalFactor * randomFactor);
        await storage.upsertForecast({
          gameId,
          teamId,
          round,
          region,
          depot,
          product,
          tdp1: avgDemand,
          tdp2: avgDemand,
          tdp3: avgDemand,
        });
      }
    }
  }

  // Generate pricing (competitive pricing with small promotion)
  const basePrice = 100;
  for (const region of regions) {
    for (const product of products) {
      const priceVariation = 0.95 + Math.random() * 0.1; // 95-105% of base
      await storage.upsertPricing({
        gameId,
        teamId,
        round,
        region,
        product,
        price: basePrice * priceVariation,
        promotionBudget: 5000 + Math.random() * 5000, // $5k-$10k promotion
      });
    }
  }

  // Generate distribution (balanced capacity)
  const totalDemandEstimate = baselineDemand * regions.length * products.length * seasonalFactor;
  const capacityPerRoute = Math.ceil(totalDemandEstimate / routes.length);
  
  for (const route of routes) {
    const truck30 = Math.floor(capacityPerRoute / 30); // 30-unit trucks
    const truck60 = Math.ceil((capacityPerRoute - truck30 * 30) / 60); // 60-unit trucks
    
    await storage.upsertDistribution({
      gameId,
      teamId,
      round,
      fromLocation: route.from,
      toLocation: route.to,
      truck30Count: truck30,
      truck60Count: Math.max(0, truck60),
    });
  }
}
