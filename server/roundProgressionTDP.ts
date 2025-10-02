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
  executeDistribution,
  createInTransitInventory,
  type DistributionResult
} from "./distributionEngine";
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
  const routes = await storage.getRoutesByGame(gameId);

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
  const allProductionResults: ProductionResult[] = [];
  const allDistributionResults: DistributionResult[] = [];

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
    // For now, demand phase is skipped to allow production and distribution to be validated.
    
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
    
    // Load distribution decisions for all teams
    const allDistributionDecisions = [];
    for (const team of teams) {
      const distribution = await storage.getDistributionByTeamAndRound(team.id, currentRound);
      allDistributionDecisions.push(...distribution);
    }

    // Load ALL location inventory for THIS TDP (factories, hubs, depots - all can be sources)
    const allLocationInventory = await storage.getLocationInventoryByGameRoundTDP(gameId, currentRound, tdp);
    
    // Execute distribution engine
    const distributionResults = executeDistribution(
      allDistributionDecisions,
      allLocationInventory,
      routes,
      products,
      currentRound,
      tdp,
      teamNames
    );

    allDistributionResults.push(...distributionResults);

    console.log(`[TDP ${tdp}] Distribution: ${distributionResults.length} shipments processed`);

    // Create in-transit inventory for NEXT TDP (1 TDP lead time)
    const inTransitInventory = createInTransitInventory(
      distributionResults,
      gameId,
      currentRound,
      tdp
    );

    // Persist in-transit inventory
    for (const record of inTransitInventory) {
      await storage.createLocationInventory(record);
    }

    console.log(`[TDP ${tdp}] Created ${inTransitInventory.length} in-transit inventory records for next TDP`);

    // Build cumulative deduction map by team/location/product (use | delimiter to avoid UUID hyphen collision)
    const deductionMap = new Map<string, number>(); // key: "teamId|locationId|productId", value: total deduction
    
    for (const result of distributionResults) {
      if (result.quantityShipped > 0) {
        const key = `${result.teamId}|${result.fromLocationId}|${result.productId}`;
        const currentDeduction = deductionMap.get(key) || 0;
        deductionMap.set(key, currentDeduction + result.quantityShipped);
      }
    }

    // Apply cumulative deductions to source inventory (FIFO across multiple records)
    let updatedRecordCount = 0;
    for (const [key, totalDeduction] of deductionMap.entries()) {
      const [teamId, locationId, productId] = key.split('|');
      
      // Get ALL inventory records for this team/location/product (may be multiple)
      const matchingRecords = allLocationInventory.filter(
        r => r.teamId === teamId && 
             r.locationId === locationId && 
             r.productId === productId
      );
      
      // Deduct from records in FIFO order until totalDeduction is satisfied
      let remainingDeduction = totalDeduction;
      for (const record of matchingRecords) {
        if (remainingDeduction <= 0) break;
        
        const deductFromThisRecord = Math.min(remainingDeduction, record.quantity);
        const newQuantity = record.quantity - deductFromThisRecord;
        
        await storage.updateLocationInventory(record.id, { quantity: newQuantity });
        remainingDeduction -= deductFromThisRecord;
        updatedRecordCount++;
      }
    }

    console.log(`[TDP ${tdp}] Updated ${updatedRecordCount} source inventory records`);

    console.log(`[TDP ${tdp}] Complete\n`);
  }

  // ========== CREATE ROUND RESULTS (AGGREGATED FROM TDPs) ==========
  console.log('\n--- Creating Round Results (Aggregated from TDPs) ---\n');

  for (const team of teams) {
    // Filter results for this team
    const teamProductionResults = allProductionResults.filter(r => r.teamId === team.id);
    const teamDistributionResults = allDistributionResults.filter(r => r.teamId === team.id);
    
    // Aggregate production costs
    const productionCost = teamProductionResults.reduce((sum, r) => {
      // Production cost includes base production cost plus efficiency losses
      return sum + r.baseProductionCost + r.efficiencyLossCost + r.changeoverCost;
    }, 0);
    
    // Aggregate transport costs
    const transportCost = teamDistributionResults.reduce((sum, r) => {
      return sum + r.totalTruckingCost;
    }, 0);
    
    // TODO: Sales revenue requires demand phase integration
    // TODO: Service level requires demand phase integration
    // TODO: Inventory costs require end-of-round inventory calculation
    
    const roundResult = {
      gameId,
      teamId: team.id,
      round: currentRound,
      revenue: 0, // TODO: From demand engine once integrated
      serviceLevel: 0, // TODO: From demand engine once integrated
      unmetDemand: 0, // TODO: From demand engine once integrated
      totalDemand: 0, // TODO: From demand engine once integrated
      score: 0, // TODO: Calculate from revenue and costs
      productionCost,
      transportCost,
      inventoryCost: 0, // TODO: Calculate from end-of-round inventory
      grossMargin: 0 - productionCost - transportCost, // Negative until revenue integrated
      demandResults: [], // TODO: From demand engine once integrated
      productionResults: teamProductionResults,
      distributionResults: teamDistributionResults
    };

    await storage.createRoundResult(roundResult);
    console.log(`[Round ${currentRound}] Team ${team.teamName}: Production cost $${productionCost.toFixed(2)}, Transport cost $${transportCost.toFixed(2)}`);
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
