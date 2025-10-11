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
  type LocationDiagramState, type InsertLocationDiagramState,
  users, games, gameTemplates, teams, participants, forecasts, pricing, distribution,
  roundResults, regions, categories, products, locations, productionLines,
  routes, salesHistory, productionDecisions, factoryInventory, locationInventory, productionResults,
  distributionResults, salesResults,
  truckBookings, roundSubmissions, locationDiagramState
} from "@shared/schema";
import { db } from "./db";
import { eq, and } from "drizzle-orm";
import type { IStorage } from "./storage";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { Pool } from "@neondatabase/serverless";
import { generateNamesForGame } from "@shared/nameGenerator";
import { calculateInitialInventory } from "./geminiService";

const PgSession = connectPgSimple(session);

export class DbStorage implements IStorage {
  public sessionStore: session.Store;

  constructor() {
    if (!process.env.DATABASE_URL) {
      throw new Error('DATABASE_URL environment variable is not set');
    }
    
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    this.sessionStore = new PgSession({
      pool,
      createTableIfMissing: true,
    });
  }

  async getUser(id: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.id, id));
    return result[0];
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.username, username));
    return result[0];
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.email, email));
    return result[0];
  }

  async getAllUsers(): Promise<User[]> {
    return db.select().from(users);
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const result = await db.insert(users).values(insertUser).returning();
    return result[0];
  }

  async updateUser(id: string, updates: Partial<User>): Promise<User | undefined> {
    const result = await db.update(users).set(updates).where(eq(users.id, id)).returning();
    return result[0];
  }

  async deleteUser(id: string): Promise<boolean> {
    const result = await db.delete(users).where(eq(users.id, id));
    return result.rowCount !== null && result.rowCount > 0;
  }

  async getUsersWithParticipation(): Promise<Array<Omit<User, 'password'> & { gameName?: string; teamName?: string }>> {
    const result = await db
      .select({
        id: users.id,
        username: users.username,
        email: users.email,
        role: users.role,
        createdAt: users.createdAt,
        gameName: games.name,
        teamName: teams.teamName,
      })
      .from(users)
      .leftJoin(participants, eq(users.id, participants.userId))
      .leftJoin(teams, eq(participants.teamId, teams.id))
      .leftJoin(games, eq(teams.gameId, games.id));
    
    return result as Array<Omit<User, 'password'> & { gameName?: string; teamName?: string }>;
  }

  async createGame(game: InsertGame): Promise<Game> {
    const result = await db.insert(games).values(game).returning();
    return result[0];
  }

  async getGame(id: string): Promise<Game | undefined> {
    const result = await db.select().from(games).where(eq(games.id, id));
    return result[0];
  }

  async getAllGames(): Promise<Game[]> {
    return db.select().from(games);
  }

  async updateGame(id: string, updates: Partial<Game>): Promise<Game | undefined> {
    const result = await db.update(games)
      .set(updates)
      .where(eq(games.id, id))
      .returning();
    return result[0];
  }

  async deleteGame(id: string): Promise<boolean> {
    // Cascading delete is handled by the database (onDelete: 'cascade' in schema)
    const result = await db.delete(games)
      .where(eq(games.id, id))
      .returning();
    return result.length > 0;
  }

  async createGameTemplate(template: InsertGameTemplate): Promise<GameTemplate> {
    const result = await db.insert(gameTemplates).values(template).returning();
    return result[0];
  }

  async getGameTemplate(id: string): Promise<GameTemplate | undefined> {
    const result = await db.select().from(gameTemplates).where(eq(gameTemplates.id, id));
    return result[0];
  }

  async getGameTemplatesByUser(userId: string): Promise<GameTemplate[]> {
    return db.select().from(gameTemplates).where(eq(gameTemplates.createdBy, userId));
  }

  async getAllGameTemplates(): Promise<GameTemplate[]> {
    return db.select().from(gameTemplates);
  }

  async deleteGameTemplate(id: string): Promise<boolean> {
    const result = await db.delete(gameTemplates).where(eq(gameTemplates.id, id)).returning();
    return result.length > 0;
  }

  async createTeam(team: InsertTeam): Promise<Team> {
    const result = await db.insert(teams).values(team).returning();
    return result[0];
  }

  async getTeam(id: string): Promise<Team | undefined> {
    const result = await db.select().from(teams).where(eq(teams.id, id));
    return result[0];
  }

  async getTeamsByGame(gameId: string): Promise<Team[]> {
    return db.select().from(teams).where(eq(teams.gameId, gameId));
  }

  async getAllTeams(): Promise<Team[]> {
    return db.select().from(teams);
  }

  async updateTeam(id: string, updates: Partial<Team>): Promise<Team | undefined> {
    const result = await db.update(teams)
      .set(updates)
      .where(eq(teams.id, id))
      .returning();
    return result[0];
  }

  async createParticipant(participant: InsertParticipant): Promise<Participant> {
    const result = await db.insert(participants).values(participant).returning();
    return result[0];
  }

  async getParticipantsByGame(gameId: string): Promise<Participant[]> {
    return db.select().from(participants).where(eq(participants.gameId, gameId));
  }

  async getParticipantsByTeam(teamId: string): Promise<Participant[]> {
    return db.select().from(participants).where(eq(participants.teamId, teamId));
  }

  async getAllParticipants(): Promise<Participant[]> {
    return db.select().from(participants);
  }

  async updateParticipant(id: string, updates: Partial<Participant>): Promise<Participant | undefined> {
    const result = await db.update(participants)
      .set(updates)
      .where(eq(participants.id, id))
      .returning();
    return result[0];
  }

  async upsertForecast(forecast: InsertForecast): Promise<Forecast> {
    return await db.transaction(async (tx) => {
      const existing = await tx.select().from(forecasts).where(
        and(
          eq(forecasts.teamId, forecast.teamId),
          eq(forecasts.userId, forecast.userId!),
          eq(forecasts.round, forecast.round),
          eq(forecasts.region, forecast.region),
          eq(forecasts.depot, forecast.depot),
          eq(forecasts.product, forecast.product)
        )
      );

      if (existing.length > 0) {
        // Optimistic locking: enforce version in WHERE clause
        const currentVersion = existing[0].version;

        const result = await tx.update(forecasts)
          .set({ ...forecast, version: currentVersion + 1 })
          .where(and(eq(forecasts.id, existing[0].id), eq(forecasts.version, currentVersion)))
          .returning();
        
        if (result.length === 0) {
          throw new Error('Version conflict: This forecast has been modified by another user. Please refresh and try again.');
        }
        return result[0];
      } else {
        const result = await tx.insert(forecasts).values({ ...forecast, status: 'draft', version: 1 }).returning();
        return result[0];
      }
    });
  }

  async getForecastsByTeamAndRound(teamId: string, round: number, status?: string): Promise<Forecast[]> {
    const conditions = [
      eq(forecasts.teamId, teamId),
      eq(forecasts.round, round)
    ];
    if (status) {
      conditions.push(eq(forecasts.status, status));
    }
    return db.select().from(forecasts).where(and(...conditions));
  }

  async getForecastsByGameAndRound(gameId: string, round: number, status?: string): Promise<Forecast[]> {
    const conditions = [
      eq(forecasts.gameId, gameId),
      eq(forecasts.round, round)
    ];
    if (status) {
      conditions.push(eq(forecasts.status, status));
    }
    return db.select().from(forecasts).where(and(...conditions));
  }

  async upsertPricing(pricingData: InsertPricing): Promise<Pricing> {
    return await db.transaction(async (tx) => {
      const existing = await tx.select().from(pricing).where(
        and(
          eq(pricing.teamId, pricingData.teamId),
          eq(pricing.userId, pricingData.userId!),
          eq(pricing.round, pricingData.round),
          eq(pricing.region, pricingData.region),
          eq(pricing.product, pricingData.product)
        )
      );

      if (existing.length > 0) {
        // Optimistic locking: enforce version in WHERE clause
        const currentVersion = existing[0].version;

        const result = await tx.update(pricing)
          .set({ ...pricingData, version: currentVersion + 1 })
          .where(and(eq(pricing.id, existing[0].id), eq(pricing.version, currentVersion)))
          .returning();
        
        if (result.length === 0) {
          throw new Error('Version conflict: This pricing has been modified by another user. Please refresh and try again.');
        }
        return result[0];
      } else {
        const result = await tx.insert(pricing).values({ ...pricingData, status: 'draft', version: 1 }).returning();
        return result[0];
      }
    });
  }

  async getPricingByTeamAndRound(teamId: string, round: number, status?: string): Promise<Pricing[]> {
    const conditions = [
      eq(pricing.teamId, teamId),
      eq(pricing.round, round)
    ];
    if (status) {
      conditions.push(eq(pricing.status, status));
    }
    return db.select().from(pricing).where(and(...conditions));
  }

  async getPricingByGameAndRound(gameId: string, round: number): Promise<Pricing[]> {
    return db.select().from(pricing).where(
      and(
        eq(pricing.gameId, gameId),
        eq(pricing.round, round)
      )
    );
  }

  async upsertDistribution(distributionData: InsertDistribution): Promise<Distribution> {
    return await db.transaction(async (tx) => {
      const existing = await tx.select().from(distribution).where(
        and(
          eq(distribution.teamId, distributionData.teamId),
          eq(distribution.userId, distributionData.userId!),
          eq(distribution.round, distributionData.round),
          eq(distribution.tdp, distributionData.tdp),
          eq(distribution.fromLocation, distributionData.fromLocation),
          eq(distribution.toLocation, distributionData.toLocation),
          eq(distribution.productId, distributionData.productId)
        )
      );

      if (existing.length > 0) {
        // Optimistic locking: enforce version in WHERE clause
        const currentVersion = existing[0].version;

        const result = await tx.update(distribution)
          .set({ ...distributionData, version: currentVersion + 1 })
          .where(and(eq(distribution.id, existing[0].id), eq(distribution.version, currentVersion)))
          .returning();
        
        if (result.length === 0) {
          throw new Error('Version conflict: This distribution has been modified by another user. Please refresh and try again.');
        }
        return result[0];
      } else {
        const result = await tx.insert(distribution).values({ ...distributionData, status: 'draft', version: 1 }).returning();
        return result[0];
      }
    });
  }

  async getDistributionByTeamAndRound(teamId: string, round: number, status?: string): Promise<Distribution[]> {
    const conditions = [
      eq(distribution.teamId, teamId),
      eq(distribution.round, round)
    ];
    if (status) {
      conditions.push(eq(distribution.status, status));
    }
    return db.select().from(distribution).where(and(...conditions));
  }

  async getDistributionByGameAndRound(gameId: string, round: number): Promise<Distribution[]> {
    return db.select().from(distribution).where(
      and(
        eq(distribution.gameId, gameId),
        eq(distribution.round, round)
      )
    );
  }

  async deleteDistribution(id: string): Promise<boolean> {
    const result = await db.delete(distribution).where(eq(distribution.id, id)).returning();
    return result.length > 0;
  }

  async createRoundResult(result: InsertRoundResult): Promise<RoundResult> {
    const inserted = await db.insert(roundResults).values(result).returning();
    return inserted[0];
  }

  async getRoundResultsByTeamAndRound(teamId: string, round: number): Promise<RoundResult | undefined> {
    const result = await db.select().from(roundResults).where(
      and(
        eq(roundResults.teamId, teamId),
        eq(roundResults.round, round)
      )
    );
    return result[0];
  }

  async getRoundResultsByGameAndRound(gameId: string, round: number): Promise<RoundResult[]> {
    return db.select().from(roundResults).where(
      and(
        eq(roundResults.gameId, gameId),
        eq(roundResults.round, round)
      )
    );
  }

  async getRoundResultsByTeam(teamId: string): Promise<RoundResult[]> {
    const results = await db.select().from(roundResults)
      .where(eq(roundResults.teamId, teamId))
      .orderBy(roundResults.round);
    return results;
  }

  async getRoundResultsByGame(gameId: string): Promise<RoundResult[]> {
    const results = await db.select().from(roundResults)
      .where(eq(roundResults.gameId, gameId))
      .orderBy(roundResults.round);
    return results;
  }

  async createRegion(region: InsertRegion): Promise<Region> {
    const result = await db.insert(regions).values(region).returning();
    return result[0];
  }

  async getRegionsByGame(gameId: string): Promise<Region[]> {
    return db.select().from(regions).where(eq(regions.gameId, gameId));
  }

  async updateRegion(id: string, updates: Partial<Region>): Promise<Region | undefined> {
    const result = await db.update(regions)
      .set(updates)
      .where(eq(regions.id, id))
      .returning();
    return result[0];
  }

  async deleteRegion(id: string): Promise<boolean> {
    const result = await db.delete(regions).where(eq(regions.id, id)).returning();
    return result.length > 0;
  }

  async createCategory(category: InsertCategory): Promise<Category> {
    const result = await db.insert(categories).values(category).returning();
    return result[0];
  }

  async getCategoriesByGame(gameId: string): Promise<Category[]> {
    return db.select().from(categories).where(eq(categories.gameId, gameId));
  }

  async updateCategory(id: string, updates: Partial<Category>): Promise<Category | undefined> {
    const result = await db.update(categories)
      .set(updates)
      .where(eq(categories.id, id))
      .returning();
    return result[0];
  }

  async deleteCategory(id: string): Promise<boolean> {
    const result = await db.delete(categories).where(eq(categories.id, id)).returning();
    return result.length > 0;
  }

  async createProduct(product: InsertProduct): Promise<Product> {
    const result = await db.insert(products).values(product).returning();
    return result[0];
  }

  async getProductsByGame(gameId: string): Promise<Product[]> {
    return db.select().from(products).where(eq(products.gameId, gameId));
  }

  async getProduct(id: string): Promise<Product | undefined> {
    const result = await db.select().from(products).where(eq(products.id, id));
    return result[0];
  }

  async updateProduct(id: string, updates: Partial<Product>): Promise<Product | undefined> {
    const result = await db.update(products)
      .set(updates)
      .where(eq(products.id, id))
      .returning();
    return result[0];
  }

  async deleteProduct(id: string): Promise<boolean> {
    const result = await db.delete(products).where(eq(products.id, id)).returning();
    return result.length > 0;
  }

  async createLocation(location: InsertLocation): Promise<Location> {
    const result = await db.insert(locations).values(location).returning();
    return result[0];
  }

  async getLocationsByGame(gameId: string): Promise<Location[]> {
    return db.select().from(locations).where(eq(locations.gameId, gameId));
  }

  async updateLocation(id: string, updates: Partial<Location>): Promise<Location | undefined> {
    const result = await db.update(locations)
      .set(updates)
      .where(eq(locations.id, id))
      .returning();
    return result[0];
  }

  async deleteLocation(id: string): Promise<boolean> {
    const result = await db.delete(locations).where(eq(locations.id, id)).returning();
    return result.length > 0;
  }

  async createProductionLine(line: InsertProductionLine): Promise<ProductionLine> {
    const result = await db.insert(productionLines).values(line).returning();
    return result[0];
  }

  async getProductionLinesByGame(gameId: string): Promise<ProductionLine[]> {
    return db.select().from(productionLines).where(eq(productionLines.gameId, gameId));
  }

  async getProductionLine(id: string): Promise<ProductionLine | undefined> {
    const result = await db.select().from(productionLines).where(eq(productionLines.id, id));
    return result[0];
  }

  async updateProductionLine(id: string, updates: Partial<ProductionLine>): Promise<ProductionLine | undefined> {
    const result = await db.update(productionLines)
      .set(updates)
      .where(eq(productionLines.id, id))
      .returning();
    return result[0];
  }

  async deleteProductionLine(id: string): Promise<boolean> {
    const result = await db.delete(productionLines).where(eq(productionLines.id, id)).returning();
    return result.length > 0;
  }

  async createRoute(route: InsertRoute): Promise<Route> {
    const result = await db.insert(routes).values(route).returning();
    return result[0];
  }

  async getRoutesByGame(gameId: string): Promise<Route[]> {
    return db.select().from(routes).where(eq(routes.gameId, gameId));
  }

  async updateRoute(id: string, updates: Partial<Route>): Promise<Route | undefined> {
    const result = await db.update(routes)
      .set(updates)
      .where(eq(routes.id, id))
      .returning();
    return result[0];
  }

  async deleteRoute(id: string): Promise<boolean> {
    const result = await db.delete(routes).where(eq(routes.id, id)).returning();
    return result.length > 0;
  }

  async createSalesHistory(history: InsertSalesHistory): Promise<SalesHistory> {
    const result = await db.insert(salesHistory).values(history).returning();
    return result[0];
  }

  async getSalesHistoryByGame(gameId: string): Promise<SalesHistory[]> {
    return db.select().from(salesHistory).where(eq(salesHistory.gameId, gameId));
  }

  async deleteSalesHistory(id: string): Promise<boolean> {
    const result = await db.delete(salesHistory).where(eq(salesHistory.id, id)).returning();
    return result.length > 0;
  }

  // Production Decisions
  async upsertProductionDecision(decision: InsertProductionDecision): Promise<ProductionDecision> {
    return await db.transaction(async (tx) => {
      const existing = await tx.query.productionDecisions.findFirst({
        where: and(
          eq(productionDecisions.teamId, decision.teamId),
          eq(productionDecisions.userId, decision.userId!),
          eq(productionDecisions.round, decision.round),
          eq(productionDecisions.tdp, decision.tdp),
          eq(productionDecisions.productionLineId, decision.productionLineId),
          eq(productionDecisions.productId, decision.productId)
        ),
      });

      if (existing) {
        // Optimistic locking: enforce version in WHERE clause
        const currentVersion = existing.version;

        const result = await tx
          .update(productionDecisions)
          .set({ ...decision, version: currentVersion + 1 })
          .where(and(eq(productionDecisions.id, existing.id), eq(productionDecisions.version, currentVersion)))
          .returning();
        
        if (result.length === 0) {
          throw new Error('Version conflict: This production decision has been modified by another user. Please refresh and try again.');
        }
        return result[0];
      }

      const [created] = await tx.insert(productionDecisions).values({ ...decision, status: 'draft', version: 1 }).returning();
      return created;
    });
  }

  async getProductionDecisionsByTeamAndRound(teamId: string, round: number, status?: string): Promise<ProductionDecision[]> {
    const conditions = [
      eq(productionDecisions.teamId, teamId),
      eq(productionDecisions.round, round)
    ];
    if (status) {
      conditions.push(eq(productionDecisions.status, status));
    }
    return await db.query.productionDecisions.findMany({
      where: and(...conditions),
    });
  }

  async getProductionDecisionsByGameAndRound(gameId: string, round: number): Promise<ProductionDecision[]> {
    return await db.query.productionDecisions.findMany({
      where: and(
        eq(productionDecisions.gameId, gameId),
        eq(productionDecisions.round, round)
      ),
    });
  }

  async deleteProductionDecision(id: string): Promise<boolean> {
    const result = await db.delete(productionDecisions).where(eq(productionDecisions.id, id)).returning();
    return result.length > 0;
  }

  // Factory Inventory
  async createFactoryInventory(inventory: InsertFactoryInventory): Promise<FactoryInventory> {
    const [created] = await db.insert(factoryInventory).values(inventory).returning();
    return created;
  }

  async getFactoryInventoryByTeamAndRound(teamId: string, round: number, tdp: number): Promise<FactoryInventory[]> {
    return await db.query.factoryInventory.findMany({
      where: and(
        eq(factoryInventory.teamId, teamId),
        eq(factoryInventory.round, round),
        eq(factoryInventory.tdp, tdp)
      ),
    });
  }

  async getFactoryInventoryByGame(gameId: string): Promise<FactoryInventory[]> {
    return await db.query.factoryInventory.findMany({
      where: eq(factoryInventory.gameId, gameId),
    });
  }

  // Production Results
  async createProductionResult(result: InsertProductionResult): Promise<ProductionResult> {
    const [created] = await db.insert(productionResults).values(result).returning();
    return created;
  }

  async getProductionResultsByGameRoundTDP(gameId: string, round: number, tdp: number): Promise<ProductionResult[]> {
    return await db.query.productionResults.findMany({
      where: and(
        eq(productionResults.gameId, gameId),
        eq(productionResults.round, round),
        eq(productionResults.tdp, tdp)
      ),
    });
  }

  async getPreviousTDPProduction(gameId: string, round: number, tdp: number): Promise<ProductionResult[]> {
    // Calculate previous TDP coordinates
    let prevRound = round;
    let prevTDP = tdp - 1;
    
    // Handle round rollover: if current is Round n TDP 1, previous is Round n-1 TDP 3
    if (prevTDP < 1) {
      prevTDP = 3;
      prevRound = round - 1;
    }
    
    // Return empty if we're in Round 1 TDP 1 (no previous production)
    if (prevRound < 1) {
      return [];
    }
    
    return await db.query.productionResults.findMany({
      where: and(
        eq(productionResults.gameId, gameId),
        eq(productionResults.round, prevRound),
        eq(productionResults.tdp, prevTDP)
      ),
    });
  }

  // Distribution Results
  async createDistributionResult(result: InsertDistributionResult): Promise<DistributionResultDB> {
    const [created] = await db.insert(distributionResults).values(result).returning();
    return created;
  }

  async getDistributionResultsByGameAndRound(gameId: string, round: number): Promise<DistributionResultDB[]> {
    return await db.query.distributionResults.findMany({
      where: and(
        eq(distributionResults.gameId, gameId),
        eq(distributionResults.round, round)
      ),
    });
  }

  // Sales Results
  async createSalesResult(result: InsertSalesResult): Promise<SalesResultDB> {
    const [created] = await db.insert(salesResults).values(result).returning();
    return created;
  }

  async getSalesResultsByGameAndRound(gameId: string, round: number): Promise<SalesResultDB[]> {
    return await db.query.salesResults.findMany({
      where: and(
        eq(salesResults.gameId, gameId),
        eq(salesResults.round, round)
      ),
    });
  }

  // Location Inventory
  async createLocationInventory(inventory: InsertLocationInventory): Promise<LocationInventory> {
    const [created] = await db.insert(locationInventory).values(inventory).returning();
    return created;
  }

  async getLocationInventoryByTeamAndRound(teamId: string, round: number, tdp: number): Promise<LocationInventory[]> {
    return await db.query.locationInventory.findMany({
      where: and(
        eq(locationInventory.teamId, teamId),
        eq(locationInventory.round, round),
        eq(locationInventory.tdp, tdp)
      ),
    });
  }

  async getLocationInventoryByGame(gameId: string): Promise<LocationInventory[]> {
    return await db.query.locationInventory.findMany({
      where: eq(locationInventory.gameId, gameId),
    });
  }

  async getLocationInventoryByGameRoundTDP(gameId: string, round: number, tdp: number): Promise<LocationInventory[]> {
    return await db.query.locationInventory.findMany({
      where: and(
        eq(locationInventory.gameId, gameId),
        eq(locationInventory.round, round),
        eq(locationInventory.tdp, tdp)
      ),
    });
  }

  async updateLocationInventory(id: string, updates: Partial<LocationInventory>): Promise<LocationInventory | undefined> {
    const [updated] = await db
      .update(locationInventory)
      .set(updates)
      .where(eq(locationInventory.id, id))
      .returning();
    return updated;
  }

  async seedSupplyChainForGame(gameId: string): Promise<void> {
    // Get game settings for fixed costs configuration
    const game = await this.getGame(gameId);
    if (!game) {
      throw new Error(`Game ${gameId} not found`);
    }
    
    // Generate unique names for this game
    const generatedNames = generateNamesForGame(gameId);
    
    const regionsToCreate: InsertRegion[] = generatedNames.regions.map((region, idx) => ({
      gameId,
      name: region.name,
      capital: region.capital,
      area: idx === 0 ? 750000 : 920000,
      population: idx === 0 ? 45000000 : 85000000,
      gdp: idx === 0 ? 1200 : 850,
      perCapitaIncome: idx === 0 ? 26667 : 10000,
      unemploymentRate: idx === 0 ? 4.5 : 7.2,
      marketType: region.marketType
    }));

    const createdRegions = await Promise.all(
      regionsToCreate.map(r => this.createRegion(r))
    );
    const [region0, region1] = createdRegions;

    const categoriesToCreate: InsertCategory[] = [
      { gameId, name: "Personal Care", description: "Personal hygiene and grooming products" },
      { gameId, name: "Nutrition", description: "Food and nutritional supplements" }
    ];

    const createdCategories = await Promise.all(
      categoriesToCreate.map(c => this.createCategory(c))
    );
    const [personalCare, nutrition] = createdCategories;

    const productsToCreate: InsertProduct[] = generatedNames.products.map((product, idx) => {
      const categoryId = product.category === 'Personal Care' ? personalCare.id : nutrition.id;
      // Varied pricing and costs based on product index
      const prices = [45.0, 52.0, 38.0, 28.0, 35.0, 42.0];
      const costs = [18.0, 21.0, 15.0, 11.0, 14.0, 17.0];
      const palletSizes = [120, 120, 80, 60, 80, 60];
      
      return {
        gameId,
        categoryId,
        name: product.name,
        basePrice: prices[idx],
        unitCost: costs[idx],
        palletSize: palletSizes[idx]
      };
    });

    const createdProducts = await Promise.all(
      productsToCreate.map(p => this.createProduct(p))
    );

    // Create locations from generated names
    const locationsToCreate: InsertLocation[] = [];
    
    // Add factories with networkIndex
    const factoryCountsByRegionCategory: { [key: string]: number } = {};
    generatedNames.factories.forEach(factory => {
      const regionId = factory.regionIndex === 0 ? region0.id : region1.id;
      const isDeveloped = factory.regionIndex === 0;
      const key = `${factory.regionIndex}-${factory.productsCategory}`;
      if (!factoryCountsByRegionCategory[key]) {
        factoryCountsByRegionCategory[key] = 0;
      }
      const networkIndex = factoryCountsByRegionCategory[key]++;
      // Use game-configured fixed costs for factories
      const fixedCostPerRound = isDeveloped ? game.factoryFixedCostDeveloped : game.factoryFixedCostEmerging;
      locationsToCreate.push({
        gameId,
        regionId,
        name: factory.name,
        type: "factory",
        productsCategory: factory.productsCategory,
        networkIndex,
        storageCostPerPalletPerTDP: 4,
        fixedCostPerRound
      });
    });
    
    // Add hubs with networkIndex
    const hubCountsByRegion: { [key: number]: number } = { 0: 0, 1: 0 };
    generatedNames.hubs.forEach(hub => {
      const regionId = hub.regionIndex === 0 ? region0.id : region1.id;
      const isDeveloped = hub.regionIndex === 0;
      const networkIndex = hubCountsByRegion[hub.regionIndex]++;
      // Use game-configured fixed costs for hubs
      const fixedCostPerRound = isDeveloped ? game.hubFixedCostDeveloped : game.hubFixedCostEmerging;
      locationsToCreate.push({
        gameId,
        regionId,
        name: hub.name,
        type: "hub",
        networkIndex,
        storageCostPerPalletPerTDP: 1,
        fixedCostPerRound
      });
    });
    
    // Add depots with networkIndex
    const depotCountsByRegion: { [key: number]: number } = { 0: 0, 1: 0 };
    generatedNames.depots.forEach(depot => {
      const regionId = depot.regionIndex === 0 ? region0.id : region1.id;
      const isDeveloped = depot.regionIndex === 0;
      const networkIndex = depotCountsByRegion[depot.regionIndex]++;
      // Use game-configured fixed costs for depots
      const fixedCostPerRound = isDeveloped ? game.depotFixedCostDeveloped : game.depotFixedCostEmerging;
      locationsToCreate.push({
        gameId,
        regionId,
        name: depot.name,
        type: "depot",
        networkIndex,
        storageCostPerPalletPerTDP: 2,
        fixedCostPerRound
      });
    });

    const createdLocations = await Promise.all(
      locationsToCreate.map(l => this.createLocation(l))
    );

    const factories = createdLocations.filter(l => l.type === 'factory');
    const hubs = createdLocations.filter(l => l.type === 'hub');

    const productionLinesToCreate: InsertProductionLine[] = [];
    
    // Separate products by category for production line assignments
    const personalCareProducts = createdProducts.filter(p => 
      generatedNames.products.find((gp, idx) => createdProducts[idx].id === p.id)?.category === 'Personal Care'
    );
    const nutritionProducts = createdProducts.filter(p => 
      generatedNames.products.find((gp, idx) => createdProducts[idx].id === p.id)?.category === 'Nutrition'
    );

    // Track which Personal Care factory we're at for each region
    const personalCareFactoryCountByRegion: { [key: number]: number } = { 0: 0, 1: 0 };
    
    // Create production lines based on factory type
    factories.forEach((factory, idx) => {
      const factoryInfo = generatedNames.factories[idx];
      const isDeveloped = factoryInfo.regionIndex === 0;
      const regionIndex = factoryInfo.regionIndex;
      
      if (factoryInfo.productsCategory === 'Personal Care') {
        personalCareFactoryCountByRegion[regionIndex]++;
        const factoryNumber = personalCareFactoryCountByRegion[regionIndex];
        
        // Personal Care products: P1, P2, P3
        const p1 = personalCareProducts[0];
        const p2 = personalCareProducts[1];
        const p3 = personalCareProducts[2];
        
        // Ensure we have all 3 Personal Care products before creating lines
        if (!p1 || !p2 || !p3) {
          console.error('Missing Personal Care products for factory production lines');
          return;
        }
        
        if (factoryNumber === 1) {
          // Factory 1: 3 production lines
          // Line 1: Product 1 only
          productionLinesToCreate.push({
            gameId,
            factoryId: factory.id,
            name: "PL1",
            capacityPerTDP: isDeveloped ? 8000 : 9000,
            productIds: [p1.id],
          });
          
          // Line 2: Product 1 and Product 2
          productionLinesToCreate.push({
            gameId,
            factoryId: factory.id,
            name: "PL2",
            capacityPerTDP: isDeveloped ? 7500 : 8500,
            productIds: [p1.id, p2.id],
          });
          
          // Line 3: Product 2 only
          productionLinesToCreate.push({
            gameId,
            factoryId: factory.id,
            name: "PL3",
            capacityPerTDP: isDeveloped ? 7500 : 8500,
            productIds: [p2.id],
          });
        } else if (factoryNumber === 2) {
          // Factory 2: 4 production lines
          // Line 1: Product 1 only
          productionLinesToCreate.push({
            gameId,
            factoryId: factory.id,
            name: "PL1",
            capacityPerTDP: isDeveloped ? 8000 : 9000,
            productIds: [p1.id],
          });
          
          // Line 2: Product 1 and Product 3
          productionLinesToCreate.push({
            gameId,
            factoryId: factory.id,
            name: "PL2",
            capacityPerTDP: isDeveloped ? 7500 : 8500,
            productIds: [p1.id, p3.id],
          });
          
          // Line 3: Product 1 and Product 3
          productionLinesToCreate.push({
            gameId,
            factoryId: factory.id,
            name: "PL3",
            capacityPerTDP: isDeveloped ? 7500 : 8500,
            productIds: [p1.id, p3.id],
          });
          
          // Line 4: Product 3 only
          productionLinesToCreate.push({
            gameId,
            factoryId: factory.id,
            name: "PL4",
            capacityPerTDP: isDeveloped ? 7500 : 8500,
            productIds: [p3.id],
          });
        }
      } else {
        // Nutrition factory - produce nutrition products
        // Nutrition products: N1, N2, N3
        const n1 = nutritionProducts[0];
        const n2 = nutritionProducts[1];
        const n3 = nutritionProducts[2];
        
        // Ensure we have all 3 Nutrition products before creating lines
        if (!n1 || !n2 || !n3) {
          console.error('Missing Nutrition products for factory production lines');
          return;
        }
        
        // Line 1: Product 1 only
        productionLinesToCreate.push({
          gameId,
          factoryId: factory.id,
          name: "PL1",
          capacityPerTDP: isDeveloped ? 8000 : 9000,
          productIds: [n1.id],
        });
        
        // Line 2: All 3 Nutrition Products
        productionLinesToCreate.push({
          gameId,
          factoryId: factory.id,
          name: "PL2",
          capacityPerTDP: isDeveloped ? 7500 : 8500,
          productIds: [n1.id, n2.id, n3.id],
        });
        
        // Line 3: Product 2 and 3 only
        productionLinesToCreate.push({
          gameId,
          factoryId: factory.id,
          name: "PL3",
          capacityPerTDP: isDeveloped ? 7500 : 8500,
          productIds: [n2.id, n3.id],
        });
        
        // Line 4: Product 2 and 3 only
        productionLinesToCreate.push({
          gameId,
          factoryId: factory.id,
          name: "PL4",
          capacityPerTDP: isDeveloped ? 7500 : 8500,
          productIds: [n2.id, n3.id],
        });
      }
    });

    await Promise.all(
      productionLinesToCreate.map(pl => this.createProductionLine(pl))
    );

    const routesToCreate: InsertRoute[] = [];
    const depots = createdLocations.filter(l => l.type === 'depot');
    
    // Create routes based on the network diagram structure
    // Use category metadata to correctly identify factories
    
    // NOVARIA (Region 0 - Developed Market): All factories → single hub → all depots
    const novariaHub = hubs.find(h => h.regionId === region0.id);
    const novariaFactories = factories.filter(f => f.regionId === region0.id);
    const novariaDepots = depots.filter(d => d.regionId === region0.id);
    
    if (novariaHub) {
      // All Novaria factories → Novaria hub (category-specific routes)
      // Developed market costs: 30P = 1000, 60P = 1900
      novariaFactories.forEach(factory => {
        const categoryId = factory.productsCategory === 'Personal Care' ? personalCare.id : nutrition.id;
        routesToCreate.push({
          gameId,
          fromLocationId: factory.id,
          toLocationId: novariaHub.id,
          categoryId,
          leadTimeTDPs: 1,
          truck30Cost: 1000,
          truck60Cost: 1900,
          truck30Efficiency: 0.95,
          truck60Efficiency: 0.90
        });
      });
      
      // Novaria hub → all Novaria depots (create routes for both categories)
      // Developed market costs: 30P = 1000, 60P = 1900
      novariaDepots.forEach(depot => {
        // Personal Care route
        routesToCreate.push({
          gameId,
          fromLocationId: novariaHub.id,
          toLocationId: depot.id,
          categoryId: personalCare.id,
          leadTimeTDPs: 1,
          truck30Cost: 1000,
          truck60Cost: 1900,
          truck30Efficiency: 0.95,
          truck60Efficiency: 0.90
        });
        // Nutrition route
        routesToCreate.push({
          gameId,
          fromLocationId: novariaHub.id,
          toLocationId: depot.id,
          categoryId: nutrition.id,
          leadTimeTDPs: 1,
          truck30Cost: 1000,
          truck60Cost: 1900,
          truck30Efficiency: 0.95,
          truck60Efficiency: 0.90
        });
      });
    }
    
    // LALALAND (Region 1 - Emerging Market): Different network structure
    // Use networkIndex to deterministically identify all locations
    const pcFactory1 = factories.find(f => f.regionId === region1.id && f.productsCategory === 'Personal Care' && f.networkIndex === 0);
    const pcFactory2 = factories.find(f => f.regionId === region1.id && f.productsCategory === 'Personal Care' && f.networkIndex === 1);
    const lalalandNutritionFactory = factories.find(f => f.regionId === region1.id && f.productsCategory === 'Nutrition');
    const hub1 = hubs.find(h => h.regionId === region1.id && h.networkIndex === 0); // Duniyabad (first hub)
    const hub2 = hubs.find(h => h.regionId === region1.id && h.networkIndex === 1); // Itahalli (second hub)
    const depot1 = depots.find(d => d.regionId === region1.id && d.networkIndex === 0); // First depot
    const depot2 = depots.find(d => d.regionId === region1.id && d.networkIndex === 1); // Second depot
    const depot3 = depots.find(d => d.regionId === region1.id && d.networkIndex === 2); // Third depot
    
    if (pcFactory1 && pcFactory2 && lalalandNutritionFactory && hub1 && hub2 && depot1 && depot2 && depot3) {
      // Emerging market costs: 30P = 800, 60P = 1520
      
      // Personal Care Factory 1 → Hub 1
      routesToCreate.push({
        gameId,
        fromLocationId: pcFactory1.id,
        toLocationId: hub1.id,
        categoryId: personalCare.id,
        leadTimeTDPs: 1,
        truck30Cost: 800,
        truck60Cost: 1520,
        truck30Efficiency: 0.95,
        truck60Efficiency: 0.90
      });
      
      // Personal Care Factory 2 → Hub 2
      routesToCreate.push({
        gameId,
        fromLocationId: pcFactory2.id,
        toLocationId: hub2.id,
        categoryId: personalCare.id,
        leadTimeTDPs: 1,
        truck30Cost: 800,
        truck60Cost: 1520,
        truck30Efficiency: 0.95,
        truck60Efficiency: 0.90
      });
      
      // Nutrition Factory → Hub 1 (Duniyabad)
      routesToCreate.push({
        gameId,
        fromLocationId: lalalandNutritionFactory.id,
        toLocationId: hub1.id,
        categoryId: nutrition.id,
        leadTimeTDPs: 1,
        truck30Cost: 800,
        truck60Cost: 1520,
        truck30Efficiency: 0.95,
        truck60Efficiency: 0.90
      });
      
      // Nutrition Factory → Hub 2 (Itahalli)
      routesToCreate.push({
        gameId,
        fromLocationId: lalalandNutritionFactory.id,
        toLocationId: hub2.id,
        categoryId: nutrition.id,
        leadTimeTDPs: 1,
        truck30Cost: 800,
        truck60Cost: 1520,
        truck30Efficiency: 0.95,
        truck60Efficiency: 0.90
      });
      
      // Hub 1 (Duniyabad) → Depot 1 (both categories)
      routesToCreate.push({
        gameId,
        fromLocationId: hub1.id,
        toLocationId: depot1.id,
        categoryId: personalCare.id,
        leadTimeTDPs: 1,
        truck30Cost: 800,
        truck60Cost: 1520,
        truck30Efficiency: 0.95,
        truck60Efficiency: 0.90
      });
      routesToCreate.push({
        gameId,
        fromLocationId: hub1.id,
        toLocationId: depot1.id,
        categoryId: nutrition.id,
        leadTimeTDPs: 1,
        truck30Cost: 800,
        truck60Cost: 1520,
        truck30Efficiency: 0.95,
        truck60Efficiency: 0.90
      });
      
      // Hub 1 (Duniyabad) → Depot 2 (both categories)
      routesToCreate.push({
        gameId,
        fromLocationId: hub1.id,
        toLocationId: depot2.id,
        categoryId: personalCare.id,
        leadTimeTDPs: 1,
        truck30Cost: 800,
        truck60Cost: 1520,
        truck30Efficiency: 0.95,
        truck60Efficiency: 0.90
      });
      routesToCreate.push({
        gameId,
        fromLocationId: hub1.id,
        toLocationId: depot2.id,
        categoryId: nutrition.id,
        leadTimeTDPs: 1,
        truck30Cost: 800,
        truck60Cost: 1520,
        truck30Efficiency: 0.95,
        truck60Efficiency: 0.90
      });
      
      // Hub 2 (Itahalli) → Depot 3 (both categories)
      routesToCreate.push({
        gameId,
        fromLocationId: hub2.id,
        toLocationId: depot3.id,
        categoryId: personalCare.id,
        leadTimeTDPs: 1,
        truck30Cost: 800,
        truck60Cost: 1520,
        truck30Efficiency: 0.95,
        truck60Efficiency: 0.90
      });
      routesToCreate.push({
        gameId,
        fromLocationId: hub2.id,
        toLocationId: depot3.id,
        categoryId: nutrition.id,
        leadTimeTDPs: 1,
        truck30Cost: 800,
        truck60Cost: 1520,
        truck30Efficiency: 0.95,
        truck60Efficiency: 0.90
      });
    }

    const createdRoutes = await Promise.all(
      routesToCreate.map(r => this.createRoute(r))
    );

    // Generate TDP-level sales history at Depot-Product granularity
    // Following the pattern: Region-Month-Product → TDP → Depot
    const salesHistoryToCreate: InsertSalesHistory[] = [];

    // Helper to get product position within category (0, 1, or 2)
    const getProductPositionInCategory = (product: any): number => {
      const productCategoryId = product.categoryId;
      const productsInCategory = createdProducts.filter(p => p.categoryId === productCategoryId);
      return productsInCategory.findIndex(p => p.id === product.id);
    };

    // Helper to get random value within range
    const randomInRange = (min: number, max: number): number => {
      return min + Math.random() * (max - min);
    };

    // Helper to generate sales patterns based on product characteristics
    const getProductPattern = (product: any, region: any) => {
      const isDeveloped = region.marketType === 'developed';
      const isPersonalCare = product.categoryId === personalCare.id;
      const positionInCategory = getProductPositionInCategory(product);

      // Define patterns based on region, category, and product position
      if (!isDeveloped) { // Emerging Market Region
        if (isPersonalCare) {
          if (positionInCategory === 0) {
            // PC Product 1: Core product, High Volume, Low growth, Medium volatility, Non-seasonal
            return {
              baseVolume: 50000,
              growthRate: 0.03,
              volatility: 0.15,
              seasonal: false
            };
          } else if (positionInCategory === 1) {
            // PC Product 2: Premium product, Medium Volume, High growth, High volatility, Non-seasonal
            return {
              baseVolume: 28000,
              growthRate: 0.12,
              volatility: 0.25,
              seasonal: false
            };
          } else {
            // PC Product 3: Random Sales, Low Volume, High Growth, High Volatility, Non-seasonal
            return {
              baseVolume: 18000,
              growthRate: 0.15,
              volatility: 0.35,
              seasonal: false
            };
          }
        } else { // Nutrition
          if (positionInCategory === 0) {
            // N Product 1: Core Product, High Volume, Medium growth, High Volatility, Seasonal
            return {
              baseVolume: 58000,
              growthRate: 0.06,
              volatility: 0.25,
              seasonal: true
            };
          } else if (positionInCategory === 1) {
            // N Product 2: Premium product, Medium Volume, high growth, High Volatility, Seasonal
            return {
              baseVolume: 24000,
              growthRate: 0.12,
              volatility: 0.25,
              seasonal: true
            };
          } else {
            // N Product 3: Random Sales, Low Volume, High Growth, High Volatility, Seasonal
            return {
              baseVolume: 20000,
              growthRate: 0.15,
              volatility: 0.35,
              seasonal: true
            };
          }
        }
      } else { // Developed Market Region
        if (isPersonalCare) {
          if (positionInCategory === 0) {
            // PC Product 1: Core Product, High Volume, Low Growth, Low Volatility, Non-seasonal
            return {
              baseVolume: 42000,
              growthRate: 0.02,
              volatility: 0.08,
              seasonal: false
            };
          } else if (positionInCategory === 1) {
            // PC Product 2: Low Margin Product, High Volume, Very Low growth, Low Volatility, Non-seasonal
            return {
              baseVolume: 38000,
              growthRate: 0.01,
              volatility: 0.08,
              seasonal: false
            };
          } else {
            // PC Product 3: Random Sales, Low Volume, High Growth, High Volatility, Non-seasonal
            return {
              baseVolume: 20000,
              growthRate: 0.15,
              volatility: 0.35,
              seasonal: false
            };
          }
        } else { // Nutrition
          if (positionInCategory === 0) {
            // N Product 1: Low Margin Product, Very High Volume, Very Low growth, Low Volatility, Seasonal
            return {
              baseVolume: 33000,
              growthRate: 0.01,
              volatility: 0.08,
              seasonal: true
            };
          } else if (positionInCategory === 1) {
            // N Product 2: Core Product, High Volume, Low Growth, Medium Volatility, Seasonal
            return {
              baseVolume: 47000,
              growthRate: 0.03,
              volatility: 0.15,
              seasonal: true
            };
          } else {
            // N Product 3: Random Sales, Low Volume, High Growth, High Volatility, Seasonal
            return {
              baseVolume: 20000,
              growthRate: 0.15,
              volatility: 0.35,
              seasonal: true
            };
          }
        }
      }
    };

    // Step 1: Generate sales at Region-Month-Product level
    const regionalMonthlySales: Map<string, number> = new Map();

    for (let year = 1; year <= 3; year++) {
      for (let month = 1; month <= 12; month++) {
        for (const region of createdRegions) {
          for (const product of createdProducts) {
            const monthsSinceStart = (year - 1) * 12 + (month - 1);
            const pattern = getProductPattern(product, region);
            
            // Apply growth
            const growthFactor = Math.pow(1 + pattern.growthRate, monthsSinceStart / 12);
            
            // Apply seasonality for nutrition products
            let seasonalityFactor = 1.0;
            if (pattern.seasonal) {
              // Seasonal peak in months 11-12 (holiday season) and 6-7 (summer)
              seasonalityFactor = 1 + 0.15 * Math.sin((month - 1) * Math.PI / 6);
            }
            
            // Apply volatility (random variation)
            const volatilityFactor = 1 + randomInRange(-pattern.volatility, pattern.volatility);
            
            const monthlyUnits = Math.round(
              pattern.baseVolume * growthFactor * seasonalityFactor * volatilityFactor
            );
            
            const key = `${region.id}-${year}-${month}-${product.id}`;
            regionalMonthlySales.set(key, monthlyUnits);
          }
        }
      }
    }

    // Step 2: Disaggregate monthly sales to TDP level with exact conservation
    // TDP1: 22-28%, TDP2: 28-33%, TDP3: remainder
    // Use largest fractional part method to ensure exact conservation
    const tdpSales: Map<string, number> = new Map();

    regionalMonthlySales.forEach((monthlyUnits, key) => {
      const tdp1Pct = randomInRange(0.22, 0.28);
      const tdp2Pct = randomInRange(0.28, 0.33);
      const tdp3Pct = 1 - tdp1Pct - tdp2Pct;
      
      // Calculate exact allocations
      const exactTDP = [
        monthlyUnits * tdp1Pct,
        monthlyUnits * tdp2Pct,
        monthlyUnits * tdp3Pct
      ];
      
      // Floor all allocations
      const flooredTDP = exactTDP.map(a => Math.floor(a));
      const totalFloored = flooredTDP.reduce((sum, a) => sum + a, 0);
      const remainder = monthlyUnits - totalFloored;
      
      // Allocate remainder to TDPs with largest fractional parts
      const fractionalParts = exactTDP.map((a, i) => a - flooredTDP[i]);
      const indices = [0, 1, 2].sort((a, b) => fractionalParts[b] - fractionalParts[a]);
      const tdpUnits = [...flooredTDP];
      for (let i = 0; i < remainder; i++) {
        tdpUnits[indices[i]]++;
      }
      
      tdpSales.set(`${key}-1`, tdpUnits[0]);
      tdpSales.set(`${key}-2`, tdpUnits[1]);
      tdpSales.set(`${key}-3`, tdpUnits[2]);
    });

    // Step 3: Disaggregate TDP-level regional sales to depot level
    // Each depot: 28-38% of regional sales (must sum to 100%)
    for (let year = 1; year <= 3; year++) {
      for (let month = 1; month <= 12; month++) {
        for (let tdp = 1; tdp <= 3; tdp++) {
          for (const region of createdRegions) {
            const regionDepots = depots.filter(d => d.regionId === region.id);
            const depotCount = regionDepots.length;
            
            for (const product of createdProducts) {
              const tdpKey = `${region.id}-${year}-${month}-${product.id}-${tdp}`;
              const regionalTdpUnits = tdpSales.get(tdpKey) || 0;
              
              // Generate bounded random percentages ensuring each depot is within 28-38%
              // With exactly 3 depots per region, this is mathematically feasible
              let depotPercentages: number[];
              
              if (depotCount === 3) {
                // Constrained sampling for 3 depots
                const w1 = randomInRange(0.28, 0.38);
                const w2Min = Math.max(0.28, 1 - w1 - 0.38);
                const w2Max = Math.min(0.38, 1 - w1 - 0.28);
                const w2 = randomInRange(w2Min, w2Max);
                const w3 = 1 - w1 - w2;
                depotPercentages = [w1, w2, w3];
              } else {
                // Fallback: normalize random weights (may not satisfy bounds if depotCount != 3)
                depotPercentages = [];
                let totalPct = 0;
                for (let i = 0; i < depotCount; i++) {
                  const pct = randomInRange(0.28, 0.38);
                  depotPercentages.push(pct);
                  totalPct += pct;
                }
                depotPercentages = depotPercentages.map(p => p / totalPct);
              }
              
              // Distribute units to depots with rounding conservation
              // Use largest fractional part to assign remainder
              const exactAllocations = depotPercentages.map(p => regionalTdpUnits * p);
              const flooredAllocations = exactAllocations.map(a => Math.floor(a));
              const fractionalParts = exactAllocations.map((a, i) => a - flooredAllocations[i]);
              const totalFloored = flooredAllocations.reduce((sum, a) => sum + a, 0);
              const remainder = regionalTdpUnits - totalFloored;
              
              // Assign remainder units to depots with largest fractional parts
              const indices = fractionalParts.map((_, i) => i).sort((a, b) => fractionalParts[b] - fractionalParts[a]);
              const depotAllocations = [...flooredAllocations];
              for (let i = 0; i < remainder; i++) {
                depotAllocations[indices[i]]++;
              }
              
              // Create sales history records with minimum clamp
              regionDepots.forEach((depot, idx) => {
                const depotUnits = Math.max(0, depotAllocations[idx]);
                const revenue = depotUnits * product.basePrice;
                
                salesHistoryToCreate.push({
                  gameId,
                  productId: product.id,
                  depotId: depot.id,
                  year,
                  month,
                  tdp,
                  units: depotUnits,
                  revenue
                });
              });
            }
          }
        }
      }
    }

    // Step 4: Calibrate base volumes to match revenue split targets for latest quarter
    // Target revenue splits for Year 3, Q4 (months 10-12)
    const calibrateRevenueSplits = () => {
      const latestQuarterRecords = salesHistoryToCreate.filter(
        sh => sh.year === 3 && sh.month >= 10
      );
      
      // Calculate current revenue by region-category-product
      const revenueByProduct = new Map<string, number>();
      const revenueByRegionCategory = new Map<string, number>();
      
      latestQuarterRecords.forEach(record => {
        const product = createdProducts.find(p => p.id === record.productId);
        if (!product) return;
        
        const depot = depots.find(d => d.id === record.depotId);
        if (!depot) return;
        
        const region = createdRegions.find(r => r.id === depot.regionId);
        if (!region) return;
        
        const category = product.categoryId === personalCare.id ? 'Personal Care' : 'Nutrition';
        const productKey = `${region.id}-${category}-${getProductPositionInCategory(product)}`;
        const categoryKey = `${region.id}-${category}`;
        
        revenueByProduct.set(
          productKey,
          (revenueByProduct.get(productKey) || 0) + record.revenue
        );
        revenueByRegionCategory.set(
          categoryKey,
          (revenueByRegionCategory.get(categoryKey) || 0) + record.revenue
        );
      });
      
      // Log revenue splits for verification (development only)
      if (process.env.NODE_ENV !== 'production') {
        console.log('\n[Sales History] Latest Quarter Revenue Splits:');
        createdRegions.forEach(region => {
          ['Personal Care', 'Nutrition'].forEach(category => {
            const categoryKey = `${region.id}-${category}`;
            const categoryRevenue = revenueByRegionCategory.get(categoryKey) || 0;
            
            if (categoryRevenue > 0) {
              console.log(`\n${region.marketType === 'developed' ? 'Developed' : 'Emerging'} Region - ${category}:`);
              [0, 1, 2].forEach(position => {
                const productKey = `${region.id}-${category}-${position}`;
                const productRevenue = revenueByProduct.get(productKey) || 0;
                const share = (productRevenue / categoryRevenue * 100).toFixed(1);
                console.log(`  Product ${position + 1}: ${share}%`);
              });
            }
          });
        });
      }
    };
    
    calibrateRevenueSplits();

    // Bulk insert sales history for performance
    console.log(`[Sales History] Bulk inserting ${salesHistoryToCreate.length} records...`);
    const insertedSalesHistory = await db.insert(salesHistory).values(salesHistoryToCreate).returning();
    console.log('[Sales History] All records inserted successfully');

    // Step 5: Generate initial inventory using AI
    console.log('\n[Game Setup] Generating initial inventory with strategic scarcity...');
    
    const initialInventoryMap = await calculateInitialInventory(
      gameId,
      insertedSalesHistory,
      createdLocations,
      createdProducts,
      createdRoutes
    );
    
    // Get all teams for this game to create inventory for each
    const teams = await this.getTeamsByGame(gameId);
    
    // Create inventory records for each team
    const inventoryRecords: InsertLocationInventory[] = [];
    for (const team of teams) {
      for (const [locationId, productMap] of Array.from(initialInventoryMap.entries())) {
        for (const [productId, quantity] of Array.from(productMap.entries())) {
          inventoryRecords.push({
            teamId: team.id,
            gameId,
            locationId,
            productId,
            round: 1,
            tdp: 1,
            quantity
          });
        }
      }
    }
    
    // Persist all inventory records
    await Promise.all(
      inventoryRecords.map(inv => this.createLocationInventory(inv))
    );
    
    console.log(`[Game Setup] Created ${inventoryRecords.length} initial inventory records (${inventoryRecords.length / teams.length} per team)`);
  }

  // Truck Bookings
  async upsertTruckBooking(booking: InsertTruckBooking): Promise<TruckBooking> {
    return await db.transaction(async (tx) => {
      const existing = await tx.query.truckBookings.findFirst({
        where: and(
          eq(truckBookings.teamId, booking.teamId),
          eq(truckBookings.userId, booking.userId!),
          eq(truckBookings.round, booking.round),
          eq(truckBookings.tdp, booking.tdp),
          eq(truckBookings.fromLocationId, booking.fromLocationId),
          eq(truckBookings.toLocationId, booking.toLocationId),
          eq(truckBookings.truckType, booking.truckType)
        ),
      });

      if (existing) {
        // Optimistic locking: enforce version in WHERE clause
        const currentVersion = existing.version;

        const result = await tx
          .update(truckBookings)
          .set({ ...booking, version: currentVersion + 1 })
          .where(and(eq(truckBookings.id, existing.id), eq(truckBookings.version, currentVersion)))
          .returning();
        
        if (result.length === 0) {
          throw new Error('Version conflict: This truck booking has been modified by another user. Please refresh and try again.');
        }
        return result[0];
      } else {
        const [created] = await tx
          .insert(truckBookings)
          .values({ ...booking, status: 'draft', version: 1 })
          .returning();
        return created;
      }
    });
  }

  async getTruckBookingsByTeamAndRound(teamId: string, round: number, status?: string): Promise<TruckBooking[]> {
    const conditions = [
      eq(truckBookings.teamId, teamId),
      eq(truckBookings.round, round)
    ];
    if (status) {
      conditions.push(eq(truckBookings.status, status));
    }
    return db
      .select()
      .from(truckBookings)
      .where(and(...conditions));
  }

  async getTruckBookingsByGameAndRound(gameId: string, round: number): Promise<TruckBooking[]> {
    return db
      .select()
      .from(truckBookings)
      .where(and(eq(truckBookings.gameId, gameId), eq(truckBookings.round, round)));
  }

  async deleteTruckBooking(id: string): Promise<boolean> {
    const result = await db.delete(truckBookings).where(eq(truckBookings.id, id)).returning();
    return result.length > 0;
  }

  // Round Submissions
  async upsertRoundSubmission(submission: InsertRoundSubmission): Promise<RoundSubmission> {
    const existing = await db.query.roundSubmissions.findFirst({
      where: and(
        eq(roundSubmissions.teamId, submission.teamId),
        eq(roundSubmissions.round, submission.round)
      ),
    });

    if (existing) {
      const [updated] = await db
        .update(roundSubmissions)
        .set({
          ...submission,
          submittedAt: submission.submitted ? new Date() : existing.submittedAt
        })
        .where(eq(roundSubmissions.id, existing.id))
        .returning();
      return updated;
    } else {
      const [created] = await db
        .insert(roundSubmissions)
        .values({
          ...submission,
          submittedAt: submission.submitted ? new Date() : null
        })
        .returning();
      return created;
    }
  }

  async getRoundSubmissionByTeamAndRound(teamId: string, round: number): Promise<RoundSubmission | undefined> {
    const result = await db
      .select()
      .from(roundSubmissions)
      .where(and(eq(roundSubmissions.teamId, teamId), eq(roundSubmissions.round, round)));
    return result[0];
  }

  async getRoundSubmissionsByGameAndRound(gameId: string, round: number): Promise<RoundSubmission[]> {
    return db
      .select()
      .from(roundSubmissions)
      .where(and(eq(roundSubmissions.gameId, gameId), eq(roundSubmissions.round, round)));
  }

  // Submit all team decisions for a round (change status from draft to submitted)
  async submitTeamRoundDecisions(teamId: string, round: number): Promise<{
    forecasts: number;
    pricing: number;
    distribution: number;
    production: number;
    trucks: number;
  }> {
    return await db.transaction(async (tx) => {
      // Update all draft decisions to submitted status
      const forecastsUpdated = await tx.update(forecasts)
        .set({ status: 'submitted' })
        .where(and(
          eq(forecasts.teamId, teamId),
          eq(forecasts.round, round),
          eq(forecasts.status, 'draft')
        ))
        .returning();

      const pricingUpdated = await tx.update(pricing)
        .set({ status: 'submitted' })
        .where(and(
          eq(pricing.teamId, teamId),
          eq(pricing.round, round),
          eq(pricing.status, 'draft')
        ))
        .returning();

      const distributionUpdated = await tx.update(distribution)
        .set({ status: 'submitted' })
        .where(and(
          eq(distribution.teamId, teamId),
          eq(distribution.round, round),
          eq(distribution.status, 'draft')
        ))
        .returning();

      const productionUpdated = await tx.update(productionDecisions)
        .set({ status: 'submitted' })
        .where(and(
          eq(productionDecisions.teamId, teamId),
          eq(productionDecisions.round, round),
          eq(productionDecisions.status, 'draft')
        ))
        .returning();

      const trucksUpdated = await tx.update(truckBookings)
        .set({ status: 'submitted' })
        .where(and(
          eq(truckBookings.teamId, teamId),
          eq(truckBookings.round, round),
          eq(truckBookings.status, 'draft')
        ))
        .returning();

      return {
        forecasts: forecastsUpdated.length,
        pricing: pricingUpdated.length,
        distribution: distributionUpdated.length,
        production: productionUpdated.length,
        trucks: trucksUpdated.length,
      };
    });
  }

  // Location Diagram State
  async upsertLocationDiagramState(state: InsertLocationDiagramState): Promise<LocationDiagramState> {
    const existing = await db.query.locationDiagramState.findFirst({
      where: and(
        eq(locationDiagramState.gameId, state.gameId),
        eq(locationDiagramState.locationId, state.locationId)
      ),
    });

    if (existing) {
      const [updated] = await db
        .update(locationDiagramState)
        .set({
          ...state,
          updatedAt: new Date()
        })
        .where(eq(locationDiagramState.id, existing.id))
        .returning();
      return updated;
    } else {
      const [created] = await db
        .insert(locationDiagramState)
        .values(state)
        .returning();
      return created;
    }
  }

  async getLocationDiagramStatesByGame(gameId: string): Promise<LocationDiagramState[]> {
    return db
      .select()
      .from(locationDiagramState)
      .where(eq(locationDiagramState.gameId, gameId));
  }

  // Round Publications
  // For now, use in-memory storage for round publications
  private roundPublications = new Map<string, { gameId: string; round: number; isPublished: boolean; publishedBy: string | null; publishedAt: Date | null }>();
  
  async upsertRoundPublication(publication: any): Promise<any> {
    const key = `${publication.gameId}-${publication.round}`;
    const existing = this.roundPublications.get(key);
    
    const updated = {
      gameId: publication.gameId,
      round: publication.round,
      isPublished: publication.isPublished,
      publishedBy: publication.publishedBy,
      publishedAt: publication.isPublished ? new Date() : (existing?.publishedAt || null)
    };
    
    this.roundPublications.set(key, updated);
    return updated;
  }

  async getRoundPublicationStatus(gameId: string, round: number): Promise<boolean> {
    const key = `${gameId}-${round}`;
    const publication = this.roundPublications.get(key);
    
    // Check if Round 1 results exist for this game
    if (round === 1) {
      const results = await db
        .select()
        .from(roundResults)
        .where(and(
          eq(roundResults.gameId, gameId),
          eq(roundResults.round, round)
        ))
        .limit(1);
      
      // If Round 1 results exist, they are always published
      if (results.length > 0) {
        return true;
      }
    }
    
    return publication?.isPublished || false;
  }

  async getPublishedRoundsByGame(gameId: string): Promise<number[]> {
    const publishedRounds: number[] = [];
    
    // Check for round 1 results
    const round1Results = await db
      .select()
      .from(roundResults)
      .where(and(
        eq(roundResults.gameId, gameId),
        eq(roundResults.round, 1)
      ))
      .limit(1);
    
    if (round1Results.length > 0) {
      publishedRounds.push(1);
    }
    
    // Check for other published rounds
    for (const [key, publication] of Array.from(this.roundPublications.entries())) {
      if (publication.gameId === gameId && publication.isPublished && !publishedRounds.includes(publication.round)) {
        publishedRounds.push(publication.round);
      }
    }
    
    return publishedRounds.sort((a, b) => a - b);
  }
}
