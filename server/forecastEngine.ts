import { GoogleGenAI } from "@google/genai";
import type { SalesHistory, Region, Product } from "@shared/schema";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

interface ForecastContext {
  region: Region;
  product: Product;
  historicalData: {
    month: number;
    year: number;
    totalUnits: number;
    totalRevenue: number;
  }[];
  teamCount: number;
  currentRound: number;
}

interface PerfectForecast {
  region: string;
  product: string;
  forecastUnits: number;
  confidence: string;
  reasoning: string;
}

/**
 * Phase 2.2: Use Gemini AI to generate a "perfect" forecast
 * The AI analyzes historical trends, seasonality, and growth patterns
 * to predict what total market demand should be
 */
export async function generatePerfectForecastWithAI(
  context: ForecastContext
): Promise<number> {
  try {
    // Prepare historical data summary
    const historicalSummary = context.historicalData.map(d => 
      `Month ${d.month}, Year ${d.year}: ${d.totalUnits} units, $${d.totalRevenue.toFixed(2)} revenue`
    ).join('\n');

    const systemPrompt = `You are a sophisticated demand forecasting AI for a supply chain simulation game.

HISTORICAL SALES DATA (Single Company - Brightside Corp):
Region: ${context.region.name} (${context.region.marketType} market)
Product: ${context.product.name}
Last 36 months of sales:
${historicalSummary}

MARKET CONTEXT:
- This is historical data from ONE company (Brightside Corp) selling in the market
- There are now ${context.teamCount} teams competing in this market
- Current round: ${context.currentRound} (Month ${((context.currentRound - 1) % 12) + 1})

YOUR TASK:
1. **Conceptualize Total Market History**: Scale the single-company history to represent the entire market
   - Multiply historical sales by ${context.teamCount} teams
   - Add 5-10% to simulate unserviced demand that Brightside didn't capture
   
2. **Analyze Patterns** in this scaled market history:
   - Growth trends (is the market growing/declining?)
   - Seasonality (monthly patterns, peaks/troughs)
   - Recent momentum (last 6 months vs. earlier periods)
   - Market type characteristics (${context.region.marketType} markets have specific patterns)

3. **Generate Perfect Forecast** for Round ${context.currentRound}:
   - What should the TOTAL MARKET DEMAND be for Month ${((context.currentRound - 1) % 12) + 1}?
   - This is the "pie" that all ${context.teamCount} teams will compete for
   - Be realistic based on historical patterns and trends

IMPORTANT:
- Return ONLY a JSON object, no markdown formatting
- Your forecast represents the "perfect" demand before any forecast errors
- Consider this a sophisticated statistical model's best estimate

Return format:
{
  "forecastUnits": <number>,
  "confidence": "high|medium|low",
  "reasoning": "<brief explanation of key factors>"
}`;

    const userPrompt = `Forecast for Round ${context.currentRound}`;

    const result = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
        temperature: 0.7
      },
      contents: userPrompt
    });
    const responseText = result.text;
    
    if (!responseText) {
      console.error('Empty response from Gemini forecast');
      return generateProgrammaticForecast(context);
    }
    
    // Try to parse JSON response
    try {
      // Remove markdown code blocks if present
      const cleanJson = responseText
        .replace(/```json\s*/g, '')
        .replace(/```\s*/g, '')
        .trim();
      
      const forecast: PerfectForecast = JSON.parse(cleanJson);
      return Math.max(0, Math.round(forecast.forecastUnits));
    } catch (parseError) {
      console.error('Failed to parse Gemini forecast response:', responseText);
      // Fallback to programmatic forecast
      return generateProgrammaticForecast(context);
    }
  } catch (error) {
    console.error('Error generating AI forecast:', error);
    // Fallback to programmatic forecast
    return generateProgrammaticForecast(context);
  }
}

/**
 * Fallback: Programmatic forecast generation
 * Uses statistical methods to forecast demand
 */
function generateProgrammaticForecast(context: ForecastContext): number {
  if (context.historicalData.length === 0) {
    return 1000; // Base fallback
  }

  // Scale by team count and add market gap
  const marketGapMultiplier = 1 + (0.05 + Math.random() * 0.05);
  
  // Get data for the target month across all years
  const targetMonth = ((context.currentRound - 1) % 12) + 1;
  const monthlyData = context.historicalData.filter(d => d.month === targetMonth);
  
  if (monthlyData.length === 0) {
    // Use overall average
    const avgUnits = context.historicalData.reduce((sum, d) => sum + d.totalUnits, 0) / context.historicalData.length;
    return Math.round(avgUnits * context.teamCount * marketGapMultiplier);
  }

  // Calculate trend (compare recent to older data)
  const midPoint = Math.floor(monthlyData.length / 2);
  const recentData = monthlyData.slice(midPoint);
  const olderData = monthlyData.slice(0, midPoint);
  
  const recentAvg = recentData.reduce((sum, d) => sum + d.totalUnits, 0) / recentData.length;
  const olderAvg = olderData.reduce((sum, d) => sum + d.totalUnits, 0) / olderData.length;
  
  const trendMultiplier = olderAvg > 0 ? recentAvg / olderAvg : 1.0;
  
  // Use most recent year's data for this month with trend adjustment
  const latestMonthData = monthlyData[monthlyData.length - 1];
  const baseForecast = latestMonthData.totalUnits * trendMultiplier;
  
  // Apply seasonality factor (±10%)
  const seasonalFactor = 1 + 0.1 * Math.sin((targetMonth / 12) * 2 * Math.PI);
  
  const forecast = baseForecast * seasonalFactor * context.teamCount * marketGapMultiplier;
  
  return Math.round(Math.max(0, forecast));
}

/**
 * Prepare historical context for forecasting
 */
export function prepareHistoricalContext(
  salesHistory: SalesHistory[],
  region: Region,
  product: Product,
  teamCount: number,
  currentRound: number
): ForecastContext {
  // Aggregate historical data by month/year
  const monthlyAggregates = new Map<string, { month: number; year: number; totalUnits: number; totalRevenue: number }>();
  
  for (const record of salesHistory) {
    if (record.productId === product.id) {
      // Determine year (36 months = 3 years, month 1-12 = year 1, 13-24 = year 2, etc.)
      const year = Math.floor((record.month - 1) / 12) + 1;
      const monthInYear = ((record.month - 1) % 12) + 1;
      const key = `${year}-${monthInYear}`;
      
      const existing = monthlyAggregates.get(key);
      if (existing) {
        existing.totalUnits += record.units;
        existing.totalRevenue += record.revenue;
      } else {
        monthlyAggregates.set(key, {
          month: monthInYear,
          year,
          totalUnits: record.units,
          totalRevenue: record.revenue
        });
      }
    }
  }

  // Convert to sorted array (oldest to newest)
  const historicalData = Array.from(monthlyAggregates.values())
    .sort((a, b) => (a.year * 12 + a.month) - (b.year * 12 + b.month));

  return {
    region,
    product,
    historicalData,
    teamCount,
    currentRound
  };
}
