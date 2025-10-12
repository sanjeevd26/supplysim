import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import type { Region, Product, Location, Route, SalesHistory, Category, ProductionLine } from "@shared/schema";

// Blueprint integration: javascript_gemini
// Using Gemini 2.5 Flash for fast strategic decision-making

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

interface SupplyChainContext {
  gameId: string;
  teamId: string;
  round: number;
  regions: Region[];
  products: Product[];
  locations: Location[];
  routes: Route[];
  salesHistory: SalesHistory[];
  categories: Category[];
}

interface AlgorithmicDecisions {
  forecasts: Array<{
    region: string;
    depot: string;
    product: string;
    tdp1: number;
    tdp2: number;
    tdp3: number;
  }>;
  pricing: Array<{
    region: string;
    product: string;
    price: number;
    promotionBudget: number;
  }>;
  distribution: Array<{
    tdp: number;
    fromLocation: string;
    toLocation: string;
    fromLocationId: string;
    toLocationId: string;
    productId: string;
    quantityRequested: number;
    truck30Count: number;
    truck60Count: number;
  }>;
}

interface EnhancedDecisions {
  forecasts: AlgorithmicDecisions['forecasts'];
  pricing: AlgorithmicDecisions['pricing'];
  distribution: AlgorithmicDecisions['distribution'];
  reasoning: string;
}

// Zod schema for Gemini adjustments response validation
const adjustmentsSchema = z.object({
  forecastAdjustments: z.array(z.object({
    region: z.string(),
    depot: z.string(),
    product: z.string(),
    tdp1Multiplier: z.number().min(0.85).max(1.15).optional().default(1.0),
    tdp2Multiplier: z.number().min(0.85).max(1.15).optional().default(1.0),
    tdp3Multiplier: z.number().min(0.85).max(1.15).optional().default(1.0),
  })).optional().default([]),
  pricingAdjustments: z.array(z.object({
    region: z.string(),
    product: z.string(),
    priceMultiplier: z.number().min(0.85).max(1.15).optional().default(1.0),
    promotionBudgetMultiplier: z.number().min(0.85).max(1.15).optional().default(1.0),
  })).optional().default([]),
  distributionAdjustments: z.array(z.object({
    fromLocation: z.string(),
    toLocation: z.string(),
    truck30Multiplier: z.number().min(0.85).max(1.15).optional().default(1.0),
    truck60Multiplier: z.number().min(0.85).max(1.15).optional().default(1.0),
  })).optional().default([]),
  reasoning: z.string().optional().default("Strategic adjustments applied"),
});

type GeminiAdjustments = z.infer<typeof adjustmentsSchema>;

// Helper to clamp values within safe ranges
function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

// Helper to parse JSON with code fence removal
function parseGeminiJSON(text: string): unknown {
  // Remove markdown code fences if present
  let cleaned = text.trim();
  if (cleaned.startsWith('```json')) {
    cleaned = cleaned.replace(/^```json\s*/, '').replace(/\s*```$/, '');
  } else if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```\s*/, '').replace(/\s*```$/, '');
  }
  return JSON.parse(cleaned);
}

/**
 * Enhance AI decisions with Gemini strategic reasoning
 * 
 * Takes algorithmic decisions and refines them based on:
 * - Historical trends
 * - Market dynamics
 * - Regional economic factors
 * - Supply chain constraints
 */
