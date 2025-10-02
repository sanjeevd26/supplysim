import type {
  ProductionDecision,
  ProductionLine,
  Product,
  Location,
  FactoryInventory,
  InsertFactoryInventory
} from "@shared/schema";

/**
 * Phase 2: Production Simulation Engine
 * 
 * Handles priority-based production allocation with:
 * - Capacity constraints per line
 * - Priority sorting (1 = highest)
 * - Efficiency losses (5-7% standard + 3% changeover)
 * - 1 TDP lead time for inventory availability
 */

interface ProductionPlan {
  teamId: string;
  teamName: string;
  productionLineId: string;
  productId: string;
  productName: string;
  quantity: number;
  priority: number;
}

interface ProductionResult {
  teamId: string;
  productionLineId: string;
  productId: string;
  plannedQuantity: number;
  producedQuantity: number; // After efficiency losses
  priority: number;
  fulfilled: boolean;
}

interface LineProductionSlot {
  lineId: string;
  lineName: string;
  factoryId: string;
  factoryName: string;
  tdp: number;
  capacityPerTDP: number;
  plans: ProductionPlan[];
  results: ProductionResult[];
  productsProduced: Set<string>; // Track product diversity for changeover
}

/**
 * Step 2.1 & 2.2: Group plans by line-TDP slot and allocate by priority
 */
export function allocateProduction(
  productionDecisions: ProductionDecision[],
  productionLines: ProductionLine[],
  products: Product[],
  locations: Location[],
  round: number,
  tdp: number,
  teamNames: Map<string, string>,
  lineToFactoryMap: Map<string, string> // Map production line ID to factory ID
): ProductionResult[] {
  
  const allResults: ProductionResult[] = [];
  
  // Group decisions by production line and TDP
  const slotMap = new Map<string, LineProductionSlot>();
  
  for (const decision of productionDecisions) {
    if (decision.round !== round || decision.tdp !== tdp) {
      continue; // Skip decisions for other rounds/TDPs
    }
    
    const line = productionLines.find(l => l.id === decision.productionLineId);
    if (!line) continue;
    
    const factory = locations.find(loc => loc.id === line.factoryId);
    if (!factory) continue;
    
    const product = products.find(p => p.id === decision.productId);
    if (!product) continue;
    
    const slotKey = `${decision.productionLineId}-${tdp}`;
    
    if (!slotMap.has(slotKey)) {
      slotMap.set(slotKey, {
        lineId: line.id,
        lineName: line.name,
        factoryId: factory.id,
        factoryName: factory.name,
        tdp,
        capacityPerTDP: line.capacityPerTDP,
        plans: [],
        results: [],
        productsProduced: new Set()
      });
    }
    
    const slot = slotMap.get(slotKey)!;
    slot.plans.push({
      teamId: decision.teamId,
      teamName: teamNames.get(decision.teamId) || 'Unknown Team',
      productionLineId: line.id,
      productId: product.id,
      productName: product.name,
      quantity: decision.quantity,
      priority: decision.priority
    });
  }
  
  // Process each production slot
  for (const slot of Array.from(slotMap.values())) {
    const slotResults = processProductionSlot(slot);
    allResults.push(...slotResults);
  }
  
  return allResults;
}

/**
 * Step 2.2: Priority-based allocation for a single line-TDP slot
 */
function processProductionSlot(slot: LineProductionSlot): ProductionResult[] {
  // Sort plans by priority (lower number = higher priority)
  slot.plans.sort((a, b) => {
    if (a.priority !== b.priority) {
      return a.priority - b.priority;
    }
    // Tie-breaker: alphabetical by team name
    return a.teamName.localeCompare(b.teamName);
  });
  
  let remainingCapacity = slot.capacityPerTDP;
  const results: ProductionResult[] = [];
  
  for (const plan of slot.plans) {
    if (remainingCapacity <= 0) {
      // No capacity left - unfulfilled
      results.push({
        teamId: plan.teamId,
        productionLineId: plan.productionLineId,
        productId: plan.productId,
        plannedQuantity: plan.quantity,
        producedQuantity: 0,
        priority: plan.priority,
        fulfilled: false
      });
      continue;
    }
    
    // Allocate up to remaining capacity (partial fulfillment allowed)
    const allocatedQuantity = Math.min(plan.quantity, remainingCapacity);
    const fulfilled = allocatedQuantity === plan.quantity;
    
    // Track which products are produced on this line (for changeover detection)
    if (allocatedQuantity > 0) {
      slot.productsProduced.add(plan.productId);
    }
    
    results.push({
      teamId: plan.teamId,
      productionLineId: plan.productionLineId,
      productId: plan.productId,
      plannedQuantity: plan.quantity,
      producedQuantity: allocatedQuantity, // Will apply efficiency losses next
      priority: plan.priority,
      fulfilled
    });
    
    remainingCapacity -= allocatedQuantity;
  }
  
  // Step 2.3: Apply efficiency losses
  applyEfficiencyLosses(results, slot.productsProduced);
  
  return results;
}

