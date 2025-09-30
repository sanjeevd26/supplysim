import { 
  type User, type InsertUser,
  type Game, type InsertGame,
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
  users, games, teams, participants, forecasts, pricing, distribution,
  roundResults, regions, categories, products, locations, productionLines,
  routes, salesHistory
} from "@shared/schema";
import { db } from "./db";
import { eq, and } from "drizzle-orm";
import type { IStorage } from "./storage";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { Pool } from "@neondatabase/serverless";
import { generateNamesForGame } from "@shared/nameGenerator";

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

  async updateParticipant(id: string, updates: Partial<Participant>): Promise<Participant | undefined> {
    const result = await db.update(participants)
      .set(updates)
      .where(eq(participants.id, id))
      .returning();
    return result[0];
  }

  async upsertForecast(forecast: InsertForecast): Promise<Forecast> {
    const existing = await db.select().from(forecasts).where(
      and(
        eq(forecasts.teamId, forecast.teamId),
        eq(forecasts.round, forecast.round),
        eq(forecasts.region, forecast.region),
        eq(forecasts.depot, forecast.depot),
        eq(forecasts.product, forecast.product)
      )
    );

    if (existing.length > 0) {
      const result = await db.update(forecasts)
        .set(forecast)
        .where(eq(forecasts.id, existing[0].id))
        .returning();
      return result[0];
    } else {
      const result = await db.insert(forecasts).values(forecast).returning();
      return result[0];
    }
  }

  async getForecastsByTeamAndRound(teamId: string, round: number): Promise<Forecast[]> {
    return db.select().from(forecasts).where(
      and(
        eq(forecasts.teamId, teamId),
        eq(forecasts.round, round)
      )
    );
  }

  async getForecastsByGameAndRound(gameId: string, round: number): Promise<Forecast[]> {
    return db.select().from(forecasts).where(
      and(
        eq(forecasts.gameId, gameId),
        eq(forecasts.round, round)
      )
    );
  }

  async upsertPricing(pricingData: InsertPricing): Promise<Pricing> {
    const existing = await db.select().from(pricing).where(
      and(
        eq(pricing.teamId, pricingData.teamId),
        eq(pricing.round, pricingData.round),
        eq(pricing.region, pricingData.region),
        eq(pricing.product, pricingData.product)
      )
    );

    if (existing.length > 0) {
      const result = await db.update(pricing)
        .set(pricingData)
        .where(eq(pricing.id, existing[0].id))
        .returning();
      return result[0];
    } else {
      const result = await db.insert(pricing).values(pricingData).returning();
      return result[0];
    }
  }

  async getPricingByTeamAndRound(teamId: string, round: number): Promise<Pricing[]> {
    return db.select().from(pricing).where(
      and(
        eq(pricing.teamId, teamId),
        eq(pricing.round, round)
      )
    );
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
    const existing = await db.select().from(distribution).where(
      and(
        eq(distribution.teamId, distributionData.teamId),
        eq(distribution.round, distributionData.round),
        eq(distribution.fromLocation, distributionData.fromLocation),
        eq(distribution.toLocation, distributionData.toLocation)
      )
    );

    if (existing.length > 0) {
      const result = await db.update(distribution)
        .set(distributionData)
        .where(eq(distribution.id, existing[0].id))
        .returning();
      return result[0];
    } else {
      const result = await db.insert(distribution).values(distributionData).returning();
      return result[0];
    }
  }

  async getDistributionByTeamAndRound(teamId: string, round: number): Promise<Distribution[]> {
    return db.select().from(distribution).where(
      and(
        eq(distribution.teamId, teamId),
        eq(distribution.round, round)
      )
    );
  }

  async getDistributionByGameAndRound(gameId: string, round: number): Promise<Distribution[]> {
    return db.select().from(distribution).where(
      and(
        eq(distribution.gameId, gameId),
        eq(distribution.round, round)
      )
    );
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

  async seedSupplyChainForGame(gameId: string): Promise<void> {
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
      const palletSizes = [120, 100, 140, 160, 150, 130];
      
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
    
    // Add factories
    generatedNames.factories.forEach(factory => {
      const regionId = factory.regionIndex === 0 ? region0.id : region1.id;
      const isDeveloped = factory.regionIndex === 0;
      locationsToCreate.push({
        gameId,
        regionId,
        name: factory.name,
        type: "factory",
        storageCostPerPalletPerTDP: isDeveloped ? 2.5 : 1.8,
        capacity: factory.productsCategory === 'Personal Care' ? (isDeveloped ? 5000 : 6000) : (isDeveloped ? 4000 : 5000)
      });
    });
    
    // Add hubs
    generatedNames.hubs.forEach(hub => {
      const regionId = hub.regionIndex === 0 ? region0.id : region1.id;
      const isDeveloped = hub.regionIndex === 0;
      locationsToCreate.push({
        gameId,
        regionId,
        name: hub.name,
        type: "hub",
        storageCostPerPalletPerTDP: isDeveloped ? 3.0 : 2.2,
        capacity: isDeveloped ? 3000 : 4000
      });
    });
    
    // Add depots
    generatedNames.depots.forEach(depot => {
      const regionId = depot.regionIndex === 0 ? region0.id : region1.id;
      const isDeveloped = depot.regionIndex === 0;
      locationsToCreate.push({
        gameId,
        regionId,
        name: depot.name,
        type: "depot",
        storageCostPerPalletPerTDP: isDeveloped ? 3.5 : 2.5,
        capacity: isDeveloped ? 2000 : 2500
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

    // Create production lines based on factory type
    factories.forEach((factory, idx) => {
      const factoryInfo = generatedNames.factories[idx];
      const isDeveloped = factoryInfo.regionIndex === 0;
      
      if (factoryInfo.productsCategory === 'Personal Care') {
        // Personal Care factory - produce 2-3 personal care products
        productionLinesToCreate.push({
          gameId,
          factoryId: factory.id,
          name: "PL1",
          capacityPerTDP: isDeveloped ? 8000 : 9000,
          productIds: personalCareProducts.slice(0, 2).map(p => p.id),
          changeoverCost: isDeveloped ? 5000 : 4000,
          efficiencyLoss: isDeveloped ? 0.05 : 0.04
        });
        if (personalCareProducts.length > 2) {
          productionLinesToCreate.push({
            gameId,
            factoryId: factory.id,
            name: "PL2",
            capacityPerTDP: isDeveloped ? 7500 : 8500,
            productIds: [personalCareProducts[2].id, nutritionProducts[0]?.id].filter(Boolean),
            changeoverCost: isDeveloped ? 4500 : 4500,
            efficiencyLoss: isDeveloped ? 0.05 : 0.04
          });
        }
      } else {
        // Nutrition factory - produce nutrition products
        productionLinesToCreate.push({
          gameId,
          factoryId: factory.id,
          name: "PL1",
          capacityPerTDP: isDeveloped ? 8000 : 9000,
          productIds: nutritionProducts.slice(0, 2).map(p => p.id),
          changeoverCost: isDeveloped ? 5000 : 4000,
          efficiencyLoss: isDeveloped ? 0.05 : 0.04
        });
        if (nutritionProducts.length > 2) {
          productionLinesToCreate.push({
            gameId,
            factoryId: factory.id,
            name: "PL2",
            capacityPerTDP: isDeveloped ? 7500 : 8500,
            productIds: [nutritionProducts[2]?.id, personalCareProducts[0]?.id].filter(Boolean),
            changeoverCost: isDeveloped ? 4500 : 4500,
            efficiencyLoss: isDeveloped ? 0.05 : 0.04
          });
        }
      }
    });

    await Promise.all(
      productionLinesToCreate.map(pl => this.createProductionLine(pl))
    );

    const routesToCreate: InsertRoute[] = [];
    
    factories.forEach(factory => {
      hubs.forEach(hub => {
        if (factory.regionId === hub.regionId) {
          routesToCreate.push({
            gameId,
            fromLocationId: factory.id,
            toLocationId: hub.id,
            leadTimeTDPs: 1,
            truck30Cost: 800,
            truck60Cost: 1400,
            truck30Efficiency: 0.95,
            truck60Efficiency: 0.90
          });
        }
      });
    });

    const depots = createdLocations.filter(l => l.type === 'depot');
    hubs.forEach(hub => {
      depots.forEach(depot => {
        if (hub.regionId === depot.regionId) {
          routesToCreate.push({
            gameId,
            fromLocationId: hub.id,
            toLocationId: depot.id,
            leadTimeTDPs: 1,
            truck30Cost: 600,
            truck60Cost: 1100,
            truck30Efficiency: 0.95,
            truck60Efficiency: 0.90
          });
        }
      });
    });

    await Promise.all(
      routesToCreate.map(r => this.createRoute(r))
    );

    // Generate TDP-level sales history at Depot-Product granularity
    const salesHistoryToCreate: InsertSalesHistory[] = [];
    const currentYear = new Date().getFullYear();
    const baseYear = currentYear - 3;

    for (let year = baseYear; year < currentYear; year++) {
      for (let month = 1; month <= 12; month++) {
        for (let tdp = 1; tdp <= 3; tdp++) {
          for (const product of createdProducts) {
            for (const depot of depots) {
              const monthsSinceStart = (year - baseYear) * 12 + (month - 1);
              
              // Determine region for this depot
              const depotRegion = createdRegions.find(r => r.id === depot.regionId);
              const isNovaria = depotRegion?.name === "Novaria";
              
              // Base units per TDP per depot (approximately 1/3 of monthly regional demand distributed across depots)
              let baseUnitsPerTDP = 0;
              if (isNovaria) {
                if (product.name === "Avion") baseUnitsPerTDP = 2000;
                else if (product.name === "Harmonia") baseUnitsPerTDP = 1800;
                else if (product.name === "Renara") baseUnitsPerTDP = 2200;
                else if (product.name === "Nutron") baseUnitsPerTDP = 2400;
                else if (product.name === "SuperFuel") baseUnitsPerTDP = 2100;
                else if (product.name === "VitaMax") baseUnitsPerTDP = 1900;
              } else {
                if (product.name === "Avion") baseUnitsPerTDP = 2800;
                else if (product.name === "Harmonia") baseUnitsPerTDP = 2500;
                else if (product.name === "Renara") baseUnitsPerTDP = 3100;
                else if (product.name === "Nutron") baseUnitsPerTDP = 3300;
                else if (product.name === "SuperFuel") baseUnitsPerTDP = 2900;
                else if (product.name === "VitaMax") baseUnitsPerTDP = 2700;
              }

              const growthRate = depotRegion?.marketType === "developed" ? 0.02 : 0.08;
              const growthFactor = Math.pow(1 + growthRate, monthsSinceStart / 12);
              
              // Seasonality varies by month
              const seasonality = 1 + 0.1 * Math.sin((month - 1) * Math.PI / 6);
              
              // TDP variation (TDP1 slightly higher, TDP3 slightly lower)
              const tdpFactor = tdp === 1 ? 1.05 : tdp === 3 ? 0.95 : 1.0;
              
              // Random variation
              const randomVariation = 0.85 + Math.random() * 0.3;
              
              const units = Math.round(baseUnitsPerTDP * growthFactor * seasonality * tdpFactor * randomVariation);
              const revenue = units * product.basePrice;

              salesHistoryToCreate.push({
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

    await Promise.all(
      salesHistoryToCreate.map(sh => this.createSalesHistory(sh))
    );
  }
}