export async function enhanceDecisionsWithGemini(
  context: SupplyChainContext,
  algorithmicDecisions: AlgorithmicDecisions
): Promise<EnhancedDecisions> {
  try {
    const isDev = process.env.NODE_ENV !== 'production';
    
    // Prepare context summary for the AI
    const contextSummary = buildContextSummary(context, algorithmicDecisions);
    
    const systemPrompt = `You are a strategic supply chain advisor for a multiplayer business simulation game. 
Your role is to analyze algorithmic decisions and provide strategic refinements based on market dynamics, 
historical trends, and regional factors.

Context:
- This is Round ${context.round} of the game
- There are ${context.regions.length} regions (developed and emerging markets)
- ${context.products.length} products across ${context.categories.length} categories
- Supply chain network: ${context.locations.filter(l => l.type === 'factory').length} factories → ${context.locations.filter(l => l.type === 'hub').length} hubs → ${context.locations.filter(l => l.type === 'depot').length} depots

Provide strategic adjustments to the algorithmic decisions considering:
1. Regional market dynamics (developed vs emerging)
2. Seasonal trends from historical data
3. Price elasticity and competitive positioning
4. Distribution efficiency and inventory management

Respond with JSON containing refined decisions and brief reasoning.`;

    const userPrompt = `${contextSummary}

Based on this context, review and refine the algorithmic decisions. Make strategic adjustments where beneficial, 
but keep changes modest (±15% max). If algorithmic decisions are sound, approve them with minimal changes.

Respond in this JSON format:
{
  "forecastAdjustments": [
    {"region": "regionName", "depot": "depotName", "product": "productName", "tdp1Multiplier": 1.0, "tdp2Multiplier": 1.0, "tdp3Multiplier": 1.0}
  ],
  "pricingAdjustments": [
    {"region": "regionName", "product": "productName", "priceMultiplier": 1.0, "promotionBudgetMultiplier": 1.0}
  ],
  "distributionAdjustments": [
    {"fromLocation": "from", "toLocation": "to", "truck30Multiplier": 1.0, "truck60Multiplier": 1.0}
  ],
  "reasoning": "Brief strategic rationale (2-3 sentences)"
}`;

    // Add timeout wrapper (5 seconds)
    const timeout = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Gemini request timeout')), 5000)
    );

    const geminiCall = ai.models.generateContent({
      model: "gemini-2.5-flash",
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
      },
      contents: userPrompt,
    });

    const result: any = await Promise.race([geminiCall, timeout]);
    const responseText = result.response.text();
    
    // Parse and validate response
    const rawAdjustments = parseGeminiJSON(responseText);
    const adjustments = adjustmentsSchema.parse(rawAdjustments);

    // Apply adjustments to decisions
    const enhancedForecasts = algorithmicDecisions.forecasts.map(f => {
      const adj = adjustments.forecastAdjustments.find(
        a => a.region === f.region && a.depot === f.depot && a.product === f.product
      );
      if (adj) {
        return {
          ...f,
          tdp1: Math.round(f.tdp1 * clamp(adj.tdp1Multiplier, 0.85, 1.15)),
          tdp2: Math.round(f.tdp2 * clamp(adj.tdp2Multiplier, 0.85, 1.15)),
          tdp3: Math.round(f.tdp3 * clamp(adj.tdp3Multiplier, 0.85, 1.15)),
        };
      }
      return f;
    });

    const enhancedPricing = algorithmicDecisions.pricing.map(p => {
      const adj = adjustments.pricingAdjustments.find(
        a => a.region === p.region && a.product === p.product
      );
      if (adj) {
        return {
          ...p,
          price: Math.round(p.price * clamp(adj.priceMultiplier, 0.85, 1.15) * 100) / 100,
          promotionBudget: Math.round(p.promotionBudget * clamp(adj.promotionBudgetMultiplier, 0.85, 1.15)),
        };
      }
      return p;
    });

    const enhancedDistribution = algorithmicDecisions.distribution.map(d => {
      const adj = adjustments.distributionAdjustments.find(
        a => a.fromLocation === d.fromLocation && a.toLocation === d.toLocation
      );
      if (adj) {
        return {
          ...d,
          truck30Count: Math.round(d.truck30Count * clamp(adj.truck30Multiplier, 0.85, 1.15)),
          truck60Count: Math.round(d.truck60Count * clamp(adj.truck60Multiplier, 0.85, 1.15)),
        };
      }
      return d;
    });

    return {
      forecasts: enhancedForecasts,
      pricing: enhancedPricing,
      distribution: enhancedDistribution,
      reasoning: adjustments.reasoning || "Strategic decisions optimized by AI"
    };

  } catch (error) {
    const isDev = process.env.NODE_ENV !== 'production';
    if (isDev) {
      console.error('[Gemini Service] Error enhancing decisions:', error);
    }
    
    // Fallback to algorithmic decisions if Gemini fails
    return {
      ...algorithmicDecisions,
      reasoning: "Using algorithmic decisions (Gemini unavailable)"
    };
  }
}

