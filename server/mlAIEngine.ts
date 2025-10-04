import { storage } from "./storage";
import type { Region, Product, Location, Route, SalesHistory, Category, Team, RoundResult } from "@shared/schema";

/**
 * Advanced ML-Based AI Decision Engine
 * 
 * Features:
 * - AI Personalities (aggressive, conservative, balanced, adaptive)
 * - Difficulty Levels (easy, medium, hard, expert)
 * - Adaptive Learning from historical round results
 * - Strategic decision-making using Gemini 2.5 Flash
 */

export type AIPersonality = 'aggressive' | 'conservative' | 'balanced' | 'adaptive';
export type AIDifficulty = 'easy' | 'medium' | 'hard' | 'expert';

interface MLContext {
  gameId: string;
  teamId: string;
  round: number;
  regions: Region[];
  products: Product[];
  locations: Location[];
  routes: Route[];
  salesHistory: SalesHistory[];
  categories: Category[];
  team: Team;
  roundHistory: RoundResult[];
  competitorResults: RoundResult[];
}

interface PersonalityTraits {
  riskTolerance: number;       // 0-1: willingness to take risks
  forecastAggression: number;  // 0.7-1.3: multiplier for demand forecasts
  pricingStrategy: number;     // 0.9-1.2: multiplier for pricing decisions
  inventoryBuffer: number;     // 1.0-1.5: safety stock multiplier
  promotionIntensity: number;  // 0.5-2.0: promotion budget multiplier
  adaptationRate: number;      // 0-1: how quickly AI learns from mistakes
  competitiveResponse: number; // 0-1: how much AI reacts to competitors
}

interface DifficultySettings {
  forecastAccuracy: number;     // 0.7-0.98: accuracy of demand forecasts
  decisionQuality: number;      // 0.6-0.95: overall decision quality
  learningSpeed: number;        // 0.3-1.0: how fast AI improves
  strategicDepth: number;       // 1-5: rounds of historical analysis
  geminiTemperature: number;    // 0.2-0.9: creativity vs consistency
}

/**
 * Get personality traits based on AI personality type
 */
function getPersonalityTraits(personality: AIPersonality): PersonalityTraits {
  switch (personality) {
    case 'aggressive':
      return {
        riskTolerance: 0.8,
        forecastAggression: 1.2,
        pricingStrategy: 1.15,
        inventoryBuffer: 1.05,
        promotionIntensity: 1.8,
        adaptationRate: 0.7,
        competitiveResponse: 0.9,
      };
    
    case 'conservative':
      return {
        riskTolerance: 0.3,
        forecastAggression: 0.85,
        pricingStrategy: 0.95,
        inventoryBuffer: 1.4,
        promotionIntensity: 0.6,
        adaptationRate: 0.4,
        competitiveResponse: 0.3,
      };
    
    case 'balanced':
      return {
        riskTolerance: 0.5,
        forecastAggression: 1.0,
        pricingStrategy: 1.05,
        inventoryBuffer: 1.15,
        promotionIntensity: 1.0,
        adaptationRate: 0.5,
        competitiveResponse: 0.5,
      };
    
    case 'adaptive':
      return {
        riskTolerance: 0.6,
        forecastAggression: 1.05,
        pricingStrategy: 1.08,
        inventoryBuffer: 1.2,
        promotionIntensity: 1.2,
        adaptationRate: 0.9,
        competitiveResponse: 0.7,
      };
    
    default:
      return getPersonalityTraits('balanced');
  }
}

/**
 * Get difficulty settings based on AI difficulty level
 */
