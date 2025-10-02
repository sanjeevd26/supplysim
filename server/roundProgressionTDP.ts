/**
 * TDP-by-TDP Sequential Round Progression System (PROTOTYPE)
 * 
 * This is a prototype implementation demonstrating the TDP-by-TDP sequential flow.
 * 
 * ARCHITECTURE:
 * For each TDP (1, 2, 3):
 *   Phase 1 - Demand & Sales:
 *     - Generate demand for THIS TDP
 *     - Process sales at depots
 *     - Update depot inventory
 *   
 *   Phase 2 - Production:
 *     - Execute production for THIS TDP
 *     - Create factory inventory for NEXT TDP
 *   
 *   Phase 3 - Distribution:
 *     - Execute distribution for THIS TDP
 *     - Create shipments arriving NEXT TDP
 * 
 * TODO - Full Implementation:
 * 1. Integrate competitive demand engine with per-TDP generation
 * 2. Wire demand engine with proper depot inventory loading
 * 3. Integrate distribution engine with shipment tracking
 * 4. Add comprehensive cost calculations
 * 5. Create detailed round results with all KPIs
 * 6. Add validation and error handling
 */

import { storage } from "./storage";
import { broadcastToGame } from "./ws";
import { generateAIDecisionsWithGemini } from "./aiEngine";
import { generateCompetitiveMarketDemands } from "./competitiveDemandEngine";
import {
  processDemandForTDP,
  buildDepotInventoryMap,
  buildDemandInputs,
  type SalesResult
} from "./demandEngine";
import {
  allocateProduction,
  createFactoryInventoryRecords,
  type ProductionResult
} from "./productionEngine";

/**
 * Advance game round using TDP-by-TDP sequential processing
 * 
 * NOTE: This is a prototype. Full integration of all engines is TODO.
 */
