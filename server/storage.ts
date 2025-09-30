import { 
  type User, type InsertUser,
  type Game, type InsertGame,
  type Team, type InsertTeam,
  type Participant, type InsertParticipant,
  type Forecast, type InsertForecast,
  type Pricing, type InsertPricing,
  type Distribution, type InsertDistribution,
  type RoundResult, type InsertRoundResult
} from "@shared/schema";
import { randomUUID } from "crypto";
import session from "express-session";
import createMemoryStore from "memorystore";

const MemoryStore = createMemoryStore(session);

export interface IStorage {
  // Session store
  sessionStore: session.Store;

  // Users
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getAllUsers(): Promise<User[]>;
  createUser(user: InsertUser): Promise<User>;

  // Games
  createGame(game: InsertGame): Promise<Game>;
  getGame(id: string): Promise<Game | undefined>;
  getAllGames(): Promise<Game[]>;
  updateGame(id: string, updates: Partial<Game>): Promise<Game | undefined>;

  // Teams
  createTeam(team: InsertTeam): Promise<Team>;
  getTeam(id: string): Promise<Team | undefined>;
  getTeamsByGame(gameId: string): Promise<Team[]>;
  getAllTeams(): Promise<Team[]>;
  updateTeam(id: string, updates: Partial<Team>): Promise<Team | undefined>;

  // Participants
  createParticipant(participant: InsertParticipant): Promise<Participant>;
  getParticipantsByGame(gameId: string): Promise<Participant[]>;
  getParticipantsByTeam(teamId: string): Promise<Participant[]>;
  updateParticipant(id: string, updates: Partial<Participant>): Promise<Participant | undefined>;

  // Forecasts (upsert by team + round + region + depot + product)
  upsertForecast(forecast: InsertForecast): Promise<Forecast>;
  getForecastsByTeamAndRound(teamId: string, round: number): Promise<Forecast[]>;
  getForecastsByGameAndRound(gameId: string, round: number): Promise<Forecast[]>;

  // Pricing (upsert by team + round + region + product)
  upsertPricing(pricing: InsertPricing): Promise<Pricing>;
  getPricingByTeamAndRound(teamId: string, round: number): Promise<Pricing[]>;
  getPricingByGameAndRound(gameId: string, round: number): Promise<Pricing[]>;

  // Distribution (upsert by team + round + fromLocation + toLocation)
  upsertDistribution(distribution: InsertDistribution): Promise<Distribution>;
  getDistributionByTeamAndRound(teamId: string, round: number): Promise<Distribution[]>;
  getDistributionByGameAndRound(gameId: string, round: number): Promise<Distribution[]>;

  // Round Results
  createRoundResult(result: InsertRoundResult): Promise<RoundResult>;
  getRoundResultsByTeamAndRound(teamId: string, round: number): Promise<RoundResult | undefined>;
  getRoundResultsByGameAndRound(gameId: string, round: number): Promise<RoundResult[]>;
}

export class MemStorage implements IStorage {
  public sessionStore: session.Store;
  private users: Map<string, User>;
  private games: Map<string, Game>;
  private teams: Map<string, Team>;
  private participants: Map<string, Participant>;
  private forecasts: Map<string, Forecast>;
  private pricing: Map<string, Pricing>;
  private distribution: Map<string, Distribution>;
  private roundResults: Map<string, RoundResult>;

  constructor() {
    this.sessionStore = new MemoryStore({
      checkPeriod: 86400000, // 24 hours
    });
    this.users = new Map();
    this.games = new Map();
    this.teams = new Map();
    this.participants = new Map();
    this.forecasts = new Map();
    this.pricing = new Map();
    this.distribution = new Map();
    this.roundResults = new Map();
  }