/**
 * Step 2.3: Apply standard efficiency loss (5-7%) + changeover loss (3%)
 */
function applyEfficiencyLosses(
  results: ProductionResult[],
  productsProduced: Set<string>
): void {
  const hasChangeover = productsProduced.size > 1;
  
  for (const result of results) {
    if (result.producedQuantity === 0) continue; // Skip unfulfilled plans
    
    // Standard efficiency loss: 5-7% random
    const standardLoss = 0.05 + Math.random() * 0.02; // 5-7%
    let finalQuantity = result.producedQuantity * (1 - standardLoss);
    
    // Changeover loss: additional 3% if multiple products
    if (hasChangeover) {
      const changeoverLoss = 0.03;
      finalQuantity *= (1 - changeoverLoss);
    }
    
    result.producedQuantity = Math.round(finalQuantity);
  }
}

/**
 * Step 2.4: Create factory inventory records with 1 TDP lead time
 */
export function createFactoryInventoryRecords(
  productionResults: ProductionResult[],
  lineToFactoryMap: Map<string, string>,
  gameId: string,
  round: number,
  currentTDP: number
): InsertFactoryInventory[] {
  const inventoryRecords: InsertFactoryInventory[] = [];
  
  // Production completed in currentTDP becomes available in nextTDP
  const nextTDP = currentTDP === 3 ? 1 : currentTDP + 1;
  const nextRound = currentTDP === 3 ? round + 1 : round;
  
  for (const result of productionResults) {
    if (result.producedQuantity > 0) {
      const factoryId = lineToFactoryMap.get(result.productionLineId);
      if (!factoryId) {
        console.error(`[Production Engine] Factory ID not found for line ${result.productionLineId}`);
        continue;
      }
      
      inventoryRecords.push({
        teamId: result.teamId,
        gameId,
        factoryId,
        productId: result.productId,
        round: nextRound,
        tdp: nextTDP,
        quantity: result.producedQuantity
      });
    }
  }
  
  return inventoryRecords;
}

/**
 * Get available factory inventory for a team at a specific round/TDP
 */
export function getAvailableInventory(
  factoryInventory: FactoryInventory[],
  teamId: string,
  round: number,
  tdp: number
): Map<string, number> {
  const inventory = new Map<string, number>();
  
  for (const item of factoryInventory) {
    if (item.teamId === teamId && item.round === round && item.tdp === tdp) {
      const current = inventory.get(item.productId) || 0;
      inventory.set(item.productId, current + item.quantity);
    }
  }
  
  return inventory;
}

/**
 * Summary statistics for production results
 */
export interface ProductionSummary {
  totalPlanned: number;
  totalProduced: number;
  totalFulfilled: number;
  totalUnfulfilled: number;
  efficiencyRate: number; // produced / planned
  fulfillmentRate: number; // fulfilled plans / total plans
}

export function calculateProductionSummary(results: ProductionResult[]): ProductionSummary {
  const totalPlanned = results.reduce((sum, r) => sum + r.plannedQuantity, 0);
  const totalProduced = results.reduce((sum, r) => sum + r.producedQuantity, 0);
  const totalFulfilled = results.filter(r => r.fulfilled).length;
  const totalUnfulfilled = results.filter(r => !r.fulfilled).length;
  
  const efficiencyRate = totalPlanned > 0 ? totalProduced / totalPlanned : 0;
  const fulfillmentRate = results.length > 0 ? totalFulfilled / results.length : 0;
  
  return {
    totalPlanned,
    totalProduced,
    totalFulfilled,
    totalUnfulfilled,
    efficiencyRate,
    fulfillmentRate
  };
}
