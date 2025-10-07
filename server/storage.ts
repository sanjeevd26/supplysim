import { 
  type User, type InsertUser,
  type Game, type InsertGame,
  type GameTemplate, type InsertGameTemplate,
  type Team, type InsertTeam,
  type Participant, type InsertParticipant,
  type Forecast, type InsertForecast,
  type Pricing, type InsertPricing,
  type Distribution, type InsertDistribution,
  type RoundResult, type InsertRoundResult,
  type Region, type InsertRegion,
  type Category, type InsertCategory,
  type Product, type InsertProduct,
  type Location, type InsertLocation,
  type ProductionLine, type InsertProductionLine,
  type Route, type InsertRoute,
  type SalesHistory, type InsertSalesHistory,
  type ProductionDecision, type InsertProductionDecision,
  type FactoryInventory, type InsertFactoryInventory,
  type LocationInventory, type InsertLocationInventory,
  type ProductionResult, type InsertProductionResult,
  type DistributionResultDB, type InsertDistributionResult,
  type SalesResultDB, type InsertSalesResult,
  type TruckBooking, type InsertTruckBooking,
  type RoundSubmission, type InsertRoundSubmission,
  type LocationDiagramState, type InsertLocationDiagramState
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
  updateUser(id: string, updates: Partial<User>): Promise<User | undefined>;
  deleteUser(id: string): Promise<boolean>;
  getUsersWithParticipation(): Promise<Array<Omit<User, 'password'> & { gameName?: string; teamName?: string }>>;

  // Games
  createGame(game: InsertGame): Promise<Game>;
  getGame(id: string): Promise<Game | undefined>;
  getAllGames(): Promise<Game[]>;
  updateGame(id: string, updates: Partial<Game>): Promise<Game | undefined>;
  deleteGame(id: string): Promise<boolean>;
  deleteAllGameResults(gameId: string): Promise<void>;

  // Game Templates
  createGameTemplate(template: InsertGameTemplate): Promise<GameTemplate>;
  getGameTemplate(id: string): Promise<GameTemplate | undefined>;
  getGameTemplatesByUser(userId: string): Promise<GameTemplate[]>;
  getAllGameTemplates(): Promise<GameTemplate[]>;
  deleteGameTemplate(id: string): Promise<boolean>;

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
  getAllParticipants(): Promise<Participant[]>;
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
  deleteDistribution(id: string): Promise<boolean>;

  // Round Results
  createRoundResult(result: InsertRoundResult): Promise<RoundResult>;
  getRoundResultsByTeamAndRound(teamId: string, round: number): Promise<RoundResult | undefined>;
  getRoundResultsByGameAndRound(gameId: string, round: number): Promise<RoundResult[]>;
  getRoundResultsByTeam(teamId: string): Promise<RoundResult[]>;
  getRoundResultsByGame(gameId: string): Promise<RoundResult[]>;

  // Supply Chain Configuration
  createRegion(region: InsertRegion): Promise<Region>;
  getRegionsByGame(gameId: string): Promise<Region[]>;
  updateRegion(id: string, updates: Partial<Region>): Promise<Region | undefined>;

  createCategory(category: InsertCategory): Promise<Category>;
  getCategoriesByGame(gameId: string): Promise<Category[]>;
  updateCategory(id: string, updates: Partial<Category>): Promise<Category | undefined>;

  createProduct(product: InsertProduct): Promise<Product>;
  getProductsByGame(gameId: string): Promise<Product[]>;
  getProduct(id: string): Promise<Product | undefined>;
  updateProduct(id: string, updates: Partial<Product>): Promise<Product | undefined>;

  createLocation(location: InsertLocation): Promise<Location>;
  getLocationsByGame(gameId: string): Promise<Location[]>;
  updateLocation(id: string, updates: Partial<Location>): Promise<Location | undefined>;

  createProductionLine(line: InsertProductionLine): Promise<ProductionLine>;
  getProductionLinesByGame(gameId: string): Promise<ProductionLine[]>;
  getProductionLine(id: string): Promise<ProductionLine | undefined>;
  updateProductionLine(id: string, updates: Partial<ProductionLine>): Promise<ProductionLine | undefined>;

  createRoute(route: InsertRoute): Promise<Route>;
  getRoutesByGame(gameId: string): Promise<Route[]>;
  updateRoute(id: string, updates: Partial<Route>): Promise<Route | undefined>;

  createSalesHistory(history: InsertSalesHistory): Promise<SalesHistory>;
  getSalesHistoryByGame(gameId: string): Promise<SalesHistory[]>;

  // Production Decisions (upsert by team + round + tdp + line + product)
  upsertProductionDecision(decision: InsertProductionDecision): Promise<ProductionDecision>;
  getProductionDecisionsByTeamAndRound(teamId: string, round: number): Promise<ProductionDecision[]>;
  getProductionDecisionsByGameAndRound(gameId: string, round: number): Promise<ProductionDecision[]>;
  deleteProductionDecision(id: string): Promise<boolean>;

  // Factory Inventory
  createFactoryInventory(inventory: InsertFactoryInventory): Promise<FactoryInventory>;
  getFactoryInventoryByTeamAndRound(teamId: string, round: number, tdp: number): Promise<FactoryInventory[]>;
  getFactoryInventoryByGame(gameId: string): Promise<FactoryInventory[]>;

  // Production Results
  createProductionResult(result: InsertProductionResult): Promise<ProductionResult>;
  getProductionResultsByGameRoundTDP(gameId: string, round: number, tdp: number): Promise<ProductionResult[]>;
  getPreviousTDPProduction(gameId: string, round: number, tdp: number): Promise<ProductionResult[]>;

  // Distribution Results
  createDistributionResult(result: InsertDistributionResult): Promise<DistributionResultDB>;
  getDistributionResultsByGameAndRound(gameId: string, round: number): Promise<DistributionResultDB[]>;
  
  // Sales Results
  createSalesResult(result: InsertSalesResult): Promise<SalesResultDB>;
  getSalesResultsByGameAndRound(gameId: string, round: number): Promise<SalesResultDB[]>;

  // Location Inventory (Hubs and Depots)
  createLocationInventory(inventory: InsertLocationInventory): Promise<LocationInventory>;
  getLocationInventoryByTeamAndRound(teamId: string, round: number, tdp: number): Promise<LocationInventory[]>;
  getLocationInventoryByGame(gameId: string): Promise<LocationInventory[]>;
  getLocationInventoryByGameRoundTDP(gameId: string, round: number, tdp: number): Promise<LocationInventory[]>;
  updateLocationInventory(id: string, updates: Partial<LocationInventory>): Promise<LocationInventory | undefined>;

  // Delete operations for supply chain entities
  deleteRegion(id: string): Promise<boolean>;
  deleteCategory(id: string): Promise<boolean>;
  deleteProduct(id: string): Promise<boolean>;
  deleteLocation(id: string): Promise<boolean>;
  deleteProductionLine(id: string): Promise<boolean>;
  deleteRoute(id: string): Promise<boolean>;
  deleteSalesHistory(id: string): Promise<boolean>;

  // Seed supply chain configuration for a game
  seedSupplyChainForGame(gameId: string): Promise<void>;

  // Truck Bookings (upsert by team + round + tdp + fromLocation + toLocation + truckType)
  upsertTruckBooking(booking: InsertTruckBooking): Promise<TruckBooking>;
  getTruckBookingsByTeamAndRound(teamId: string, round: number): Promise<TruckBooking[]>;
  getTruckBookingsByGameAndRound(gameId: string, round: number): Promise<TruckBooking[]>;
  deleteTruckBooking(id: string): Promise<boolean>;

  // Round Submissions
  upsertRoundSubmission(submission: InsertRoundSubmission): Promise<RoundSubmission>;
  getRoundSubmissionByTeamAndRound(teamId: string, round: number): Promise<RoundSubmission | undefined>;
  getRoundSubmissionsByGameAndRound(gameId: string, round: number): Promise<RoundSubmission[]>;

  // Round Publications
  upsertRoundPublication(publication: any): Promise<any>;
  getRoundPublicationStatus(gameId: string, round: number): Promise<boolean>;
  getPublishedRoundsByGame(gameId: string): Promise<number[]>;

  // Location Diagram State (upsert by game + location)
  upsertLocationDiagramState(state: InsertLocationDiagramState): Promise<LocationDiagramState>;
  getLocationDiagramStatesByGame(gameId: string): Promise<LocationDiagramState[]>;
}