function getDifficultySettings(difficulty: AIDifficulty): DifficultySettings {
  switch (difficulty) {
    case 'easy':
      return {
        forecastAccuracy: 0.75,
        decisionQuality: 0.65,
        learningSpeed: 0.3,
        strategicDepth: 1,
        geminiTemperature: 0.8,
      };
    
    case 'medium':
      return {
        forecastAccuracy: 0.85,
        decisionQuality: 0.75,
        learningSpeed: 0.5,
        strategicDepth: 2,
        geminiTemperature: 0.6,
      };
    
    case 'hard':
      return {
        forecastAccuracy: 0.92,
        decisionQuality: 0.85,
        learningSpeed: 0.7,
        strategicDepth: 3,
        geminiTemperature: 0.4,
      };
    
    case 'expert':
      return {
        forecastAccuracy: 0.98,
        decisionQuality: 0.95,
        learningSpeed: 1.0,
        strategicDepth: 5,
        geminiTemperature: 0.2,
      };
    
    default:
      return getDifficultySettings('medium');
  }
}

/**
 * Analyze historical performance to identify patterns and mistakes
 */
function analyzeHistoricalPerformance(roundHistory: RoundResult[]): {
  avgForecastAccuracy: number;
  avgServiceLevel: number;
  avgGrossMargin: number;
  revenueGrowthRate: number;
  weaknesses: string[];
  strengths: string[];
} {
  if (roundHistory.length === 0) {
    return {
      avgForecastAccuracy: 100,
      avgServiceLevel: 94,
      avgGrossMargin: 30,
      revenueGrowthRate: 0,
      weaknesses: [],
      strengths: [],
    };
  }

  const avgForecastAccuracy = roundHistory.reduce((sum, r) => sum + r.forecastAccuracy, 0) / roundHistory.length;
  const avgServiceLevel = roundHistory.reduce((sum, r) => sum + r.serviceLevel, 0) / roundHistory.length;
  const avgGrossMargin = roundHistory.reduce((sum, r) => sum + r.grossMargin, 0) / roundHistory.length;
  
  let revenueGrowthRate = 0;
  if (roundHistory.length >= 2) {
    const recentRevenue = roundHistory[roundHistory.length - 1].revenue;
    const oldRevenue = roundHistory[0].revenue;
    revenueGrowthRate = oldRevenue > 0 ? ((recentRevenue - oldRevenue) / oldRevenue) * 100 : 0;
  }

  const weaknesses: string[] = [];
  const strengths: string[] = [];

  if (avgForecastAccuracy < 85) weaknesses.push('poor forecast accuracy');
  else if (avgForecastAccuracy > 95) strengths.push('excellent forecasting');

  if (avgServiceLevel < 90) weaknesses.push('low service levels');
  else if (avgServiceLevel > 97) strengths.push('superior service delivery');

  if (avgGrossMargin < 25) weaknesses.push('margin pressure');
  else if (avgGrossMargin > 35) strengths.push('strong pricing power');

  return {
    avgForecastAccuracy,
    avgServiceLevel,
    avgGrossMargin,
    revenueGrowthRate,
    weaknesses,
    strengths,
  };
}

/**
 * Analyze competitor strategies and performance
 */
function analyzeCompetitors(competitorResults: RoundResult[], currentRound: number): {
  marketLeader: { revenue: number; serviceLevel: number; margin: number } | null;
  avgCompetitorMetrics: { revenue: number; serviceLevel: number; margin: number };
  competitiveGaps: string[];
} {
  const currentRoundResults = competitorResults.filter(r => r.round === currentRound);
  
  if (currentRoundResults.length === 0) {
    return {
      marketLeader: null,
      avgCompetitorMetrics: { revenue: 0, serviceLevel: 94, margin: 30 },
      competitiveGaps: [],
    };
  }

  const sortedByRevenue = [...currentRoundResults].sort((a, b) => b.revenue - a.revenue);
  const marketLeader = sortedByRevenue[0] ? {
    revenue: sortedByRevenue[0].revenue,
    serviceLevel: sortedByRevenue[0].serviceLevel,
    margin: sortedByRevenue[0].grossMargin,
  } : null;

  const avgCompetitorMetrics = {
    revenue: currentRoundResults.reduce((sum, r) => sum + r.revenue, 0) / currentRoundResults.length,
    serviceLevel: currentRoundResults.reduce((sum, r) => sum + r.serviceLevel, 0) / currentRoundResults.length,
    margin: currentRoundResults.reduce((sum, r) => sum + r.grossMargin, 0) / currentRoundResults.length,
  };

  const competitiveGaps: string[] = [];
  if (marketLeader) {
    if (marketLeader.serviceLevel > 95) competitiveGaps.push('leader has superior service levels');
    if (marketLeader.margin > 35) competitiveGaps.push('leader has pricing advantage');
  }

  return {
    marketLeader,
    avgCompetitorMetrics,
    competitiveGaps,
  };
}

