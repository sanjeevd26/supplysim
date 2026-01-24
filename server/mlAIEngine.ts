import { storage } from "./storage";
import type { Region, Product, Location, Route, SalesHistory, Category, Team, RoundResult } from "@shared/schema";

/**
 * Advanced ML-Based AI Decision Engine
 * 
 * Features:
 * - 4 Human-like AI Agents with unique characteristics
 * - Enhanced personality traits: behavior, ambition, intelligence, confidence
 * - Difficulty Levels (easy, medium, hard, expert)
 * - Adaptive Learning from historical round results
 * - Strategic decision-making using Gemini 2.5 Flash
 * 
 * AI Agent Types:
 * 1. Cautious Analyst - Conservative, data-driven, methodical planner
 * 2. Bold Dominator - Aggressive market controller, high ambition
 * 3. Adaptive Balancer - Flexible strategist, responds to market shifts
 * 4. Creative Maverick - Unconventional thinker, experimental approaches
 */

// Human-like AI Agent Types (replaces old personality system)
export type AIPersonality = 'cautious_analyst' | 'bold_dominator' | 'adaptive_balancer' | 'creative_maverick';
export type AIDifficulty = 'easy' | 'medium' | 'hard' | 'expert';

// Legacy personality mapping for backwards compatibility
const LEGACY_PERSONALITY_MAP: Record<string, AIPersonality> = {
  // Old system mappings
  'aggressive': 'bold_dominator',
  'conservative': 'cautious_analyst',
  'balanced': 'adaptive_balancer',
  'adaptive': 'creative_maverick',
  // Schema legacy types
  'cost_minimizer': 'cautious_analyst',
  'revenue_maximizer': 'bold_dominator',
  'risk_taker': 'creative_maverick',
  'service_focused': 'cautious_analyst',
};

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

// Enhanced human-like characteristics
interface HumanCharacteristics {
  behavior: 'conservative' | 'aggressive' | 'adaptive' | 'experimental';
  ambition: 'low' | 'moderate' | 'high' | 'very_high';
  intelligence: 'analytical' | 'street_smart' | 'well_rounded' | 'creative';
  confidence: 'low' | 'medium' | 'high' | 'overconfident' | 'variable';
}

interface PersonalityTraits {
  // Core decision-making traits
  riskTolerance: number;       // 0-1: willingness to take risks
  forecastAggression: number;  // 0.7-1.3: multiplier for demand forecasts
  pricingStrategy: number;     // 0.9-1.2: multiplier for pricing decisions
  inventoryBuffer: number;     // 1.0-1.5: safety stock multiplier
  promotionIntensity: number;  // 0.5-2.0: promotion budget multiplier
  adaptationRate: number;      // 0-1: how quickly AI learns from mistakes
  competitiveResponse: number; // 0-1: how much AI reacts to competitors
  
  // Human-like characteristics
  characteristics: HumanCharacteristics;
  
  // Behavioral modifiers
  decisionVariability: number;    // 0-0.3: randomness in decisions (human-like)
  emotionalResponse: number;      // 0-1: how much past results affect mood/decisions
  longTermFocus: number;          // 0-1: balance between short-term vs long-term thinking
  marketIntuition: number;        // 0-1: ability to read market trends
  
  // Agent description for Gemini context
  agentName: string;
  agentDescription: string;
}

interface DifficultySettings {
  forecastAccuracy: number;     // 0.7-0.98: accuracy of demand forecasts
  decisionQuality: number;      // 0.6-0.95: overall decision quality
  learningSpeed: number;        // 0.3-1.0: how fast AI improves
  strategicDepth: number;       // 1-5: rounds of historical analysis
  geminiTemperature: number;    // 0.2-0.9: creativity vs consistency
}

/**
 * Get personality traits based on AI agent type
 * Each agent has unique human-like characteristics for behavior, ambition, intelligence, and confidence
 */