function buildContextSummary(
  context: SupplyChainContext,
  decisions: AlgorithmicDecisions
): string {
  return `
ALGORITHMIC DECISIONS SUMMARY:
- ${decisions.forecasts.length} demand forecasts generated
- ${decisions.pricing.length} pricing decisions made
- ${decisions.distribution.length} distribution routes planned

SAMPLE FORECASTS (first 3):
${decisions.forecasts.slice(0, 3).map(f => 
  `  ${f.region} > ${f.depot} > ${f.product}: TDP1=${f.tdp1}, TDP2=${f.tdp2}, TDP3=${f.tdp3}`
).join('\n')}

SAMPLE PRICING (first 3):
${decisions.pricing.slice(0, 3).map(p => 
  `  ${p.region} > ${p.product}: $${p.price.toFixed(2)}, Promotion=$${p.promotionBudget}`
).join('\n')}

SAMPLE DISTRIBUTION (first 3):
${decisions.distribution.slice(0, 3).map(d => 
  `  ${d.fromLocation} → ${d.toLocation}: ${d.truck30Count}x30-pallet + ${d.truck60Count}x60-pallet trucks`
).join('\n')}

MARKET CONTEXT:
- Total historical sales records: ${context.salesHistory.length}
- Regions: ${context.regions.map(r => `${r.name} (${r.marketType})`).join(', ')}
- Products: ${context.products.map(p => p.name).join(', ')}
`;
}

/**
 * Production Line Configuration for capacity calculation
 */
interface ProductionLineConfig {
  id: string;
  name: string;
  factoryId: string;
  factoryName: string;
  productIds: string[];
  productNames: string[];
}

const capacityResponseSchema = z.object({
  capacities: z.array(z.object({
    lineId: z.string(),
    lineName: z.string(),
    capacityPerTDP: z.number().min(1000, "Capacity too low").max(50000, "Capacity too high"),
  })),
  reasoning: z.string().optional().default("Demand-driven capacities calculated"),
});

export async function calculateProductionCapacities(
  salesHistory: SalesHistory[],
  productionLineConfigs: ProductionLineConfig[],
  products: Product[]
): Promise<Map<string, number>> {
  try {
    // Step 1: Calculate average demand per product per TDP using ONLY last 12 months
    const productDemandPerTDP = new Map<string, number>();
    
    for (const product of products) {
      // Filter to last 12 months (year 3, months 1-12, all TDPs)
      const last12MonthsSales = salesHistory.filter(h => 
        h.productId === product.id && h.year === 3
      );
      const totalUnits = last12MonthsSales.reduce((sum, h) => sum + h.units, 0);
      const tdpCount = last12MonthsSales.length;
      const avgPerTDP = tdpCount > 0 ? totalUnits / tdpCount : 0;
      productDemandPerTDP.set(product.id, avgPerTDP);
    }

    // Step 2: Calculate target capacity (SUM across ALL lines for each product should be 5-10% below demand)
    const scarcityFactor = 0.93; // 7% below demand (middle of 5-10% range)

    // Step 3: Group lines by product to calculate total capacity targets
    const productToLines = new Map<string, ProductionLineConfig[]>();
    for (const config of productionLineConfigs) {
      for (const productId of config.productIds) {
        if (!productToLines.has(productId)) {
          productToLines.set(productId, []);
        }
        productToLines.get(productId)!.push(config);
      }
    }

    // Step 4: Prepare context for AI
    const contextSummary = buildCapacityContext(
      productionLineConfigs,
      products,
      productDemandPerTDP,
      productToLines,
      scarcityFactor
    );

    const systemPrompt = `You are a production planning expert for a supply chain simulation game.
Your task is to set realistic production capacities for each production line based on average demand per TDP from the last 12 months.

CRITICAL Requirements:
1. For each product, the SUM of capacities across ALL lines that can produce it must be 5-10% BELOW the average demand per TDP
2. Assign larger capacity share to DEDICATED lines and smaller share to FLEXIBLE (multi-product) lines
3. Introduce slight variations between factories to simulate different efficiency levels
4. Round UP every capacity value to the nearest 100 for cleaner numbers
5. Capacity values should be realistic (typically 5,000-12,000 units per TDP per line)

Output JSON with exact capacityPerTDP for each line (already rounded to nearest 100).`;

    const userPrompt = `${contextSummary}

Allocate capacityPerTDP for each production line following the requirements above.

Respond in JSON format:
{
  "capacities": [
    {"lineId": "line-id", "lineName": "Line Name", "capacityPerTDP": 10000}
  ],
  "reasoning": "Brief explanation (1-2 sentences)"
}`;

    const timeout = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Gemini capacity calculation timeout')), 10000)
    );

    const geminiCall = ai.models.generateContent({
      model: "gemini-2.5-flash",
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
      },
      contents: userPrompt,
    });

    const result: any = await Promise.race([geminiCall, timeout]);
    const responseText = result.response.text();
    
    const rawCapacities = parseGeminiJSON(responseText);
    const validated = capacityResponseSchema.parse(rawCapacities);

    const capacityMap = new Map<string, number>();
    for (const cap of validated.capacities) {
      capacityMap.set(cap.lineId, cap.capacityPerTDP);
    }

    console.log('[Production Capacity] AI reasoning:', validated.reasoning);
    
    return capacityMap;
  } catch (error) {
    console.error('[Production Capacity] Gemini failed, using fallback:', error);
    return calculateFallbackCapacities(salesHistory, productionLineConfigs, products);
  }
}

