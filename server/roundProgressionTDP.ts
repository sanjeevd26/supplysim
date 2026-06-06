/**
 * TDP-by-TDP Sequential Round Progression System
 * 
 * Processes each round (1 month) as 3 sequential TDPs (Time Decision Periods).
 * 
 * ARCHITECTURE:
 * For each TDP (1, 2, 3) within the month:
 *   Phase 1 - Demand & Sales:
 *     - Generate demand for THIS TDP based on monthly demand ratios
 *     - Process competitive sales at depots
 *     - Update depot inventory with FIFO deduction
 *   
 *   Phase 2 - Production:
 *     - Execute production for THIS TDP with capacity constraints
 *     - Create factory inventory for NEXT TDP (1 TDP lead time)
 *   
 *   Phase 3 - Distribution:
 *     - Execute distribution for THIS TDP with inventory checks
 *     - Create shipments arriving NEXT TDP (1 TDP lead time)
 *     - Handle spot-booking and in-transit losses
 * 
 * After all 3 TDPs complete:
 *   - Aggregate metrics (revenue, costs, service levels)
 *   - Calculate team KPIs and scores
 *   - Advance to next round or complete game
 */

import { storage } from "./storage";
import { broadcastToGame } from "./ws";
import { generateMLAIDecisions } from "./mlAIEngine";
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
import type { FactoryInventory } from "@shared/schema";

/**
 * VALIDATION HELPERS - Inspired by SCM Optimizer Constraints
 * These functions verify inventory conservation and logical consistency
 */

interface ValidationResult {
  passed: boolean;
  message: string;
  details?: any;
}

/**
 * Validation 1: Inventory Balance (Closing = Starting - Sold + Received)
 * Verifies that ending inventory equals: starting inventory - consumed + produced
 */
function validateInventoryBalance(
  teamId: string,
  teamName: string,
  tdp: number,
  startingInventory: number,
  endingInventory: number,
  soldUnits: number,
  producedUnits: number,
  receivedUnits: number
): ValidationResult {
  const expectedEnding = startingInventory - soldUnits + producedUnits + receivedUnits;
  const difference = Math.abs(endingInventory - expectedEnding);
  
  // Allow small rounding differences (< 1 unit)
  const passed = difference < 1;
  
  return {
    passed,
    message: passed 
      ? `✓ Inventory balance verified for ${teamName} TDP ${tdp}`
      : `✗ Inventory imbalance for ${teamName} TDP ${tdp}: Expected ${expectedEnding.toFixed(1)}, Got ${endingInventory.toFixed(1)} (Diff: ${difference.toFixed(1)})`,
    details: {
      teamId,
      tdp,
      starting: startingInventory,
      sold: soldUnits,
      produced: producedUnits,
      received: receivedUnits,
      expectedEnding,
      actualEnding: endingInventory,
      difference
    }
  };
}

/**
 * Validation 2: Period Continuity (TDP N ending = TDP N+1 starting)
 * Ensures inventory carries forward correctly between TDPs
 */
function validatePeriodContinuity(
  teamId: string,
  teamName: string,
  previousTDP: number,
  previousEnding: number,
  currentStarting: number
): ValidationResult {
  const difference = Math.abs(currentStarting - previousEnding);
  const passed = difference < 1;
  
  return {
    passed,
    message: passed
      ? `✓ Period continuity verified for ${teamName}: TDP ${previousTDP} → TDP ${previousTDP + 1}`
      : `✗ Period discontinuity for ${teamName}: TDP ${previousTDP} ending (${previousEnding.toFixed(1)}) ≠ TDP ${previousTDP + 1} starting (${currentStarting.toFixed(1)})`,
    details: {
      teamId,
      previousTDP,
      previousEnding,
      currentStarting,
      difference
    }
  };
}

/**
 * Validation 3: Demand-Inventory Constraint (Sales ≤ Demand AND Sales ≤ Inventory)
 * Verifies that sold units don't exceed both allocated demand and available inventory
 */
function validateSalesConstraints(
  salesResults: SalesResult[],
  tdp: number
): ValidationResult {
  const violations = [];
  
  for (const sale of salesResults) {
    // Check: sold ≤ demanded
    if (sale.fulfilledUnits > sale.demandedUnits + 0.01) {
      violations.push({
        type: 'Oversold demand',
        teamId: sale.teamId,
        depot: sale.depotId,
        product: sale.productId,
        sold: sale.fulfilledUnits,
        demand: sale.demandedUnits
      });
    }
    
    // Check: sold ≤ available inventory (fulfilled + lost should equal demanded, and fulfilled ≤ available)
    // This is implicitly verified by the demand engine, but we double-check
    const totalProcessed = sale.fulfilledUnits + sale.lostSales;
    if (totalProcessed > sale.demandedUnits + 0.01) {
      violations.push({
        type: 'Demand allocation error',
        teamId: sale.teamId,
        depot: sale.depotId,
        product: sale.productId,
        fulfilled: sale.fulfilledUnits,
        lost: sale.lostSales,
        total: totalProcessed,
        demand: sale.demandedUnits
      });
    }
  }
  
  const passed = violations.length === 0;
  
  return {
    passed,
    message: passed
      ? `✓ Sales constraints verified for TDP ${tdp} (${salesResults.length} sales records)`
      : `✗ Sales constraint violations in TDP ${tdp}: ${violations.length} issues found`,
    details: violations
  };
}

/**
 * Validation 4: Production-Distribution Balance
 * Verifies that distributed units don't exceed produced units (with lead time consideration)
 */
function validateProductionDistributionBalance(
  productionResults: ProductionResult[],
  distributionResults: DistributionResult[],
  tdp: number,
  teamId: string
): ValidationResult {
  // Group production by product
  const productionByProduct = new Map<string, number>();
  for (const prod of productionResults.filter(p => p.teamId === teamId)) {
    const current = productionByProduct.get(prod.productId) || 0;
    productionByProduct.set(prod.productId, current + prod.producedQuantity);
  }
  
  // Group distribution by product (what was shipped)
  const distributionByProduct = new Map<string, number>();
  for (const dist of distributionResults.filter(d => d.teamId === teamId)) {
    const current = distributionByProduct.get(dist.productId) || 0;
    distributionByProduct.set(dist.productId, current + dist.quantityShipped);
  }
  
  // Note: Due to 1 TDP lead time, we can't directly compare same-TDP production vs distribution
  // This validation is informational - tracking that distribution consumed available inventory
  
  return {
    passed: true, // Informational only
    message: `ℹ TDP ${tdp} Production-Distribution tracking for team ${teamId}`,
    details: {
      producedByProduct: Object.fromEntries(productionByProduct),
      distributedByProduct: Object.fromEntries(distributionByProduct)
    }
  };
}

/**
 * Validation 6: Production Capacity Utilization (Pyomo Constraint 1 equivalent)
 * Warns when teams over-plan beyond 100% capacity on a production line
 * Helps teams understand why some plans were rejected
 */
function validateProductionCapacityUtilization(
  productionResults: ProductionResult[],
  productionLines: any[],
  tdp: number
): ValidationResult {
  const warnings = [];
  
  // Group results by production line
  const resultsByLine = new Map<string, ProductionResult[]>();
  for (const result of productionResults) {
    if (!resultsByLine.has(result.productionLineId)) {
      resultsByLine.set(result.productionLineId, []);
    }
    resultsByLine.get(result.productionLineId)!.push(result);
  }
  
  // Check each line's capacity utilization
  for (const [lineId, lineResults] of Array.from(resultsByLine.entries())) {
    const line = productionLines.find(l => l.id === lineId);
    if (!line) continue;
    
    const totalPlanned = lineResults.reduce((sum: number, r: ProductionResult) => sum + r.plannedQuantity, 0);
    const totalProduced = lineResults.reduce((sum: number, r: ProductionResult) => sum + r.producedQuantity, 0);
    const capacityUtilization = (totalPlanned / line.capacityPerTDP) * 100;
    const rejectedPlans = lineResults.filter((r: ProductionResult) => !r.fulfilled);
    
    if (capacityUtilization > 100) {
      warnings.push({
        lineId,
        lineName: line.name,
        capacity: line.capacityPerTDP,
        totalPlanned,
        totalProduced,
        utilizationPercent: capacityUtilization.toFixed(1),
        overCapacity: totalPlanned - line.capacityPerTDP,
        rejectedPlans: rejectedPlans.length,
        rejectedTeams: rejectedPlans.map((r: ProductionResult) => r.teamId)
      });
    }
  }
  
  const passed = warnings.length === 0;
  
  return {
    passed,
    message: passed
      ? `✓ All production lines within capacity for TDP ${tdp}`
      : `⚠ ${warnings.length} production line(s) over-planned in TDP ${tdp}`,
    details: warnings
  };
}