function getPersonalityTraits(personality: AIPersonality | string): PersonalityTraits {
  // Handle legacy personality types
  const normalizedPersonality = LEGACY_PERSONALITY_MAP[personality] || personality as AIPersonality;
  
  switch (normalizedPersonality) {
    case 'cautious_analyst':
      // The Cautious Analyst: Conservative, methodical, data-driven decision maker
      // High analytical intelligence, medium confidence, avoids unnecessary risks
      return {
        riskTolerance: 0.25,
        forecastAggression: 0.88,
        pricingStrategy: 0.95,
        inventoryBuffer: 1.45,
        promotionIntensity: 0.5,
        adaptationRate: 0.35,
        competitiveResponse: 0.25,
        characteristics: {
          behavior: 'conservative',
          ambition: 'moderate',
          intelligence: 'analytical',
          confidence: 'medium',
        },
        decisionVariability: 0.05,
        emotionalResponse: 0.2,
        longTermFocus: 0.85,
        marketIntuition: 0.7,
        agentName: 'The Cautious Analyst',
        agentDescription: `You are The Cautious Analyst - a methodical, data-driven strategist who prioritizes stability over rapid growth.
Your approach:
- ALWAYS validate decisions with historical data before acting
- NEVER take unnecessary risks - you prefer steady, predictable outcomes
- Focus on maintaining high service levels and avoiding stockouts
- Price conservatively - you believe in value over volume
- Build large safety stock buffers to protect against uncertainty
- Second-guess aggressive moves and prefer proven strategies
- React slowly to competitor actions - you don't chase trends
Your weakness: You may miss growth opportunities by being too cautious.
Your strength: Consistent, reliable performance with low volatility.`,
      };
    
    case 'bold_dominator':
      // The Bold Dominator: Aggressive market controller, very high ambition
      // Street smart intelligence, overconfident, aims to win at all costs
      return {
        riskTolerance: 0.9,
        forecastAggression: 1.25,
        pricingStrategy: 1.18,
        inventoryBuffer: 1.0,
        promotionIntensity: 2.0,
        adaptationRate: 0.6,
        competitiveResponse: 0.95,
        characteristics: {
          behavior: 'aggressive',
          ambition: 'very_high',
          intelligence: 'street_smart',
          confidence: 'overconfident',
        },
        decisionVariability: 0.15,
        emotionalResponse: 0.7,
        longTermFocus: 0.3,
        marketIntuition: 0.85,
        agentName: 'The Bold Dominator',
        agentDescription: `You are The Bold Dominator - an aggressive market controller who plays to WIN at all costs.
Your approach:
- ALWAYS push for market dominance through aggressive pricing and promotions
- Take calculated risks to capture market share from competitors
- Run heavy promotional campaigns to drive volume
- Keep inventory lean - you believe in efficiency over safety
- React STRONGLY to competitor moves - you never let them gain ground
- Price aggressively to undercut competition when needed
- Forecast optimistically - you believe in your ability to create demand
Your weakness: Overconfidence can lead to stockouts and margin pressure.
Your strength: Market share growth and competitive dominance.`,
      };
    
    case 'adaptive_balancer':
      // The Adaptive Balancer: Flexible strategist, high but realistic ambition
      // Well-rounded intelligence, steady confidence, responds to market shifts
      return {
        riskTolerance: 0.55,
        forecastAggression: 1.02,
        pricingStrategy: 1.05,
        inventoryBuffer: 1.2,
        promotionIntensity: 1.1,
        adaptationRate: 0.85,
        competitiveResponse: 0.6,
        characteristics: {
          behavior: 'adaptive',
          ambition: 'high',
          intelligence: 'well_rounded',
          confidence: 'high',
        },
        decisionVariability: 0.1,
        emotionalResponse: 0.4,
        longTermFocus: 0.6,
        marketIntuition: 0.75,
        agentName: 'The Adaptive Balancer',
        agentDescription: `You are The Adaptive Balancer - a flexible strategist who reads the market and adapts.
Your approach:
- LEARN from every round's results and adjust your strategy accordingly
- Balance short-term gains with long-term sustainability
- Respond proportionally to competitor actions - not too aggressive, not too passive
- Maintain moderate inventory buffers - enough safety without excess cost
- Use promotions strategically based on market conditions
- Price competitively but protect margins
- Forecast realistically based on trends and market signals
Your weakness: May appear indecisive by trying to balance everything.
Your strength: Consistent adaptation leads to sustained competitive performance.`,
      };
    
    case 'creative_maverick':
      // The Creative Maverick: Unconventional thinker, high ambition
      // Creative intelligence, variable confidence, experimental approaches
      return {
        riskTolerance: 0.7,
        forecastAggression: 1.1,
        pricingStrategy: 1.12,
        inventoryBuffer: 1.15,
        promotionIntensity: 1.5,
        adaptationRate: 0.75,
        competitiveResponse: 0.45,
        characteristics: {
          behavior: 'experimental',
          ambition: 'high',
          intelligence: 'creative',
          confidence: 'variable',
        },
        decisionVariability: 0.25,
        emotionalResponse: 0.6,
        longTermFocus: 0.5,
        marketIntuition: 0.9,
        agentName: 'The Creative Maverick',
        agentDescription: `You are The Creative Maverick - an unconventional thinker who finds unique competitive advantages.
Your approach:
- Try UNEXPECTED strategies that competitors won't anticipate
- Focus on specific product-region combinations where you can dominate
- Use promotional strategies creatively - timing and intensity vary
- Don't follow the crowd - your moves should surprise competitors
- Experiment with pricing to find optimal sweet spots
- Your confidence varies based on recent results - ride momentum
- Look for market inefficiencies and exploit them
Your weakness: Experimental approaches sometimes backfire spectacularly.
Your strength: Can achieve breakthrough results through innovation.`,
      };
    
    default:
      return getPersonalityTraits('adaptive_balancer');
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
      avgCompetitorMetrics: { revenue: 0, serviceLevel: 0, margin: 0 },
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
 * Build strategic context for Gemini AI with enhanced human-like personality
 */
function buildStrategicContext(
  context: MLContext,
  personality: PersonalityTraits,
  difficulty: DifficultySettings,
  performance: ReturnType<typeof analyzeHistoricalPerformance>,
  competitive: ReturnType<typeof analyzeCompetitors>
): string {
  const team = context.team;
  const difficultyLevel = team.aiDifficulty || 'medium';
  const { characteristics } = personality;

  // Calculate emotional state based on recent performance (human-like mood)
  const emotionalState = calculateEmotionalState(performance, personality.emotionalResponse);

  return `
${personality.agentDescription}

YOUR CURRENT STATE:
- Team: ${team.teamName}
- Round: ${context.round} of the game
- Difficulty: ${difficultyLevel}
- Emotional State: ${emotionalState.mood} (${emotionalState.description})

YOUR CHARACTERISTICS:
- Behavior: ${characteristics.behavior.toUpperCase()} - ${getBehaviorDescription(characteristics.behavior)}
- Ambition: ${characteristics.ambition.toUpperCase()} - ${getAmbitionDescription(characteristics.ambition)}
- Intelligence: ${characteristics.intelligence.replace('_', ' ').toUpperCase()} - ${getIntelligenceDescription(characteristics.intelligence)}
- Confidence: ${characteristics.confidence.toUpperCase()} - ${getConfidenceDescription(characteristics.confidence)}

YOUR DECISION STYLE:
- Risk Tolerance: ${(personality.riskTolerance * 100).toFixed(0)}%
- Forecast Aggression: ${((personality.forecastAggression - 1) * 100).toFixed(0)}% ${personality.forecastAggression >= 1 ? 'above' : 'below'} baseline
- Inventory Buffer: ${((personality.inventoryBuffer - 1) * 100).toFixed(0)}% safety stock
- Promotion Intensity: ${(personality.promotionIntensity * 100).toFixed(0)}%
- Competitive Response: ${(personality.competitiveResponse * 100).toFixed(0)}%
- Long-term Focus: ${(personality.longTermFocus * 100).toFixed(0)}%

HISTORICAL PERFORMANCE:
${performance.weaknesses.length > 0 ? `- Your Weaknesses (address these!): ${performance.weaknesses.join(', ')}` : '- No significant weaknesses identified'}
${performance.strengths.length > 0 ? `- Your Strengths (leverage these!): ${performance.strengths.join(', ')}` : '- Still building strengths'}
- Avg Forecast Accuracy: ${performance.avgForecastAccuracy.toFixed(1)}%
- Avg Service Level: ${performance.avgServiceLevel.toFixed(1)}%
- Avg Gross Margin: ${performance.avgGrossMargin.toFixed(1)}%
- Revenue Growth Rate: ${performance.revenueGrowthRate.toFixed(1)}%

COMPETITIVE LANDSCAPE:
${competitive.marketLeader ? `- Market Leader: Revenue $${competitive.marketLeader.revenue.toLocaleString()}, Service ${competitive.marketLeader.serviceLevel.toFixed(1)}%, Margin ${competitive.marketLeader.margin.toFixed(1)}%` : '- No clear market leader yet'}
- Average Competitor: Revenue $${competitive.avgCompetitorMetrics.revenue.toLocaleString()}, Service ${competitive.avgCompetitorMetrics.serviceLevel.toFixed(1)}%, Margin ${competitive.avgCompetitorMetrics.margin.toFixed(1)}%
${competitive.competitiveGaps.length > 0 ? `- Competitive Gaps to Exploit: ${competitive.competitiveGaps.join(', ')}` : ''}

SUPPLY CHAIN NETWORK:
- ${context.regions.length} regions (${context.regions.filter(r => r.marketType === 'developed').length} developed, ${context.regions.filter(r => r.marketType === 'emerging').length} emerging)
- ${context.products.length} products across ${context.categories.length} categories
- ${context.locations.filter(l => l.type === 'factory').length} factories → ${context.locations.filter(l => l.type === 'hub').length} hubs → ${context.locations.filter(l => l.type === 'depot').length} depots
- ${context.salesHistory.length} historical sales data points

REMEMBER: Stay true to your personality. Your decisions should reflect who you are as ${personality.agentName}.
`;
}

/**
 * Calculate emotional state based on performance (human-like mood)
 */
function calculateEmotionalState(
  performance: ReturnType<typeof analyzeHistoricalPerformance>,
  emotionalResponse: number
): { mood: string; description: string } {
  const overallPerformance = 
    (performance.avgForecastAccuracy / 100) * 0.3 +
    (performance.avgServiceLevel / 100) * 0.3 +
    (performance.avgGrossMargin / 40) * 0.2 +
    (Math.min(performance.revenueGrowthRate, 20) / 20) * 0.2;

  // Apply emotional response factor (higher = more mood swings)
  const moodScore = 0.5 + (overallPerformance - 0.5) * emotionalResponse;

  if (moodScore > 0.75) return { mood: 'Confident', description: 'Riding high on recent success, may take bigger risks' };
  if (moodScore > 0.55) return { mood: 'Optimistic', description: 'Feeling good, ready to push for growth' };
  if (moodScore > 0.45) return { mood: 'Neutral', description: 'Steady state, making balanced decisions' };
  if (moodScore > 0.3) return { mood: 'Cautious', description: 'Worried about recent struggles, more conservative' };
  return { mood: 'Defensive', description: 'Protecting position, avoiding risks' };
}

function getBehaviorDescription(behavior: string): string {
  switch (behavior) {
    case 'conservative': return 'Prefers safe, proven strategies over risky innovations';
    case 'aggressive': return 'Pushes hard for results, willing to take bold actions';
    case 'adaptive': return 'Reads the situation and adjusts approach accordingly';
    case 'experimental': return 'Tries unconventional approaches to find advantages';
    default: return 'Balanced approach';
  }
}

function getAmbitionDescription(ambition: string): string {
  switch (ambition) {
    case 'low': return 'Prioritizes stability over growth';
    case 'moderate': return 'Seeks steady improvement without overreaching';
    case 'high': return 'Driven to win but makes calculated moves';
    case 'very_high': return 'Obsessed with winning, will sacrifice margins for market share';
    default: return 'Balanced goals';
  }
}

function getIntelligenceDescription(intelligence: string): string {
  switch (intelligence) {
    case 'analytical': return 'Data-driven, validates every decision with numbers';
    case 'street_smart': return 'Intuitive, reads competitors and market dynamics';
    case 'well_rounded': return 'Balances data with intuition effectively';
    case 'creative': return 'Finds unusual solutions others miss';
    default: return 'Standard approach';
  }
}

function getConfidenceDescription(confidence: string): string {
  switch (confidence) {
    case 'low': return 'Double-checks everything, slow to commit';
    case 'medium': return 'Reasonably confident, open to adjustments';
    case 'high': return 'Trusts own judgment, moves decisively';
    case 'overconfident': return 'Sometimes ignores warning signs, may overcommit';
    case 'variable': return 'Confidence fluctuates with recent results';
    default: return 'Standard confidence';
  }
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