/**
 * Build strategic context for Gemini AI
 */
function buildStrategicContext(
  context: MLContext,
  personality: PersonalityTraits,
  difficulty: DifficultySettings,
  performance: ReturnType<typeof analyzeHistoricalPerformance>,
  competitive: ReturnType<typeof analyzeCompetitors>
): string {
  const team = context.team;
  const personalityType = team.aiPersonality || 'balanced';
  const difficultyLevel = team.aiDifficulty || 'medium';

  return `
AI PROFILE:
- Team: ${team.teamName}
- Personality: ${personalityType} (Risk Tolerance: ${(personality.riskTolerance * 100).toFixed(0)}%, Competitive Response: ${(personality.competitiveResponse * 100).toFixed(0)}%)
- Difficulty: ${difficultyLevel} (Forecast Accuracy Target: ${(difficulty.forecastAccuracy * 100).toFixed(0)}%)
- Round: ${context.round} of the game

HISTORICAL PERFORMANCE:
${performance.weaknesses.length > 0 ? `- Weaknesses: ${performance.weaknesses.join(', ')}` : ''}
${performance.strengths.length > 0 ? `- Strengths: ${performance.strengths.join(', ')}` : ''}
- Avg Forecast Accuracy: ${performance.avgForecastAccuracy.toFixed(1)}%
- Avg Service Level: ${performance.avgServiceLevel.toFixed(1)}%
- Avg Gross Margin: ${performance.avgGrossMargin.toFixed(1)}%
- Revenue Growth Rate: ${performance.revenueGrowthRate.toFixed(1)}%

COMPETITIVE LANDSCAPE:
${competitive.marketLeader ? `- Market Leader Performance: Revenue $${competitive.marketLeader.revenue.toLocaleString()}, Service ${competitive.marketLeader.serviceLevel.toFixed(1)}%, Margin ${competitive.marketLeader.margin.toFixed(1)}%` : ''}
- Average Competitor: Revenue $${competitive.avgCompetitorMetrics.revenue.toLocaleString()}, Service ${competitive.avgCompetitorMetrics.serviceLevel.toFixed(1)}%, Margin ${competitive.avgCompetitorMetrics.margin.toFixed(1)}%
${competitive.competitiveGaps.length > 0 ? `- Competitive Gaps: ${competitive.competitiveGaps.join(', ')}` : ''}

SUPPLY CHAIN NETWORK:
- ${context.regions.length} regions (${context.regions.filter(r => r.marketType === 'developed').length} developed, ${context.regions.filter(r => r.marketType === 'emerging').length} emerging)
- ${context.products.length} products across ${context.categories.length} categories
- ${context.locations.filter(l => l.type === 'factory').length} factories → ${context.locations.filter(l => l.type === 'hub').length} hubs → ${context.locations.filter(l => l.type === 'depot').length} depots
- ${context.salesHistory.length} historical sales data points

STRATEGIC OBJECTIVES (based on ${personalityType} personality):
${personalityType === 'aggressive' ? '- Maximize revenue and market share growth\n- Take calculated risks on high-demand forecasts\n- Use aggressive pricing and heavy promotion spending' : ''}
${personalityType === 'conservative' ? '- Prioritize service levels and stable margins\n- Maintain higher safety stock buffers\n- Use cautious pricing with moderate promotions' : ''}
${personalityType === 'balanced' ? '- Balance growth with operational efficiency\n- Optimize inventory turnover\n- Maintain competitive pricing with strategic promotions' : ''}
${personalityType === 'adaptive' ? '- Learn from past mistakes and competitor actions\n- Adjust strategy based on market dynamics\n- Continuously optimize all KPIs' : ''}
`;
}