export class MemStorage implements IStorage {
  public sessionStore: session.Store;
  private users: Map<string, User>;
  private games: Map<string, Game>;
  private gameTemplates: Map<string, GameTemplate>;
  private teams: Map<string, Team>;
  private participants: Map<string, Participant>;
  private forecasts: Map<string, Forecast>;
  private pricing: Map<string, Pricing>;
  private distribution: Map<string, Distribution>;
  private roundResults: Map<string, RoundResult>;
  private regions: Map<string, Region>;
  private categories: Map<string, Category>;
  private products: Map<string, Product>;
  private locations: Map<string, Location>;
  private productionLines: Map<string, ProductionLine>;
  private routes: Map<string, Route>;
  private salesHistory: Map<string, SalesHistory>;
  private truckBookings: Map<string, TruckBooking>;
  private roundSubmissions: Map<string, RoundSubmission>;
  private roundPublications: Map<string, any>;

  constructor() {
    this.sessionStore = new MemoryStore({
      checkPeriod: 86400000, // 24 hours
    });
    this.users = new Map();
    this.games = new Map();
    this.gameTemplates = new Map();
    this.teams = new Map();
    this.participants = new Map();
    this.forecasts = new Map();
    this.pricing = new Map();
    this.distribution = new Map();
    this.roundResults = new Map();
    this.regions = new Map();
    this.categories = new Map();
    this.products = new Map();
    this.locations = new Map();
    this.productionLines = new Map();
    this.routes = new Map();
    this.salesHistory = new Map();
    this.truckBookings = new Map();
    this.roundSubmissions = new Map();
    this.roundPublications = new Map();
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
      email: insertUser.email ?? null,
      password: insertUser.password,
      role: insertUser.role ?? 'player',
      createdAt: new Date(),
    };
    this.users.set(id, user);
    return user;
  }

  async updateUser(id: string, updates: Partial<User>): Promise<User | undefined> {
    const user = this.users.get(id);
    if (!user) return undefined;
    const updated = { ...user, ...updates };
    this.users.set(id, updated);
    return updated;
  }

  async deleteUser(id: string): Promise<boolean> {
    const deleted = this.users.delete(id);
    if (deleted) {
      // Delete related participants
      const participants = Array.from(this.participants.values()).filter(p => p.userId === id);
      participants.forEach(p => this.participants.delete(p.id));
    }
    return deleted;
  }

  async getUsersWithParticipation(): Promise<Array<Omit<User, 'password'> & { gameName?: string; teamName?: string }>> {
    const allUsers = Array.from(this.users.values());
    return allUsers.map(user => {
      const { password, ...userWithoutPassword } = user;
      const participant = Array.from(this.participants.values()).find(p => p.userId === user.id);
      if (participant) {
        const team = this.teams.get(participant.teamId);
        const game = team ? this.games.get(team.gameId) : undefined;
        return {
          ...userWithoutPassword,
          gameName: game?.name,
          teamName: team?.name,
        };
      }
      return userWithoutPassword;
    });
  }

  // Games
  async createGame(insertGame: InsertGame): Promise<Game> {
    const id = randomUUID();
    const game: Game = {
      id,
      name: insertGame.name,
      adminEmail: insertGame.adminEmail ?? null,
      totalTeams: insertGame.totalTeams ?? 8,
      humanTeams: insertGame.humanTeams ?? 1,
      currentRound: insertGame.currentRound ?? 1,
      totalRounds: insertGame.totalRounds ?? 12,
      roundDurationMinutes: insertGame.roundDurationMinutes ?? 1440,
      status: insertGame.status ?? 'waiting',
      configurationStatus: 'draft',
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

  async deleteGame(id: string): Promise<boolean> {
    const deleted = this.games.delete(id);
    // Also delete related data (cascading delete)
    if (deleted) {
      // Delete teams
      const teams = Array.from(this.teams.values()).filter(t => t.gameId === id);
      teams.forEach(t => this.teams.delete(t.id));
      
      // Delete participants
      const participants = Array.from(this.participants.values()).filter(p => p.gameId === id);
      participants.forEach(p => this.participants.delete(p.id));
      
      // Delete other game-related data
      Array.from(this.forecasts.values()).filter(f => f.gameId === id).forEach(f => this.forecasts.delete(f.id));
      Array.from(this.pricing.values()).filter(p => p.gameId === id).forEach(p => this.pricing.delete(p.id));
      Array.from(this.distribution.values()).filter(d => d.gameId === id).forEach(d => this.distribution.delete(d.id));
      Array.from(this.roundResults.values()).filter(r => r.gameId === id).forEach(r => this.roundResults.delete(r.id));
      Array.from(this.regions.values()).filter(r => r.gameId === id).forEach(r => this.regions.delete(r.id));
      Array.from(this.categories.values()).filter(c => c.gameId === id).forEach(c => this.categories.delete(c.id));
      Array.from(this.products.values()).filter(p => p.gameId === id).forEach(p => this.products.delete(p.id));
      Array.from(this.locations.values()).filter(l => l.gameId === id).forEach(l => this.locations.delete(l.id));
      Array.from(this.productionLines.values()).filter(pl => pl.gameId === id).forEach(pl => this.productionLines.delete(pl.id));
      Array.from(this.routes.values()).filter(r => r.gameId === id).forEach(r => this.routes.delete(r.id));
      Array.from(this.salesHistory.values()).filter(sh => sh.gameId === id).forEach(sh => this.salesHistory.delete(sh.id));
    }
    return deleted;
  }

  async deleteAllGameResults(gameId: string): Promise<void> {
    // Delete all results and reset team scores for in-memory storage
    const gameTeams = await this.getTeamsByGame(gameId);
    for (const team of gameTeams) {
      // Reset team scores
      await this.updateTeam(team.id, {
        score: 0,
        revenue: 0,
        serviceLevel: 0,
        inventoryCost: 0,
        grossMargin: 0,
        forecastAccuracy: 0,
        daysOnHand: 0,
        marketShare: 0,
        capacityUtilization: 0,
        costToServe: 0,
        priceRealization: 0,
        spotReliance: 0,
        cumulativeScore: 0
      });
    }
    // Note: MemStorage doesn't persist results data, so no additional cleanup needed
  }

  // Game Templates
  async createGameTemplate(insertTemplate: InsertGameTemplate): Promise<GameTemplate> {
    const id = randomUUID();
    const template: GameTemplate = {
      id,
      ...insertTemplate,
      createdAt: new Date(),
    };
    this.gameTemplates.set(id, template);
    return template;
  }

  async getGameTemplate(id: string): Promise<GameTemplate | undefined> {
    return this.gameTemplates.get(id);
  }

  async getGameTemplatesByUser(userId: string): Promise<GameTemplate[]> {
    return Array.from(this.gameTemplates.values()).filter(
      t => t.createdBy === userId
    );
  }

  async getAllGameTemplates(): Promise<GameTemplate[]> {
    return Array.from(this.gameTemplates.values());
  }

  async deleteGameTemplate(id: string): Promise<boolean> {
    return this.gameTemplates.delete(id);
  }

  // Teams
  async createTeam(insertTeam: InsertTeam): Promise<Team> {
    // Validate game exists
    const game = await this.getGame(insertTeam.gameId);
    if (!game) {
      throw new Error('Game does not exist');
    }

    const id = randomUUID();
    
    // Assign random AI personality and difficulty for AI teams
    const personalities = ['aggressive', 'conservative', 'balanced', 'adaptive'];
    const difficulties = ['easy', 'medium', 'hard', 'expert'];
    const isAI = insertTeam.isAI ?? false;
    
    const team: Team = {
      id,
      gameId: insertTeam.gameId,
      teamName: insertTeam.teamName,
      email: insertTeam.email ?? null,
      password: insertTeam.password ?? null,
      isAI,
      aiPersonality: isAI ? (insertTeam.aiPersonality || personalities[Math.floor(Math.random() * personalities.length)]) : null,
      aiDifficulty: isAI ? (insertTeam.aiDifficulty || difficulties[Math.floor(Math.random() * difficulties.length)]) : null,
      score: insertTeam.score ?? 0,
      cumulativeScore: insertTeam.cumulativeScore ?? 0,
      revenue: insertTeam.revenue ?? 0,
      serviceLevel: insertTeam.serviceLevel ?? 0,
      forecastAccuracy: insertTeam.forecastAccuracy ?? 0,
      inventoryCost: insertTeam.inventoryCost ?? 0,
      grossMargin: insertTeam.grossMargin ?? 0,
      daysOnHand: insertTeam.daysOnHand ?? 0,
      marketShare: insertTeam.marketShare ?? 0,
      capacityUtilization: insertTeam.capacityUtilization ?? 0,
      costToServe: insertTeam.costToServe ?? 0,
      priceRealization: insertTeam.priceRealization ?? 0,
      spotReliance: insertTeam.spotReliance ?? 0,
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

    // Check if team already has a participant (for non-AI teams only)
    if (!team.isAI) {
      const existingParticipant = Array.from(this.participants.values()).find(
        p => p.teamId === insertParticipant.teamId
      );
      if (existingParticipant) {
        throw new Error('Team already has a participant');
      }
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

  async getAllParticipants(): Promise<Participant[]> {
    return Array.from(this.participants.values());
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
        tdp4: insertForecast.tdp4 !== undefined ? insertForecast.tdp4 : existing.tdp4,
        tdp5: insertForecast.tdp5 !== undefined ? insertForecast.tdp5 : existing.tdp5,
        tdp6: insertForecast.tdp6 !== undefined ? insertForecast.tdp6 : existing.tdp6,
        tdp7: insertForecast.tdp7 !== undefined ? insertForecast.tdp7 : existing.tdp7,
        tdp8: insertForecast.tdp8 !== undefined ? insertForecast.tdp8 : existing.tdp8,
        tdp9: insertForecast.tdp9 !== undefined ? insertForecast.tdp9 : existing.tdp9,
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
      tdp4: insertForecast.tdp4 ?? 0,
      tdp5: insertForecast.tdp5 ?? 0,
      tdp6: insertForecast.tdp6 ?? 0,
      tdp7: insertForecast.tdp7 ?? 0,
      tdp8: insertForecast.tdp8 ?? 0,
      tdp9: insertForecast.tdp9 ?? 0,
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
           d.tdp === insertDistribution.tdp &&
           d.fromLocation === insertDistribution.fromLocation &&
           d.toLocation === insertDistribution.toLocation &&
           d.productId === insertDistribution.productId
    );

    if (existing) {
      // Update existing - preserve existing values if not provided
      const updated: Distribution = {
        ...existing,
        quantityRequested: insertDistribution.quantityRequested,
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
      tdp: insertDistribution.tdp,
      fromLocation: insertDistribution.fromLocation,
      toLocation: insertDistribution.toLocation,
      fromLocationId: insertDistribution.fromLocationId,
      toLocationId: insertDistribution.toLocationId,
      productId: insertDistribution.productId,
      quantityRequested: insertDistribution.quantityRequested,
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

  async getRoundResultsByTeam(teamId: string): Promise<RoundResult[]> {
    return Array.from(this.roundResults.values())
      .filter(r => r.teamId === teamId)
      .sort((a, b) => a.round - b.round);
  }

  async getRoundResultsByGame(gameId: string): Promise<RoundResult[]> {
    return Array.from(this.roundResults.values())
      .filter(r => r.gameId === gameId)
      .sort((a, b) => a.round - b.round);
  }

  // Supply Chain Configuration Methods

  async createRegion(insertRegion: InsertRegion): Promise<Region> {
    const id = randomUUID();
    const region: Region = { id, ...insertRegion };
    this.regions.set(id, region);
    return region;
  }

  async getRegionsByGame(gameId: string): Promise<Region[]> {
    return Array.from(this.regions.values()).filter(r => r.gameId === gameId);
  }

  async updateRegion(id: string, updates: Partial<Region>): Promise<Region | undefined> {
    const region = this.regions.get(id);
    if (!region) return undefined;
    const updated = { ...region, ...updates };
    this.regions.set(id, updated);
    return updated;
  }

  async createCategory(insertCategory: InsertCategory): Promise<Category> {
    const id = randomUUID();
    const category: Category = { id, ...insertCategory, description: insertCategory.description ?? null };
    this.categories.set(id, category);
    return category;
  }

  async getCategoriesByGame(gameId: string): Promise<Category[]> {
    return Array.from(this.categories.values()).filter(c => c.gameId === gameId);
  }

  async updateCategory(id: string, updates: Partial<Category>): Promise<Category | undefined> {
    const category = this.categories.get(id);
    if (!category) return undefined;
    const updated = { ...category, ...updates };
    this.categories.set(id, updated);
    return updated;
  }

  async createProduct(insertProduct: InsertProduct): Promise<Product> {
    const id = randomUUID();
    const product: Product = { id, ...insertProduct };
    this.products.set(id, product);
    return product;
  }

  async getProductsByGame(gameId: string): Promise<Product[]> {
    return Array.from(this.products.values()).filter(p => p.gameId === gameId);
  }

  async getProduct(id: string): Promise<Product | undefined> {
    return this.products.get(id);
  }

  async updateProduct(id: string, updates: Partial<Product>): Promise<Product | undefined> {
    const product = this.products.get(id);
    if (!product) return undefined;
    const updated = { ...product, ...updates };
    this.products.set(id, updated);
    return updated;
  }

  async createLocation(insertLocation: InsertLocation): Promise<Location> {
    const id = randomUUID();
    const location: Location = { id, ...insertLocation };
    this.locations.set(id, location);
    return location;
  }

  async getLocationsByGame(gameId: string): Promise<Location[]> {
    return Array.from(this.locations.values()).filter(l => l.gameId === gameId);
  }

  async updateLocation(id: string, updates: Partial<Location>): Promise<Location | undefined> {
    const location = this.locations.get(id);
    if (!location) return undefined;
    const updated = { ...location, ...updates };
    this.locations.set(id, updated);
    return updated;
  }

  async createProductionLine(insertLine: InsertProductionLine): Promise<ProductionLine> {
    const id = randomUUID();
    const line: ProductionLine = { 
      id, 
      ...insertLine
    };
    this.productionLines.set(id, line);
    return line;
  }

  async getProductionLinesByGame(gameId: string): Promise<ProductionLine[]> {
    return Array.from(this.productionLines.values()).filter(pl => pl.gameId === gameId);
  }

  async getProductionLine(id: string): Promise<ProductionLine | undefined> {
    return this.productionLines.get(id);
  }

  async updateProductionLine(id: string, updates: Partial<ProductionLine>): Promise<ProductionLine | undefined> {
    const line = this.productionLines.get(id);
    if (!line) return undefined;
    const updated = { ...line, ...updates };
    this.productionLines.set(id, updated);
    return updated;
  }

  async createRoute(insertRoute: InsertRoute): Promise<Route> {
    const id = randomUUID();
    const route: Route = { 
      id, 
      ...insertRoute,
      leadTimeTDPs: insertRoute.leadTimeTDPs ?? 1,
      truck30Efficiency: insertRoute.truck30Efficiency ?? 0.95,
      truck60Efficiency: insertRoute.truck60Efficiency ?? 0.90
    };
    this.routes.set(id, route);
    return route;
  }

  async getRoutesByGame(gameId: string): Promise<Route[]> {
    return Array.from(this.routes.values()).filter(r => r.gameId === gameId);
  }

  async updateRoute(id: string, updates: Partial<Route>): Promise<Route | undefined> {
    const route = this.routes.get(id);
    if (!route) return undefined;
    const updated = { ...route, ...updates };
    this.routes.set(id, updated);
    return updated;
  }

  async createSalesHistory(insertHistory: InsertSalesHistory): Promise<SalesHistory> {
    const id = randomUUID();
    const history: SalesHistory = { id, ...insertHistory };
    this.salesHistory.set(id, history);
    return history;
  }

  async getSalesHistoryByGame(gameId: string): Promise<SalesHistory[]> {
    return Array.from(this.salesHistory.values()).filter(sh => sh.gameId === gameId);
  }

  // Delete operations for supply chain entities
  async deleteRegion(id: string): Promise<boolean> {
    return this.regions.delete(id);
  }

  async deleteCategory(id: string): Promise<boolean> {
    return this.categories.delete(id);
  }

  async deleteProduct(id: string): Promise<boolean> {
    return this.products.delete(id);
  }

  async deleteLocation(id: string): Promise<boolean> {
    return this.locations.delete(id);
  }

  async deleteProductionLine(id: string): Promise<boolean> {
    return this.productionLines.delete(id);
  }

  async deleteRoute(id: string): Promise<boolean> {
    return this.routes.delete(id);
  }

  async deleteSalesHistory(id: string): Promise<boolean> {
    return this.salesHistory.delete(id);
  }

  // Seed comprehensive supply chain configuration for a game
  async seedSupplyChainForGame(gameId: string): Promise<void> {
    // Create 2 regions
    const novariaRegion = await this.createRegion({
      gameId,
      name: 'Novaria',
      capital: 'Oasis City',
      area: 650200,
      population: 112890000,
      gdp: 5091,
      perCapitaIncome: 45097,
      unemploymentRate: 5.3,
      marketType: 'developed'
    });

    const lalaLandRegion = await this.createRegion({
      gameId,
      name: 'LalaLand',
      capital: 'Veridia',
      area: 850168,
      population: 262020000,
      gdp: 897,
      perCapitaIncome: 3423,
      unemploymentRate: 8.5,
      marketType: 'emerging'
    });

    // Create 2 categories
    const personalCareCategory = await this.createCategory({
      gameId,
      name: 'Personal Care',
      description: 'Personal care and hygiene products'
    });

    const nutritionCategory = await this.createCategory({
      gameId,
      name: 'Nutrition',
      description: 'Nutritional supplements and food products'
    });

    // Create 6 products
    const avion = await this.createProduct({
      gameId,
      categoryId: personalCareCategory.id,
      name: 'Avion',
      basePrice: 36,
      unitCost: 14.8,
      palletSize: 60
    });

    const harmonia = await this.createProduct({
      gameId,
      categoryId: personalCareCategory.id,
      name: 'Harmonia',
      basePrice: 87,
      unitCost: 54.7,
      palletSize: 80
    });

    const renara = await this.createProduct({
      gameId,
      categoryId: personalCareCategory.id,
      name: 'Renara',
      basePrice: 46,
      unitCost: 22.5,
      palletSize: 60
    });

    const nutron = await this.createProduct({
      gameId,
      categoryId: nutritionCategory.id,
      name: 'Nutron',
      basePrice: 62,
      unitCost: 38.2,
      palletSize: 120
    });

    const superFuel = await this.createProduct({
      gameId,
      categoryId: nutritionCategory.id,
      name: 'SuperFuel',
      basePrice: 103,
      unitCost: 64.6,
      palletSize: 120
    });

    const vitaMax = await this.createProduct({
      gameId,
      categoryId: nutritionCategory.id,
      name: 'VitaMax',
      basePrice: 78,
      unitCost: 47.7,
      palletSize: 80
    });

    // Create locations (3 factories, 2 hubs, 2 depots per region)
    // Novaria factories
    const riverton = await this.createLocation({
      gameId,
      regionId: novariaRegion.id,
      name: 'Riverton',
      type: 'factory',
      storageCostPerPalletPerTDP: 4
    });

    const virelia = await this.createLocation({
      gameId,
      regionId: novariaRegion.id,
      name: 'Virelia',
      type: 'factory',
      storageCostPerPalletPerTDP: 4
    });

    const emberdale = await this.createLocation({
      gameId,
      regionId: novariaRegion.id,
      name: 'Emberdale',
      type: 'factory',
      storageCostPerPalletPerTDP: 4
    });

    // Novaria hubs
    const evercrest = await this.createLocation({
      gameId,
      regionId: novariaRegion.id,
      name: 'Evercrest',
      type: 'hub',
      storageCostPerPalletPerTDP: 1
    });

    // Novaria depots
    const oasisCity = await this.createLocation({
      gameId,
      regionId: novariaRegion.id,
      name: 'Oasis City',
      type: 'depot',
      storageCostPerPalletPerTDP: 2
    });

    const windmere = await this.createLocation({
      gameId,
      regionId: novariaRegion.id,
      name: 'Windmere',
      type: 'depot',
      storageCostPerPalletPerTDP: 2
    });

    const brookhaven = await this.createLocation({
      gameId,
      regionId: novariaRegion.id,
      name: 'Brookhaven',
      type: 'depot',
      storageCostPerPalletPerTDP: 2
    });

    // LalaLand factories
    const navanya = await this.createLocation({
      gameId,
      regionId: lalaLandRegion.id,
      name: 'Navanya',
      type: 'factory',
      storageCostPerPalletPerTDP: 4
    });

    const pimpor = await this.createLocation({
      gameId,
      regionId: lalaLandRegion.id,
      name: 'Pimpor',
      type: 'factory',
      storageCostPerPalletPerTDP: 4
    });

    const vidyapur = await this.createLocation({
      gameId,
      regionId: lalaLandRegion.id,
      name: 'Vidyapur',
      type: 'factory',
      storageCostPerPalletPerTDP: 4
    });

    // LalaLand hubs
    const duniyabad = await this.createLocation({
      gameId,
      regionId: lalaLandRegion.id,
      name: 'Duniyabad',
      type: 'hub',
      storageCostPerPalletPerTDP: 1
    });

    const itahalli = await this.createLocation({
      gameId,
      regionId: lalaLandRegion.id,
      name: 'Itahalli',
      type: 'hub',
      storageCostPerPalletPerTDP: 1
    });

    // LalaLand depots
    const indranagar = await this.createLocation({
      gameId,
      regionId: lalaLandRegion.id,
      name: 'Indranagar',
      type: 'depot',
      storageCostPerPalletPerTDP: 2
    });

    const nizamgarh = await this.createLocation({
      gameId,
      regionId: lalaLandRegion.id,
      name: 'Nizamgarh',
      type: 'depot',
      storageCostPerPalletPerTDP: 2
    });

    const aliyur = await this.createLocation({
      gameId,
      regionId: lalaLandRegion.id,
      name: 'Aliyur',
      type: 'depot',
      storageCostPerPalletPerTDP: 2
    });

    // Create production lines
    // Riverton lines
    await this.createProductionLine({
      gameId,
      factoryId: riverton.id,
      name: 'PL1',
      capacityPerTDP: 500000,
      productIds: [avion.id],
    });

    await this.createProductionLine({
      gameId,
      factoryId: riverton.id,
      name: 'PL2',
      capacityPerTDP: 250000,
      productIds: [avion.id, harmonia.id],
    });

    await this.createProductionLine({
      gameId,
      factoryId: riverton.id,
      name: 'PL3',
      capacityPerTDP: 300000,
      productIds: [harmonia.id],
    });

    // Virelia lines
    await this.createProductionLine({
      gameId,
      factoryId: virelia.id,
      name: 'PL1',
      capacityPerTDP: 400000,
      productIds: [avion.id],
    });

    await this.createProductionLine({
      gameId,
      factoryId: virelia.id,
      name: 'PL2',
      capacityPerTDP: 200000,
      productIds: [avion.id, renara.id],
    });

    await this.createProductionLine({
      gameId,
      factoryId: virelia.id,
      name: 'PL3',
      capacityPerTDP: 200000,
      productIds: [avion.id, renara.id],
    });

    await this.createProductionLine({
      gameId,
      factoryId: virelia.id,
      name: 'PL4',
      capacityPerTDP: 400000,
      productIds: [renara.id],
    });

    // Emberdale lines
    await this.createProductionLine({
      gameId,
      factoryId: emberdale.id,
      name: 'PL1',
      capacityPerTDP: 200000,
      productIds: [nutron.id],
    });

    await this.createProductionLine({
      gameId,
      factoryId: emberdale.id,
      name: 'PL2',
      capacityPerTDP: 200000,
      productIds: [nutron.id, superFuel.id, vitaMax.id],
    });

    await this.createProductionLine({
      gameId,
      factoryId: emberdale.id,
      name: 'PL3',
      capacityPerTDP: 300000,
      productIds: [superFuel.id, vitaMax.id],
    });

    await this.createProductionLine({
      gameId,
      factoryId: emberdale.id,
      name: 'PL4',
      capacityPerTDP: 300000,
      productIds: [superFuel.id, vitaMax.id],
    });

    // Navanya lines
    await this.createProductionLine({
      gameId,
      factoryId: navanya.id,
      name: 'PL1',
      capacityPerTDP: 400000,
      productIds: [avion.id],
    });

    await this.createProductionLine({
      gameId,
      factoryId: navanya.id,
      name: 'PL2',
      capacityPerTDP: 250000,
      productIds: [avion.id, harmonia.id],
    });

    await this.createProductionLine({
      gameId,
      factoryId: navanya.id,
      name: 'PL3',
      capacityPerTDP: 300000,
      productIds: [harmonia.id],
    });

    // Pimpor lines
    await this.createProductionLine({
      gameId,
      factoryId: pimpor.id,
      name: 'PL1',
      capacityPerTDP: 300000,
      productIds: [avion.id],
    });

    await this.createProductionLine({
      gameId,
      factoryId: pimpor.id,
      name: 'PL2',
      capacityPerTDP: 400000,
      productIds: [avion.id, renara.id],
    });

    await this.createProductionLine({
      gameId,
      factoryId: pimpor.id,
      name: 'PL3',
      capacityPerTDP: 400000,
      productIds: [avion.id, renara.id],
    });

    await this.createProductionLine({
      gameId,
      factoryId: pimpor.id,
      name: 'PL4',
      capacityPerTDP: 600000,
      productIds: [renara.id],
    });

    // Vidyapur lines
    await this.createProductionLine({
      gameId,
      factoryId: vidyapur.id,
      name: 'PL1',
      capacityPerTDP: 250000,
      productIds: [nutron.id],
    });

    await this.createProductionLine({
      gameId,
      factoryId: vidyapur.id,
      name: 'PL2',
      capacityPerTDP: 300000,
      productIds: [nutron.id, superFuel.id, vitaMax.id],
    });

    await this.createProductionLine({
      gameId,
      factoryId: vidyapur.id,
      name: 'PL3',
      capacityPerTDP: 350000,
      productIds: [superFuel.id, vitaMax.id],
    });

    await this.createProductionLine({
      gameId,
      factoryId: vidyapur.id,
      name: 'PL4',
      capacityPerTDP: 350000,
      productIds: [superFuel.id, vitaMax.id],
    });

    // Create routes (Factory -> Hub -> Depot)
    // Novaria Personal Care routes
    await this.createRoute({
      gameId,
      fromLocationId: riverton.id,
      toLocationId: evercrest.id,
      categoryId: personalCareCategory.id,
      leadTimeTDPs: 1,
      truck30Cost: 1000,
      truck60Cost: 1900,
      truck30Efficiency: 0.95,
      truck60Efficiency: 0.90
    });

    await this.createRoute({
      gameId,
      fromLocationId: virelia.id,
      toLocationId: evercrest.id,
      categoryId: personalCareCategory.id,
      leadTimeTDPs: 1,
      truck30Cost: 1000,
      truck60Cost: 1900,
      truck30Efficiency: 0.95,
      truck60Efficiency: 0.90
    });

    await this.createRoute({
      gameId,
      fromLocationId: evercrest.id,
      toLocationId: oasisCity.id,
      categoryId: personalCareCategory.id,
      leadTimeTDPs: 1,
      truck30Cost: 1000,
      truck60Cost: 1900,
      truck30Efficiency: 0.95,
      truck60Efficiency: 0.90
    });

    await this.createRoute({
      gameId,
      fromLocationId: evercrest.id,
      toLocationId: windmere.id,
      categoryId: personalCareCategory.id,
      leadTimeTDPs: 1,
      truck30Cost: 1000,
      truck60Cost: 1900,
      truck30Efficiency: 0.95,
      truck60Efficiency: 0.90
    });

    await this.createRoute({
      gameId,
      fromLocationId: evercrest.id,
      toLocationId: brookhaven.id,
      categoryId: personalCareCategory.id,
      leadTimeTDPs: 1,
      truck30Cost: 1000,
      truck60Cost: 1900,
      truck30Efficiency: 0.95,
      truck60Efficiency: 0.90
    });

    // Novaria Nutrition routes
    await this.createRoute({
      gameId,
      fromLocationId: emberdale.id,
      toLocationId: evercrest.id,
      categoryId: nutritionCategory.id,
      leadTimeTDPs: 1,
      truck30Cost: 1000,
      truck60Cost: 1900,
      truck30Efficiency: 0.95,
      truck60Efficiency: 0.90
    });

    // LalaLand Personal Care routes
    await this.createRoute({
      gameId,
      fromLocationId: navanya.id,
      toLocationId: duniyabad.id,
      categoryId: personalCareCategory.id,
      leadTimeTDPs: 1,
      truck30Cost: 800,
      truck60Cost: 1520,
      truck30Efficiency: 0.95,
      truck60Efficiency: 0.90
    });

    await this.createRoute({
      gameId,
      fromLocationId: duniyabad.id,
      toLocationId: indranagar.id,
      categoryId: personalCareCategory.id,
      leadTimeTDPs: 1,
      truck30Cost: 800,
      truck60Cost: 1520,
      truck30Efficiency: 0.95,
      truck60Efficiency: 0.90
    });

    await this.createRoute({
      gameId,
      fromLocationId: duniyabad.id,
      toLocationId: nizamgarh.id,
      categoryId: personalCareCategory.id,
      leadTimeTDPs: 1,
      truck30Cost: 800,
      truck60Cost: 1520,
      truck30Efficiency: 0.95,
      truck60Efficiency: 0.90
    });

    await this.createRoute({
      gameId,
      fromLocationId: pimpor.id,
      toLocationId: itahalli.id,
      categoryId: personalCareCategory.id,
      leadTimeTDPs: 1,
      truck30Cost: 800,
      truck60Cost: 1520,
      truck30Efficiency: 0.95,
      truck60Efficiency: 0.90
    });

    await this.createRoute({
      gameId,
      fromLocationId: itahalli.id,
      toLocationId: indranagar.id,
      categoryId: personalCareCategory.id,
      leadTimeTDPs: 1,
      truck30Cost: 800,
      truck60Cost: 1520,
      truck30Efficiency: 0.95,
      truck60Efficiency: 0.90
    });

    await this.createRoute({
      gameId,
      fromLocationId: itahalli.id,
      toLocationId: aliyur.id,
      categoryId: personalCareCategory.id,
      leadTimeTDPs: 1,
      truck30Cost: 800,
      truck60Cost: 1520,
      truck30Efficiency: 0.95,
      truck60Efficiency: 0.90
    });

    // LalaLand Nutrition routes
    await this.createRoute({
      gameId,
      fromLocationId: vidyapur.id,
      toLocationId: duniyabad.id,
      categoryId: nutritionCategory.id,
      leadTimeTDPs: 1,
      truck30Cost: 800,
      truck60Cost: 1520,
      truck30Efficiency: 0.95,
      truck60Efficiency: 0.90
    });

    await this.createRoute({
      gameId,
      fromLocationId: vidyapur.id,
      toLocationId: itahalli.id,
      categoryId: nutritionCategory.id,
      leadTimeTDPs: 1,
      truck30Cost: 800,
      truck60Cost: 1520,
      truck30Efficiency: 0.95,
      truck60Efficiency: 0.90
    });

    // Generate 3 years of sales history at depot-product level
    const products = [avion, harmonia, renara, nutron, superFuel, vitaMax];
    const depots = [oasisCity, windmere, brookhaven, indranagar, nizamgarh, aliyur];

    for (const product of products) {
      for (const depot of depots) {
        // Determine if depot is in developed or emerging region (Novaria = developed)
        const isNovaria = [oasisCity.id, windmere.id, brookhaven.id].includes(depot.id);
        
        // Base sales units vary by product and region
        let baseSales = 0;
        if (product.name === 'Avion') baseSales = isNovaria ? 15000 : 10000;
        else if (product.name === 'Harmonia') baseSales = isNovaria ? 13000 : 8000;
        else if (product.name === 'Renara') baseSales = isNovaria ? 14000 : 11000;
        else if (product.name === 'Nutron') baseSales = isNovaria ? 17000 : 13000;
        else if (product.name === 'SuperFuel') baseSales = isNovaria ? 11000 : 7000;
        else if (product.name === 'VitaMax') baseSales = isNovaria ? 14000 : 10000;

        // Generate for 3 historical years
        for (let year = 1; year <= 3; year++) {
          for (let month = 1; month <= 12; month++) {
            for (let tdp = 1; tdp <= 3; tdp++) {
              const seasonality = 1 + 0.1 * Math.sin((month / 12) * 2 * Math.PI);
              const growthFactor = isNovaria ? 1.02 : 1.08;
              const yearlyGrowth = Math.pow(growthFactor, year - 1);
              const randomVariation = 0.9 + Math.random() * 0.2;
              
              // Each TDP is approximately 1/3 of monthly sales
              const units = Math.floor((baseSales / 3) * seasonality * yearlyGrowth * randomVariation);
              const revenue = units * product.basePrice;

              await this.createSalesHistory({
                gameId,
                productId: product.id,
                depotId: depot.id,
                year,
                month,
                tdp,
                units,
                revenue
              });
            }
          }
        }
      }
    }

    // Update game configuration status
    await this.updateGame(gameId, { configurationStatus: 'configured' });
  }

  // Truck Bookings
  async upsertTruckBooking(insertBooking: InsertTruckBooking): Promise<TruckBooking> {
    const team = await this.getTeam(insertBooking.teamId);
    if (!team) {
      throw new Error('Team does not exist');
    }
    if (team.gameId !== insertBooking.gameId) {
      throw new Error('Team does not belong to the specified game');
    }

    const existing = Array.from(this.truckBookings.values()).find(
      b => b.teamId === insertBooking.teamId && 
           b.round === insertBooking.round &&
           b.tdp === insertBooking.tdp &&
           b.fromLocationId === insertBooking.fromLocationId &&
           b.toLocationId === insertBooking.toLocationId &&
           b.truckType === insertBooking.truckType
    );

    if (existing) {
      const updated = { ...existing, ...insertBooking };
      this.truckBookings.set(existing.id, updated);
      return updated;
    } else {
      const booking: TruckBooking = {
        id: randomUUID(),
        ...insertBooking,
        createdAt: new Date(),
      };
      this.truckBookings.set(booking.id, booking);
      return booking;
    }
  }

  async getTruckBookingsByTeamAndRound(teamId: string, round: number): Promise<TruckBooking[]> {
    return Array.from(this.truckBookings.values()).filter(
      b => b.teamId === teamId && b.round === round
    );
  }

  async getTruckBookingsByGameAndRound(gameId: string, round: number): Promise<TruckBooking[]> {
    return Array.from(this.truckBookings.values()).filter(
      b => b.gameId === gameId && b.round === round
    );
  }

  // Round Submissions
  async upsertRoundSubmission(insertSubmission: InsertRoundSubmission): Promise<RoundSubmission> {
    const team = await this.getTeam(insertSubmission.teamId);
    if (!team) {
      throw new Error('Team does not exist');
    }
    if (team.gameId !== insertSubmission.gameId) {
      throw new Error('Team does not belong to the specified game');
    }

    const existing = Array.from(this.roundSubmissions.values()).find(
      s => s.teamId === insertSubmission.teamId && s.round === insertSubmission.round
    );

    if (existing) {
      const updated = { 
        ...existing, 
        ...insertSubmission,
        submittedAt: insertSubmission.submitted ? new Date() : existing.submittedAt
      };
      this.roundSubmissions.set(existing.id, updated);
      return updated;
    } else {
      const submission: RoundSubmission = {
        id: randomUUID(),
        teamId: insertSubmission.teamId,
        gameId: insertSubmission.gameId,
        round: insertSubmission.round,
        submitted: insertSubmission.submitted ?? false,
        submittedAt: insertSubmission.submitted ? new Date() : null,
        createdAt: new Date(),
      };
      this.roundSubmissions.set(submission.id, submission);
      return submission;
    }
  }

  async getRoundSubmissionByTeamAndRound(teamId: string, round: number): Promise<RoundSubmission | undefined> {
    return Array.from(this.roundSubmissions.values()).find(
      s => s.teamId === teamId && s.round === round
    );
  }

  async getRoundSubmissionsByGameAndRound(gameId: string, round: number): Promise<RoundSubmission[]> {
    return Array.from(this.roundSubmissions.values()).filter(
      s => s.gameId === gameId && s.round === round
    );
  }

  // Round Publications
  async upsertRoundPublication(publication: any): Promise<any> {
    const key = `${publication.gameId}-${publication.round}`;
    const existing = this.roundPublications.get(key);
    
    const updated = {
      id: existing?.id || randomUUID(),
      gameId: publication.gameId,
      round: publication.round,
      isPublished: publication.isPublished,
      publishedAt: publication.isPublished ? new Date() : existing?.publishedAt || null,
      publishedBy: publication.publishedBy || existing?.publishedBy || null,
      createdAt: existing?.createdAt || new Date(),
    };
    
    this.roundPublications.set(key, updated);
    return updated;
  }

  async getRoundPublicationStatus(gameId: string, round: number): Promise<boolean> {
    const key = `${gameId}-${round}`;
    const publication = this.roundPublications.get(key);
    return publication?.isPublished || false;
  }

  async getPublishedRoundsByGame(gameId: string): Promise<number[]> {
    const publishedRounds: number[] = [];
    for (const [key, publication] of this.roundPublications.entries()) {
      if (publication.gameId === gameId && publication.isPublished) {
        publishedRounds.push(publication.round);
      }
    }
    return publishedRounds.sort((a, b) => a - b);
  }
}

import { DbStorage } from "./dbStorage";

export const storage = new DbStorage();
