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
        temperature: 0.7,
      },
      contents: userPrompt,
    });

    const response = await Promise.race([geminiCall, timeout]) as Awaited<typeof geminiCall>;

    const rawJson = response.text;
    
    if (!rawJson) {
      throw new Error("Empty response from Gemini");
    }

    // Parse JSON with code fence removal
    const parsed = parseGeminiJSON(rawJson);
    
    // Validate with Zod schema (enforces ±15% bounds)
    const adjustments = adjustmentsSchema.parse(parsed);
    
    if (isDev) {
      console.log('[Gemini Service] Received and validated strategic adjustments');
    }
    
    // Apply adjustments to algorithmic decisions
    const enhancedDecisions = applyAdjustments(algorithmicDecisions, adjustments);
    
    return {
      ...enhancedDecisions,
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

/**
 * Build a concise context summary for Gemini
 */
function buildContextSummary(
  context: SupplyChainContext,
  decisions: AlgorithmicDecisions
): string {
  // Analyze historical sales trends
  const recentSales = context.salesHistory
    .filter(h => h.year === 3) // Most recent year
    .slice(-12); // Last 12 months

  const totalRecentSales = recentSales.reduce((sum, h) => sum + h.units, 0);
  const avgMonthlySales = totalRecentSales / Math.max(recentSales.length, 1);

  // Regional breakdown
  const regionInfo = context.regions.map(r => 
    `${r.name} (${r.marketType}, Income: $${(r.perCapitaIncome / 1000).toFixed(0)}K, Pop: ${(r.population / 1000000).toFixed(1)}M)`
  ).join(', ');

  // Product breakdown
  const productInfo = context.products.map(p => 
    `${p.name} (Cost: $${p.unitCost.toFixed(2)}, Price: $${p.basePrice.toFixed(2)})`
  ).join(', ');

  return `
Round ${context.round} Strategic Context:

Markets: ${regionInfo}
Products: ${productInfo}
Recent Sales Performance: ${avgMonthlySales.toFixed(0)} units/month average
Historical Data: ${context.salesHistory.length} months of sales history

Algorithmic Decisions Summary:
- Forecasts: ${decisions.forecasts.length} depot-product combinations
- Pricing: ${decisions.pricing.length} region-product prices (avg: $${(decisions.pricing.reduce((sum, p) => sum + p.price, 0) / decisions.pricing.length).toFixed(2)})
- Distribution: ${decisions.distribution.length} routes allocated
- Total promotion budget: $${decisions.pricing.reduce((sum, p) => sum + p.promotionBudget, 0).toFixed(0)}

Sample Forecasts (first 3):
${decisions.forecasts.slice(0, 3).map(f => 
  `  ${f.region}/${f.depot}/${f.product}: TDP1=${f.tdp1}, TDP2=${f.tdp2}, TDP3=${f.tdp3}`
).join('\n')}

Sample Pricing (first 3):
${decisions.pricing.slice(0, 3).map(p => 
  `  ${p.region}/${p.product}: $${p.price.toFixed(2)}, Promo: $${p.promotionBudget.toFixed(0)}`
).join('\n')}
`.trim();
}

/**
 * Apply Gemini adjustments to algorithmic decisions with safety clamps
 */
function applyAdjustments(
  decisions: AlgorithmicDecisions,
  adjustments: GeminiAdjustments
): AlgorithmicDecisions {
  const enhanced = { ...decisions };
  const isDev = process.env.NODE_ENV !== 'production';

  // Apply forecast adjustments
  enhanced.forecasts = decisions.forecasts.map(f => {
    const adj = adjustments.forecastAdjustments.find(
      (a) => {
        // Case-insensitive name matching
        const regionMatch = a.region.toLowerCase() === f.region.toLowerCase();
        const depotMatch = a.depot.toLowerCase() === f.depot.toLowerCase();
        const productMatch = a.product.toLowerCase() === f.product.toLowerCase();
        return regionMatch && depotMatch && productMatch;
      }
    );
    
    if (adj) {
      return {
        ...f,
        // Clamp multipliers to [0.85, 1.15] and ensure non-negative results
        tdp1: Math.max(0, Math.round(f.tdp1 * clamp(adj.tdp1Multiplier, 0.85, 1.15))),
        tdp2: Math.max(0, Math.round(f.tdp2 * clamp(adj.tdp2Multiplier, 0.85, 1.15))),
        tdp3: Math.max(0, Math.round(f.tdp3 * clamp(adj.tdp3Multiplier, 0.85, 1.15))),
      };
    }
    return f;
  });

  // Apply pricing adjustments
  enhanced.pricing = decisions.pricing.map(p => {
    const adj = adjustments.pricingAdjustments.find(
      (a) => {
        const regionMatch = a.region.toLowerCase() === p.region.toLowerCase();
        const productMatch = a.product.toLowerCase() === p.product.toLowerCase();
        return regionMatch && productMatch;
      }
    );
    
    if (adj) {
      const adjustedPrice = p.price * clamp(adj.priceMultiplier, 0.85, 1.15);
      const adjustedPromo = p.promotionBudget * clamp(adj.promotionBudgetMultiplier, 0.85, 1.15);
      
      return {
        ...p,
        // Ensure price is at least $0.01 and properly rounded
        price: Math.max(0.01, parseFloat(adjustedPrice.toFixed(2))),
        // Ensure promotion budget is non-negative
        promotionBudget: Math.max(0, Math.round(adjustedPromo)),
      };
    }
    return p;
  });

  // Apply distribution adjustments
  enhanced.distribution = decisions.distribution.map(d => {
    const adj = adjustments.distributionAdjustments.find(
      (a) => {
        const fromMatch = a.fromLocation.toLowerCase() === d.fromLocation.toLowerCase();
        const toMatch = a.toLocation.toLowerCase() === d.toLocation.toLowerCase();
        return fromMatch && toMatch;
      }
    );
    
    if (adj) {
      return {
        ...d,
        truck30Count: Math.max(0, Math.round(d.truck30Count * clamp(adj.truck30Multiplier, 0.85, 1.15))),
        truck60Count: Math.max(0, Math.round(d.truck60Count * clamp(adj.truck60Multiplier, 0.85, 1.15))),
      };
    }
    return d;
  });

  if (isDev) {
    const forecastChanges = enhanced.forecasts.filter((f, i) => 
      f.tdp1 !== decisions.forecasts[i].tdp1 || 
      f.tdp2 !== decisions.forecasts[i].tdp2 || 
      f.tdp3 !== decisions.forecasts[i].tdp3
    ).length;
    const pricingChanges = enhanced.pricing.filter((p, i) => 
      p.price !== decisions.pricing[i].price || 
      p.promotionBudget !== decisions.pricing[i].promotionBudget
    ).length;
    const distChanges = enhanced.distribution.filter((d, i) => 
      d.truck30Count !== decisions.distribution[i].truck30Count || 
      d.truck60Count !== decisions.distribution[i].truck60Count
    ).length;
    
    console.log(`[Gemini Service] Applied ${forecastChanges} forecast, ${pricingChanges} pricing, ${distChanges} distribution adjustments`);
  }

  return enhanced;
}

/**
 * Phase 1.3: AI Calculates Demand-Driven Production Capacities
 * 
 * Analyzes 3-year sales history and sets realistic production capacities:
 * - Total supply is 5-10% lower than historical demand (creates scarcity)
 * - Multi-product lines are less efficient than dedicated lines
 * - Capacities vary by region (developed vs emerging markets)
 */

interface ProductionLineConfig {
  factoryName: string;
  lineName: string;
  productIds: string[];
  productNames: string[];
  isDeveloped: boolean;
  isFlexible: boolean; // multi-product line
}

interface CapacityRecommendation {
  factoryName: string;
  lineName: string;
  productNames: string[];
  capacityPerTDP: number;
  reasoning: string;
}

const capacitySchema = z.object({
  capacities: z.array(z.object({
    factoryName: z.string(),
    lineName: z.string(),
    capacityPerTDP: z.number().min(1000).max(50000),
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

Calculate optimal production capacities that create supply scarcity and reward strategic planning.

Respond in this JSON format:
{
  "capacities": [
    {"factoryName": "Factory1", "lineName": "PL1", "capacityPerTDP": 8500},
    {"factoryName": "Factory1", "lineName": "PL2", "capacityPerTDP": 7200}
  ],
  "reasoning": "Brief explanation of capacity allocation strategy"
}`;

    // Add timeout (10 seconds for capacity calculation)
    const timeout = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Capacity calculation timeout')), 10000)
    );

    const geminiCall = ai.models.generateContent({
      model: "gemini-2.5-flash",
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
        temperature: 0.5, // Lower temperature for more consistent numerical outputs
      },
      contents: userPrompt,
    });

    const response = await Promise.race([geminiCall, timeout]) as Awaited<typeof geminiCall>;
    const rawJson = response.text;

    if (!rawJson) {
      console.warn('[Capacity AI] Empty response, using fallback');
      return calculateFallbackCapacities(productionLineConfigs, productDemandPerTDP, scarcityFactor);
    }

    const parsed = parseGeminiJSON(rawJson);
    const result = capacitySchema.parse(parsed);

    console.log(`[Capacity AI] ${result.reasoning}`);

    // Convert to Map and ensure rounding to nearest 100
    const capacityMap = new Map<string, number>();
    for (const cap of result.capacities) {
      const key = `${cap.factoryName}-${cap.lineName}`;
      const rounded = Math.ceil(cap.capacityPerTDP / 100) * 100;
      capacityMap.set(key, rounded);
    }

    return capacityMap;

  } catch (error) {
    console.error('[Capacity AI] Error calculating capacities:', error);
    // Recalculate demand for fallback (last 12 months only)
    const productDemandPerTDP = new Map<string, number>();
    for (const product of products) {
      const last12MonthsSales = salesHistory.filter(h => 
        h.productId === product.id && h.year === 3
      );
      const totalUnits = last12MonthsSales.reduce((sum, h) => sum + h.units, 0);
      const tdpCount = last12MonthsSales.length;
      const avgPerTDP = tdpCount > 0 ? totalUnits / tdpCount : 0;
      productDemandPerTDP.set(product.id, avgPerTDP);
    }
    const scarcityFactor = 0.93;
    return calculateFallbackCapacities(productionLineConfigs, productDemandPerTDP, scarcityFactor);
  }
}

/**
 * Build context summary for capacity calculation
 */
function buildCapacityContext(
  lineConfigs: ProductionLineConfig[],
  products: Product[],
  productDemandPerTDP: Map<string, number>,
  productToLines: Map<string, ProductionLineConfig[]>,
  scarcityFactor: number
): string {
  const demandSummary = products.map(p => {
    const avgPerTDP = productDemandPerTDP.get(p.id) || 0;
    const targetTotalCapacity = avgPerTDP * scarcityFactor;
    const linesCount = productToLines.get(p.id)?.length || 0;
    return `  ${p.name}: Avg ${avgPerTDP.toFixed(0)} units/TDP → Target SUM capacity: ${targetTotalCapacity.toFixed(0)} units/TDP (across ${linesCount} lines)`;
  }).join('\n');

  const lineSummary = lineConfigs.map(lc => {
    const flexLabel = lc.isFlexible ? ' [FLEXIBLE - allocate less capacity]' : ' [DEDICATED - allocate more capacity]';
    const marketLabel = lc.isDeveloped ? ' [Developed]' : ' [Emerging]';
    return `  ${lc.factoryName} - ${lc.lineName}: ${lc.productNames.join(' + ')}${flexLabel}${marketLabel}`;
  }).join('\n');

  return `
Average Demand per TDP (Last 12 months):
${demandSummary}

Production Lines to Configure:
${lineSummary}

CRITICAL CONSTRAINTS:
- For each product, the SUM of capacities across ALL lines that can produce it MUST be 5-10% below avg demand/TDP
- Dedicated lines should get LARGER share of total capacity
- Flexible lines should get SMALLER share of total capacity
- Round UP each capacity to nearest 100
- Introduce slight variation between factories (some more efficient than others)
`.trim();
}

/**
 * Fallback capacity calculation (deterministic)
 * Distributes capacity across lines for each product ensuring sum is 5-10% below demand
 */
function calculateFallbackCapacities(
  lineConfigs: ProductionLineConfig[],
  productDemandPerTDP: Map<string, number>,
  scarcityFactor: number
): Map<string, number> {
  const capacityMap = new Map<string, number>();
  
  // Group lines by product
  const productToLines = new Map<string, ProductionLineConfig[]>();
  for (const config of lineConfigs) {
    for (const productId of config.productIds) {
      if (!productToLines.has(productId)) {
        productToLines.set(productId, []);
      }
      productToLines.get(productId)!.push(config);
    }
  }
  
  // Calculate capacity for each line
  const processedLines = new Set<string>();
  
  for (const [productId, lines] of productToLines.entries()) {
    const avgDemandPerTDP = productDemandPerTDP.get(productId) || 0;
    const targetTotalCapacity = avgDemandPerTDP * scarcityFactor;
    
    // Count dedicated vs flexible lines
    const dedicatedLines = lines.filter(l => !l.isFlexible);
    const flexibleLines = lines.filter(l => l.isFlexible);
    
    // Allocate 70% to dedicated, 30% to flexible
    const dedicatedShare = targetTotalCapacity * 0.7;
    const flexibleShare = targetTotalCapacity * 0.3;
    
    // Distribute among dedicated lines
    for (const line of dedicatedLines) {
      const lineKey = `${line.factoryName}-${line.lineName}`;
      if (processedLines.has(lineKey)) continue;
      
      const capacityPerLine = dedicatedShare / Math.max(dedicatedLines.length, 1);
      const rounded = Math.ceil(capacityPerLine / 100) * 100; // Round UP to nearest 100
      capacityMap.set(lineKey, rounded);
      processedLines.add(lineKey);
    }
    
    // Distribute among flexible lines
    for (const line of flexibleLines) {
      const lineKey = `${line.factoryName}-${line.lineName}`;
      if (processedLines.has(lineKey)) continue;
      
      const capacityPerLine = flexibleShare / Math.max(flexibleLines.length, 1);
      const rounded = Math.ceil(capacityPerLine / 100) * 100; // Round UP to nearest 100
      capacityMap.set(lineKey, rounded);
      processedLines.add(lineKey);
    }
  }
  
  console.log('[Capacity Fallback] Using deterministic capacity calculation');
  return capacityMap;
}

/**
 * Phase 1.4: AI Calculates Initial Inventory Distribution
 * 
 * Analyzes demand projections and sets initial inventory to create strategic scarcity:
 * - Total inventory across network is 93-95% of projected demand for Round 1
 * - Accounts for lead times (Factory → Hub → Depot)
 * - Creates 5-7% service loss due to strategic under-stocking
 * - Distributes realistically across locations
 */
export async function calculateInitialInventory(
  gameId: string,
  salesHistory: SalesHistory[],
  locations: Location[],
  products: Product[],
  routes: Route[]
): Promise<Map<string, Map<string, number>>> {
  console.log('\n[Initial Inventory] Calculating AI-driven inventory distribution...');
  
  // Step 1: Analyze last 12 months to project Round 1 demand
  const lastYearHistory = salesHistory.filter(sh => sh.year === 3 && sh.month >= 1);
  
  // Calculate average demand per TDP for each product
  const productDemandPerTDP = new Map<string, number>();
  for (const product of products) {
    const productHistory = lastYearHistory.filter(sh => sh.productId === product.id);
    const totalUnits = productHistory.reduce((sum, sh) => sum + sh.units, 0);
    const avgPerTDP = totalUnits / 36; // 12 months × 3 TDPs
    productDemandPerTDP.set(product.id, avgPerTDP);
  }
  
  // Step 2: Set target inventory (93-95% of projected Round 1 demand for scarcity)
  const scarcityFactor = 0.94; // 6% scarcity
  
  // TEMPORARY: Skip AI due to Gemini SDK hanging issue - use deterministic calculation
  console.log('[Initial Inventory] Using deterministic calculation (AI temporarily disabled)');
  return calculateFallbackInitialInventory(
    locations,
    products,
    routes,
    productDemandPerTDP,
    scarcityFactor
  );
}

/**
 * AI-powered initial inventory calculation using Gemini 2.5 Flash
 */
async function calculateInitialInventoryWithAI(
  gameId: string,
  locations: Location[],
  products: Product[],
  routes: Route[],
  productDemandPerTDP: Map<string, number>,
  scarcityFactor: number
): Promise<Map<string, Map<string, number>>> {
  
  // Organize locations by type
  const factories = locations.filter(l => l.type === 'factory');
  const hubs = locations.filter(l => l.type === 'hub');
  const depots = locations.filter(l => l.type === 'depot');
  
  // Calculate total projected demand for Round 1 (3 TDPs)
  const projectedDemand = new Map<string, number>();
  for (const [productId, avgPerTDP] of productDemandPerTDP.entries()) {
    projectedDemand.set(productId, avgPerTDP * 3); // 3 TDPs
  }
  
  // Build context for AI
  const context = {
    factories: factories.map(f => ({ id: f.id, name: f.name, regionId: f.regionId })),
    hubs: hubs.map(h => ({ id: h.id, name: h.name, regionId: h.regionId })),
    depots: depots.map(d => ({ id: d.id, name: d.name, regionId: d.regionId })),
    products: products.map(p => ({
      id: p.id,
      name: p.name,
      projectedDemand: projectedDemand.get(p.id) || 0
    })),
    scarcityFactor,
  };
  
  const prompt = `You are the AI Game Master for SupplySim. Calculate INITIAL INVENTORY for Round 1, TDP 1.

NETWORK STRUCTURE:
Factories (${factories.length}):
${factories.map(f => `  - ID: "${f.id}" | Name: ${f.name}`).join('\n')}

Hubs (${hubs.length}):
${hubs.map(h => `  - ID: "${h.id}" | Name: ${h.name}`).join('\n')}

Depots (${depots.length}):
${depots.map(d => `  - ID: "${d.id}" | Name: ${d.name}`).join('\n')}

PRODUCTS AND PROJECTED DEMAND (Round 1, all 3 TDPs):
${products.map(p => `  - ID: "${p.id}" | Name: ${p.name} | Projected Demand: ${Math.round(projectedDemand.get(p.id) || 0)} units`).join('\n')}

STRATEGIC GOAL:
Create intentional scarcity to ensure 5-7% service losses in Round 1

CALCULATION RULES:
1. Set TOTAL inventory across entire network to ${(scarcityFactor * 100).toFixed(0)}% of projected Round 1 demand
2. Distribute inventory realistically across locations:
   - Factories: 40% of total inventory (as finished goods ready to ship)
   - Hubs: 35% of total inventory (in-transit from factories or warehousing)
   - Depots: 25% of total inventory (available for immediate sale)
3. Account for lead time constraints:
   - Depot inventory is immediately sellable in TDP 1
   - Hub inventory needs 1 TDP to reach depots (available TDP 2)
   - Factory inventory needs 2 TDPs to reach depots (available TDP 3)
4. Introduce slight variations (+/- 10%) between locations within each tier
5. Ensure every location has inventory for products it can handle

CRITICAL: Use the EXACT location IDs and product IDs provided above in your response!

OUTPUT FORMAT (JSON):
{
  "inventoryByLocation": [
    {
      "locationId": "<use exact location ID from above>",
      "productId": "<use exact product ID from above>",
      "quantity": 2400
    }
  ]
}

Calculate inventory ensuring strategic scarcity while maintaining realistic distribution.`;

  // Add timeout wrapper (15 seconds for initial inventory calculation)
  const timeout = new Promise((_, reject) =>
    setTimeout(() => reject(new Error('Initial inventory calculation timeout')), 15000)
  );

  const geminiCall = ai.models.generateContent({
    model: "gemini-2.5-flash",
    config: {
      responseMimeType: "application/json",
    },
    contents: prompt,
  });

  const response = await Promise.race([geminiCall, timeout]) as Awaited<typeof geminiCall>;

  const text = response.text || "{}";
  
  const parsed = JSON.parse(text);
  
  // Convert to Map structure
  const inventoryMap = new Map<string, Map<string, number>>();
  for (const item of parsed.inventoryByLocation) {
    if (!inventoryMap.has(item.locationId)) {
      inventoryMap.set(item.locationId, new Map());
    }
    inventoryMap.get(item.locationId)!.set(item.productId, Math.round(item.quantity));
  }
  
  console.log('[Initial Inventory] AI calculation successful');
  return inventoryMap;
}

/**
 * Fallback deterministic inventory calculation
 */
function calculateFallbackInitialInventory(
  locations: Location[],
  products: Product[],
  routes: Route[],
  productDemandPerTDP: Map<string, number>,
  scarcityFactor: number
): Map<string, Map<string, number>> {
  
  const inventoryMap = new Map<string, Map<string, number>>();
  
  // Organize locations by type
  const factories = locations.filter(l => l.type === 'factory');
  const hubs = locations.filter(l => l.type === 'hub');
  const depots = locations.filter(l => l.type === 'depot');
  
  for (const product of products) {
    const projectedDemand = (productDemandPerTDP.get(product.id) || 0) * 3; // 3 TDPs
    const targetInventory = projectedDemand * scarcityFactor;
    
    // Distribute: 40% factories, 35% hubs, 25% depots
    const factoryInventory = targetInventory * 0.40;
    const hubInventory = targetInventory * 0.35;
    const depotInventory = targetInventory * 0.25;
    
    // Distribute among factories
    const perFactory = factoryInventory / Math.max(factories.length, 1);
    for (const factory of factories) {
      if (!inventoryMap.has(factory.id)) {
        inventoryMap.set(factory.id, new Map());
      }
      // Add ±10% variation
      const variation = 0.9 + Math.random() * 0.2;
      const quantity = Math.round(perFactory * variation / 100) * 100; // Round to nearest 100
      inventoryMap.get(factory.id)!.set(product.id, quantity);
    }
    
    // Distribute among hubs
    const perHub = hubInventory / Math.max(hubs.length, 1);
    for (const hub of hubs) {
      if (!inventoryMap.has(hub.id)) {
        inventoryMap.set(hub.id, new Map());
      }
      const variation = 0.9 + Math.random() * 0.2;
      const quantity = Math.round(perHub * variation / 100) * 100;
      inventoryMap.get(hub.id)!.set(product.id, quantity);
    }
    
    // Distribute among depots
    const perDepot = depotInventory / Math.max(depots.length, 1);
    for (const depot of depots) {
      if (!inventoryMap.has(depot.id)) {
        inventoryMap.set(depot.id, new Map());
      }
      const variation = 0.9 + Math.random() * 0.2;
      const quantity = Math.round(perDepot * variation / 100) * 100;
      inventoryMap.get(depot.id)!.set(product.id, quantity);
    }
  }
  
  console.log('[Initial Inventory] Fallback calculation complete');
  return inventoryMap;
}
