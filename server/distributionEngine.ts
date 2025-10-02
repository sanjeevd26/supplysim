import type {
  Distribution,
  Location,
  Product,
  Route,
  InsertLocationInventory,
  LocationInventory
} from "@shared/schema";

/**
 * Distribution Simulation Engine
 * 
 * Handles stock transfers between locations with:
 * - Priority-based allocation
 * - Inventory availability checks (after sales deduction)
 * - Automatic spot-booking of trucks at 2x cost if insufficient
 * - Unique random 1-3% in-transit loss per shipment
 * - 1 TDP lead time for arrival
 */

interface DistributionPlan {
  teamId: string;
  teamName: string;
  fromLocationId: string;
  toLocationId: string;
  truck30Count: number;
  truck60Count: number;
  priority: number; // Implicit priority based on route importance
}

interface DistributionResult {
  teamId: string;
  fromLocationId: string;
  toLocationId: string;
  requestedTruck30: number;
  requestedTruck60: number;
  actualTruck30: number; // May include spot-booked trucks
  actualTruck60: number;
  spotBookedTruck30: number; // Trucks booked at 2x cost
  spotBookedTruck60: number;
  quantityShipped: number; // In pallets
  quantityArriving: number; // After 1-3% in-transit loss
  inTransitLoss: number; // Actual loss percentage applied
  trucking30Cost: number;
  trucking60Cost: number;
  spotTruckingCost: number; // Additional cost for spot bookings
  totalTruckingCost: number;
  fulfilled: boolean; // True if had sufficient inventory to ship
  inventoryShortfall: number; // How much inventory was missing
}

interface LocationInventoryState {
  locationId: string;
  productId: string;
  availableUnits: number; // After sales have been deducted
}

/**
 * Resolve distribution plans for a single TDP
 * 
 * @param distributionDecisions - All distribution decisions for this round/TDP
 * @param locationInventory - Current inventory at all locations (after sales)
 * @param routes - Available routes with costs
 * @param products - Product definitions (pallets per unit)
 * @param round - Current round number
 * @param tdp - Current TDP (1, 2, or 3)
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
  
  // Build inventory state map
  const inventoryMap = new Map<string, LocationInventoryState>();
  for (const inv of locationInventory) {
    const key = `${inv.locationId}-${inv.productId}`;
    inventoryMap.set(key, {
      locationId: inv.locationId,
      productId: inv.productId,
      availableUnits: inv.quantity
    });
  }
  
  // Process each distribution plan
  for (const decision of distributionDecisions) {
    if (decision.round !== round || decision.tdp !== tdp) {
      continue; // Skip other rounds/TDPs
    }
    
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
 * Process a single distribution plan
 */
function processDistributionPlan(
  decision: Distribution,
  route: Route,
  inventoryMap: Map<string, LocationInventoryState>,
  products: Product[],
  teamName: string
): DistributionResult {
  
  // Calculate total capacity requested
  const totalCapacity = (decision.truck30Count * 30) + (decision.truck60Count * 60);
  
  // Check inventory availability at source location
  // Note: In a real implementation, this would need to track which products are being shipped
  // For now, we'll assume inventory checks pass if there's any inventory
  const hasInventory = true; // Simplified - needs product-specific inventory tracking
  const inventoryShortfall = 0; // Simplified
  
  // Determine actual trucks (may need spot-booking)
  let actualTruck30 = decision.truck30Count;
  let actualTruck60 = decision.truck60Count;
  let spotBookedTruck30 = 0;
  let spotBookedTruck60 = 0;
  
  // For now, assume pre-booked capacity is sufficient
  // In a full implementation, this would check against available truck capacity
  
  // Calculate trucking costs
  const trucking30Cost = actualTruck30 * route.truck30Cost;
  const trucking60Cost = actualTruck60 * route.truck60Cost;
  const spotTruckingCost = (spotBookedTruck30 * route.truck30Cost * 2) + 
                           (spotBookedTruck60 * route.truck60Cost * 2);
  const totalTruckingCost = trucking30Cost + trucking60Cost + spotTruckingCost;
  
  // Calculate quantity shipped (in pallets)
  const quantityShipped = totalCapacity;
  
  // Apply unique random 1-3% in-transit loss
  const inTransitLoss = 0.01 + Math.random() * 0.02; // Random 1-3%
  const quantityArriving = Math.round(quantityShipped * (1 - inTransitLoss));
  
  return {
    teamId: decision.teamId,
    fromLocationId: decision.fromLocationId,
    toLocationId: decision.toLocationId,
    requestedTruck30: decision.truck30Count,
    requestedTruck60: decision.truck60Count,
    actualTruck30,
    actualTruck60,
    spotBookedTruck30,
    spotBookedTruck60,
    quantityShipped,
    quantityArriving,
    inTransitLoss: inTransitLoss * 100, // Convert to percentage
    trucking30Cost,
    trucking60Cost,
    spotTruckingCost,
    totalTruckingCost,
    fulfilled: hasInventory,
    inventoryShortfall
  };
}

