import type {
  Distribution,
  Location,
  Product,
  Route,
  InsertLocationInventory,
  LocationInventory
} from "@shared/schema";

/**
 * Distribution Simulation Engine (Phase 2: Sequential TDP-by-TDP Processing)
 * 
 * Handles stock transfers between locations with:
 * - Priority-based allocation
 * - Real product-level inventory availability checks (after sales deduction)
 * - Automatic spot-booking of trucks at 2x cost if pre-booked capacity insufficient
 * - Unique random 1-3% in-transit loss per shipment
 * - 1 TDP lead time for arrival (goods arrive at destination next TDP)
 */

interface DistributionPlan {
  teamId: string;
  fromLocationId: string;
  toLocationId: string;
  productId: string;
  quantityRequested: number; // In product units
  truck30Count: number;
  truck60Count: number;
  priority: number;
}

export interface DistributionResult {
  teamId: string;
  fromLocationId: string;
  toLocationId: string;
  productId: string;
  quantityRequested: number; // What was requested
  quantityAvailable: number; // What was in stock
  quantityShipped: number; // What was actually shipped (min of requested, available, truck capacity)
  quantityArriving: number; // After 1-3% in-transit loss
  inTransitLoss: number; // Actual loss percentage applied (1-3%)
  
  // Trucking details
  requestedTruck30: number;
  requestedTruck60: number;
  actualTruck30Used: number; // May include spot-booked
  actualTruck60Used: number;
  spotBookedTruck30: number; // Extra trucks at 2x cost
  spotBookedTruck60: number;
  
  // Costs
  trucking30Cost: number; // Regular cost for pre-booked trucks
  trucking60Cost: number;
  spotTrucking30Cost: number; // 2x cost for spot-booked trucks
  spotTrucking60Cost: number;
  totalTruckingCost: number;
  
  // Status
  fulfilled: boolean; // True if shipped exactly what was requested
  inventoryShortfall: number; // How much inventory was missing
  truckingShortfall: number; // How much trucking capacity was missing (before spot-booking)
}

/**
 * Execute distribution plans for a single TDP
 * 
 * Process flow:
 * 1. Check inventory availability at source (after sales have been deducted)
 * 2. Clamp shipment to available inventory
 * 3. Check if pre-booked truck capacity is sufficient
 * 4. Spot-book additional trucks at 2x cost if needed
 * 5. Apply unique 1-3% in-transit loss per shipment
 * 6. Return results (inventory records created later via createInTransitInventory)
 */
export function executeDistribution(
  distributionDecisions: Distribution[],
  locationInventory: LocationInventory[],
  routes: Route[],
  products: Product[],
  round: number,
  tdp: number,
  teamNames: Map<string, string>
): DistributionResult[] {
  
  const results: DistributionResult[] = [];
  
  // Build inventory state map: key = "teamId-locationId-productId"
  const inventoryMap = new Map<string, number>();
  for (const inv of locationInventory) {
    const key = `${inv.teamId}-${inv.locationId}-${inv.productId}`;
    const current = inventoryMap.get(key) || 0;
    inventoryMap.set(key, current + inv.quantity);
  }
  
  // Filter decisions for this round/TDP and sort by priority (lower = higher priority)
  const relevantDecisions = distributionDecisions
    .filter(d => d.round === round && d.tdp === tdp)
    .sort((a, b) => a.priority - b.priority);
  
  // Process each distribution decision in priority order
  for (const decision of relevantDecisions) {
    
    const route = routes.find(r => 
      r.fromLocationId === decision.fromLocationId && 
      r.toLocationId === decision.toLocationId
    );
    
    if (!route) {
      console.warn(`[Distribution] No route found from ${decision.fromLocationId} to ${decision.toLocationId}`);
      continue;
    }
    
    const result = processDistributionPlan(
      decision,
      route,
      inventoryMap,
      products,
      teamNames.get(decision.teamId) || 'Unknown Team'
    );
    
    results.push(result);
  }
  
  return results;
}