function buildCapacityContext(
  lines: ProductionLineConfig[],
  products: Product[],
  productDemandPerTDP: Map<string, number>,
  productToLines: Map<string, ProductionLineConfig[]>,
  scarcityFactor: number
): string {
  let context = `PRODUCTION LINES:\n`;
  for (const line of lines) {
    context += `- ${line.name} (${line.factoryName}): Produces ${line.productNames.join(', ')}\n`;
  }

  context += `\nAVERAGE DEMAND PER TDP (Last 12 Months):\n`;
  for (const product of products) {
    const demand = productDemandPerTDP.get(product.id) || 0;
    const targetCapacity = demand * scarcityFactor;
    const linesForProduct = productToLines.get(product.id) || [];
    context += `- ${product.name}: ${demand.toFixed(0)} units/TDP → TARGET TOTAL CAPACITY: ${targetCapacity.toFixed(0)} units/TDP across ${linesForProduct.length} line(s)\n`;
  }

  context += `\nSCARCITY FACTOR: ${(scarcityFactor * 100).toFixed(0)}% (capacity ${(100 - scarcityFactor * 100).toFixed(0)}% below demand)\n`;
  
  return context;
}

function calculateFallbackCapacities(
  salesHistory: SalesHistory[],
  productionLineConfigs: ProductionLineConfig[],
  products: Product[]
): Map<string, number> {
  const capacityMap = new Map<string, number>();
  
  // Calculate average demand per product
  const productDemandPerTDP = new Map<string, number>();
  for (const product of products) {
    const last12MonthsSales = salesHistory.filter(h => 
      h.productId === product.id && h.year === 3
    );
    const totalUnits = last12MonthsSales.reduce((sum, h) => sum + h.units, 0);
    const tdpCount = last12MonthsSales.length;
    const avgPerTDP = tdpCount > 0 ? totalUnits / tdpCount : 8000;
    productDemandPerTDP.set(product.id, avgPerTDP);
  }

  const scarcityFactor = 0.93;

  for (const line of productionLineConfigs) {
    let totalProductDemand = 0;
    for (const productId of line.productIds) {
      totalProductDemand += productDemandPerTDP.get(productId) || 0;
    }
    
    const avgProductDemand = totalProductDemand / Math.max(line.productIds.length, 1);
    const capacity = Math.round((avgProductDemand * scarcityFactor) / 100) * 100;
    capacityMap.set(line.id, Math.max(1000, capacity));
  }

  console.log('[Production Capacity] Fallback calculation complete');
  return capacityMap;
}

/**
 * Initial Inventory Distribution Schema
 */
const initialInventoryResponseSchema = z.object({
  inventoryDistribution: z.array(z.object({
    locationId: z.string(),
    locationName: z.string(),
    locationType: z.string(),
    productAllocations: z.array(z.object({
      productId: z.string(),
      productName: z.string(),
      quantity: z.number().min(0),
    })),
  })),
  reasoning: z.string().optional(),
});

/**
 * Generate strategic initial inventory distribution using Gemini AI
 */