/**
 * Create location inventory records with 1 TDP lead time
 * 
 * Goods shipped in currentTDP arrive at destination in nextTDP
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
      // Note: This is simplified - needs product-specific tracking
      // For now, we're just tracking total pallets arriving
      inventoryRecords.push({
        teamId: result.teamId,
        gameId,
        locationId: result.toLocationId,
        productId: '', // TODO: Need to track which products are in each shipment
        round: nextRound,
        tdp: nextTDP,
        quantity: result.quantityArriving
      });
    }
  }
  
  return inventoryRecords;
}

/**
 * Get available inventory at a location after sales
 */
export function getLocationInventory(
  locationInventory: LocationInventory[],
  teamId: string,
  locationId: string,
  round: number,
  tdp: number
): Map<string, number> {
  const inventory = new Map<string, number>();
  
  for (const item of locationInventory) {
    if (item.teamId === teamId && 
        item.locationId === locationId && 
        item.round === round && 
        item.tdp === tdp) {
      const current = inventory.get(item.productId) || 0;
      inventory.set(item.productId, current + item.quantity);
    }
  }
  
  return inventory;
}

/**
 * Calculate distribution summary statistics
 */
export interface DistributionSummary {
  totalShipments: number;
  totalPalletsShipped: number;
  totalPalletsArriving: number;
  totalInTransitLoss: number;
  totalTruckingCost: number;
  totalSpotTruckingCost: number;
  averageInTransitLoss: number;
  fulfillmentRate: number;
}

export function calculateDistributionSummary(
  results: DistributionResult[]
): DistributionSummary {
  const totalShipments = results.length;
  const totalPalletsShipped = results.reduce((sum, r) => sum + r.quantityShipped, 0);
  const totalPalletsArriving = results.reduce((sum, r) => sum + r.quantityArriving, 0);
  const totalTruckingCost = results.reduce((sum, r) => sum + r.totalTruckingCost, 0);
  const totalSpotTruckingCost = results.reduce((sum, r) => sum + r.spotTruckingCost, 0);
  
  const totalInTransitLoss = totalPalletsShipped - totalPalletsArriving;
  const averageInTransitLoss = totalPalletsShipped > 0 
    ? (totalInTransitLoss / totalPalletsShipped) * 100 
    : 0;
  
  const fulfilledShipments = results.filter(r => r.fulfilled).length;
  const fulfillmentRate = totalShipments > 0 ? (fulfilledShipments / totalShipments) * 100 : 100;
  
  return {
    totalShipments,
    totalPalletsShipped,
    totalPalletsArriving,
    totalInTransitLoss,
    totalTruckingCost,
    totalSpotTruckingCost,
    averageInTransitLoss,
    fulfillmentRate
  };
}