/**
 * Optimize truck loading to maximize utilization (target 100%)
 * 
 * Given a required number of pallets, find the optimal combination of 
 * 30-pallet and 60-pallet trucks that:
 * 1. Meets or exceeds the required capacity
 * 2. Maximizes utilization (minimizes wasted space)
 * 3. When utilization is equal, prefers fewer trucks
 * 4. When truck count is equal, prefers larger trucks (60P over 30P)
 * 
 * Strategy: Try all feasible combinations and select using the above priority rules
 */
function optimizeTruckLoading(requiredPallets: number): { truck30: number; truck60: number; utilization: number } {
  if (requiredPallets === 0) {
    return { truck30: 0, truck60: 0, utilization: 0 };
  }
  
  let bestMix = { truck30: 0, truck60: 0, utilization: 0 };
  let bestWaste = Infinity;
  let bestTotalTrucks = Infinity;
  
  // Try different combinations of 60P and 30P trucks
  // Start with maximum 60P trucks and decrease
  const max60Trucks = Math.ceil(requiredPallets / 60);
  
  for (let truck60 = 0; truck60 <= max60Trucks; truck60++) {
    const remaining = requiredPallets - (truck60 * 60);
    
    if (remaining <= 0) {
      // Only 60P trucks needed
      const capacity = truck60 * 60;
      const utilization = (requiredPallets / capacity) * 100;
      const waste = capacity - requiredPallets;
      const totalTrucks = truck60;
      
      // Priority: 1) utilization, 2) fewer trucks, 3) more 60P trucks, 4) less waste
      if (utilization > bestMix.utilization || 
          (utilization === bestMix.utilization && totalTrucks < bestTotalTrucks) ||
          (utilization === bestMix.utilization && totalTrucks === bestTotalTrucks && truck60 > bestMix.truck60) ||
          (utilization === bestMix.utilization && totalTrucks === bestTotalTrucks && truck60 === bestMix.truck60 && waste < bestWaste)) {
        bestMix = { truck30: 0, truck60, utilization };
        bestWaste = waste;
        bestTotalTrucks = totalTrucks;
      }
    } else {
      // Need some 30P trucks for the remainder
      const truck30 = Math.ceil(remaining / 30);
      const capacity = (truck60 * 60) + (truck30 * 30);
      const utilization = (requiredPallets / capacity) * 100;
      const waste = capacity - requiredPallets;
      const totalTrucks = truck60 + truck30;
      
      // Priority: 1) utilization, 2) fewer trucks, 3) more 60P trucks, 4) less waste
      if (utilization > bestMix.utilization || 
          (utilization === bestMix.utilization && totalTrucks < bestTotalTrucks) ||
          (utilization === bestMix.utilization && totalTrucks === bestTotalTrucks && truck60 > bestMix.truck60) ||
          (utilization === bestMix.utilization && totalTrucks === bestTotalTrucks && truck60 === bestMix.truck60 && waste < bestWaste)) {
        bestMix = { truck30, truck60, utilization };
        bestWaste = waste;
        bestTotalTrucks = totalTrucks;
      }
    }
  }
  
  // Also check the case of using only 30P trucks
  const onlyTruck30 = Math.ceil(requiredPallets / 30);
  const capacity30 = onlyTruck30 * 30;
  const utilization30 = (requiredPallets / capacity30) * 100;
  const waste30 = capacity30 - requiredPallets;
  const totalTrucks30 = onlyTruck30;
  
  // Priority: 1) utilization, 2) fewer trucks, 3) more 60P trucks, 4) less waste
  if (utilization30 > bestMix.utilization || 
      (utilization30 === bestMix.utilization && totalTrucks30 < bestTotalTrucks) ||
      (utilization30 === bestMix.utilization && totalTrucks30 === bestTotalTrucks && 0 > bestMix.truck60) ||
      (utilization30 === bestMix.utilization && totalTrucks30 === bestTotalTrucks && 0 === bestMix.truck60 && waste30 < bestWaste)) {
    bestMix = { truck30: onlyTruck30, truck60: 0, utilization: utilization30 };
    bestWaste = waste30;
    bestTotalTrucks = totalTrucks30;
  }
  
  return bestMix;
}