  // Users
  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username,
    );
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.email === email,
    );
  }

  async getAllUsers(): Promise<User[]> {
    return Array.from(this.users.values());
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = { 
      id,
      username: insertUser.username,
      email: insertUser.email,
      password: insertUser.password,
      role: insertUser.role ?? 'player',
      createdAt: new Date(),
    };
    this.users.set(id, user);
    return user;
  }

  // Games
  async createGame(insertGame: InsertGame): Promise<Game> {
    const id = randomUUID();
    const game: Game = {
      id,
      name: insertGame.name,
      adminEmail: insertGame.adminEmail,
      totalTeams: insertGame.totalTeams ?? 8,
      humanTeams: insertGame.humanTeams ?? 1,
      currentRound: insertGame.currentRound ?? 1,
      totalRounds: insertGame.totalRounds ?? 12,
      roundDurationMinutes: insertGame.roundDurationMinutes ?? 1440,
      status: insertGame.status ?? 'waiting',
      createdAt: new Date(),
    };
    this.games.set(id, game);
    return game;
  }

  async getGame(id: string): Promise<Game | undefined> {
    return this.games.get(id);
  }

  async getAllGames(): Promise<Game[]> {
    return Array.from(this.games.values());
  }

  async updateGame(id: string, updates: Partial<Game>): Promise<Game | undefined> {
    const game = this.games.get(id);
    if (!game) return undefined;
    const updated = { ...game, ...updates };
    this.games.set(id, updated);
    return updated;
  }

  // Teams
  async createTeam(insertTeam: InsertTeam): Promise<Team> {
    // Validate game exists
    const game = await this.getGame(insertTeam.gameId);
    if (!game) {
      throw new Error('Game does not exist');
    }

    const id = randomUUID();
    const team: Team = {
      id,
      gameId: insertTeam.gameId,
      teamName: insertTeam.teamName,
      email: insertTeam.email ?? null,
      isAI: insertTeam.isAI ?? false,
      score: insertTeam.score ?? 0,
      revenue: insertTeam.revenue ?? 0,
      serviceLevel: insertTeam.serviceLevel ?? 94,
      inventoryCost: insertTeam.inventoryCost ?? 0,
      grossMargin: insertTeam.grossMargin ?? 30,
    };
    this.teams.set(id, team);
    return team;
  }

  async getTeam(id: string): Promise<Team | undefined> {
    return this.teams.get(id);
  }

  async getTeamsByGame(gameId: string): Promise<Team[]> {
    return Array.from(this.teams.values()).filter(team => team.gameId === gameId);
  }

  async getAllTeams(): Promise<Team[]> {
    return Array.from(this.teams.values());
  }

  async updateTeam(id: string, updates: Partial<Team>): Promise<Team | undefined> {
    const team = this.teams.get(id);
    if (!team) return undefined;

    // Prevent changing gameId to maintain referential integrity
    if (updates.gameId && updates.gameId !== team.gameId) {
      throw new Error('Cannot change team gameId - this would break referential integrity with existing decisions');
    }

    const updated = { ...team, ...updates };
    this.teams.set(id, updated);
    return updated;
  }

  // Participants
  async createParticipant(insertParticipant: InsertParticipant): Promise<Participant> {
    // Validate game exists
    const game = await this.getGame(insertParticipant.gameId);
    if (!game) {
      throw new Error('Game does not exist');
    }

    // Validate team exists and belongs to game
    const team = await this.getTeam(insertParticipant.teamId);
    if (!team) {
      throw new Error('Team does not exist');
    }
    if (team.gameId !== insertParticipant.gameId) {
      throw new Error('Team does not belong to the specified game');
    }

    const id = randomUUID();
    const participant: Participant = {
      id,
      gameId: insertParticipant.gameId,
      teamId: insertParticipant.teamId,
      userId: insertParticipant.userId ?? null,
      playerName: insertParticipant.playerName,
      ready: insertParticipant.ready ?? false,
      joinedAt: new Date(),
    };
    this.participants.set(id, participant);
    return participant;
  }

  async getParticipantsByGame(gameId: string): Promise<Participant[]> {
    return Array.from(this.participants.values()).filter(p => p.gameId === gameId);
  }

  async getParticipantsByTeam(teamId: string): Promise<Participant[]> {
    return Array.from(this.participants.values()).filter(p => p.teamId === teamId);
  }

  async updateParticipant(id: string, updates: Partial<Participant>): Promise<Participant | undefined> {
    const participant = this.participants.get(id);
    if (!participant) return undefined;

    // If gameId or teamId is being changed, validate consistency
    const newGameId = updates.gameId ?? participant.gameId;
    const newTeamId = updates.teamId ?? participant.teamId;

    if (updates.gameId || updates.teamId) {
      const game = await this.getGame(newGameId);
      if (!game) {
        throw new Error('Game does not exist');
      }

      const team = await this.getTeam(newTeamId);
      if (!team) {
        throw new Error('Team does not exist');
      }

      if (team.gameId !== newGameId) {
        throw new Error('Team does not belong to the specified game');
      }
    }

    const updated = { ...participant, ...updates };
    this.participants.set(id, updated);
    return updated;
  }

  // Forecasts (upsert by composite key)
  async upsertForecast(insertForecast: InsertForecast): Promise<Forecast> {
    // Validate team exists and belongs to game
    const team = await this.getTeam(insertForecast.teamId);
    if (!team) {
      throw new Error('Team does not exist');
    }
    if (team.gameId !== insertForecast.gameId) {
      throw new Error('Team does not belong to the specified game');
    }

    // Find existing forecast with same composite key
    const existing = Array.from(this.forecasts.values()).find(
      f => f.teamId === insertForecast.teamId && 
           f.round === insertForecast.round &&
           f.region === insertForecast.region &&
           f.depot === insertForecast.depot &&
           f.product === insertForecast.product
    );

    if (existing) {
      // Update existing - preserve existing values if not provided
      const updated: Forecast = {
        ...existing,
        tdp1: insertForecast.tdp1 !== undefined ? insertForecast.tdp1 : existing.tdp1,
        tdp2: insertForecast.tdp2 !== undefined ? insertForecast.tdp2 : existing.tdp2,
        tdp3: insertForecast.tdp3 !== undefined ? insertForecast.tdp3 : existing.tdp3,
      };
      this.forecasts.set(existing.id, updated);
      return updated;
    }

    // Create new
    const id = randomUUID();
    const forecast: Forecast = {
      id,
      teamId: insertForecast.teamId,
      gameId: insertForecast.gameId,
      round: insertForecast.round,
      region: insertForecast.region,
      depot: insertForecast.depot,
      product: insertForecast.product,
      tdp1: insertForecast.tdp1 ?? 0,
      tdp2: insertForecast.tdp2 ?? 0,
      tdp3: insertForecast.tdp3 ?? 0,
      createdAt: new Date(),
    };
    this.forecasts.set(id, forecast);
    return forecast;
  }

  async getForecastsByTeamAndRound(teamId: string, round: number): Promise<Forecast[]> {
    return Array.from(this.forecasts.values()).filter(
      f => f.teamId === teamId && f.round === round
    );
  }

  async getForecastsByGameAndRound(gameId: string, round: number): Promise<Forecast[]> {
    return Array.from(this.forecasts.values()).filter(
      f => f.gameId === gameId && f.round === round
    );
  }

  // Pricing (upsert by composite key)
  async upsertPricing(insertPricing: InsertPricing): Promise<Pricing> {
    // Validate team exists and belongs to game
    const team = await this.getTeam(insertPricing.teamId);
    if (!team) {
      throw new Error('Team does not exist');
    }
    if (team.gameId !== insertPricing.gameId) {
      throw new Error('Team does not belong to the specified game');
    }

    // Find existing pricing with same composite key
    const existing = Array.from(this.pricing.values()).find(
      p => p.teamId === insertPricing.teamId && 
           p.round === insertPricing.round &&
           p.region === insertPricing.region &&
           p.product === insertPricing.product
    );

    if (existing) {
      // Update existing - preserve existing values if not provided
      const updated: Pricing = {
        ...existing,
        price: insertPricing.price,
        promotionBudget: insertPricing.promotionBudget !== undefined ? insertPricing.promotionBudget : existing.promotionBudget,
      };
      this.pricing.set(existing.id, updated);
      return updated;
    }

    // Create new
    const id = randomUUID();
    const pricing: Pricing = {
      id,
      teamId: insertPricing.teamId,
      gameId: insertPricing.gameId,
      round: insertPricing.round,
      region: insertPricing.region,
      product: insertPricing.product,
      price: insertPricing.price,
      promotionBudget: insertPricing.promotionBudget ?? 0,
      createdAt: new Date(),
    };
    this.pricing.set(id, pricing);
    return pricing;
  }

  async getPricingByTeamAndRound(teamId: string, round: number): Promise<Pricing[]> {
    return Array.from(this.pricing.values()).filter(
      p => p.teamId === teamId && p.round === round
    );
  }

  async getPricingByGameAndRound(gameId: string, round: number): Promise<Pricing[]> {
    return Array.from(this.pricing.values()).filter(
      p => p.gameId === gameId && p.round === round
    );
  }

  // Distribution (upsert by composite key)
  async upsertDistribution(insertDistribution: InsertDistribution): Promise<Distribution> {
    // Validate team exists and belongs to game
    const team = await this.getTeam(insertDistribution.teamId);
    if (!team) {
      throw new Error('Team does not exist');
    }
    if (team.gameId !== insertDistribution.gameId) {
      throw new Error('Team does not belong to the specified game');
    }

    // Find existing distribution with same composite key
    const existing = Array.from(this.distribution.values()).find(
      d => d.teamId === insertDistribution.teamId && 
           d.round === insertDistribution.round &&
           d.fromLocation === insertDistribution.fromLocation &&
           d.toLocation === insertDistribution.toLocation
    );

    if (existing) {
      // Update existing - preserve existing values if not provided
      const updated: Distribution = {
        ...existing,
        truck30Count: insertDistribution.truck30Count !== undefined ? insertDistribution.truck30Count : existing.truck30Count,
        truck60Count: insertDistribution.truck60Count !== undefined ? insertDistribution.truck60Count : existing.truck60Count,
      };
      this.distribution.set(existing.id, updated);
      return updated;
    }

    // Create new
    const id = randomUUID();
    const distribution: Distribution = {
      id,
      teamId: insertDistribution.teamId,
      gameId: insertDistribution.gameId,
      round: insertDistribution.round,
      fromLocation: insertDistribution.fromLocation,
      toLocation: insertDistribution.toLocation,
      truck30Count: insertDistribution.truck30Count ?? 0,
      truck60Count: insertDistribution.truck60Count ?? 0,
      createdAt: new Date(),
    };
    this.distribution.set(id, distribution);
    return distribution;
  }

  async getDistributionByTeamAndRound(teamId: string, round: number): Promise<Distribution[]> {
    return Array.from(this.distribution.values()).filter(
      d => d.teamId === teamId && d.round === round
    );
  }

  async getDistributionByGameAndRound(gameId: string, round: number): Promise<Distribution[]> {
    return Array.from(this.distribution.values()).filter(
      d => d.gameId === gameId && d.round === round
    );
  }

  // Round Results (upsert by team + round to prevent duplicates)
  async createRoundResult(insertResult: InsertRoundResult): Promise<RoundResult> {
    // Validate team exists and belongs to game
    const team = await this.getTeam(insertResult.teamId);
    if (!team) {
      throw new Error('Team does not exist');
    }
    if (team.gameId !== insertResult.gameId) {
      throw new Error('Team does not belong to the specified game');
    }

    // Check for existing result for this team+round to prevent duplicates
    const existing = await this.getRoundResultsByTeamAndRound(insertResult.teamId, insertResult.round);
    if (existing) {
      throw new Error('Round result already exists for this team and round');
    }

    const id = randomUUID();
    const result: RoundResult = {
      ...insertResult,
      id,
      createdAt: new Date(),
    };
    this.roundResults.set(id, result);
    return result;
  }

  async getRoundResultsByTeamAndRound(teamId: string, round: number): Promise<RoundResult | undefined> {
    return Array.from(this.roundResults.values()).find(
      r => r.teamId === teamId && r.round === round
    );
  }

  async getRoundResultsByGameAndRound(gameId: string, round: number): Promise<RoundResult[]> {
    return Array.from(this.roundResults.values()).filter(
      r => r.gameId === gameId && r.round === round
    );
  }
}

export const storage = new MemStorage();