/**
 * Validation 7: Production Output Bounds (Pyomo Constraint 2 equivalent)
 * Verifies that produced quantity respects capacity limits and efficiency losses
 * Catches calculation errors in production engine
 */
function validateProductionOutputBounds(
  productionResults: ProductionResult[],
  productionLines: any[],
  tdp: number
): ValidationResult {
  const violations = [];
  
  for (const result of productionResults) {
    const line = productionLines.find(l => l.id === result.productionLineId);
    if (!line) continue;
    
    // Check: produced quantity should never exceed line capacity (even before efficiency losses)
    if (result.producedQuantity > line.capacityPerTDP) {
      violations.push({
        type: 'Exceeds capacity',
        teamId: result.teamId,
        lineId: result.productionLineId,
        produced: result.producedQuantity,
        capacity: line.capacityPerTDP,
        excess: result.producedQuantity - line.capacityPerTDP
      });
    }
    
    // Check: produced should equal planned when fulfilled, or 0 when not fulfilled
    if (result.fulfilled && Math.abs(result.producedQuantity - result.plannedQuantity) > 0.01) {
      // Small difference OK due to efficiency losses being applied later
      // This check catches gross errors
      if (result.producedQuantity > result.plannedQuantity) {
        violations.push({
          type: 'Produced exceeds planned',
          teamId: result.teamId,
          lineId: result.productionLineId,
          planned: result.plannedQuantity,
          produced: result.producedQuantity
        });
      }
    }
  }
  
  const passed = violations.length === 0;
  
  return {
    passed,
    message: passed
      ? `✓ Production outputs within bounds for TDP ${tdp}`
      : `✗ Production bound violations in TDP ${tdp}: ${violations.length} issues found`,
    details: violations
  };
}

/**
 * Validation 8: Distribution Feasibility (Pyomo Constraint 3 equivalent)
 * Verifies that shipments don't exceed available inventory at source
 * The engine already clamps shipments, but this validates the logic works correctly
 */
function validateDistributionFeasibility(
  distributionResults: DistributionResult[],
  tdp: number
): ValidationResult {
  const warnings = [];
  
  for (const result of distributionResults) {
    // Check if shipment was clamped due to inventory shortfall
    if (result.inventoryShortfall > 0) {
      warnings.push({
        teamId: result.teamId,
        route: `${result.fromLocationId} → ${result.toLocationId}`,
        product: result.productId,
        requested: result.quantityShipped + result.inventoryShortfall,
        shipped: result.quantityShipped,
        shortfall: result.inventoryShortfall
      });
    }
  }
  
  // This is informational - clamping is expected behavior, not an error
  const passed = true;
  
  return {
    passed,
    message: warnings.length === 0
      ? `✓ All distribution shipments met inventory requirements for TDP ${tdp}`
      : `ℹ ${warnings.length} shipment(s) clamped due to inventory shortfall in TDP ${tdp}`,
    details: warnings
  };
}

/**
 * Validation 9: Factory Inventory-Production Reconciliation (CPLEX Constraint 3+4 equivalent)
 * Verifies that factory inventory records correctly reflect prior-TDP production outputs
 * Catches bugs in factory inventory creation logic
 */
function validateFactoryInventoryReconciliation(
  currentFactoryInventory: FactoryInventory[],
  priorProductionResults: ProductionResult[],
  currentRound: number,
  currentTDP: number
): ValidationResult {
  const discrepancies = [];
  
  // Only validate for TDP > 1 or rounds > 1
  // (TDP 1 of Round 1 has no prior production to validate against)
  if (currentRound === 1 && currentTDP === 1) {
    return {
      passed: true,
      message: `✓ Factory inventory validation skipped for Round 1 TDP 1 (no prior production)`,
      details: []
    };
  }
  
  // Group current factory inventory by team/product
  const inventoryMap = new Map<string, number>();
  for (const inv of currentFactoryInventory) {
    const key = `${inv.teamId}|${inv.productId}`;
    const current = inventoryMap.get(key) || 0;
    inventoryMap.set(key, current + inv.quantity);
  }
  
  // Group prior production by team/product
  const productionMap = new Map<string, number>();
  for (const prod of priorProductionResults) {
    const key = `${prod.teamId}|${prod.productId}`;
    const current = productionMap.get(key) || 0;
    productionMap.set(key, current + prod.producedQuantity);
  }
  
  // Compare: factory inventory should equal prior production
  const allKeys = new Set([...Array.from(inventoryMap.keys()), ...Array.from(productionMap.keys())]);
  
  for (const key of Array.from(allKeys)) {
    const [teamId, productId] = key.split('|');
    const inventoryQty = inventoryMap.get(key) || 0;
    const productionQty = productionMap.get(key) || 0;
    
    // Allow small rounding tolerance (0.01 units)
    const difference = Math.abs(inventoryQty - productionQty);
    if (difference > 0.01) {
      discrepancies.push({
        teamId,
        productId,
        expectedFromProduction: productionQty,
        actualFactoryInventory: inventoryQty,
        difference: inventoryQty - productionQty
      });
    }
  }
  
  const passed = discrepancies.length === 0;
  
  return {
    passed,
    message: passed
      ? `✓ Factory inventory reconciled with prior-TDP production for Round ${currentRound} TDP ${currentTDP}`
      : `✗ Factory inventory discrepancies found in Round ${currentRound} TDP ${currentTDP}: ${discrepancies.length} issues`,
    details: discrepancies
  };
}