/**
 * Process a single distribution plan with real inventory checks and spot-booking
 */
function processDistributionPlan(
  decision: Distribution,
  route: Route,
  inventoryMap: Map<string, number>,
  products: Product[],
  teamName: string
): DistributionResult {
  
  // Calculate total truck capacity in pallets
  const preBookedCapacity = (decision.truck30Count * 30) + (decision.truck60Count * 60);
  
  // Get product and quantity from decision
  const productId = decision.productId;
  const quantityRequested = decision.quantityRequested;
  
  // Check inventory availability at source location
  const inventoryKey = `${decision.teamId}-${decision.fromLocationId}-${productId}`;
  const quantityAvailable = inventoryMap.get(inventoryKey) || 0;
  
  // Clamp shipment to available inventory
  const quantityToShip = Math.min(quantityRequested, quantityAvailable);
  const inventoryShortfall = Math.max(0, quantityRequested - quantityAvailable);
  
  // Get product to access pallet size
  const product = products.find(p => p.id === productId);
  if (!product) {
    console.warn(`[Distribution] Product ${productId} not found`);
    // Fallback to no shipment if product not found
    return {
      teamId: decision.teamId,
      fromLocationId: decision.fromLocationId,
      toLocationId: decision.toLocationId,
      productId,
      quantityRequested,
      quantityAvailable: 0,
      quantityShipped: 0,
      quantityArriving: 0,
      inTransitLoss: 0,
      requestedTruck30: decision.truck30Count,
      requestedTruck60: decision.truck60Count,
      actualTruck30Used: 0,
      actualTruck60Used: 0,
      spotBookedTruck30: 0,
      spotBookedTruck60: 0,
      trucking30Cost: 0,
      trucking60Cost: 0,
      spotTrucking30Cost: 0,
      spotTrucking60Cost: 0,
      totalTruckingCost: 0,
      fulfilled: false,
      inventoryShortfall: quantityRequested,
      truckingShortfall: 0
    };
  }
  
  // Calculate required truck capacity in pallets (convert units to pallets using product's pallet size)
  const requiredPallets = Math.ceil(quantityToShip / product.palletSize);
  const requiredCapacity = requiredPallets;
  
  // Determine if we need spot-booking
  let actualTruck30Used = decision.truck30Count;
  let actualTruck60Used = decision.truck60Count;
  let spotBookedTruck30 = 0;
  let spotBookedTruck60 = 0;
  let truckingShortfall = 0;
  
  if (requiredCapacity > preBookedCapacity) {
    truckingShortfall = requiredCapacity - preBookedCapacity;
    
    // Optimize spot-booking to maximize truck load utilization (target 100%)
    // Use optimization algorithm to find best truck combination
    const additionalPallets = truckingShortfall;
    const optimalMix = optimizeTruckLoading(additionalPallets);
    spotBookedTruck60 = optimalMix.truck60;
    spotBookedTruck30 = optimalMix.truck30;
    
    console.log(`[Distribution] ${teamName}: Optimized spot-booking for ${additionalPallets} pallets -> ${spotBookedTruck60}x60P + ${spotBookedTruck30}x30P (${optimalMix.utilization.toFixed(1)}% utilization)`);
    
    actualTruck30Used += spotBookedTruck30;
    actualTruck60Used += spotBookedTruck60;
  }
  
  // Calculate trucking costs
  const trucking30Cost = decision.truck30Count * route.truck30Cost;
  const trucking60Cost = decision.truck60Count * route.truck60Cost;
  const spotTrucking30Cost = spotBookedTruck30 * route.truck30Cost * 2; // 2x cost
  const spotTrucking60Cost = spotBookedTruck60 * route.truck60Cost * 2; // 2x cost
  const totalTruckingCost = trucking30Cost + trucking60Cost + spotTrucking30Cost + spotTrucking60Cost;
  
  // Apply unique random 1-3% in-transit loss to this specific shipment
  const inTransitLoss = 0.01 + Math.random() * 0.02; // Random 1-3%
  const quantityArriving = Math.round(quantityToShip * (1 - inTransitLoss));
  
  // Deduct shipped quantity from source inventory
  if (quantityToShip > 0) {
    inventoryMap.set(inventoryKey, quantityAvailable - quantityToShip);
  }
  
  const fulfilled = inventoryShortfall === 0 && truckingShortfall === 0;
  
  return {
    teamId: decision.teamId,
    fromLocationId: decision.fromLocationId,
    toLocationId: decision.toLocationId,
    productId,
    quantityRequested,
    quantityAvailable,
    quantityShipped: quantityToShip,
    quantityArriving,
    inTransitLoss: inTransitLoss * 100, // Convert to percentage
    requestedTruck30: decision.truck30Count,
    requestedTruck60: decision.truck60Count,
    actualTruck30Used,
    actualTruck60Used,
    spotBookedTruck30,
    spotBookedTruck60,
    trucking30Cost,
    trucking60Cost,
    spotTrucking30Cost,
    spotTrucking60Cost,
    totalTruckingCost,
    fulfilled,
    inventoryShortfall,
    truckingShortfall: Math.max(0, truckingShortfall - (spotBookedTruck30 * 30 + spotBookedTruck60 * 60))
  };
}