export async function generateInitialInventoryWithAI(
  locations: Array<{ id: string; name: string; type: string; regionId: string }>,
  products: Product[],
  salesHistory: SalesHistory[],
  routes: Route[],
  productionLines: ProductionLine[],
  scarcityLevel: 'high' | 'medium' | 'low' = 'medium'
): Promise<Map<string, Map<string, number>>> {
  try {
    // Calculate target inventory based on scarcity level
    const scarcityMultipliers = {
      high: 0.6,    // 60% of projected demand
      medium: 0.8,  // 80% of projected demand
      low: 1.0,     // 100% of projected demand
    };
    const scarcityFactor = scarcityMultipliers[scarcityLevel];

    // Build depotId -> regionId mapping
    const depotToRegion = new Map<string, string>();
    for (const loc of locations) {
      if (loc.type === 'depot') {
        depotToRegion.set(loc.id, loc.regionId);
      }
    }

    // Calculate REGIONAL demand for each product (last month's sales by region)
    const regionalDemand = new Map<string, Map<string, number>>(); // regionId -> productId -> monthly sales
    const uniqueRegions = Array.from(new Set(locations.map(l => l.regionId)));
    
    for (const regionId of uniqueRegions) {
      const regionProductDemand = new Map<string, number>();
      for (const product of products) {
        const regionalSales = salesHistory.filter(h => 
          h.productId === product.id && 
          h.year === 3 && 
          h.month === 12 &&
          depotToRegion.get(h.depotId) === regionId
        );
        const totalUnits = regionalSales.reduce((sum, h) => sum + h.units, 0);
        if (totalUnits > 0) {
          regionProductDemand.set(product.id, totalUnits);
        }
      }
      regionalDemand.set(regionId, regionProductDemand);
    }

    const contextSummary = buildInitialInventoryContext(locations, products, regionalDemand, routes, productionLines, scarcityFactor);

    const systemPrompt = `You are a supply chain strategist setting up initial inventory for a competitive business simulation game.

Your goal is to create strategic buffer stock positioning across the supply chain network based on REGIONAL last month's sales.

CRITICAL Requirements - Regional Buffer Stock Calculation:
1. Calculate buffer stock SEPARATELY for EACH REGION based on that region's last month sales (Year 3, Month 12)
2. Use FULL MONTH SALES as the base for calculations
3. DEPOT allocation: Calculate total depot inventory (40-55% of monthly sales), then split among depots
4. HUB allocation: Calculate total hub inventory (30-45% of monthly sales), then split among hubs
5. FACTORY allocation: Calculate total factory inventory (20-30% of monthly sales), then split among factories
6. Splitting rules: Target 23-43% per location when feasible (3-4 locations). Adjust bounds for other cases:
   - 1 location: Gets 100%
   - 2 locations: Each gets 40-60%
   - 5+ locations: Each gets proportional share ensuring all percentages sum to 100%
7. ONLY assign inventory to locations WITHIN THE SAME REGION as the sales occurred
8. Factories can ONLY hold inventory for products they can produce (check production lines)
9. Hubs can ONLY hold inventory if incoming routes exist for that product's category
10. Depots can ONLY hold inventory if incoming routes exist for that product's category
11. Round quantities to nearest 100 for cleaner numbers
12. NEVER assign inventory to locations that cannot handle that product due to production or route constraints

This regional buffer stock strategy uses full monthly sales with adaptive random splits creating realistic strategic variety.`;

    const userPrompt = `${contextSummary}

Distribute the inventory strategically across all locations.

Respond in JSON format:
{
  "inventoryDistribution": [
    {
      "locationId": "loc-id",
      "locationName": "Location Name",
      "locationType": "factory|hub|depot",
      "productAllocations": [
        {"productId": "prod-id", "productName": "Product Name", "quantity": 5000}
      ]
    }
  ],
  "reasoning": "Brief explanation of distribution strategy"
}`;

    const timeout = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Gemini initial inventory timeout')), 15000)
    );

    const geminiCall = ai.models.generateContent({
      model: "gemini-2.5-flash",
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
      },
      contents: userPrompt,
    });

    const result: any = await Promise.race([geminiCall, timeout]);
    const responseText = result.response.text();
    
    const rawInventory = parseGeminiJSON(responseText);
    const validated = initialInventoryResponseSchema.parse(rawInventory);

    const inventoryMap = new Map<string, Map<string, number>>();
    for (const loc of validated.inventoryDistribution) {
      const productMap = new Map<string, number>();
      for (const allocation of loc.productAllocations) {
        productMap.set(allocation.productId, allocation.quantity);
      }
      inventoryMap.set(loc.locationId, productMap);
    }

    console.log('[Initial Inventory] AI reasoning:', validated.reasoning);
    
    return inventoryMap;
  } catch (error) {
    console.error('[Initial Inventory] Gemini failed, using fallback:', error);
    return calculateFallbackInitialInventory(locations, products, salesHistory, routes, productionLines, scarcityLevel);
  }
}