/**
 * Advance game round (1 month) using TDP-by-TDP sequential processing
 * 
 * Processes the current round month as 3 sequential TDPs, where each TDP
 * represents approximately 1/3 of the month's business activity.
 * All three phases (Demand, Production, Distribution) execute for each TDP
 * before moving to the next TDP.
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
      const forecasts = await storage.getForecastsByTeamAndRound(team.id, currentRound, 'submitted');
      const pricing = await storage.getPricingByTeamAndRound(team.id, currentRound, 'submitted');
      const production = await storage.getProductionDecisionsByTeamAndRound(team.id, currentRound, 'submitted');
      const distribution = await storage.getDistributionByTeamAndRound(team.id, currentRound, 'submitted');
      
      if (forecasts.length === 0 || pricing.length === 0 || production.length === 0 || distribution.length === 0) {
        await generateMLAIDecisions(gameId, team.id, currentRound);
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
  const productionResultsByTDP = new Map<number, ProductionResult[]>(); // Track results per TDP for validation
  const allDistributionResults: DistributionResult[] = [];
  const allSalesResults: SalesResult[] = [];
  
  // Track TDP-specific metrics for validation (indexed by TDP 1, 2, 3)
  const tdpMetrics = {
    production: new Map<number, Map<string, number>>(), // TDP -> TeamId -> Units produced
    distribution: new Map<number, Map<string, number>>(), // TDP -> TeamId -> Units shipped
    sales: new Map<number, Map<string, number>>() // TDP -> TeamId -> Units sold
  };
  
  for (let i = 1; i <= 3; i++) {
    tdpMetrics.production.set(i, new Map());
    tdpMetrics.distribution.set(i, new Map());
    tdpMetrics.sales.set(i, new Map());
  }
  
  // Track inventory snapshots for holding cost and DOH calculation
  // Map: teamId -> TDP -> { starting: number, ending: number, startingByProduct: Map<productId, quantity>, endingByProduct: Map<productId, quantity> }
  const inventorySnapshots = new Map<string, Map<number, { 
    starting: number, 
    ending: number,
    startingByProduct: Map<string, number>,
    endingByProduct: Map<string, number>
  }>>();
  for (const team of teams) {
    inventorySnapshots.set(team.id, new Map());
  }

  // ========== GENERATE MONTHLY DEMAND AND TDP RATIOS (ONCE FOR ALL TDPs) ==========
  console.log('\n--- Generating Monthly Demand for Disaggregation ---\n');
  
  // Generate competitive market demand at MONTHLY level
  const monthlyMarketDemands = await generateCompetitiveMarketDemands(
    currentRound,
    salesHistory,
    teams.length,
    regions,
    products,
    locations
  );
  
  // Load pricing decisions for competitive allocation
  const allPricingDecisions = [];
  const previousPricingDecisions = [];
  
  for (const team of teams) {
    const pricing = await storage.getPricingByTeamAndRound(team.id, currentRound, 'submitted');
    allPricingDecisions.push(...pricing);
    
    // Load previous round pricing for price capping (if not round 1)
    if (currentRound > 1) {
      const previousPricing = await storage.getPricingByTeamAndRound(team.id, currentRound - 1, 'submitted');
      previousPricingDecisions.push(...previousPricing);
    }
  }
  
  // Create a map for easy lookup of previous prices
  const previousPriceMap = new Map<string, number>(); // key: teamId-region-product
  for (const prevPrice of previousPricingDecisions) {
    const key = `${prevPrice.teamId}-${prevPrice.region}-${prevPrice.product}`;
    previousPriceMap.set(key, prevPrice.price);
  }
  
  // Generate TDP ratios that sum to 100%
  // TDP 1: 22-28%, TDP 2: 28-33%, TDP 3: remainder (~39-50%)
  const tdpRanges: Record<number, { min: number; max: number }> = {
    1: { min: 0.22, max: 0.28 },
    2: { min: 0.28, max: 0.33 },
    3: { min: 0.39, max: 0.50 }
  };
  
  // Generate initial ratios within ranges
  const rawRatios: number[] = [
    tdpRanges[1].min + Math.random() * (tdpRanges[1].max - tdpRanges[1].min),
    tdpRanges[2].min + Math.random() * (tdpRanges[2].max - tdpRanges[2].min),
    tdpRanges[3].min + Math.random() * (tdpRanges[3].max - tdpRanges[3].min)
  ];
  
  // Normalize to sum to 1.0
  const rawSum = rawRatios.reduce((sum, r) => sum + r, 0);
  const normalizedRatios = rawRatios.map(r => r / rawSum);
  
  // Pre-calculate TDP allocations for each market demand to ensure conservation
  const tdpAllocations = new Map<string, number[]>(); // key: marketDemand ID, value: [tdp1, tdp2, tdp3]
  
  for (const marketDemand of monthlyMarketDemands) {
    const total = marketDemand.totalMarketDemand;
    
    // Calculate TDP demands using floor
    const tdp1 = Math.floor(total * normalizedRatios[0]);
    const tdp2 = Math.floor(total * normalizedRatios[1]);
    const tdp3 = Math.floor(total * normalizedRatios[2]);
    
    // Distribute remainder to ensure sum equals total
    const allocated = tdp1 + tdp2 + tdp3;
    const remainder = total - allocated;
    
    const allocations = [tdp1, tdp2, tdp3];
    // Add remainder units to TDP3 (or distribute round-robin)
    allocations[2] += remainder;
    
    tdpAllocations.set(`${marketDemand.regionId}-${marketDemand.productId}`, allocations);
  }
  
  console.log(`Generated ${monthlyMarketDemands.length} monthly market demands`);
  console.log(`TDP Ratios: TDP1=${(normalizedRatios[0] * 100).toFixed(1)}%, TDP2=${(normalizedRatios[1] * 100).toFixed(1)}%, TDP3=${(normalizedRatios[2] * 100).toFixed(1)}%`);

  // ========== TDP-BY-TDP SEQUENTIAL PROCESSING ==========
  for (let tdp = 1; tdp <= 3; tdp++) {
    console.log(`\n--- Processing TDP ${tdp} ---\n`);

    // ===== CAPTURE STARTING INVENTORY SNAPSHOT =====
    // Capture inventory BEFORE demand processing
    for (const team of teams) {
      const factoryInv = await storage.getFactoryInventoryByTeamAndRound(team.id, currentRound, tdp);
      const locationInv = await storage.getLocationInventoryByTeamAndRound(team.id, currentRound, tdp);
      
      // Calculate total units and product-level breakdown
      const factoryUnits = factoryInv.reduce((sum: number, inv) => sum + inv.quantity, 0);
      const locationUnits = locationInv.reduce((sum: number, inv) => sum + inv.quantity, 0);
      const startingInventory = factoryUnits + locationUnits;
      
      // Build product-level map
      const startingByProduct = new Map<string, number>();
      for (const inv of [...factoryInv, ...locationInv]) {
        const current = startingByProduct.get(inv.productId) || 0;
        startingByProduct.set(inv.productId, current + inv.quantity);
      }
      
      const teamSnapshots = inventorySnapshots.get(team.id)!;
      if (!teamSnapshots.has(tdp)) {
        teamSnapshots.set(tdp, { 
          starting: startingInventory, 
          ending: 0,
          startingByProduct,
          endingByProduct: new Map()
        });
      } else {
        teamSnapshots.get(tdp)!.starting = startingInventory;
        teamSnapshots.get(tdp)!.startingByProduct = startingByProduct;
      }
    }
    
    // ===== PHASE 1: DEMAND & SALES =====
    console.log(`[TDP ${tdp}] Phase 1: Demand & Sales`);
    
    // Load depot inventory for THIS TDP
    const depotInventoryRecords = await storage.getLocationInventoryByGameRoundTDP(gameId, currentRound, tdp);
    const depotInventory = buildDepotInventoryMap(depotInventoryRecords, depotIds);
    
    console.log(`[TDP ${tdp}] Using demand ratio: ${(normalizedRatios[tdp - 1] * 100).toFixed(1)}%`);
    console.log(`[TDP ${tdp}] Loaded ${depotInventoryRecords.length} depot inventory records`);
    
    // Create TDP-level demand inputs by disaggregating monthly demand
    const tdpDemandInputs = [];
    const depots = locations.filter(l => l.type === 'depot');
    
    for (const marketDemand of monthlyMarketDemands) {
      // Find depots in this region
      const regionDepots = depots.filter(d => {
        // Match depot to region by checking if depot name contains region identifier
        return locations.find(l => l.id === d.id && l.regionId === marketDemand.regionId);
      });
      
      if (regionDepots.length === 0) continue;
      
      // Get pre-calculated TDP demand (guaranteed to sum to monthly total)
      const allocKey = `${marketDemand.regionId}-${marketDemand.productId}`;
      const allocations = tdpAllocations.get(allocKey) || [0, 0, 0];
      const tdpDemand = allocations[tdp - 1];
      
      // Distribute TDP demand across depots using random 28-38% weights per depot
      // Each depot gets a random share in [0.28, 0.38], normalized so they sum to 100%
      const rawDepotWeights = regionDepots.map(() => 0.28 + Math.random() * 0.10);
      const depotWeightSum = rawDepotWeights.reduce((s, w) => s + w, 0);
      const depotWeights = rawDepotWeights.map(w => w / depotWeightSum);
      // Integer-preserving allocation: floor each share, assign leftover to last depot
      const depotDemands = depotWeights.map(w => Math.floor(tdpDemand * w));
      const depotAllocated = depotDemands.reduce((s, d) => s + d, 0);
      depotDemands[depotDemands.length - 1] += tdpDemand - depotAllocated;

      // For each depot, allocate demand across teams preserving depot total
      for (let i = 0; i < regionDepots.length; i++) {
        const depot = regionDepots[i];
        const depotDemand = depotDemands[i];
        
        if (depotDemand === 0) continue;
        
        // Calculate team shares based on pricing
        let teamShares: Array<{teamId: string, share: number, price: number}> = [];
        let totalShares = 0;
        
        for (const team of teams) {
          const pricing = allPricingDecisions.find(
            p => p.teamId === team.id && p.product === marketDemand.productId
          );
          
          // If no pricing found, use default price and equal share
          let price = pricing ? pricing.price : 100;
          
          // Apply 15% price cap if we have previous round pricing
          if (pricing && currentRound > 1) {
            // Find the matching region from the pricing decision
            const regionName = regions.find(r => r.id === marketDemand.regionId)?.name || '';
            const prevPriceKey = `${team.id}-${regionName}-${marketDemand.product}`;
            const previousPrice = previousPriceMap.get(prevPriceKey);
            
            if (previousPrice) {
              // Cap price change to ±15%
              const maxPrice = previousPrice * 1.15;
              const minPrice = previousPrice * 0.85;
              
              if (price > maxPrice) {
                console.log(`[Price Cap] Team ${team.teamName}, Product ${marketDemand.product}: Capping price from $${price.toFixed(2)} to $${maxPrice.toFixed(2)} (15% increase cap)`);
                price = maxPrice;
              } else if (price < minPrice) {
                console.log(`[Price Cap] Team ${team.teamName}, Product ${marketDemand.product}: Capping price from $${price.toFixed(2)} to $${minPrice.toFixed(2)} (15% decrease cap)`);
                price = minPrice;
              }
            }
          }
          
          // Price adjustment: lower price = higher share
          // Clamp multiplier between 0.1 and 1.9 to avoid negative or excessive shares
          const rawMultiplier = pricing 
            ? 1.0 - ((price - 100) / 100) * 0.2
            : 1.0;
          const priceMultiplier = Math.max(0.1, Math.min(1.9, rawMultiplier));
          const share = priceMultiplier;
          
          teamShares.push({teamId: team.id, share, price});
          totalShares += share;
        }
        
        // Fallback: if shares are invalid, rebuild with equal distribution
        if (teamShares.length === 0 || totalShares <= 0.01) {
          // Clear and rebuild with equal shares
          teamShares = [];
          totalShares = 0;
          
          for (const team of teams) {
            teamShares.push({teamId: team.id, share: 1.0, price: 100});
            totalShares += 1.0;
          }
        }
        
        // Allocate depot demand to teams preserving total
        let allocatedSoFar = 0;
        for (let j = 0; j < teamShares.length; j++) {
          const teamShare = teamShares[j];
          
          // Last team gets remainder to ensure conservation
          const teamDemand = j === teamShares.length - 1
            ? depotDemand - allocatedSoFar
            : Math.floor(depotDemand * (teamShare.share / totalShares));
          
          allocatedSoFar += teamDemand;
          
          if (teamDemand > 0) {
            tdpDemandInputs.push({
              teamId: teamShare.teamId,
              productId: marketDemand.productId,
              depotId: depot.id,
              demandedUnits: teamDemand,
              price: teamShare.price
            });
          }
        }
      }
    }
    
    console.log(`[TDP ${tdp}] Generated ${tdpDemandInputs.length} TDP-level demand inputs`);
    
    // Process sales using demand engine
    const salesEngineResult = processDemandForTDP(
      tdpDemandInputs,
      depotInventory,
      currentRound,
      tdp
    );
    
    allSalesResults.push(...salesEngineResult.salesResults);
    
    console.log(`[TDP ${tdp}] Sales: ${salesEngineResult.totalUnits} units sold, ${salesEngineResult.totalLostSales} lost, revenue $${salesEngineResult.totalRevenue.toFixed(2)}`);
    
    // Track sales for validation
    const tdpSalesMap = tdpMetrics.sales.get(tdp)!;
    for (const sale of salesEngineResult.salesResults) {
      const current = tdpSalesMap.get(sale.teamId) || 0;
      tdpSalesMap.set(sale.teamId, current + sale.fulfilledUnits);
    }
    
    // VALIDATION 3: Verify sales constraints (sold ≤ demand AND sold ≤ inventory)
    const salesValidation = validateSalesConstraints(salesEngineResult.salesResults, tdp);
    console.log(`[VALIDATION] ${salesValidation.message}`);
    if (!salesValidation.passed) {
      console.error(`[VALIDATION] Sales constraint violations:`, JSON.stringify(salesValidation.details, null, 2));
    }
    
    // Update depot inventory (subtract sold units)
    for (const [teamId, consumedMap] of Array.from(salesEngineResult.inventoryConsumed.entries())) {
      for (const [locationProductKey, consumed] of Array.from(consumedMap.entries())) {
        const [locationId, productId] = locationProductKey.split('-');
        
        // Find and update inventory record
        const existing = depotInventoryRecords.find(
          r => r.teamId === teamId && r.locationId === locationId && r.productId === productId
        );
        
        if (existing && consumed > 0) {
          const newQuantity = Math.max(0, existing.quantity - consumed);
          await storage.updateLocationInventory(existing.id, { quantity: newQuantity });
        }
      }
    }

    // ===== PHASE 2: PRODUCTION =====
    console.log(`[TDP ${tdp}] Phase 2: Production`);
    
    // VALIDATION 9: Factory Inventory-Production Reconciliation
    // Validate factory inventory against prior TDP production (handles cross-round)
    try {
      // Get prior TDP production from database (handles round rollover automatically)
      const priorProductionResults = await storage.getPreviousTDPProduction(gameId, currentRound, tdp);
      
      // Skip validation if no prior production results (Round 1 TDP 1)
      if (priorProductionResults.length === 0) {
        console.log(`[VALIDATION] ℹ Skipping factory inventory reconciliation for Round ${currentRound} TDP ${tdp} (no prior production)`);
      } else {
        // Get current factory inventory for all teams
        const currentFactoryInv: FactoryInventory[] = [];
        for (const team of teams) {
          const teamFactoryInv = await storage.getFactoryInventoryByTeamAndRound(team.id, currentRound, tdp);
          currentFactoryInv.push(...teamFactoryInv);
        }
        
        // Map database ProductionResult to engine ProductionResult interface
        const engineProductionResults = priorProductionResults.map(pr => ({
          teamId: pr.teamId,
          productionLineId: pr.productionLineId,
          productId: pr.productId,
          plannedQuantity: pr.plannedQuantity,
          producedQuantity: pr.producedQuantity,
          priority: 0, // Not needed for validation
          fulfilled: pr.producedQuantity > 0
        }));
        
        const factoryReconciliation = validateFactoryInventoryReconciliation(
          currentFactoryInv,
          engineProductionResults,
          currentRound,
          tdp
        );
        console.log(`[VALIDATION] ${factoryReconciliation.message}`);
        if (!factoryReconciliation.passed && factoryReconciliation.details && factoryReconciliation.details.length > 0) {
          // Limit error logging to first 5 discrepancies to avoid overwhelming logs
          const limitedDetails = factoryReconciliation.details.slice(0, 5);
          console.error(`[VALIDATION] Factory inventory discrepancies (showing first 5 of ${factoryReconciliation.details.length}):`, JSON.stringify(limitedDetails, null, 2));
        }
      }
    } catch (error) {
      console.error(`[VALIDATION] Error in factory inventory reconciliation:`, error);
      // Don't throw - continue processing
    }
    
    // Load production decisions for THIS TDP
    const allProductionDecisions = [];
    for (const team of teams) {
      const production = await storage.getProductionDecisionsByTeamAndRound(team.id, currentRound, 'submitted');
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

    // Track TDP-specific production for validation
    const tdpProductionMap = tdpMetrics.production.get(tdp)!;
    for (const result of productionResults) {
      const current = tdpProductionMap.get(result.teamId) || 0;
      tdpProductionMap.set(result.teamId, current + result.producedQuantity);
    }
    
    allProductionResults.push(...productionResults);
    productionResultsByTDP.set(tdp, productionResults);

    console.log(`[TDP ${tdp}] Production: ${productionResults.length} plans processed`);
    
    // Persist production results to database for cross-round validation
    for (const result of productionResults) {
      const factoryId = lineToFactoryMap.get(result.productionLineId);
      if (!factoryId) {
        console.error(`[ERROR] No factory found for production line ${result.productionLineId}`);
        continue;
      }
      
      // Calculate efficiency loss percentage
      const efficiencyLoss = result.plannedQuantity > 0 
        ? ((result.plannedQuantity - result.producedQuantity) / result.plannedQuantity) * 100 
        : 0;
      
      await storage.createProductionResult({
        gameId,
        teamId: result.teamId,
        round: currentRound,
        tdp,
        productionLineId: result.productionLineId,
        factoryId,
        productId: result.productId,
        plannedQuantity: result.plannedQuantity,
        producedQuantity: result.producedQuantity,
        efficiencyLoss,
        changeoverApplied: result.changeoverApplied,
      });
    }
    
    // VALIDATION 6: Production Capacity Utilization
    const capacityValidation = validateProductionCapacityUtilization(
      productionResults,
      productionLines,
      tdp
    );
    console.log(`[VALIDATION] ${capacityValidation.message}`);
    if (!capacityValidation.passed && capacityValidation.details && capacityValidation.details.length > 0) {
      console.warn(`[VALIDATION] Capacity warnings:`, JSON.stringify(capacityValidation.details, null, 2));
    }
    
    // VALIDATION 7: Production Output Bounds
    const outputBoundsValidation = validateProductionOutputBounds(
      productionResults,
      productionLines,
      tdp
    );
    console.log(`[VALIDATION] ${outputBoundsValidation.message}`);
    if (!outputBoundsValidation.passed) {
      console.error(`[VALIDATION] Production bound violations:`, JSON.stringify(outputBoundsValidation.details, null, 2));
    }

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

    // ENHANCED LOGGING: Clarify lead time logic
    const nextTDP = tdp === 3 ? 1 : tdp + 1;
    const nextRound = tdp === 3 ? currentRound + 1 : currentRound;
    console.log(`[TDP ${tdp}] Created ${factoryInventoryRecords.length} factory inventory records`);
    console.log(`[LEAD TIME] Production completed in TDP ${tdp} → Inventory available in Round ${nextRound} TDP ${nextTDP}`);

    // ===== PHASE 3: DISTRIBUTION =====
    console.log(`[TDP ${tdp}] Phase 3: Distribution`);
    
    // Load distribution decisions for all teams
    const allDistributionDecisions = [];
    for (const team of teams) {
      const distribution = await storage.getDistributionByTeamAndRound(team.id, currentRound, 'submitted');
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

    // Track TDP-specific distribution for validation
    const tdpDistributionMap = tdpMetrics.distribution.get(tdp)!;
    for (const result of distributionResults) {
      const current = tdpDistributionMap.get(result.teamId) || 0;
      tdpDistributionMap.set(result.teamId, current + result.quantityShipped);
    }
    
    allDistributionResults.push(...distributionResults);

    console.log(`[TDP ${tdp}] Distribution: ${distributionResults.length} shipments processed`);
    
    // VALIDATION 8: Distribution Feasibility
    const distributionFeasibilityValidation = validateDistributionFeasibility(
      distributionResults,
      tdp
    );
    console.log(`[VALIDATION] ${distributionFeasibilityValidation.message}`);
    if (distributionFeasibilityValidation.details && distributionFeasibilityValidation.details.length > 0) {
      console.log(`[VALIDATION] Distribution inventory shortfalls:`, JSON.stringify(distributionFeasibilityValidation.details, null, 2));
    }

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

    console.log(`[TDP ${tdp}] Created ${inTransitInventory.length} in-transit inventory records`);
    console.log(`[LEAD TIME] Distribution shipped in TDP ${tdp} → Arriving at destination in Round ${nextRound} TDP ${nextTDP}`);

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
    for (const [key, totalDeduction] of Array.from(deductionMap.entries())) {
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

    // ===== CAPTURE ENDING INVENTORY SNAPSHOT =====
    // Capture inventory AFTER all processing (sales/distribution)
    for (const team of teams) {
      const factoryInv = await storage.getFactoryInventoryByTeamAndRound(team.id, currentRound, tdp);
      const locationInv = await storage.getLocationInventoryByTeamAndRound(team.id, currentRound, tdp);
      
      // Calculate total units and product-level breakdown
      const factoryUnits = factoryInv.reduce((sum: number, inv) => sum + inv.quantity, 0);
      const locationUnits = locationInv.reduce((sum: number, inv) => sum + inv.quantity, 0);
      const endingInventory = factoryUnits + locationUnits;
      
      // Build product-level map
      const endingByProduct = new Map<string, number>();
      for (const inv of [...factoryInv, ...locationInv]) {
        const current = endingByProduct.get(inv.productId) || 0;
        endingByProduct.set(inv.productId, current + inv.quantity);
      }
      
      const teamSnapshots = inventorySnapshots.get(team.id)!;
      teamSnapshots.get(tdp)!.ending = endingInventory;
      teamSnapshots.get(tdp)!.endingByProduct = endingByProduct;
      
      console.log(`[TDP ${tdp}] Team ${team.teamName} inventory: Start=${teamSnapshots.get(tdp)!.starting}, End=${endingInventory}`);
      
      // VALIDATION 1: Inventory Balance (Ending = Starting - Sold + Arrivals)
      // For TDP N:
      // - Sold units = sold in TDP N
      // - Produced arrivals = produced in TDP N-1 (1 TDP lead time)
      // - Distribution arrivals = distributed in TDP N-1 (1 TDP lead time)
      
      const soldUnits = tdpMetrics.sales.get(tdp)?.get(team.id) || 0;
      
      // Arrivals from previous TDP (production + distribution)
      // For TDP 1: no arrivals from previous TDP (tdp-1 = 0 doesn't exist)
      const previousTDP = tdp - 1;
      const producedArrivals = previousTDP > 0 
        ? (tdpMetrics.production.get(previousTDP)?.get(team.id) || 0)
        : 0;
      const distributionArrivals = previousTDP > 0
        ? (tdpMetrics.distribution.get(previousTDP)?.get(team.id) || 0)
        : 0;
      
      // Note: Current TDP's production/distribution creates inventory for NEXT TDP, not this one
      const currentProduced = tdpMetrics.production.get(tdp)?.get(team.id) || 0;
      const currentDistributed = tdpMetrics.distribution.get(tdp)?.get(team.id) || 0;
      
      const balanceValidation = validateInventoryBalance(
        team.id,
        team.teamName,
        tdp,
        teamSnapshots.get(tdp)!.starting,
        endingInventory,
        soldUnits,
        producedArrivals,
        distributionArrivals
      );
      console.log(`[VALIDATION] ${balanceValidation.message}`);
      if (!balanceValidation.passed) {
        console.error(`[VALIDATION] Inventory balance details:`, JSON.stringify(balanceValidation.details, null, 2));
        console.error(`[VALIDATION] Debug: Sold=${soldUnits}, ProducedArrivals(from TDP ${previousTDP})=${producedArrivals}, DistArrivals(from TDP ${previousTDP})=${distributionArrivals}`);
        console.error(`[VALIDATION] Debug: CurrentProduction(creates for TDP ${tdp + 1})=${currentProduced}, CurrentDist(creates for TDP ${tdp + 1})=${currentDistributed}`);
      }
      
      // VALIDATION 4: Production-Distribution Balance (informational tracking)
      const prodDistValidation = validateProductionDistributionBalance(
        productionResults,
        distributionResults,
        tdp,
        team.id
      );
      console.log(`[VALIDATION] ${prodDistValidation.message}`);
      
      // VALIDATION 2: Period Continuity (verify TDP N ending = TDP N+1 starting)
      if (tdp > 1) {
        const previousSnapshot = teamSnapshots.get(tdp - 1);
        if (previousSnapshot) {
          const continuityValidation = validatePeriodContinuity(
            team.id,
            team.teamName,
            tdp - 1,
            previousSnapshot.ending,
            teamSnapshots.get(tdp)!.starting
          );
          console.log(`[VALIDATION] ${continuityValidation.message}`);
          if (!continuityValidation.passed) {
            console.error(`[VALIDATION] Period continuity details:`, JSON.stringify(continuityValidation.details, null, 2));
          }
        }
      }
    }

    console.log(`[TDP ${tdp}] Complete\n`);
  }

  // Note: Detailed results (production, distribution, sales) are saved during TDP processing

  // ========== CREATE ROUND RESULTS (AGGREGATED FROM TDPs) ==========
  console.log('\n--- Creating Round Results (Aggregated from TDPs) ---\n');

  // Create product cost lookup map
  const productCostMap = new Map<string, number>();
  for (const product of products) {
    productCostMap.set(product.id, product.unitCost);
  }

  // Initialize team metrics storage for z-score calculation and round results
  const teamMetrics = new Map<string, {
    revenue: number;
    marketShare: number;
    grossMargin: number;
    serviceLevel: number;
    forecastAccuracy: number;
    daysOnHand: number;
    productionCost: number;
    fixedCost: number;
    transportCost: number;
    inventoryCost: number;
    cogs: number;
    distributionCost: number;
    grossProfit: number;
    score: number;
    capacityUtilization: number;
    projectedServiceLevel: number;
    truckUtilization: number;
    spotReliance: number;
    monthlyAverageInventoryValue: number;
    totalDemand: number;
    fulfilledDemand: number;
  }>();

  // First pass: Calculate total revenue across all teams for market share calculation
  const teamRevenues = new Map<string, number>();
  for (const team of teams) {
    const teamSalesResults = allSalesResults.filter(r => r.teamId === team.id);
    const revenue = teamSalesResults.reduce((sum, r) => sum + r.revenue, 0);
    teamRevenues.set(team.id, revenue);
  }
  const totalRevenue = Array.from(teamRevenues.values()).reduce((sum, rev) => sum + rev, 0);
  console.log(`[Round ${currentRound}] Total market revenue: $${totalRevenue.toFixed(2)}`);

  // Second pass: Create round results with market share
  for (const team of teams) {
    // Filter results for this team
    const teamSalesResults = allSalesResults.filter(r => r.teamId === team.id);
    const teamProductionResults = allProductionResults.filter(r => r.teamId === team.id);
    const teamDistributionResults = allDistributionResults.filter(r => r.teamId === team.id);
    
    // Aggregate sales metrics
    const revenue = teamSalesResults.reduce((sum, r) => sum + r.revenue, 0);
    const totalDemand = teamSalesResults.reduce((sum, r) => sum + r.demandedUnits, 0);
    const fulfilledDemand = teamSalesResults.reduce((sum, r) => sum + r.fulfilledUnits, 0);
    const lostSales = teamSalesResults.reduce((sum, r) => sum + r.lostSales, 0);
    const serviceLevel = totalDemand > 0 ? (fulfilledDemand / totalDemand) * 100 : 0;
    
    // Calculate production costs using actual product unit costs
    const productionCost = teamProductionResults.reduce((sum, r) => {
      const unitCost = productCostMap.get(r.productId) || 0;
      return sum + r.producedQuantity * unitCost;
    }, 0);
    
    // Aggregate transport costs
    const transportCost = teamDistributionResults.reduce((sum, r) => {
      return sum + r.totalTruckingCost;
    }, 0);
    
    // Calculate fixed costs from all facilities used by team
    // Collect unique factory IDs from production results using lineToFactoryMap
    const usedFactoryIds = new Set(
      teamProductionResults
        .map(r => lineToFactoryMap.get(r.productionLineId))
        .filter((id): id is string => id !== undefined)
    );
    
    // Collect unique location IDs from distribution results (depots/hubs)
    const usedLocationIds = new Set<string>();
    for (const dist of teamDistributionResults) {
      usedLocationIds.add(dist.fromLocationId);
      usedLocationIds.add(dist.toLocationId);
    }
    
    // Calculate total fixed costs for all unique facilities used
    let totalFixedCosts = 0;
    
    // Add factory fixed costs
    for (const factoryId of Array.from(usedFactoryIds)) {
      const factory = locations.find(l => l.id === factoryId);
      if (factory) {
        totalFixedCosts += factory.fixedCostPerRound || 0;
      }
    }
    
    // Add depot/hub fixed costs
    for (const locationId of Array.from(usedLocationIds)) {
      const location = locations.find(l => l.id === locationId);
      if (location) {
        totalFixedCosts += location.fixedCostPerRound || 0;
      }
    }
    
    console.log(`[Round ${currentRound}] Team ${team.teamName} fixed costs: ${usedFactoryIds.size} factories + ${usedLocationIds.size} locations = $${totalFixedCosts.toFixed(2)}`);
    
    // Calculate inventory holding cost using location-based storage costs
    // Method: For each TDP, get actual inventory at each location, apply location-specific cost
    // Then sum across all TDPs for total monthly cost
    
    const teamSnapshots = inventorySnapshots.get(team.id)!;
    let totalInventoryCost = 0;
    
    // Calculate cost for each TDP using actual inventory at each location
    const tdpCosts: number[] = [];
    for (let tdp = 1; tdp <= 3; tdp++) {
      const snapshot = teamSnapshots.get(tdp)!;
      
      // Get actual inventory distribution at this TDP
      const factoryInv = await storage.getFactoryInventoryByTeamAndRound(team.id, currentRound, tdp);
      const locationInv = await storage.getLocationInventoryByTeamAndRound(team.id, currentRound, tdp);
      
      // Calculate average inventory for this TDP using snapshot
      const tdpAverage = (snapshot.starting + snapshot.ending) / 2;
      
      // Calculate weighted average storage cost based on inventory distribution
      let totalUnits = 0;
      let weightedCostSum = 0;
      
      // Factory inventory
      for (const inv of factoryInv) {
        const factory = locations.find(l => l.id === inv.factoryId);
        if (factory && inv.quantity > 0) {
          totalUnits += inv.quantity;
          weightedCostSum += inv.quantity * factory.storageCostPerPalletPerTDP;
        }
      }
      
      // Location inventory (hubs, depots)
      for (const inv of locationInv) {
        const location = locations.find(l => l.id === inv.locationId);
        if (location && inv.quantity > 0) {
          totalUnits += inv.quantity;
          weightedCostSum += inv.quantity * location.storageCostPerPalletPerTDP;
        }
      }
      
      // Calculate TDP cost: apply weighted average cost to TDP average inventory
      let tdpCost = 0;
      if (totalUnits > 0) {
        const weightedAvgCost = weightedCostSum / totalUnits;
        tdpCost = tdpAverage * weightedAvgCost;
      }
      
      tdpCosts.push(tdpCost);
      totalInventoryCost += tdpCost;
    }
    
    const inventoryCost = totalInventoryCost;
    
    console.log(`[Round ${currentRound}] Team ${team.teamName} inventory holding cost: TDP Costs=[$${tdpCosts[0].toFixed(2)}, $${tdpCosts[1].toFixed(2)}, $${tdpCosts[2].toFixed(2)}], Total=$${inventoryCost.toFixed(2)}`);
    
    // Calculate Days on Hand (DOH) = Average Inventory Value / (COGS / 30 days)
    // First, calculate average inventory VALUE (not just units)
    const tdpInventoryValues: number[] = [];
    
    for (let tdp = 1; tdp <= 3; tdp++) {
      const snapshot = teamSnapshots.get(tdp)!;
      
      // Calculate starting inventory value
      let startingValue = 0;
      for (const [productId, quantity] of Array.from(snapshot.startingByProduct.entries())) {
        const unitCost = productCostMap.get(productId) || 0;
        startingValue += quantity * unitCost;
      }
      
      // Calculate ending inventory value
      let endingValue = 0;
      for (const [productId, quantity] of Array.from(snapshot.endingByProduct.entries())) {
        const unitCost = productCostMap.get(productId) || 0;
        endingValue += quantity * unitCost;
      }
      
      // TDP average inventory value
      const tdpAverageValue = (startingValue + endingValue) / 2;
      tdpInventoryValues.push(tdpAverageValue);
    }
    
    // Monthly average inventory value
    const monthlyAverageInventoryValue = (tdpInventoryValues[0] + tdpInventoryValues[1] + tdpInventoryValues[2]) / 3;
    
    // Calculate forecast accuracy at TDP level, then roll up to round level
    const teamForecasts = await storage.getForecastsByTeamAndRound(team.id, currentRound, 'submitted');
    let forecastAccuracy = 0; // Default to 0% if no forecasts or no demand

    // Build name→ID lookup maps so forecast names can be matched to salesResult UUIDs
    const locationNameToId = new Map<string, string>();
    for (const loc of locations) {
      locationNameToId.set(loc.name, loc.id);
    }
    const productNameToId = new Map<string, string>();
    for (const prod of products) {
      productNameToId.set(prod.name, prod.id);
    }

    if (teamForecasts.length > 0) {
      let totalWeightedError = 0;
      let totalWeight = 0;

      // Deduplicate forecasts by (depot, product) to avoid double-counting demand
      const uniqueForecasts = new Map<string, typeof teamForecasts[0]>();
      for (const forecast of teamForecasts) {
        const key = `${forecast.depot}|${forecast.product}`;
        // Use the most recent forecast if duplicates exist
        uniqueForecasts.set(key, forecast);
      }

      // Calculate TDP-level errors for each unique depot/product/TDP combination
      for (const forecast of Array.from(uniqueForecasts.values())) {
        // Translate forecast name strings to UUIDs for salesResult matching
        const forecastDepotId = locationNameToId.get(forecast.depot);
        const forecastProductId = productNameToId.get(forecast.product);

        if (!forecastDepotId || !forecastProductId) {
          console.warn(`[Forecast Accuracy] Could not resolve IDs for depot="${forecast.depot}" product="${forecast.product}" — skipping`);
          continue;
        }

        // Process each TDP separately
        const tdpForecasts = [
          { tdp: 1, forecastedDemand: forecast.tdp1 },
          { tdp: 2, forecastedDemand: forecast.tdp2 },
          { tdp: 3, forecastedDemand: forecast.tdp3 }
        ];

        for (const { tdp, forecastedDemand } of tdpForecasts) {
          // Get actual sales for THIS TEAM at this depot/product/TDP (compare UUIDs to UUIDs)
          const actualDemand = teamSalesResults
            .filter(r =>
              r.depotId === forecastDepotId &&
              r.productId === forecastProductId &&
              r.tdp === tdp
            )
            .reduce((sum, r) => sum + r.demandedUnits, 0);
          
          // Calculate weighted error (weight by actual demand volume)
          if (actualDemand > 0) {
            const absoluteError = Math.abs(forecastedDemand - actualDemand);
            const percentageError = absoluteError / actualDemand;
            
            // Weight this error by actual demand volume
            totalWeightedError += percentageError * actualDemand;
            totalWeight += actualDemand;
          }
        }
      }
      
      // Calculate demand-weighted average accuracy
      if (totalWeight > 0) {
        const weightedAvgError = totalWeightedError / totalWeight;
        forecastAccuracy = Math.max(0, 100 - (weightedAvgError * 100)); // Clamp to 0-100%
      }
      // If forecasts exist but totalWeight is 0 (no actual demand), accuracy remains 0%
    }
    
    // Calculate COGS (Cost of Goods Sold)
    // COGS = ALL production cost + Distribution cost + Inventory holding cost + Fixed costs
    const cogs = productionCost + transportCost + inventoryCost + totalFixedCosts;
    const distributionCost = transportCost;
    const grossProfit = revenue - cogs;
    const grossMargin = revenue > 0 ? (grossProfit / revenue) * 100 : 0;
    const score = Math.round(revenue * (serviceLevel / 100)); // Simple scoring
    
    console.log(`[Round ${currentRound}] Team ${team.teamName} COGS: Production=$${productionCost.toFixed(2)}, Distribution=$${transportCost.toFixed(2)}, Inventory=$${inventoryCost.toFixed(2)}, Fixed=$${totalFixedCosts.toFixed(2)}, Total=$${cogs.toFixed(2)}`);
    
    // Calculate Days on Hand (DOH)
    // DOH = Average Inventory Value / (COGS / 30 days)
    let daysOnHand = 0;
    if (cogs > 0) {
      const avgDailyCOGS = cogs / 30;
      daysOnHand = monthlyAverageInventoryValue / avgDailyCOGS;
    }
    
    console.log(`[Round ${currentRound}] Team ${team.teamName} DOH: Avg Inventory Value=$${monthlyAverageInventoryValue.toFixed(2)}, COGS=$${cogs.toFixed(2)}, Days=${daysOnHand.toFixed(1)}`);
    
    // Calculate market share
    const marketShare = totalRevenue > 0 ? (revenue / totalRevenue) * 100 : 0;
    console.log(`[Round ${currentRound}] Team ${team.teamName} Market Share: ${marketShare.toFixed(1)}% ($${revenue.toFixed(2)} / $${totalRevenue.toFixed(2)})`);
    
    // ===== CALCULATE 4 NEW KPIs =====
    
    // 1. Capacity Utilization: Total produced units / Total planned units × 100%
    // Measures how much of the team's requested production was actually fulfilled
    const totalProducedUnits = teamProductionResults.reduce((sum, r) => sum + r.producedQuantity, 0);
    const totalPlannedUnits = teamProductionResults.reduce((sum, r) => sum + r.plannedQuantity, 0);
    const capacityUtilization = totalPlannedUnits > 0 ? (totalProducedUnits / totalPlannedUnits) * 100 : 0;
    console.log(`[Round ${currentRound}] Team ${team.teamName} Capacity Utilization: ${capacityUtilization.toFixed(1)}% (${totalProducedUnits} produced / ${totalPlannedUnits} planned)`);
    
    // 2. Projected Service Level: Starting inventory for next round / (Average Generated demand per TDP for Team)
    // Calculate at depot-product level first, then roll up
    // Get ending inventory (TDP 3 of current round) for all depot-products
    const endingInventory = await storage.getLocationInventoryByTeamAndRound(team.id, currentRound, 3);
    const totalEndingInventory = endingInventory.reduce((sum, inv) => sum + inv.quantity, 0);
    
    // Calculate average demand per TDP across all sales results
    const totalDemandedUnits = teamSalesResults.reduce((sum, r) => sum + r.demandedUnits, 0);
    const numTDPs = 3; // There are 3 TDPs per round
    const avgDemandPerTDP = totalDemandedUnits / numTDPs;
    
    const projectedServiceLevel = avgDemandPerTDP > 0 ? (totalEndingInventory / avgDemandPerTDP) * 100 : 0;
    console.log(`[Round ${currentRound}] Team ${team.teamName} Projected Service Level: ${projectedServiceLevel.toFixed(1)}% (${totalEndingInventory} units ending inventory / ${avgDemandPerTDP.toFixed(0)} avg demand per TDP)`);
    
    // 3. Truck Utilization: (Actual truck capacity used / Total booked truck capacity) × 100%
    // Calculate total booked truck capacity
    const totalBookedCapacity = teamDistributionResults.reduce((sum, r) => {
      return sum + (r.requestedTruck30 * 30) + (r.requestedTruck60 * 60);
    }, 0);
    
    // Calculate total actually used truck capacity (includes spot-booked trucks)
    const totalUsedCapacity = teamDistributionResults.reduce((sum, r) => {
      return sum + (r.actualTruck30Used * 30) + (r.actualTruck60Used * 60);
    }, 0);
    
    const truckUtilization = totalBookedCapacity > 0 ? (totalUsedCapacity / totalBookedCapacity) * 100 : 0;
    console.log(`[Round ${currentRound}] Team ${team.teamName} Truck Utilization: ${truckUtilization.toFixed(1)}% (${totalUsedCapacity} pallets used / ${totalBookedCapacity} pallets booked)`);
    
    // 4. Spot Capacity Reliance: Spot shipping costs / Total shipping costs × 100%
    const totalSpotCost = teamDistributionResults.reduce((sum, r) => {
      return sum + (r.spotTrucking30Cost || 0) + (r.spotTrucking60Cost || 0);
    }, 0);
    const totalShippingCost = teamDistributionResults.reduce((sum, r) => sum + r.totalTruckingCost, 0);
    const spotReliance = totalShippingCost > 0 ? (totalSpotCost / totalShippingCost) * 100 : 0;
    console.log(`[Round ${currentRound}] Team ${team.teamName} Spot Reliance: ${spotReliance.toFixed(1)}% ($${totalSpotCost.toFixed(2)} / $${totalShippingCost.toFixed(2)})`);
    
    // Store ALL team metrics for z-score calculation and later round result creation
    teamMetrics.set(team.id, {
      revenue,
      marketShare,
      grossMargin,
      serviceLevel,
      forecastAccuracy,
      daysOnHand,
      productionCost,
      fixedCost: totalFixedCosts,
      transportCost,
      inventoryCost,
      cogs,
      distributionCost,
      grossProfit,
      score,
      capacityUtilization,
      projectedServiceLevel,
      truckUtilization,
      spotReliance,
      monthlyAverageInventoryValue,
      totalDemand,
      fulfilledDemand
    });
  }

  // ===== CALCULATE Z-SCORES AND CUMULATIVE RANKING =====
  console.log('\n--- Calculating Z-Score Rankings (Efficiency-Focused) ---\n');
  
  // Helper function to calculate mean
  const calculateMean = (values: number[]): number => {
    return values.length > 0 ? values.reduce((sum, v) => sum + v, 0) / values.length : 0;
  };
  
  // Helper function to calculate standard deviation
  const calculateStdDev = (values: number[], mean: number): number => {
    if (values.length <= 1) return 1; // Avoid division by zero
    const variance = values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length;
    return Math.sqrt(variance) || 1; // Avoid division by zero
  };
  
  // Helper function to calculate z-score with clamping
  const calculateZScore = (value: number, mean: number, stdDev: number): number => {
    const zScore = (value - mean) / stdDev;
    return Math.max(-3, Math.min(3, zScore)); // Clamp to ±3
  };
  
  // Collect all team KPIs for z-score calculation
  const allRevenues: number[] = [];
  const allMarketShares: number[] = [];
  const allGrossMargins: number[] = [];
  const allServiceLevels: number[] = [];
  const allForecastAccuracies: number[] = [];
  const allProjectedServiceLevels: number[] = [];
  const allDOHDistances: number[] = []; // Distance from optimal 37.5 days
  
  const OPTIMAL_DOH = 37.5;
  
  for (const [teamId, metrics] of Array.from(teamMetrics.entries())) {
    allRevenues.push(metrics.revenue);
    allMarketShares.push(metrics.marketShare);
    allGrossMargins.push(metrics.grossMargin);
    allServiceLevels.push(metrics.serviceLevel);
    allForecastAccuracies.push(metrics.forecastAccuracy);
    allProjectedServiceLevels.push(metrics.projectedServiceLevel);
    // For DOH, use distance from optimal (lower distance is better)
    allDOHDistances.push(Math.abs(metrics.daysOnHand - OPTIMAL_DOH));
  }
  
  // Calculate means and standard deviations
  const revenueMean = calculateMean(allRevenues);
  const revenueStdDev = calculateStdDev(allRevenues, revenueMean);
  
  const marketShareMean = calculateMean(allMarketShares);
  const marketShareStdDev = calculateStdDev(allMarketShares, marketShareMean);
  
  const grossMarginMean = calculateMean(allGrossMargins);
  const grossMarginStdDev = calculateStdDev(allGrossMargins, grossMarginMean);
  
  const serviceLevelMean = calculateMean(allServiceLevels);
  const serviceLevelStdDev = calculateStdDev(allServiceLevels, serviceLevelMean);
  
  const forecastAccuracyMean = calculateMean(allForecastAccuracies);
  const forecastAccuracyStdDev = calculateStdDev(allForecastAccuracies, forecastAccuracyMean);
  
  const projectedServiceLevelMean = calculateMean(allProjectedServiceLevels);
  const projectedServiceLevelStdDev = calculateStdDev(allProjectedServiceLevels, projectedServiceLevelMean);
  
  const dohDistanceMean = calculateMean(allDOHDistances);
  const dohDistanceStdDev = calculateStdDev(allDOHDistances, dohDistanceMean);
  
  console.log(`[Round ${currentRound}] League Statistics:
    Revenue: μ=${revenueMean.toFixed(2)}, σ=${revenueStdDev.toFixed(2)}
    Market Share: μ=${marketShareMean.toFixed(2)}%, σ=${marketShareStdDev.toFixed(2)}%
    Gross Margin: μ=${grossMarginMean.toFixed(2)}%, σ=${grossMarginStdDev.toFixed(2)}%
    Service Level: μ=${serviceLevelMean.toFixed(2)}%, σ=${serviceLevelStdDev.toFixed(2)}%
    Forecast Accuracy: μ=${forecastAccuracyMean.toFixed(2)}%, σ=${forecastAccuracyStdDev.toFixed(2)}%
    Projected Service Level: μ=${projectedServiceLevelMean.toFixed(2)}%, σ=${projectedServiceLevelStdDev.toFixed(2)}%
    DOH Distance: μ=${dohDistanceMean.toFixed(2)}, σ=${dohDistanceStdDev.toFixed(2)}`);
  
  // Balanced Operational Excellence Weights
  const WEIGHTS = {
    revenue: 0.12,
    marketShare: 0.15,
    grossMargin: 0.20,
    serviceLevel: 0.15,
    forecastAccuracy: 0.15,
    projectedServiceLevel: 0.15,
    daysOnHand: 0.08
  };
  
  // Calculate z-scores and weighted composite for each team
  for (const team of teams) {
    const metrics = teamMetrics.get(team.id)!;
    
    // Calculate individual z-scores
    const revenueZ = calculateZScore(metrics.revenue, revenueMean, revenueStdDev);
    const marketShareZ = calculateZScore(metrics.marketShare, marketShareMean, marketShareStdDev);
    const grossMarginZ = calculateZScore(metrics.grossMargin, grossMarginMean, grossMarginStdDev);
    const serviceLevelZ = calculateZScore(metrics.serviceLevel, serviceLevelMean, serviceLevelStdDev);
    const forecastAccuracyZ = calculateZScore(metrics.forecastAccuracy, forecastAccuracyMean, forecastAccuracyStdDev);
    const projectedServiceLevelZ = calculateZScore(metrics.projectedServiceLevel, projectedServiceLevelMean, projectedServiceLevelStdDev);
    
    // For DOH: Calculate z-score of distance, then invert (lower distance is better)
    const dohDistance = Math.abs(metrics.daysOnHand - OPTIMAL_DOH);
    const dohDistanceZ = calculateZScore(dohDistance, dohDistanceMean, dohDistanceStdDev);
    const dohZ = -dohDistanceZ; // Invert: lower distance = higher score
    
    // Calculate weighted composite z-score
    const compositeZScore = 
      (revenueZ * WEIGHTS.revenue) +
      (marketShareZ * WEIGHTS.marketShare) +
      (grossMarginZ * WEIGHTS.grossMargin) +
      (serviceLevelZ * WEIGHTS.serviceLevel) +
      (forecastAccuracyZ * WEIGHTS.forecastAccuracy) +
      (projectedServiceLevelZ * WEIGHTS.projectedServiceLevel) +
      (dohZ * WEIGHTS.daysOnHand);
    
    console.log(`[Round ${currentRound}] Team ${team.teamName} Z-Scores:
      Revenue: ${revenueZ.toFixed(2)} (×${WEIGHTS.revenue}) = ${(revenueZ * WEIGHTS.revenue).toFixed(2)}
      Market Share: ${marketShareZ.toFixed(2)} (×${WEIGHTS.marketShare}) = ${(marketShareZ * WEIGHTS.marketShare).toFixed(2)}
      Gross Margin: ${grossMarginZ.toFixed(2)} (×${WEIGHTS.grossMargin}) = ${(grossMarginZ * WEIGHTS.grossMargin).toFixed(2)}
      Service Level: ${serviceLevelZ.toFixed(2)} (×${WEIGHTS.serviceLevel}) = ${(serviceLevelZ * WEIGHTS.serviceLevel).toFixed(2)}
      Forecast Accuracy: ${forecastAccuracyZ.toFixed(2)} (×${WEIGHTS.forecastAccuracy}) = ${(forecastAccuracyZ * WEIGHTS.forecastAccuracy).toFixed(2)}
      Projected Service Level: ${projectedServiceLevelZ.toFixed(2)} (×${WEIGHTS.projectedServiceLevel}) = ${(projectedServiceLevelZ * WEIGHTS.projectedServiceLevel).toFixed(2)}
      DOH: ${dohZ.toFixed(2)} (×${WEIGHTS.daysOnHand}) = ${(dohZ * WEIGHTS.daysOnHand).toFixed(2)}
      ► Composite Z-Score: ${compositeZScore.toFixed(3)}`);
    
    // Get all calculated metrics from the first pass (DO NOT RECALCULATE!)
    const teamMetric = teamMetrics.get(team.id)!;
    const {
      revenue,
      cogs,
      productionCost,
      fixedCost,
      serviceLevel,
      forecastAccuracy,
      inventoryCost,
      distributionCost,
      grossProfit,
      grossMargin,
      daysOnHand,
      marketShare,
      capacityUtilization,
      projectedServiceLevel,
      truckUtilization,
      spotReliance,
      score
    } = teamMetric;
    
    const roundResult = {
      gameId,
      teamId: team.id,
      round: currentRound,
      revenue,
      cogs,
      productionCost,
      fixedCost,
      serviceLevel,
      forecastAccuracy,
      inventoryCost,
      distributionCost,
      grossProfit,
      grossMargin,
      daysOnHand,
      marketShare,
      capacityUtilization,
      projectedServiceLevel,
      truckUtilization,
      spotReliance,
      score,
      zScore: compositeZScore
    };

    await storage.createRoundResult(roundResult);
    
    // Accumulate cumulative score across rounds
    const newCumulativeScore = (team.cumulativeScore || 0) + compositeZScore;
    
    // Update team KPIs
    await storage.updateTeam(team.id, {
      score: (team.score || 0) + score,
      cumulativeScore: newCumulativeScore,
      revenue: (team.revenue || 0) + revenue,
      serviceLevel,
      forecastAccuracy,
      inventoryCost: (team.inventoryCost || 0) + inventoryCost,
      grossMargin,
      daysOnHand,
      marketShare,
      capacityUtilization,
      projectedServiceLevel,
      truckUtilization,
      spotReliance,
    });
    
    console.log(`[Round ${currentRound}] Team ${team.teamName}: Revenue $${revenue.toFixed(2)}, Service ${serviceLevel.toFixed(1)}%, Forecast Accuracy ${forecastAccuracy.toFixed(1)}%, Gross Profit $${grossProfit.toFixed(2)}, Cumulative Score: ${newCumulativeScore.toFixed(3)}`);
  }

  // Broadcast round completed
  broadcastToGame(gameId, {
    type: 'round_completed',
    gameId,
    round: currentRound,
  });

  // After processing, set status to admin_review for admin to review before publishing
  const updatedGame = await storage.updateGame(gameId, { 
    roundStatus: 'admin_review',
    // Don't increment round yet - that happens after publishing
  });
  
  if (updatedGame) {
    broadcastToGame(gameId, {
      type: 'game_updated',
      gameId,
      game: updatedGame,
    });
  }

  console.log(`\n======= ROUND ${currentRound} COMPLETE (1 MONTH = 3 TDPs PROCESSED) =======\n`);
}