/**
 * Create location inventory records with 1 TDP lead time
 * 
 * Goods shipped in currentTDP arrive at destination in nextTDP
 * These records must be persisted to the database so they're available
 * for sales in the next TDP
 */
export function createInTransitInventory(
  distributionResults: DistributionResult[],
  gameId: string,
  round: number,
  currentTDP: number
): InsertLocationInventory[] {
  const inventoryRecords: InsertLocationInventory[] = [];
  
  // Calculate next TDP (with round wrap)
  const nextTDP = currentTDP === 3 ? 1 : currentTDP + 1;
  const nextRound = currentTDP === 3 ? round + 1 : round;
  
  for (const result of distributionResults) {
    if (result.quantityArriving > 0) {
      inventoryRecords.push({
        teamId: result.teamId,
        gameId,
        locationId: result.toLocationId,
        productId: result.productId,
        round: nextRound,
        tdp: nextTDP,
        quantity: result.quantityArriving
      });
    }
  }
  
  return inventoryRecords;
}

/**
 * Calculate distribution summary statistics
 */
export interface DistributionSummary {
  totalShipments: number;
  totalUnitsShipped: number;
  totalUnitsArriving: number;
  totalInTransitLoss: number;
  totalTruckingCost: number;
  totalSpotTruckingCost: number;
  averageInTransitLoss: number;
  fulfillmentRate: number;
  spotBookingRate: number; // % of shipments requiring spot-booking
}

export function calculateDistributionSummary(
  results: DistributionResult[]
): DistributionSummary {
  const totalShipments = results.length;
  const totalUnitsShipped = results.reduce((sum, r) => sum + r.quantityShipped, 0);
  const totalUnitsArriving = results.reduce((sum, r) => sum + r.quantityArriving, 0);
  const totalTruckingCost = results.reduce((sum, r) => sum + r.totalTruckingCost, 0);
  const totalSpotTruckingCost = results.reduce((sum, r) => sum + r.spotTrucking30Cost + r.spotTrucking60Cost, 0);
  
  const totalInTransitLoss = totalUnitsShipped - totalUnitsArriving;
  const averageInTransitLoss = totalUnitsShipped > 0 
    ? (totalInTransitLoss / totalUnitsShipped) * 100 
    : 0;
  
  const fulfilledShipments = results.filter(r => r.fulfilled).length;
  const fulfillmentRate = totalShipments > 0 ? (fulfilledShipments / totalShipments) * 100 : 100;
  
  const spotBookedShipments = results.filter(r => r.spotBookedTruck30 > 0 || r.spotBookedTruck60 > 0).length;
  const spotBookingRate = totalShipments > 0 ? (spotBookedShipments / totalShipments) * 100 : 0;
  
  return {
    totalShipments,
    totalUnitsShipped,
    totalUnitsArriving,
    totalInTransitLoss,
    totalTruckingCost,
    totalSpotTruckingCost,
    averageInTransitLoss,
    fulfillmentRate,
    spotBookingRate
  };
}