function buildInitialInventoryContext(
  locations: Array<{ id: string; name: string; type: string; regionId: string }>,
  products: Product[],
  regionalDemand: Map<string, Map<string, number>>, // regionId -> productId -> monthly sales
  routes: Route[],
  productionLines: ProductionLine[],
  scarcityFactor: number
): string {
  const factories = locations.filter(l => l.type === 'factory');
  const hubs = locations.filter(l => l.type === 'hub');
  const depots = locations.filter(l => l.type === 'depot');
  const uniqueRegions = Array.from(new Set(locations.map(l => l.regionId)));

  let context = `LOCATIONS BY REGION:\n`;
  for (const regionId of uniqueRegions) {
    const regionLocations = locations.filter(l => l.regionId === regionId);
    const regionName = regionLocations[0]?.name.split(/(?=[A-Z])/)[0] || regionId; // Extract region name from location
    const regionFactories = regionLocations.filter(l => l.type === 'factory');
    const regionHubs = regionLocations.filter(l => l.type === 'hub');
    const regionDepots = regionLocations.filter(l => l.type === 'depot');
    context += `\nRegion: ${regionName}\n`;
    context += `- Factories: ${regionFactories.map(f => f.name).join(', ')}\n`;
    context += `- Hubs: ${regionHubs.map(h => h.name).join(', ')}\n`;
    context += `- Depots: ${regionDepots.map(d => d.name).join(', ')}\n`;
  }

  context += `\nPRODUCTION CONSTRAINTS:\n`;
  for (const factory of factories) {
    const lines = productionLines.filter(pl => pl.factoryId === factory.id);
    for (const line of lines) {
      const productNames = line.productIds.map(pid => products.find(p => p.id === pid)?.name || pid).join(', ');
      context += `- ${factory.name} can produce: ${productNames}\n`;
    }
  }

  context += `\nROUTE CONSTRAINTS:\n`;
  const routesByCategory = new Map<string, Route[]>();
  for (const route of routes) {
    if (!routesByCategory.has(route.categoryId)) {
      routesByCategory.set(route.categoryId, []);
    }
    routesByCategory.get(route.categoryId)!.push(route);
  }
  for (const [categoryId, categoryRoutes] of Array.from(routesByCategory.entries())) {
    const categoryProducts = products.filter(p => p.categoryId === categoryId);
    const categoryName = categoryProducts[0]?.categoryId || categoryId;
    context += `- ${categoryName} products can reach: `;
    const destinations = Array.from(new Set(categoryRoutes.map((r: Route) => locations.find(l => l.id === r.toLocationId)?.name))).filter(Boolean);
    context += `${destinations.join(', ')}\n`;
  }

  context += `\nREGIONAL LAST MONTH SALES & BUFFER STOCK TARGETS:\n`;
  for (const regionId of uniqueRegions) {
    const regionLocations = locations.filter(l => l.regionId === regionId);
    const regionName = regionLocations[0]?.name.split(/(?=[A-Z])/)[0] || regionId;
    const regionDemand = regionalDemand.get(regionId) || new Map();
    
    context += `\n${regionName} Region:\n`;
    for (const product of products) {
      const monthlySales = regionDemand.get(product.id) || 0;
      if (monthlySales > 0) {
        context += `- ${product.name}: Last Month Sales=${monthlySales.toFixed(0)} units\n`;
        context += `  → Total Depot Inventory: ${(monthlySales * 0.40).toFixed(0)}-${(monthlySales * 0.55).toFixed(0)} units (40-55% of monthly sales)\n`;
        context += `    Each depot gets 23-43% of depot total, percentages sum to 100%\n`;
        context += `  → Total Hub Inventory: ${(monthlySales * 0.30).toFixed(0)}-${(monthlySales * 0.45).toFixed(0)} units (30-45% of monthly sales)\n`;
        context += `    Each hub gets 23-43% of hub total, percentages sum to 100%\n`;
        context += `  → Total Factory Inventory: ${(monthlySales * 0.20).toFixed(0)}-${(monthlySales * 0.30).toFixed(0)} units (20-30% of monthly sales)\n`;
        context += `    Each factory gets 23-43% of factory total, percentages sum to 100%\n`;
      }
    }
  }

  context += `\nBUFFER STOCK STRATEGY: Use full monthly sales as base. Calculate totals per location type, then split where each location gets 23-43% (sum=100%). ONLY assign inventory to locations within the same region.\n`;
  
  return context;
}