/**
 * Load ML context including historical performance and competitor data
 */
export async function loadMLContext(gameId: string, teamId: string, round: number): Promise<MLContext> {
  const [regions, products, locations, routes, salesHistory, categories, team, allRoundResults] = await Promise.all([
    storage.getRegionsByGame(gameId),
    storage.getProductsByGame(gameId),
    storage.getLocationsByGame(gameId),
    storage.getRoutesByGame(gameId),
    storage.getSalesHistoryByGame(gameId),
    storage.getCategoriesByGame(gameId),
    storage.getTeam(teamId),
    storage.getRoundResultsByGame(gameId),
  ]);

  if (!team) {
    throw new Error(`Team ${teamId} not found`);
  }

  const roundHistory = allRoundResults.filter((r: RoundResult) => r.teamId === teamId).sort((a: RoundResult, b: RoundResult) => a.round - b.round);
  const competitorResults = allRoundResults.filter((r: RoundResult) => r.teamId !== teamId);

  return {
    gameId,
    teamId,
    round,
    regions,
    products,
    locations,
    routes,
    salesHistory,
    categories,
    team,
    roundHistory,
    competitorResults,
  };
}

/**
 * Generate ML-enhanced AI decisions using Gemini with personality and adaptive learning
 */
export async function generateMLAIDecisions(
  gameId: string,
  teamId: string,
  round: number
): Promise<void> {
  const isDev = process.env.NODE_ENV !== 'production';

  try {
    if (isDev) {
      console.log(`[ML AI Engine] Generating decisions for Team ${teamId} Round ${round}`);
    }

    // Load full ML context
    const context = await loadMLContext(gameId, teamId, round);
    
    // Determine AI personality and difficulty
    const personalityType: AIPersonality = (context.team.aiPersonality as AIPersonality) || 'balanced';
    const difficultyLevel: AIDifficulty = (context.team.aiDifficulty as AIDifficulty) || 'medium';
    
    const personality = getPersonalityTraits(personalityType);
    const difficulty = getDifficultySettings(difficultyLevel);

    if (isDev) {
      console.log(`[ML AI Engine] Personality: ${personalityType}, Difficulty: ${difficultyLevel}`);
    }

    // Analyze historical performance and competitors
    const performance = analyzeHistoricalPerformance(context.roundHistory.slice(-difficulty.strategicDepth));
    const competitive = analyzeCompetitors(context.competitorResults, round - 1);

    if (isDev) {
      console.log(`[ML AI Engine] Performance Analysis:`, performance);
      console.log(`[ML AI Engine] Competitive Analysis:`, competitive);
    }

    // Build strategic context for Gemini
    const strategicContext = buildStrategicContext(context, personality, difficulty, performance, competitive);

    // Generate decisions using enhanced AI engine with personality
    const { generateAIDecisionsWithGeminiML } = await import('./geminiService');
    
    await generateAIDecisionsWithGeminiML(
      context,
      personality,
      difficulty,
      strategicContext
    );

    if (isDev) {
      console.log(`[ML AI Engine] Decisions generated successfully for ${personalityType} AI at ${difficultyLevel} difficulty`);
    }
  } catch (error) {
    if (isDev) {
      console.error(`[ML AI Engine] Error generating decisions:`, error);
    }
    
    // Fallback to basic AI engine
    const { generateAIDecisionsWithGemini } = await import('./aiEngine');
    await generateAIDecisionsWithGemini(gameId, teamId, round);
  }
}