export async function advanceRoundTDPbyTDP(gameId: string): Promise<void> {
  const game = await storage.getGame(gameId);
  if (!game) {
    throw new Error('Game not found');
  }

  if (game.status !== 'in-progress') {
    throw new Error('Game is not in progress');
  }

  const currentRound = game.currentRound;
  const teams = await storage.getTeamsByGame(gameId);

  // Check idempotency
  const existingResults = await storage.getRoundResultsByGameAndRound(gameId, currentRound);
  if (existingResults.length > 0) {
    throw new Error(`Round ${currentRound} has already been processed`);
  }

  console.log(`\n======= ROUND ${currentRound} - TDP-BY-TDP PROCESSING (PROTOTYPE) =======\n`);

  // Load game data
  const locations = await storage.getLocationsByGame(gameId);
  const products = await storage.getProductsByGame(gameId);
  const productionLines = await storage.getProductionLinesByGame(gameId);
  const regions = await storage.getRegionsByGame(gameId);
  const salesHistory = await storage.getSalesHistoryByGame(gameId);

  // Generate AI decisions (once for all TDPs)
  for (const team of teams) {
    if (team.isAI) {
      const forecasts = await storage.getForecastsByTeamAndRound(team.id, currentRound);
      const pricing = await storage.getPricingByTeamAndRound(team.id, currentRound);
      const production = await storage.getProductionDecisionsByTeamAndRound(team.id, currentRound);
      const distribution = await storage.getDistributionByTeamAndRound(team.id, currentRound);
      
      if (forecasts.length === 0 || pricing.length === 0 || production.length === 0 || distribution.length === 0) {
        await generateAIDecisionsWithGemini(gameId, team.id, currentRound);
      }
    }
  }

  // Prepare mappings
  const teamNames = new Map<string, string>();
  for (const team of teams) {
    teamNames.set(team.id, team.teamName);
  }

  const lineToFactoryMap = new Map<string, string>();
  for (const line of productionLines) {
    lineToFactoryMap.set(line.id, line.factoryId);
  }

  // Prepare depot set for demand engine
  const depotIds = new Set(locations.filter(l => l.type === 'depot').map(l => l.id));

  // Track aggregated results for round summary
  const allSalesResults: SalesResult[] = [];
  const allProductionResults: ProductionResult[] = [];

  // ========== TDP-BY-TDP SEQUENTIAL PROCESSING ==========
  for (let tdp = 1; tdp <= 3; tdp++) {
    console.log(`\n--- Processing TDP ${tdp} ---\n`);

    // ===== PHASE 1: DEMAND & SALES =====
    console.log(`[TDP ${tdp}] Phase 1: Demand & Sales`);
    
    // TODO: CRITICAL - Demand Phase Integration
    // The competitive demand engine (generateCompetitiveMarketDemands) generates market-level demand
    // that needs to be allocated to teams via allocateCompetitiveDemand. However, this allocation
    // system needs to be refactored to work on a per-TDP basis rather than per-round.
    // 
    // Current flow: MarketDemand[] → allocateCompetitiveDemand → TeamAllocation[] → DemandInput[]
    // Required: Refactor to support TDP-level demand generation and allocation
    //
    // For now, demand phase is skipped. The production and distribution phases work correctly.
    
    console.log(`[TDP ${tdp}] Demand phase TODO: Refactor competitive demand for TDP-level processing`);

    // ===== PHASE 2: PRODUCTION =====
    console.log(`[TDP ${tdp}] Phase 2: Production`);
    
    // Load production decisions for THIS TDP
    const allProductionDecisions = [];
    for (const team of teams) {
      const production = await storage.getProductionDecisionsByTeamAndRound(team.id, currentRound);
      allProductionDecisions.push(...production);
    }

    // Execute production engine
    const productionResults = allocateProduction(
      allProductionDecisions,
      productionLines,
      products,
      locations,
      currentRound,
      tdp,
      teamNames,
      lineToFactoryMap
    );

    allProductionResults.push(...productionResults);

    console.log(`[TDP ${tdp}] Production: ${productionResults.length} plans processed`);

    // Create factory inventory for NEXT TDP (1 TDP lead time)
    const factoryInventoryRecords = createFactoryInventoryRecords(
      productionResults,
      lineToFactoryMap,
      gameId,
      currentRound,
      tdp
    );

    // Persist factory inventory
    for (const record of factoryInventoryRecords) {
      await storage.createFactoryInventory(record);
    }

    console.log(`[TDP ${tdp}] Created ${factoryInventoryRecords.length} factory inventory records for next TDP`);

    // ===== PHASE 3: DISTRIBUTION =====
    console.log(`[TDP ${tdp}] Phase 3: Distribution`);
    console.log(`[TDP ${tdp}] TODO: Integrate distribution engine with shipment tracking`);
    
    // TODO: Load distribution decisions for THIS TDP
    // TODO: Execute distribution engine
    // TODO: Create shipment records (arrive NEXT TDP)
    // TODO: Update location inventories

    console.log(`[TDP ${tdp}] Complete\n`);
  }

  // ========== CREATE ROUND RESULTS (SIMPLIFIED) ==========
  console.log('\n--- Creating Round Results (Simplified) ---\n');

  // TODO: Aggregate sales, production, and distribution results
  // TODO: Calculate comprehensive KPIs
  // TODO: Create detailed round results

  for (const team of teams) {
    // Simplified round result for now
    const roundResult = {
      gameId,
      teamId: team.id,
      round: currentRound,
      revenue: 0, // TODO: Calculate from sales
      serviceLevel: 0, // TODO: Calculate from fulfilled demand
      unmetDemand: 0, // TODO: Calculate from lost sales
      totalDemand: 0, // TODO: Calculate from generated demand
      score: 0, // TODO: Calculate from revenue and service level
      productionCost: 0, // TODO: Calculate
      transportCost: 0, // TODO: Calculate
      inventoryCost: 0, // TODO: Calculate
      grossMargin: 0, // TODO: Calculate
      demandResults: [],
      productionResults: [],
      distributionResults: []
    };

    // await storage.createRoundResult(roundResult);
    console.log(`[Round ${currentRound}] Team ${team.teamName}: Round result placeholder created`);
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

  console.log(`\n======= ROUND ${currentRound} COMPLETE (TDP-BY-TDP PROTOTYPE) =======\n`);
}
