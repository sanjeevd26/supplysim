import { GoogleGenAI } from "@google/genai";
import type { Region, Product, Location, Route, SalesHistory, Category } from "@shared/schema";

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

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
        temperature: 0.7,
      },
      contents: userPrompt,
    });

    const rawJson = response.text;
    
    if (isDev) {
      console.log('[Gemini Service] Received strategic adjustments');
    }

    if (!rawJson) {
      throw new Error("Empty response from Gemini");
    }

    const adjustments = JSON.parse(rawJson);
    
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
 * Apply Gemini adjustments to algorithmic decisions
 */
function applyAdjustments(
  decisions: AlgorithmicDecisions,
  adjustments: any
): AlgorithmicDecisions {
  const enhanced = { ...decisions };

  // Apply forecast adjustments
  if (adjustments.forecastAdjustments) {
    enhanced.forecasts = decisions.forecasts.map(f => {
      const adj = adjustments.forecastAdjustments.find(
        (a: any) => a.region === f.region && a.depot === f.depot && a.product === f.product
      );
      
      if (adj) {
        return {
          ...f,
          tdp1: Math.round(f.tdp1 * (adj.tdp1Multiplier || 1.0)),
          tdp2: Math.round(f.tdp2 * (adj.tdp2Multiplier || 1.0)),
          tdp3: Math.round(f.tdp3 * (adj.tdp3Multiplier || 1.0)),
        };
      }
      return f;
    });
  }

  // Apply pricing adjustments
  if (adjustments.pricingAdjustments) {
    enhanced.pricing = decisions.pricing.map(p => {
      const adj = adjustments.pricingAdjustments.find(
        (a: any) => a.region === p.region && a.product === p.product
      );
      
      if (adj) {
        return {
          ...p,
          price: parseFloat((p.price * (adj.priceMultiplier || 1.0)).toFixed(2)),
          promotionBudget: Math.round(p.promotionBudget * (adj.promotionBudgetMultiplier || 1.0)),
        };
      }
      return p;
    });
  }

  // Apply distribution adjustments
  if (adjustments.distributionAdjustments) {
    enhanced.distribution = decisions.distribution.map(d => {
      const adj = adjustments.distributionAdjustments.find(
        (a: any) => a.fromLocation === d.fromLocation && a.toLocation === d.toLocation
      );
      
      if (adj) {
        return {
          ...d,
          truck30Count: Math.max(0, Math.round(d.truck30Count * (adj.truck30Multiplier || 1.0))),
          truck60Count: Math.max(0, Math.round(d.truck60Count * (adj.truck60Multiplier || 1.0))),
        };
      }
      return d;
    });
  }

  return enhanced;
}
