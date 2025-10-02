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
    fromLocation: string;
    toLocation: string;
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
    // Step 1: Calculate total historical demand per product
    const productDemand = new Map<string, number>();
    
    for (const product of products) {
      const totalUnits = salesHistory
        .filter(h => h.productId === product.id)
        .reduce((sum, h) => sum + h.units, 0);
      productDemand.set(product.id, totalUnits);
    }

    // Step 2: Calculate target total capacity (5-10% below demand)
    const totalHistoricalDemand = Array.from(productDemand.values()).reduce((sum, d) => sum + d, 0);
    const scarcityFactor = 0.93; // 7% below demand on average (middle of 5-10% range)
    const targetTotalCapacity = totalHistoricalDemand * scarcityFactor;

    // Step 3: Prepare context for AI
    const contextSummary = buildCapacityContext(
      salesHistory,
      productionLineConfigs,
      products,
      productDemand,
      targetTotalCapacity
    );

    const systemPrompt = `You are a production planning expert for a supply chain simulation game.
Your task is to set realistic production capacities for each production line based on historical demand.

Key Requirements:
1. Total production capacity across ALL lines must be 5-10% BELOW total historical demand (create scarcity)
2. Multi-product lines should be LESS efficient than dedicated lines (10-15% lower capacity)
3. Developed market lines should be slightly less efficient than emerging market lines
4. Balance capacity across products based on their historical demand share
5. Capacity values should be realistic (5,000-12,000 units per TDP per line)

Output JSON with exact capacityPerTDP for each line.`;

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
      return calculateFallbackCapacities(productionLineConfigs, productDemand, scarcityFactor);
    }

    const parsed = parseGeminiJSON(rawJson);
    const result = capacitySchema.parse(parsed);

    console.log(`[Capacity AI] ${result.reasoning}`);

    // Convert to Map
    const capacityMap = new Map<string, number>();
    for (const cap of result.capacities) {
      const key = `${cap.factoryName}-${cap.lineName}`;
      capacityMap.set(key, cap.capacityPerTDP);
    }

    return capacityMap;

  } catch (error) {
    console.error('[Capacity AI] Error calculating capacities:', error);
    // Recalculate productDemand for fallback
    const productDemand = new Map<string, number>();
    for (const product of products) {
      const totalUnits = salesHistory
        .filter(h => h.productId === product.id)
        .reduce((sum, h) => sum + h.units, 0);
      productDemand.set(product.id, totalUnits);
    }
    const scarcityFactor = 0.93;
    return calculateFallbackCapacities(productionLineConfigs, productDemand, scarcityFactor);
  }
}

/**
 * Build context summary for capacity calculation
 */
function buildCapacityContext(
  salesHistory: SalesHistory[],
  lineConfigs: ProductionLineConfig[],
  products: Product[],
  productDemand: Map<string, number>,
  targetTotalCapacity: number
): string {
  const demandSummary = products.map(p => {
    const demand = productDemand.get(p.id) || 0;
    const avgMonthly = demand / 36; // 3 years of history
    return `  ${p.name}: ${demand.toLocaleString()} total units (${avgMonthly.toFixed(0)}/month avg)`;
  }).join('\n');

  const lineSummary = lineConfigs.map(lc => {
    const flexLabel = lc.isFlexible ? ' [FLEXIBLE]' : ' [DEDICATED]';
    const marketLabel = lc.isDeveloped ? ' [Developed]' : ' [Emerging]';
    return `  ${lc.factoryName} - ${lc.lineName}: ${lc.productNames.join(' + ')}${flexLabel}${marketLabel}`;
  }).join('\n');

  return `
Historical Demand Analysis (3 years):
${demandSummary}

Total Historical Demand: ${Array.from(productDemand.values()).reduce((sum, d) => sum + d, 0).toLocaleString()} units
Target Total Capacity: ${targetTotalCapacity.toLocaleString()} units (7% scarcity)

Production Lines to Configure:
${lineSummary}

IMPORTANT:
- Sum of all line capacities * 3 TDPs * 12 rounds should be ~${targetTotalCapacity.toLocaleString()} units
- Flexible lines should have 10-15% lower capacity than dedicated lines
- Each line capacity should be 5,000-12,000 units/TDP
`.trim();
}

/**
 * Fallback capacity calculation (deterministic)
 */
function calculateFallbackCapacities(
  lineConfigs: ProductionLineConfig[],
  productDemand: Map<string, number>,
  scarcityFactor: number
): Map<string, number> {
  const capacityMap = new Map<string, number>();
  
  for (const config of lineConfigs) {
    // Base capacity depends on market type
    let baseCapacity = config.isDeveloped ? 7500 : 8500;
    
    // Reduce capacity for flexible (multi-product) lines
    if (config.isFlexible) {
      baseCapacity *= 0.88; // 12% reduction for flexibility
    }
    
    // Apply scarcity factor
    baseCapacity *= scarcityFactor;
    
    const key = `${config.factoryName}-${config.lineName}`;
    capacityMap.set(key, Math.round(baseCapacity));
  }
  
  console.log('[Capacity Fallback] Using deterministic capacity calculation');
  return capacityMap;
}