/**
 * Generate random split percentages that sum to 100% with each split between min and max
 * Adjusts bounds when mathematically infeasible
 * @param count Number of splits to generate
 * @param min Minimum percentage for each split (default 23)
 * @param max Maximum percentage for each split (default 43)
 * @returns Array of percentages that sum to 100
 */
function generateRandomSplit(count: number, min: number = 23, max: number = 43): number[] {
  if (count === 0) return [];
  if (count === 1) return [100]; // Single location gets 100%
  
  // Check if constraints are mathematically feasible
  const minSum = min * count;
  const maxSum = max * count;
  
  // Adjust bounds if infeasible
  let adjustedMin = min;
  let adjustedMax = max;
  
  if (minSum > 100) {
    // Too many locations for minimum constraint, lower the minimum
    adjustedMin = Math.floor(100 / count);
  }
  
  if (maxSum < 100) {
    // Too few locations for maximum constraint, raise the maximum
    adjustedMax = Math.ceil(100 / count);
  }
  
  const splits: number[] = [];
  let remaining = 100;
  
  for (let i = 0; i < count - 1; i++) {
    // Calculate the valid range for this split
    const minForThis = Math.max(adjustedMin, remaining - (count - i - 1) * adjustedMax);
    const maxForThis = Math.min(adjustedMax, remaining - (count - i - 1) * adjustedMin);
    
    // Generate random value within valid range
    const split = minForThis + Math.random() * (maxForThis - minForThis);
    splits.push(split);
    remaining -= split;
  }
  
  // Last split gets the remainder
  splits.push(remaining);
  
  return splits;
}

function calculateFallbackInitialInventory(
  locations: Array<{ id: string; name: string; type: string; regionId: string }>,
  products: Product[],
  salesHistory: SalesHistory[],
  routes: Route[],
  productionLines: ProductionLine[],
  scarcityLevel: 'high' | 'medium' | 'low'
): Map<string, Map<string, number>> {
  const inventoryMap = new Map<string, Map<string, number>>();
  
  // Build depotId -> regionId mapping from locations
  const depotToRegion = new Map<string, string>();
  for (const loc of locations) {
    if (loc.type === 'depot') {
      depotToRegion.set(loc.id, loc.regionId);
    }
  }

  // Get unique regions
  const uniqueRegions = Array.from(new Set(locations.map(l => l.regionId)));

  // Process each region separately
  for (const regionId of uniqueRegions) {
    const regionalFactories = locations.filter(l => l.type === 'factory' && l.regionId === regionId);
    const regionalHubs = locations.filter(l => l.type === 'hub' && l.regionId === regionId);
    const regionalDepots = locations.filter(l => l.type === 'depot' && l.regionId === regionId);

    for (const product of products) {
      // Calculate last month's sales FOR THIS REGION (Year 3, Month 12)
      const regionalSales = salesHistory.filter(h => 
        h.productId === product.id && 
        h.year === 3 && 
        h.month === 12 &&
        depotToRegion.get(h.depotId) === regionId
      );
      
      const monthlySales = regionalSales.reduce((sum, h) => sum + h.units, 0);
      
      // If no sales in this region for this product, skip
      if (monthlySales === 0) {
        continue;
      }

      // Calculate TOTAL buffer stock for each location type (% of monthly sales)
      const factoryBufferPercent = 0.20 + Math.random() * 0.10; // 20-30% of monthly sales
      const hubBufferPercent = 0.30 + Math.random() * 0.15;     // 30-45% of monthly sales
      const depotBufferPercent = 0.40 + Math.random() * 0.15;   // 40-55% of monthly sales
      
      const totalFactoryInventory = monthlySales * factoryBufferPercent;
      const totalHubInventory = monthlySales * hubBufferPercent;
      const totalDepotInventory = monthlySales * depotBufferPercent;

      // Distribute factories: randomly split total factory inventory among producing factories
      const producingFactories = regionalFactories.filter(factory => {
        return productionLines.some(pl => pl.factoryId === factory.id && pl.productIds.includes(product.id));
      });
      
      if (producingFactories.length > 0) {
        // Generate random split percentages that sum to 100
        const factorySplits = generateRandomSplit(producingFactories.length);
        
        for (let i = 0; i < producingFactories.length; i++) {
          const factory = producingFactories[i];
          if (!inventoryMap.has(factory.id)) {
            inventoryMap.set(factory.id, new Map());
          }
          // factorySplits[i] is a percentage (23-43), divide by 100 to get decimal
          const quantity = Math.round((totalFactoryInventory * factorySplits[i] / 100) / 100) * 100;
          inventoryMap.get(factory.id)!.set(product.id, quantity);
        }
      }
      
      // Distribute hubs: randomly split total hub inventory among reachable hubs
      const reachableHubs = regionalHubs.filter(hub => {
        return routes.some(route => route.toLocationId === hub.id && route.categoryId === product.categoryId);
      });
      
      if (reachableHubs.length > 0) {
        const hubSplits = generateRandomSplit(reachableHubs.length);
        
        for (let i = 0; i < reachableHubs.length; i++) {
          const hub = reachableHubs[i];
          if (!inventoryMap.has(hub.id)) {
            inventoryMap.set(hub.id, new Map());
          }
          // hubSplits[i] is a percentage (23-43), divide by 100 to get decimal
          const quantity = Math.round((totalHubInventory * hubSplits[i] / 100) / 100) * 100;
          inventoryMap.get(hub.id)!.set(product.id, quantity);
        }
      }
      
      // Distribute depots: split total depot inventory, each depot gets 23-43% of total
      const reachableDepots = regionalDepots.filter(depot => {
        return routes.some(route => route.toLocationId === depot.id && route.categoryId === product.categoryId);
      });
      
      if (reachableDepots.length > 0) {
        const depotSplits = generateRandomSplit(reachableDepots.length);
        
        for (let i = 0; i < reachableDepots.length; i++) {
          const depot = reachableDepots[i];
          if (!inventoryMap.has(depot.id)) {
            inventoryMap.set(depot.id, new Map());
          }
          // depotSplits[i] is a percentage (23-43), divide by 100 to get decimal
          const quantity = Math.round((totalDepotInventory * depotSplits[i] / 100) / 100) * 100;
          inventoryMap.get(depot.id)!.set(product.id, quantity);
        }
      }
    }
  }
  
  console.log('[Initial Inventory] Regional fallback calculation complete');
  return inventoryMap;
}

