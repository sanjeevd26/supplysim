import type { Location, Product, SalesHistory, ProductionLine, Region } from "@shared/schema";

export interface StartingInventoryItem {
  locationId: string;
  locationName: string;
  locationType: string;
  regionId: string;
  regionName: string;
  productId: string;
  productName: string;
  quantity: number;
}

/**
 * Calculate starting inventory based on last month's sales
 * - Depot: 45-50% of last month's sales (region-product level, split randomly among depots)
 * - Hub: 35-40% of last month's sales (region-product level, split randomly among hubs)
 * - Factory: 25-30% of last month's sales (region-product level, distributed among factories that can produce that product)
 */
export function calculateStartingInventory(
  locations: Location[],
  products: Product[],
  regions: Region[],
  salesHistory: SalesHistory[],
  productionLines: ProductionLine[]
): StartingInventoryItem[] {
  const result: StartingInventoryItem[] = [];

  // Handle empty sales history
  if (salesHistory.length === 0) {
    return [];
  }

  // Find the last month in sales history
  const maxYear = Math.max(...salesHistory.map(sh => sh.year));
  const lastMonthSales = salesHistory.filter(sh => sh.year === maxYear);
  
  if (lastMonthSales.length === 0) {
    return [];
  }
  
  const maxMonth = Math.max(...lastMonthSales.map(sh => sh.month));

  // Calculate total sales per region-product for last month
  const regionProductSales = new Map<string, number>();
  
  for (const sale of salesHistory.filter(sh => sh.year === maxYear && sh.month === maxMonth)) {
    // Get the depot location to determine region
    const depot = locations.find(l => l.id === sale.depotId);
    if (!depot) continue;
    
    const key = `${depot.regionId}|${sale.productId}`;
    regionProductSales.set(key, (regionProductSales.get(key) || 0) + sale.units);
  }

  // Helper function to generate distribution percentages that sum to exactly 1
  // These represent how to distribute 100% of starting inventory across the supply chain
  const generateDistributionPercentages = () => {
    // Target: Depot 45-50%, Hub 35-40%, Factory 25-30% (must sum to 100%)
    // Sample within constrained ranges
    const depotPct = 0.45 + Math.random() * 0.05; // 45-50%
    
    // Hub must be in 35-40% range AND leave room for factory (25-30%)
    const maxHub = Math.min(0.40, 1.0 - depotPct - 0.25); // Ensure factory >= 25%
    const minHub = Math.max(0.35, 1.0 - depotPct - 0.30); // Ensure factory <= 30%
    
    // If ranges are compatible, sample; otherwise use midpoint
    const hubPct = (minHub <= maxHub) 
      ? minHub + Math.random() * (maxHub - minHub)
      : (minHub + maxHub) / 2;
    
    const factoryPct = 1.0 - depotPct - hubPct;
    
    return { depot: depotPct, hub: hubPct, factory: factoryPct };
  };

  // Process each region-product combination
  for (const [key, totalSales] of Array.from(regionProductSales.entries())) {
    const [regionId, productId] = key.split('|');
    const region = regions.find(r => r.id === regionId);
    const product = products.find(p => p.id === productId);
    
    if (!region || !product) continue;

    // Generate distribution percentages (sum to 100% of starting inventory)
    // Starting inventory is 100% of last month's sales
    const distribution = generateDistributionPercentages();
    
    // Calculate inventory quantities for each tier
    const depotInventory = Math.round(totalSales * distribution.depot);
    const hubInventory = Math.round(totalSales * distribution.hub);
    const factoryInventory = Math.round(totalSales * distribution.factory);

    // Get locations in this region
    const regionDepots = locations.filter(l => l.regionId === regionId && l.type === 'depot');
    const regionHubs = locations.filter(l => l.regionId === regionId && l.type === 'hub');
    const regionFactories = locations.filter(l => l.regionId === regionId && l.type === 'factory');

    // Filter factories that can produce this product
    const producingFactories = regionFactories.filter(factory => {
      return productionLines.some(pl => pl.factoryId === factory.id && pl.productIds.includes(productId));
    });

    // Distribute depot inventory randomly among depots
    if (regionDepots.length > 0 && depotInventory > 0) {
      const depotShares = distributeRandomly(depotInventory, regionDepots.length);
      regionDepots.forEach((depot, idx) => {
        if (depotShares[idx] > 0) {
          result.push({
            locationId: depot.id,
            locationName: depot.name,
            locationType: 'depot',
            regionId: region.id,
            regionName: region.name,
            productId: product.id,
            productName: product.name,
            quantity: depotShares[idx]
          });
        }
      });
    }

    // Distribute hub inventory randomly among hubs
    if (regionHubs.length > 0 && hubInventory > 0) {
      const hubShares = distributeRandomly(hubInventory, regionHubs.length);
      regionHubs.forEach((hub, idx) => {
        if (hubShares[idx] > 0) {
          result.push({
            locationId: hub.id,
            locationName: hub.name,
            locationType: 'hub',
            regionId: region.id,
            regionName: region.name,
            productId: product.id,
            productName: product.name,
            quantity: hubShares[idx]
          });
        }
      });
    }

    // Distribute factory inventory randomly among producing factories
    if (producingFactories.length > 0 && factoryInventory > 0) {
      const factoryShares = distributeRandomly(factoryInventory, producingFactories.length);
      producingFactories.forEach((factory, idx) => {
        if (factoryShares[idx] > 0) {
          result.push({
            locationId: factory.id,
            locationName: factory.name,
            locationType: 'factory',
            regionId: region.id,
            regionName: region.name,
            productId: product.id,
            productName: product.name,
            quantity: factoryShares[idx]
          });
        }
      });
    }
  }

  return result;
}

/**
 * Distribute a total amount randomly among n shares
 * Uses Dirichlet-like distribution to ensure all shares are used
 */
function distributeRandomly(total: number, count: number): number[] {
  if (count === 0) return [];
  if (count === 1) return [total];

  // Generate random weights
  const weights = Array.from({ length: count }, () => Math.random() + 0.1);
  const sumWeights = weights.reduce((a, b) => a + b, 0);

  // Normalize and distribute
  let distributed = weights.map(w => Math.round((w / sumWeights) * total));
  
  // Adjust for rounding errors
  const diff = total - distributed.reduce((a, b) => a + b, 0);
  if (diff !== 0) {
    distributed[0] += diff;
  }

  return distributed;
}
