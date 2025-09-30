import { db } from "./db";
import { 
  regions, products, categories, locations, productionLines, routes, salesHistory,
  type InsertRegion, type InsertCategory, type InsertProduct, type InsertLocation,
  type InsertProductionLine, type InsertRoute, type InsertSalesHistory
} from "@shared/schema";

/**
 * Seeds the supply chain configuration for a new game
 * Based on the SupplySim case study specifications
 */
export async function seedSupplyChainConfiguration(gameId: string) {
  // Create regions
  const regionData: Omit<InsertRegion, 'gameId'>[] = [
    {
      name: 'Novaria',
      capital: 'Oasis City',
      area: 650200,
      population: 112890000,
      gdp: 5091,
      perCapitaIncome: 45097,
      unemploymentRate: 5.3,
      marketType: 'developed'
    },
    {
      name: 'LalaLand',
      capital: 'Veridia',
      area: 850168,
      population: 262020000,
      gdp: 897,
      perCapitaIncome: 3423,
      unemploymentRate: 8.5,
      marketType: 'emerging'
    }
  ];

  const createdRegions = await db.insert(regions).values(
    regionData.map((r) => ({ ...r, gameId }))
  ).returning();

  const novariaRegion = createdRegions.find((r) => r.name === 'Novaria')!;
  const lalaLandRegion = createdRegions.find((r) => r.name === 'LalaLand')!;

  // Create categories
  const categoryData: Omit<InsertCategory, 'gameId'>[] = [
    { name: 'Personal Care', description: 'Personal care and hygiene products' },
    { name: 'Nutrition', description: 'Nutritional supplements and food products' }
  ];

  const createdCategories = await db.insert(categories).values(
    categoryData.map((c) => ({ ...c, gameId }))
  ).returning();

  const personalCareCategory = createdCategories.find((c) => c.name === 'Personal Care')!;
  const nutritionCategory = createdCategories.find((c) => c.name === 'Nutrition')!;

  // Create products
  const productData: Omit<InsertProduct, 'gameId'>[] = [
    // Personal Care products
    { categoryId: personalCareCategory.id, name: 'Avion', basePrice: 36, unitCost: 14.8, palletSize: 100 },
    { categoryId: personalCareCategory.id, name: 'Harmonia', basePrice: 87, unitCost: 54.7, palletSize: 80 },
    { categoryId: personalCareCategory.id, name: 'Renara', basePrice: 46, unitCost: 22.5, palletSize: 90 },
    // Nutrition products
    { categoryId: nutritionCategory.id, name: 'Nutron', basePrice: 62, unitCost: 38.2, palletSize: 100 },
    { categoryId: nutritionCategory.id, name: 'SuperFuel', basePrice: 103, unitCost: 64.6, palletSize: 80 },
    { categoryId: nutritionCategory.id, name: 'VitaMax', basePrice: 78, unitCost: 47.7, palletSize: 90 }
  ];

  const createdProducts = await db.insert(products).values(
    productData.map((p) => ({ ...p, gameId }))
  ).returning();

  // Helper to get product by name
  const getProduct = (name: string) => createdProducts.find((p) => p.name === name)!;

  // Create locations (Factories, Hubs, Depots)
  const locationData: Omit<InsertLocation, 'gameId'>[] = [
    // Novaria Factories
    { regionId: novariaRegion.id, name: 'Riverton', type: 'factory', storageCostPerPalletPerTDP: 4, capacity: null },
    { regionId: novariaRegion.id, name: 'Virelia', type: 'factory', storageCostPerPalletPerTDP: 4, capacity: null },
    { regionId: novariaRegion.id, name: 'Emberdale', type: 'factory', storageCostPerPalletPerTDP: 4, capacity: null },
    // Novaria Hubs
    { regionId: novariaRegion.id, name: 'Evercrest', type: 'hub', storageCostPerPalletPerTDP: 1, capacity: null },
    { regionId: novariaRegion.id, name: 'Brookhaven', type: 'hub', storageCostPerPalletPerTDP: 1, capacity: null },
    // Novaria Depots
    { regionId: novariaRegion.id, name: 'Oasis City', type: 'depot', storageCostPerPalletPerTDP: 2, capacity: null },
    { regionId: novariaRegion.id, name: 'Windmere', type: 'depot', storageCostPerPalletPerTDP: 2, capacity: null },
    
    // LalaLand Factories
    { regionId: lalaLandRegion.id, name: 'Navanya', type: 'factory', storageCostPerPalletPerTDP: 4, capacity: null },
    { regionId: lalaLandRegion.id, name: 'Pimpor', type: 'factory', storageCostPerPalletPerTDP: 4, capacity: null },
    { regionId: lalaLandRegion.id, name: 'Vidyapur', type: 'factory', storageCostPerPalletPerTDP: 4, capacity: null },
    // LalaLand Hubs
    { regionId: lalaLandRegion.id, name: 'Duniyabad', type: 'hub', storageCostPerPalletPerTDP: 1, capacity: null },
    { regionId: lalaLandRegion.id, name: 'Itahalli', type: 'hub', storageCostPerPalletPerTDP: 1, capacity: null },
    // LalaLand Depots
    { regionId: lalaLandRegion.id, name: 'Indranagar', type: 'depot', storageCostPerPalletPerTDP: 2, capacity: null },
    { regionId: lalaLandRegion.id, name: 'Nizamgarh', type: 'depot', storageCostPerPalletPerTDP: 2, capacity: null },
    { regionId: lalaLandRegion.id, name: 'Aliyur', type: 'depot', storageCostPerPalletPerTDP: 2, capacity: null }
  ];

  const createdLocations = await db.insert(locations).values(
    locationData.map((l) => ({ ...l, gameId }))
  ).returning();

  // Helper to get location by name
  const getLocation = (name: string) => createdLocations.find((l) => l.name === name)!;

  // Create production lines
  const productionLineData: Omit<InsertProductionLine, 'gameId'>[] = [
    // Riverton (Personal Care - Avion, Harmonia)
    { factoryId: getLocation('Riverton').id, name: 'PL1', capacityPerTDP: 500000, productIds: [getProduct('Avion').id], changeoverCost: 0, efficiencyLoss: 0.05 },
    { factoryId: getLocation('Riverton').id, name: 'PL2', capacityPerTDP: 250000, productIds: [getProduct('Avion').id, getProduct('Harmonia').id], changeoverCost: 5000, efficiencyLoss: 0.05 },
    { factoryId: getLocation('Riverton').id, name: 'PL3', capacityPerTDP: 300000, productIds: [getProduct('Harmonia').id], changeoverCost: 0, efficiencyLoss: 0.05 },
    
    // Virelia (Personal Care - Avion, Renara)
    { factoryId: getLocation('Virelia').id, name: 'PL1', capacityPerTDP: 400000, productIds: [getProduct('Avion').id], changeoverCost: 0, efficiencyLoss: 0.05 },
    { factoryId: getLocation('Virelia').id, name: 'PL2', capacityPerTDP: 200000, productIds: [getProduct('Avion').id, getProduct('Renara').id], changeoverCost: 5000, efficiencyLoss: 0.05 },
    { factoryId: getLocation('Virelia').id, name: 'PL3', capacityPerTDP: 200000, productIds: [getProduct('Avion').id, getProduct('Renara').id], changeoverCost: 5000, efficiencyLoss: 0.05 },
    { factoryId: getLocation('Virelia').id, name: 'PL4', capacityPerTDP: 400000, productIds: [getProduct('Renara').id], changeoverCost: 0, efficiencyLoss: 0.05 },
    
    // Emberdale (Nutrition - All 3)
    { factoryId: getLocation('Emberdale').id, name: 'PL1', capacityPerTDP: 200000, productIds: [getProduct('SuperFuel').id], changeoverCost: 0, efficiencyLoss: 0.05 },
    { factoryId: getLocation('Emberdale').id, name: 'PL2', capacityPerTDP: 200000, productIds: [getProduct('Nutron').id, getProduct('SuperFuel').id, getProduct('VitaMax').id], changeoverCost: 8000, efficiencyLoss: 0.05 },
    { factoryId: getLocation('Emberdale').id, name: 'PL3', capacityPerTDP: 300000, productIds: [getProduct('Nutron').id, getProduct('VitaMax').id], changeoverCost: 5000, efficiencyLoss: 0.05 },
    { factoryId: getLocation('Emberdale').id, name: 'PL4', capacityPerTDP: 300000, productIds: [getProduct('Nutron').id, getProduct('VitaMax').id], changeoverCost: 5000, efficiencyLoss: 0.05 },
    
    // Navanya (Personal Care - Avion, Harmonia)
    { factoryId: getLocation('Navanya').id, name: 'PL1', capacityPerTDP: 400000, productIds: [getProduct('Avion').id], changeoverCost: 0, efficiencyLoss: 0.05 },
    { factoryId: getLocation('Navanya').id, name: 'PL2', capacityPerTDP: 250000, productIds: [getProduct('Avion').id, getProduct('Harmonia').id], changeoverCost: 5000, efficiencyLoss: 0.05 },
    { factoryId: getLocation('Navanya').id, name: 'PL3', capacityPerTDP: 300000, productIds: [getProduct('Harmonia').id], changeoverCost: 0, efficiencyLoss: 0.05 },
    
    // Pimpor (Personal Care - Harmonia, Renara)
    { factoryId: getLocation('Pimpor').id, name: 'PL1', capacityPerTDP: 300000, productIds: [getProduct('Harmonia').id], changeoverCost: 0, efficiencyLoss: 0.05 },
    { factoryId: getLocation('Pimpor').id, name: 'PL2', capacityPerTDP: 400000, productIds: [getProduct('Harmonia').id, getProduct('Renara').id], changeoverCost: 5000, efficiencyLoss: 0.05 },
    { factoryId: getLocation('Pimpor').id, name: 'PL3', capacityPerTDP: 400000, productIds: [getProduct('Renara').id], changeoverCost: 0, efficiencyLoss: 0.05 },
    { factoryId: getLocation('Pimpor').id, name: 'PL4', capacityPerTDP: 600000, productIds: [getProduct('Renara').id], changeoverCost: 0, efficiencyLoss: 0.05 },
    
    // Vidyapur (Nutrition - All 3)
    { factoryId: getLocation('Vidyapur').id, name: 'PL1', capacityPerTDP: 250000, productIds: [getProduct('SuperFuel').id], changeoverCost: 0, efficiencyLoss: 0.05 },
    { factoryId: getLocation('Vidyapur').id, name: 'PL2', capacityPerTDP: 300000, productIds: [getProduct('Nutron').id, getProduct('SuperFuel').id, getProduct('VitaMax').id], changeoverCost: 8000, efficiencyLoss: 0.05 },
    { factoryId: getLocation('Vidyapur').id, name: 'PL3', capacityPerTDP: 350000, productIds: [getProduct('Nutron').id, getProduct('VitaMax').id], changeoverCost: 5000, efficiencyLoss: 0.05 }
  ];

  await db.insert(productionLines).values(
    productionLineData.map((pl) => ({ ...pl, gameId }))
  );

  // Create routes (Factory -> Hub -> Depot)
  const routeData: Omit<InsertRoute, 'gameId'>[] = [
    // Novaria Personal Care Network
    // Riverton -> Evercrest
    { fromLocationId: getLocation('Riverton').id, toLocationId: getLocation('Evercrest').id, leadTimeTDPs: 1, truck30Cost: 500, truck60Cost: 800, truck30Efficiency: 0.95, truck60Efficiency: 0.90 },
    // Evercrest -> Oasis City
    { fromLocationId: getLocation('Evercrest').id, toLocationId: getLocation('Oasis City').id, leadTimeTDPs: 1, truck30Cost: 400, truck60Cost: 650, truck30Efficiency: 0.95, truck60Efficiency: 0.90 },
    // Evercrest -> Windmere
    { fromLocationId: getLocation('Evercrest').id, toLocationId: getLocation('Windmere').id, leadTimeTDPs: 1, truck30Cost: 450, truck60Cost: 700, truck30Efficiency: 0.95, truck60Efficiency: 0.90 },
    
    // Virelia -> Brookhaven
    { fromLocationId: getLocation('Virelia').id, toLocationId: getLocation('Brookhaven').id, leadTimeTDPs: 1, truck30Cost: 500, truck60Cost: 800, truck30Efficiency: 0.95, truck60Efficiency: 0.90 },
    // Brookhaven -> Oasis City
    { fromLocationId: getLocation('Brookhaven').id, toLocationId: getLocation('Oasis City').id, leadTimeTDPs: 1, truck30Cost: 400, truck60Cost: 650, truck30Efficiency: 0.95, truck60Efficiency: 0.90 },
    
    // Novaria Nutrition Network
    // Emberdale -> Evercrest
    { fromLocationId: getLocation('Emberdale').id, toLocationId: getLocation('Evercrest').id, leadTimeTDPs: 1, truck30Cost: 500, truck60Cost: 800, truck30Efficiency: 0.95, truck60Efficiency: 0.90 },
    // Emberdale -> Brookhaven
    { fromLocationId: getLocation('Emberdale').id, toLocationId: getLocation('Brookhaven').id, leadTimeTDPs: 1, truck30Cost: 500, truck60Cost: 800, truck30Efficiency: 0.95, truck60Efficiency: 0.90 },
    
    // LalaLand Personal Care Network
    // Navanya -> Duniyabad
    { fromLocationId: getLocation('Navanya').id, toLocationId: getLocation('Duniyabad').id, leadTimeTDPs: 1, truck30Cost: 600, truck60Cost: 950, truck30Efficiency: 0.95, truck60Efficiency: 0.90 },
    // Duniyabad -> Indranagar
    { fromLocationId: getLocation('Duniyabad').id, toLocationId: getLocation('Indranagar').id, leadTimeTDPs: 1, truck30Cost: 450, truck60Cost: 700, truck30Efficiency: 0.95, truck60Efficiency: 0.90 },
    // Duniyabad -> Nizamgarh
    { fromLocationId: getLocation('Duniyabad').id, toLocationId: getLocation('Nizamgarh').id, leadTimeTDPs: 1, truck30Cost: 500, truck60Cost: 750, truck30Efficiency: 0.95, truck60Efficiency: 0.90 },
    
    // Pimpor -> Itahalli
    { fromLocationId: getLocation('Pimpor').id, toLocationId: getLocation('Itahalli').id, leadTimeTDPs: 1, truck30Cost: 600, truck60Cost: 950, truck30Efficiency: 0.95, truck60Efficiency: 0.90 },
    // Itahalli -> Indranagar
    { fromLocationId: getLocation('Itahalli').id, toLocationId: getLocation('Indranagar').id, leadTimeTDPs: 1, truck30Cost: 450, truck60Cost: 700, truck30Efficiency: 0.95, truck60Efficiency: 0.90 },
    // Itahalli -> Aliyur
    { fromLocationId: getLocation('Itahalli').id, toLocationId: getLocation('Aliyur').id, leadTimeTDPs: 1, truck30Cost: 500, truck60Cost: 750, truck30Efficiency: 0.95, truck60Efficiency: 0.90 },
    
    // LalaLand Nutrition Network
    // Vidyapur -> Duniyabad
    { fromLocationId: getLocation('Vidyapur').id, toLocationId: getLocation('Duniyabad').id, leadTimeTDPs: 1, truck30Cost: 600, truck60Cost: 950, truck30Efficiency: 0.95, truck60Efficiency: 0.90 },
    // Vidyapur -> Itahalli
    { fromLocationId: getLocation('Vidyapur').id, toLocationId: getLocation('Itahalli').id, leadTimeTDPs: 1, truck30Cost: 600, truck60Cost: 950, truck30Efficiency: 0.95, truck60Efficiency: 0.90 }
  ];

  await db.insert(routes).values(
    routeData.map((r) => ({ ...r, gameId }))
  );

  // Generate 3 years of sales history (36 months)
  const salesHistoryData: Omit<InsertSalesHistory, 'gameId'>[] = [];
  const currentYear = new Date().getFullYear();
  
  // Generate sales for each product, region, and month
  for (const product of createdProducts) {
    for (const region of createdRegions) {
      // Base sales units vary by product and region
      const isNovaria = region.name === 'Novaria';
      const isPersonalCare = product.categoryId === personalCareCategory.id;
      
      // Higher sales in developed market (Novaria), especially for premium products
      let baseSales = 0;
      if (product.name === 'Avion') baseSales = isNovaria ? 50000 : 30000;
      else if (product.name === 'Harmonia') baseSales = isNovaria ? 40000 : 25000;
      else if (product.name === 'Renara') baseSales = isNovaria ? 45000 : 35000;
      else if (product.name === 'Nutron') baseSales = isNovaria ? 55000 : 40000;
      else if (product.name === 'SuperFuel') baseSales = isNovaria ? 35000 : 20000;
      else if (product.name === 'VitaMax') baseSales = isNovaria ? 45000 : 30000;
      
      for (let year = currentYear - 3; year < currentYear; year++) {
        for (let month = 1; month <= 12; month++) {
          // Add seasonality and growth trends
          const seasonality = 1 + 0.1 * Math.sin((month / 12) * 2 * Math.PI);
          const growthFactor = isNovaria ? 1.02 : 1.08; // 2% for Novaria, 8% for LalaLand
          const yearlyGrowth = Math.pow(growthFactor, year - (currentYear - 3));
          const randomVariation = 0.9 + Math.random() * 0.2; // ±10% random variation
          
          const units = Math.floor(baseSales * seasonality * yearlyGrowth * randomVariation);
          const revenue = units * product.basePrice;
          
          salesHistoryData.push({
            productId: product.id,
            regionId: region.id,
            year,
            month,
            units,
            revenue
          });
        }
      }
    }
  }

  await db.insert(salesHistory).values(
    salesHistoryData.map((sh) => ({ ...sh, gameId }))
  );

  return {
    regions: createdRegions,
    categories: createdCategories,
    products: createdProducts,
    locations: createdLocations,
    salesHistoryCount: salesHistoryData.length
  };
}