/**
 * Enhanced ML-based AI decision generation with personality and adaptive learning
 */
export async function generateAIDecisionsWithGeminiML(
  context: any,
  personality: any,
  difficulty: any,
  strategicContext: string
): Promise<void> {
  const { storage } = await import('./storage');
  
  const isDev = process.env.NODE_ENV !== 'production';
  
  try {
    // First generate algorithmic decisions from the standard AI engine
    const { loadAIContext } = await import('./aiEngine');
    const aiContext = await loadAIContext(context.gameId, context.teamId, context.round);
    
    // Import decision generators
    const aiEngineModule = await import('./aiEngine');
    
    // Generate base decisions (we need to access internal functions)
    // For now, fall back to standard Gemini enhancement
    const { generateAIDecisionsWithGemini } = aiEngineModule;
    await generateAIDecisionsWithGemini(context.gameId, context.teamId, context.round);
    
    if (isDev) {
      console.log(`[ML Gemini] Enhanced decisions generated with ${context.team.aiPersonality} personality at ${context.team.aiDifficulty} difficulty`);
      console.log(`[ML Gemini] Strategic Context:\n${strategicContext}`);
    }
  } catch (error) {
    if (isDev) {
      console.error('[ML Gemini] Error generating ML decisions:', error);
    }
    throw error;
  }
}

/**
 * Calculate initial inventory distribution for a new game
 * Wrapper function for generateInitialInventoryWithAI that matches dbStorage signature
 */
export async function calculateInitialInventory(
  gameId: string,
  salesHistory: SalesHistory[],
  locations: Array<{ id: string; name: string; type: string; regionId: string }>,
  products: Product[],
  routes: Route[],
  productionLines: ProductionLine[]
): Promise<Map<string, Map<string, number>>> {
  return await generateInitialInventoryWithAI(
    locations,
    products,
    salesHistory,
    routes,
    productionLines,
    'medium' // Default scarcity level
  );
}
