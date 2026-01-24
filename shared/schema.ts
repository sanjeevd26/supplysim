import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, boolean, jsonb, timestamp, real } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Users table
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  email: text("email"),
  password: text("password").notNull(),
  role: text("role").notNull().default('player'), // admin or player
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const userRoleEnum = z.enum(['admin', 'player']);

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
}).extend({
  role: userRoleEnum.optional(),
  email: z.preprocess(
    (val) => (val === "" ? undefined : val),
    z.string().email("Invalid email address").optional()
  ),
  username: z.string().min(3, "Username must be at least 3 characters"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

// Games table
export const games = pgTable("games", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  adminEmail: text("admin_email"),
  totalTeams: integer("total_teams").notNull().default(8),
  humanTeams: integer("human_teams").notNull().default(1),
  currentRound: integer("current_round").notNull().default(1),
  totalRounds: integer("total_rounds").notNull().default(12),
  roundDurationMinutes: integer("round_duration_minutes").notNull().default(1440), // default 1 day
  status: text("status").notNull().default('waiting'), // waiting, in-progress, completed
  configurationStatus: text("configuration_status").notNull().default('draft'), // draft, configured, finalized
  roundStatus: text("round_status").notNull().default('briefing'), // briefing, decision, locked, results
  roundStartedAt: timestamp("round_started_at"),
  roundEndsAt: timestamp("round_ends_at"),
  isTimerPaused: boolean("is_timer_paused").notNull().default(false),
  pausedTimeRemaining: integer("paused_time_remaining"), // milliseconds remaining when paused
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const gameStatusEnum = z.enum(['waiting', 'in-progress', 'completed']);
export const configurationStatusEnum = z.enum(['draft', 'configured', 'finalized']);
export const roundStatusEnum = z.enum(['briefing', 'decision', 'locked', 'admin_review', 'results']);

export const insertGameSchema = createInsertSchema(games).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  status: gameStatusEnum.optional(),
  configurationStatus: configurationStatusEnum.optional(),
  roundStatus: roundStatusEnum.optional(),
  roundDurationMinutes: z.number().min(120, "Minimum round duration is 2 hours").max(10080, "Maximum round duration is 7 days").optional(),
  adminEmail: z.preprocess(
    (val) => (val === "" ? undefined : val),
    z.string().email("Invalid admin email").optional()
  ),
  totalTeams: z.number().min(4, "Must have at least 4 teams").max(8, "Maximum 8 teams"),
  humanTeams: z.number().min(0, "Human teams must be 0 or more").max(8, "Cannot exceed total teams"),
  totalRounds: z.number().refine((val) => [3, 6, 9, 12].includes(val), {
    message: "Total rounds must be 3, 6, 9, or 12",
  }).optional(),
});

export type InsertGame = z.infer<typeof insertGameSchema>;
export type Game = typeof games.$inferSelect;

// Schema for human team configuration during game setup
export const humanTeamConfigSchema = z.object({
  tempId: z.string().optional(), // Temporary ID from frontend for player-team mapping
  teamName: z.string().min(1, "Team name is required"),
  email: z.preprocess(
    (val) => (val === "" ? undefined : val),
    z.string().email("Invalid email address").optional()
  ),
});

export type HumanTeamConfig = z.infer<typeof humanTeamConfigSchema>;

// Schema for game setup request
export const gameSetupSchema = insertGameSchema.extend({
  humanTeamConfigs: z.array(humanTeamConfigSchema).optional().default([]),
});

export type GameSetup = z.infer<typeof gameSetupSchema>;

// Game Templates table
export const gameTemplates = pgTable("game_templates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description"),
  createdBy: varchar("created_by").notNull().references(() => users.id, { onDelete: 'cascade' }),
  configuration: jsonb("configuration").notNull(), // Stores game setup configuration
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertGameTemplateSchema = createInsertSchema(gameTemplates).omit({
  id: true,
  createdAt: true,
});

export type InsertGameTemplate = z.infer<typeof insertGameTemplateSchema>;
export type GameTemplate = typeof gameTemplates.$inferSelect;

// AI personality and difficulty enums - 4 Human-like AI Agent Types
export const aiPersonalityEnum = z.enum([
  'cautious_analyst',    // Conservative, data-driven, methodical planner
  'bold_dominator',      // Aggressive market controller, high ambition
  'adaptive_balancer',   // Flexible strategist, responds to market shifts
  'creative_maverick',   // Unconventional thinker, experimental approaches
  // Legacy types for backwards compatibility
  'cost_minimizer', 'revenue_maximizer', 'balanced', 'risk_taker', 'service_focused'
]);
export const aiDifficultyEnum = z.enum(['easy', 'medium', 'hard', 'expert']);

export type AIPersonality = z.infer<typeof aiPersonalityEnum>;
export type AIDifficulty = z.infer<typeof aiDifficultyEnum>;

// AI Agent personality descriptions with human-like characteristics
export const AI_PERSONALITY_DESCRIPTIONS: Record<string, { name: string; description: string; traits: string }> = {
  cautious_analyst: {
    name: "The Cautious Analyst",
    description: "Conservative, data-driven strategist who prioritizes stability over rapid growth.",
    traits: "Behavior: Conservative | Ambition: Moderate | Intelligence: Analytical | Confidence: Medium"
  },
  bold_dominator: {
    name: "The Bold Dominator", 
    description: "Aggressive market controller who plays to WIN at all costs.",
    traits: "Behavior: Aggressive | Ambition: Very High | Intelligence: Street Smart | Confidence: Overconfident"
  },
  adaptive_balancer: {
    name: "The Adaptive Balancer",
    description: "Flexible strategist who reads the market and adapts to changing conditions.",
    traits: "Behavior: Adaptive | Ambition: High | Intelligence: Well Rounded | Confidence: High"
  },
  creative_maverick: {
    name: "The Creative Maverick",
    description: "Unconventional thinker who finds unique competitive advantages.",
    traits: "Behavior: Experimental | Ambition: High | Intelligence: Creative | Confidence: Variable"
  },
  // Legacy mappings
  cost_minimizer: { name: "The Cautious Analyst", description: "Maps to Cautious Analyst", traits: "Legacy type" },
  revenue_maximizer: { name: "The Bold Dominator", description: "Maps to Bold Dominator", traits: "Legacy type" },
  balanced: { name: "The Adaptive Balancer", description: "Maps to Adaptive Balancer", traits: "Legacy type" },
  risk_taker: { name: "The Creative Maverick", description: "Maps to Creative Maverick", traits: "Legacy type" },
  service_focused: { name: "The Cautious Analyst", description: "Maps to Cautious Analyst", traits: "Legacy type" }
};

// Teams table
export const teams = pgTable("teams", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  gameId: varchar("game_id").notNull().references(() => games.id, { onDelete: 'cascade' }),
  teamName: text("team_name").notNull(),
  email: text("email"), // for human teams
  password: text("password"), // hashed password for team login (enables multiple players with same credentials)
  isAI: boolean("is_ai").notNull().default(false),
  aiPersonality: text("ai_personality"), // cost_minimizer, revenue_maximizer, balanced, risk_taker, service_focused
  aiDifficulty: text("ai_difficulty"), // easy, medium, hard, expert
  score: integer("score").notNull().default(0),
  cumulativeScore: real("cumulative_score").notNull().default(0),
  revenue: real("revenue").notNull().default(0),
  serviceLevel: real("service_level").notNull().default(0),
  forecastAccuracy: real("forecast_accuracy").notNull().default(0),
  inventoryCost: real("inventory_cost").notNull().default(0),
  grossMargin: real("gross_margin").notNull().default(0),
  daysOnHand: real("days_on_hand").notNull().default(0),
  marketShare: real("market_share").notNull().default(0),
  capacityUtilization: real("capacity_utilization").notNull().default(0),
  projectedServiceLevel: real("projected_service_level").notNull().default(0),
  truckUtilization: real("truck_utilization").notNull().default(0),
  spotReliance: real("spot_reliance").notNull().default(0),
});

export const insertTeamSchema = createInsertSchema(teams).omit({
  id: true,
}).extend({
  email: z.string().email("Invalid team email").optional(),
  aiPersonality: aiPersonalityEnum.optional(),
  aiDifficulty: aiDifficultyEnum.optional(),
});

export type InsertTeam = z.infer<typeof insertTeamSchema>;
export type Team = typeof teams.$inferSelect;

// Team login schema
export const teamLoginSchema = z.object({
  gameId: z.string().min(1, "Game ID is required"),
  teamName: z.string().min(1, "Team name is required"),
  password: z.string().min(1, "Password is required"),
});

export type TeamLogin = z.infer<typeof teamLoginSchema>;

// Password change schemas
export const changeUserPasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(6, "New password must be at least 6 characters"),
});

export const changeTeamPasswordSchema = z.object({
  teamId: z.string().min(1, "Team ID is required"),
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(6, "New password must be at least 6 characters"),
});

export type ChangeUserPassword = z.infer<typeof changeUserPasswordSchema>;
export type ChangeTeamPassword = z.infer<typeof changeTeamPasswordSchema>;

// Participants table - tracks which users are in which teams
export const participants = pgTable("participants", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  gameId: varchar("game_id").notNull().references(() => games.id, { onDelete: 'cascade' }),
  teamId: varchar("team_id").notNull().references(() => teams.id, { onDelete: 'cascade' }),
  userId: varchar("user_id").references(() => users.id, { onDelete: 'cascade' }), // nullable for guest players
  playerName: text("player_name").notNull(),
  ready: boolean("ready").notNull().default(false),
  joinedAt: timestamp("joined_at").notNull().defaultNow(),
});

export const insertParticipantSchema = createInsertSchema(participants).omit({
  id: true,
  joinedAt: true,
});

export type InsertParticipant = z.infer<typeof insertParticipantSchema>;
export type Participant = typeof participants.$inferSelect;

// Forecast decisions
export const forecasts = pgTable("forecasts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  teamId: varchar("team_id").notNull().references(() => teams.id, { onDelete: 'cascade' }),
  gameId: varchar("game_id").notNull().references(() => games.id, { onDelete: 'cascade' }),
  userId: varchar("user_id").references(() => users.id, { onDelete: 'cascade' }),
  round: integer("round").notNull(),
  region: text("region").notNull(),
  depot: text("depot").notNull(),
  product: text("product").notNull(),
  tdp1: integer("tdp1").notNull().default(0),
  tdp2: integer("tdp2").notNull().default(0),
  tdp3: integer("tdp3").notNull().default(0),
  tdp4: integer("tdp4").notNull().default(0),
  tdp5: integer("tdp5").notNull().default(0),
  tdp6: integer("tdp6").notNull().default(0),
  tdp7: integer("tdp7").notNull().default(0),
  tdp8: integer("tdp8").notNull().default(0),
  tdp9: integer("tdp9").notNull().default(0),
  status: text("status").notNull().default('draft'),
  version: integer("version").notNull().default(1),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertForecastSchema = createInsertSchema(forecasts).omit({
  id: true,
  createdAt: true,
}).extend({
  tdp1: z.number().int("Forecast must be a whole number").min(0, "Forecast cannot be negative").max(1000000, "Forecast exceeds maximum limit"),
  tdp2: z.number().int("Forecast must be a whole number").min(0, "Forecast cannot be negative").max(1000000, "Forecast exceeds maximum limit"),
  tdp3: z.number().int("Forecast must be a whole number").min(0, "Forecast cannot be negative").max(1000000, "Forecast exceeds maximum limit"),
  tdp4: z.number().int("Forecast must be a whole number").min(0, "Forecast cannot be negative").max(1000000, "Forecast exceeds maximum limit"),
  tdp5: z.number().int("Forecast must be a whole number").min(0, "Forecast cannot be negative").max(1000000, "Forecast exceeds maximum limit"),
  tdp6: z.number().int("Forecast must be a whole number").min(0, "Forecast cannot be negative").max(1000000, "Forecast exceeds maximum limit"),
  tdp7: z.number().int("Forecast must be a whole number").min(0, "Forecast cannot be negative").max(1000000, "Forecast exceeds maximum limit"),
  tdp8: z.number().int("Forecast must be a whole number").min(0, "Forecast cannot be negative").max(1000000, "Forecast exceeds maximum limit"),
  tdp9: z.number().int("Forecast must be a whole number").min(0, "Forecast cannot be negative").max(1000000, "Forecast exceeds maximum limit"),
});

export type InsertForecast = z.infer<typeof insertForecastSchema>;
export type Forecast = typeof forecasts.$inferSelect;

// Pricing decisions
export const pricing = pgTable("pricing", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  teamId: varchar("team_id").notNull().references(() => teams.id, { onDelete: 'cascade' }),
  gameId: varchar("game_id").notNull().references(() => games.id, { onDelete: 'cascade' }),
  userId: varchar("user_id").references(() => users.id, { onDelete: 'cascade' }),
  round: integer("round").notNull(),
  region: text("region").notNull(),
  product: text("product").notNull(),
  price: real("price").notNull(),
  promotionBudget: real("promotion_budget").notNull().default(0),
  status: text("status").notNull().default('draft'),
  version: integer("version").notNull().default(1),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertPricingSchema = createInsertSchema(pricing).omit({
  id: true,
  createdAt: true,
}).extend({
  price: z.number()
    .positive("Price must be positive")
    .max(10000, "Price exceeds maximum limit")
    .refine(val => Number(val.toFixed(2)) === val, "Price can have maximum 2 decimal places"),
  promotionBudget: z.number()
    .int("Promotion budget must be a whole number")
    .min(0, "Promotion budget cannot be negative")
    .max(10000000, "Promotion budget exceeds maximum limit"),
});

export type InsertPricing = z.infer<typeof insertPricingSchema>;
export type Pricing = typeof pricing.$inferSelect;

// Distribution decisions
export const distribution = pgTable("distribution", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  teamId: varchar("team_id").notNull().references(() => teams.id, { onDelete: 'cascade' }),
  gameId: varchar("game_id").notNull().references(() => games.id, { onDelete: 'cascade' }),
  userId: varchar("user_id").references(() => users.id, { onDelete: 'cascade' }),
  round: integer("round").notNull(),
  priority: integer("priority").notNull().default(1), // 1, 2, 3... (lower = higher priority)
  tdp: integer("tdp").notNull(), // 1, 2, or 3
  regionId: varchar("region_id").references(() => regions.id, { onDelete: 'cascade' }),
  fromLocation: text("from_location").notNull(),
  toLocation: text("to_location").notNull(),
  fromLocationId: varchar("from_location_id").notNull().references(() => locations.id, { onDelete: 'cascade' }),
  toLocationId: varchar("to_location_id").notNull().references(() => locations.id, { onDelete: 'cascade' }),
  productId: varchar("product_id").notNull().references(() => products.id, { onDelete: 'cascade' }),
  quantityRequested: integer("quantity_requested").notNull(), // Units to ship
  truck30Count: integer("truck30_count").notNull().default(0),
  truck60Count: integer("truck60_count").notNull().default(0),
  status: text("status").notNull().default('draft'),
  version: integer("version").notNull().default(1),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertDistributionSchema = createInsertSchema(distribution).omit({
  id: true,
  createdAt: true,
}).extend({
  priority: z.number().int("Priority must be a whole number").min(1, "Priority must be at least 1").max(100, "Priority exceeds maximum limit"),
  tdp: z.number().int("TDP must be a whole number").min(1).max(3, "TDP must be 1, 2, or 3"),
  quantityRequested: z.number().int("Quantity must be a whole number").min(0, "Quantity cannot be negative").max(1000000, "Quantity exceeds maximum limit"),
  truck30Count: z.number().int("Truck count must be a whole number").min(0, "Truck count cannot be negative").max(100, "Truck count exceeds maximum limit"),
  truck60Count: z.number().int("Truck count must be a whole number").min(0, "Truck count cannot be negative").max(100, "Truck count exceeds maximum limit"),
});

export type InsertDistribution = z.infer<typeof insertDistributionSchema>;
export type Distribution = typeof distribution.$inferSelect;

// Production decisions
export const productionDecisions = pgTable("production_decisions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  teamId: varchar("team_id").notNull().references(() => teams.id, { onDelete: 'cascade' }),
  gameId: varchar("game_id").notNull().references(() => games.id, { onDelete: 'cascade' }),
  userId: varchar("user_id").references(() => users.id, { onDelete: 'cascade' }),
  round: integer("round").notNull(),
  productionLineId: varchar("production_line_id").notNull().references(() => productionLines.id, { onDelete: 'cascade' }),
  productId: varchar("product_id").notNull().references(() => products.id, { onDelete: 'cascade' }),
  tdp: integer("tdp").notNull(), // 1, 2, or 3
  quantity: integer("quantity").notNull(),
  priority: integer("priority").notNull(), // 1, 2, 3... (lower = higher priority)
  status: text("status").notNull().default('draft'),
  version: integer("version").notNull().default(1),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertProductionDecisionSchema = createInsertSchema(productionDecisions).omit({
  id: true,
  createdAt: true,
}).extend({
  quantity: z.number().int("Quantity must be a whole number").min(0, "Quantity cannot be negative").max(1000000, "Quantity exceeds maximum limit"),
  priority: z.number().int("Priority must be a whole number").min(1, "Priority must be at least 1").max(100, "Priority exceeds maximum limit"),
  tdp: z.number().int("TDP must be a whole number").min(1).max(3, "TDP must be 1, 2, or 3"),
});

export type InsertProductionDecision = z.infer<typeof insertProductionDecisionSchema>;
export type ProductionDecision = typeof productionDecisions.$inferSelect;

// Factory inventory (tracks production output with lead time)
export const factoryInventory = pgTable("factory_inventory", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  teamId: varchar("team_id").notNull().references(() => teams.id, { onDelete: 'cascade' }),
  gameId: varchar("game_id").notNull().references(() => games.id, { onDelete: 'cascade' }),
  factoryId: varchar("factory_id").notNull().references(() => locations.id, { onDelete: 'cascade' }),
  productId: varchar("product_id").notNull().references(() => products.id, { onDelete: 'cascade' }),
  round: integer("round").notNull(),
  tdp: integer("tdp").notNull(), // TDP when production completes
  quantity: integer("quantity").notNull(), // Units available
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertFactoryInventorySchema = createInsertSchema(factoryInventory).omit({
  id: true,
  createdAt: true,
}).extend({
  quantity: z.number().min(0, "Quantity cannot be negative"),
  tdp: z.number().min(1).max(3, "TDP must be 1, 2, or 3"),
});

export type InsertFactoryInventory = z.infer<typeof insertFactoryInventorySchema>;
export type FactoryInventory = typeof factoryInventory.$inferSelect;

// Production Results (tracks actual production output for validation and analytics)
export const productionResults = pgTable("production_results", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  gameId: varchar("game_id").notNull().references(() => games.id, { onDelete: 'cascade' }),
  teamId: varchar("team_id").notNull().references(() => teams.id, { onDelete: 'cascade' }),
  round: integer("round").notNull(),
  tdp: integer("tdp").notNull(), // TDP when production executed
  productionLineId: varchar("production_line_id").notNull().references(() => productionLines.id, { onDelete: 'cascade' }),
  factoryId: varchar("factory_id").notNull().references(() => locations.id, { onDelete: 'cascade' }),
  productId: varchar("product_id").notNull().references(() => products.id, { onDelete: 'cascade' }),
  plannedQuantity: integer("planned_quantity").notNull(), // What was requested
  producedQuantity: integer("produced_quantity").notNull(), // What was actually produced
  efficiencyLoss: real("efficiency_loss").notNull().default(0), // Percentage loss from capacity constraints
  changeoverApplied: boolean("changeover_applied").notNull().default(false), // Whether 3% changeover penalty was applied
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertProductionResultSchema = createInsertSchema(productionResults).omit({
  id: true,
  createdAt: true,
}).extend({
  tdp: z.number().min(1).max(3, "TDP must be 1, 2, or 3"),
  plannedQuantity: z.number().min(0, "Planned quantity cannot be negative"),
  producedQuantity: z.number().min(0, "Produced quantity cannot be negative"),
  efficiencyLoss: z.number().min(0).max(100, "Efficiency loss must be between 0 and 100"),
});

export type InsertProductionResult = z.infer<typeof insertProductionResultSchema>;
export type ProductionResult = typeof productionResults.$inferSelect;

// Distribution Results (tracks actual distribution shipment outcomes)
export const distributionResults = pgTable("distribution_results", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  gameId: varchar("game_id").notNull().references(() => games.id, { onDelete: 'cascade' }),
  teamId: varchar("team_id").notNull().references(() => teams.id, { onDelete: 'cascade' }),
  round: integer("round").notNull(),
  tdp: integer("tdp").notNull(),
  fromLocationId: varchar("from_location_id").notNull().references(() => locations.id, { onDelete: 'cascade' }),
  toLocationId: varchar("to_location_id").notNull().references(() => locations.id, { onDelete: 'cascade' }),
  productId: varchar("product_id").notNull().references(() => products.id, { onDelete: 'cascade' }),
  quantityRequested: integer("quantity_requested").notNull(),
  quantityAvailable: integer("quantity_available").notNull(),
  quantityShipped: integer("quantity_shipped").notNull(),
  quantityArriving: integer("quantity_arriving").notNull(),
  inTransitLoss: real("in_transit_loss").notNull(), // Percentage 1-3%
  requestedTruck30: integer("requested_truck30").notNull(),
  requestedTruck60: integer("requested_truck60").notNull(),
  actualTruck30Used: integer("actual_truck30_used").notNull(),
  actualTruck60Used: integer("actual_truck60_used").notNull(),
  spotBookedTruck30: integer("spot_booked_truck30").notNull(),
  spotBookedTruck60: integer("spot_booked_truck60").notNull(),
  trucking30Cost: real("trucking30_cost").notNull(),
  trucking60Cost: real("trucking60_cost").notNull(),
  spotTrucking30Cost: real("spot_trucking30_cost").notNull(),
  spotTrucking60Cost: real("spot_trucking60_cost").notNull(),
  totalTruckingCost: real("total_trucking_cost").notNull(),
  fulfilled: boolean("fulfilled").notNull(),
  inventoryShortfall: integer("inventory_shortfall").notNull(),
  truckingShortfall: integer("trucking_shortfall").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertDistributionResultSchema = createInsertSchema(distributionResults).omit({
  id: true,
  createdAt: true,
}).extend({
  tdp: z.number().min(1).max(3, "TDP must be 1, 2, or 3"),
  quantityRequested: z.number().min(0),
  quantityAvailable: z.number().min(0),
  quantityShipped: z.number().min(0),
  quantityArriving: z.number().min(0),
  inTransitLoss: z.number().min(0).max(100),
});

export type InsertDistributionResult = z.infer<typeof insertDistributionResultSchema>;
export type DistributionResultDB = typeof distributionResults.$inferSelect;

// Sales Results (tracks demand fulfillment and lost sales)
export const salesResults = pgTable("sales_results", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  gameId: varchar("game_id").notNull().references(() => games.id, { onDelete: 'cascade' }),
  teamId: varchar("team_id").notNull().references(() => teams.id, { onDelete: 'cascade' }),
  round: integer("round").notNull(),
  tdp: integer("tdp").notNull(),
  depotId: varchar("depot_id").notNull().references(() => locations.id, { onDelete: 'cascade' }),
  productId: varchar("product_id").notNull().references(() => products.id, { onDelete: 'cascade' }),
  demandedUnits: integer("demanded_units").notNull(),
  fulfilledUnits: integer("fulfilled_units").notNull(),
  lostSales: integer("lost_sales").notNull(),
  revenue: real("revenue").notNull(),
  price: real("price").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertSalesResultSchema = createInsertSchema(salesResults).omit({
  id: true,
  createdAt: true,
}).extend({
  tdp: z.number().min(1).max(3, "TDP must be 1, 2, or 3"),
  demandedUnits: z.number().min(0),
  fulfilledUnits: z.number().min(0),
  lostSales: z.number().min(0),
  revenue: z.number().min(0),
  price: z.number().min(0),
});

export type InsertSalesResult = z.infer<typeof insertSalesResultSchema>;
export type SalesResultDB = typeof salesResults.$inferSelect;

// Location Inventory (Hubs and Depots - tracks inventory after distribution)
export const locationInventory = pgTable("location_inventory", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  teamId: varchar("team_id").notNull().references(() => teams.id, { onDelete: 'cascade' }),
  gameId: varchar("game_id").notNull().references(() => games.id, { onDelete: 'cascade' }),
  locationId: varchar("location_id").notNull().references(() => locations.id, { onDelete: 'cascade' }),
  productId: varchar("product_id").notNull().references(() => products.id, { onDelete: 'cascade' }),
  round: integer("round").notNull(),
  tdp: integer("tdp").notNull(), // 1, 2, or 3
  quantity: integer("quantity").notNull(), // units available
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertLocationInventorySchema = createInsertSchema(locationInventory).omit({
  id: true,
  createdAt: true,
}).extend({
  tdp: z.number().min(1).max(3),
  quantity: z.number().min(0),
});

export type InsertLocationInventory = z.infer<typeof insertLocationInventorySchema>;
export type LocationInventory = typeof locationInventory.$inferSelect;

// Round results
export const roundResults = pgTable("round_results", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  teamId: varchar("team_id").notNull().references(() => teams.id, { onDelete: 'cascade' }),
  gameId: varchar("game_id").notNull().references(() => games.id, { onDelete: 'cascade' }),
  round: integer("round").notNull(),
  revenue: real("revenue").notNull(),
  cogs: real("cogs").notNull(),
  productionCost: real("production_cost").notNull().default(0),
  fixedCost: real("fixed_cost").notNull().default(0),
  serviceLevel: real("service_level").notNull(),
  forecastAccuracy: real("forecast_accuracy").notNull().default(0),
  inventoryCost: real("inventory_cost").notNull(),
  distributionCost: real("distribution_cost").notNull(),
  grossProfit: real("gross_profit").notNull(),
  grossMargin: real("gross_margin").notNull(),
  daysOnHand: real("days_on_hand").notNull().default(0),
  marketShare: real("market_share").notNull().default(0),
  capacityUtilization: real("capacity_utilization").notNull().default(0),
  projectedServiceLevel: real("projected_service_level").notNull().default(0),
  truckUtilization: real("truck_utilization").notNull().default(0),
  spotReliance: real("spot_reliance").notNull().default(0),
  score: integer("score").notNull(),
  zScore: real("z_score").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertRoundResultSchema = createInsertSchema(roundResults).omit({
  id: true,
  createdAt: true,
});

export type InsertRoundResult = z.infer<typeof insertRoundResultSchema>;
export type RoundResult = typeof roundResults.$inferSelect;

// Supply Chain Configuration Tables

// Regions
export const regions = pgTable("regions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  gameId: varchar("game_id").notNull().references(() => games.id, { onDelete: 'cascade' }),
  name: text("name").notNull(),
  capital: text("capital").notNull(),
  area: integer("area").notNull(), // sq. km
  population: integer("population").notNull(),
  gdp: real("gdp").notNull(), // in billions
  perCapitaIncome: real("per_capita_income").notNull(),
  unemploymentRate: real("unemployment_rate").notNull(),
  marketType: text("market_type").notNull(), // developed, emerging
});

export const insertRegionSchema = createInsertSchema(regions).omit({
  id: true,
});

export type InsertRegion = z.infer<typeof insertRegionSchema>;
export type Region = typeof regions.$inferSelect;

// Categories
export const categories = pgTable("categories", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  gameId: varchar("game_id").notNull().references(() => games.id, { onDelete: 'cascade' }),
  name: text("name").notNull(),
  description: text("description"),
});

export const insertCategorySchema = createInsertSchema(categories).omit({
  id: true,
});

export type InsertCategory = z.infer<typeof insertCategorySchema>;
export type Category = typeof categories.$inferSelect;

// Products
export const products = pgTable("products", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  gameId: varchar("game_id").notNull().references(() => games.id, { onDelete: 'cascade' }),
  categoryId: varchar("category_id").notNull().references(() => categories.id, { onDelete: 'cascade' }),
  name: text("name").notNull(),
  basePrice: real("base_price").notNull(),
  unitCost: real("unit_cost").notNull(),
  palletSize: integer("pallet_size").notNull(), // units per pallet
});

export const insertProductSchema = createInsertSchema(products).omit({
  id: true,
});

export type InsertProduct = z.infer<typeof insertProductSchema>;
export type Product = typeof products.$inferSelect;

// Locations (Factories, Hubs, Depots)
export const locations = pgTable("locations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  gameId: varchar("game_id").notNull().references(() => games.id, { onDelete: 'cascade' }),
  regionId: varchar("region_id").notNull().references(() => regions.id, { onDelete: 'cascade' }),
  name: text("name").notNull(),
  type: text("type").notNull(), // factory, hub, depot
  productsCategory: text("products_category"), // Personal Care or Nutrition (nullable, only for factories)
  networkIndex: integer("network_index"), // Index within region/type to identify specific locations
  storageCostPerPalletPerTDP: real("storage_cost_per_pallet_per_tdp").notNull(), // Static costs from PDF
  fixedCostPerRound: real("fixed_cost_per_round").notNull().default(0), // Overhead costs charged every round regardless of usage
});

export const locationTypeEnum = z.enum(['factory', 'hub', 'depot']);
export const productsCategoryEnum = z.enum(['Personal Care', 'Nutrition']);

export const insertLocationSchema = createInsertSchema(locations).omit({
  id: true,
}).extend({
  type: locationTypeEnum,
  productsCategory: productsCategoryEnum.nullish(),
});

export type InsertLocation = z.infer<typeof insertLocationSchema>;
export type Location = typeof locations.$inferSelect;

// Production Lines
export const productionLines = pgTable("production_lines", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  gameId: varchar("game_id").notNull().references(() => games.id, { onDelete: 'cascade' }),
  factoryId: varchar("factory_id").notNull().references(() => locations.id, { onDelete: 'cascade' }),
  name: text("name").notNull(), // PL1, PL2, PL3, PL4
  capacityPerTDP: integer("capacity_per_tdp").notNull(), // units
  productIds: text("product_ids").array().notNull() // array of product IDs this line can produce
});

export const insertProductionLineSchema = createInsertSchema(productionLines).omit({
  id: true,
});

export type InsertProductionLine = z.infer<typeof insertProductionLineSchema>;
export type ProductionLine = typeof productionLines.$inferSelect;

// Routes (Transportation network)
export const routes = pgTable("routes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  gameId: varchar("game_id").notNull().references(() => games.id, { onDelete: 'cascade' }),
  fromLocationId: varchar("from_location_id").notNull().references(() => locations.id, { onDelete: 'cascade' }),
  toLocationId: varchar("to_location_id").notNull().references(() => locations.id, { onDelete: 'cascade' }),
  categoryId: varchar("category_id").notNull().references(() => categories.id, { onDelete: 'cascade' }),
  leadTimeTDPs: integer("lead_time_tdps").notNull().default(1),
  truck30Cost: real("truck30_cost").notNull(), // cost per 30-pallet truck
  truck60Cost: real("truck60_cost").notNull(), // cost per 60-pallet truck
  truck30Efficiency: real("truck30_efficiency").notNull().default(0.95), // 95% efficient
  truck60Efficiency: real("truck60_efficiency").notNull().default(0.90), // 90% efficient
});

export const insertRouteSchema = createInsertSchema(routes).omit({
  id: true,
}).extend({
  categoryId: z.string().min(1, "Category is required"),
  leadTimeTDPs: z.number().min(1, "Lead time must be at least 1 TDP").optional(),
  truck30Cost: z.number().min(0, "Cost cannot be negative"),
  truck60Cost: z.number().min(0, "Cost cannot be negative"),
  truck30Efficiency: z.number().min(0).max(1, "Efficiency must be between 0 and 1").optional(),
  truck60Efficiency: z.number().min(0).max(1, "Efficiency must be between 0 and 1").optional(),
});

export type InsertRoute = z.infer<typeof insertRouteSchema>;
export type Route = typeof routes.$inferSelect;

// Location Diagram State (stores node positions for network diagram)
export const locationDiagramState = pgTable("location_diagram_state", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  gameId: varchar("game_id").notNull().references(() => games.id, { onDelete: 'cascade' }),
  locationId: varchar("location_id").notNull().references(() => locations.id, { onDelete: 'cascade' }),
  positionX: real("position_x").notNull(),
  positionY: real("position_y").notNull(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertLocationDiagramStateSchema = createInsertSchema(locationDiagramState).omit({
  id: true,
  updatedAt: true,
}).extend({
  positionX: z.number(),
  positionY: z.number(),
});

export type InsertLocationDiagramState = z.infer<typeof insertLocationDiagramStateSchema>;
export type LocationDiagramState = typeof locationDiagramState.$inferSelect;

// Sales History (TDP-level at Depot-Product granularity)
export const salesHistory = pgTable("sales_history", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  gameId: varchar("game_id").notNull().references(() => games.id, { onDelete: 'cascade' }),
  productId: varchar("product_id").notNull().references(() => products.id, { onDelete: 'cascade' }),
  depotId: varchar("depot_id").notNull().references(() => locations.id, { onDelete: 'cascade' }),
  year: integer("year").notNull(),
  month: integer("month").notNull(), // 1-12
  tdp: integer("tdp").notNull(), // 1, 2, or 3 (Ten Day Period)
  units: integer("units").notNull(),
  revenue: real("revenue").notNull(),
});

export const insertSalesHistorySchema = createInsertSchema(salesHistory).omit({
  id: true,
}).extend({
  month: z.number().min(1).max(12),
  tdp: z.number().min(1).max(3),
  units: z.number().min(0),
});

export type InsertSalesHistory = z.infer<typeof insertSalesHistorySchema>;
export type SalesHistory = typeof salesHistory.$inferSelect;

// Truck Bookings (Capacity reservation decisions)
export const truckBookings = pgTable("truck_bookings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  teamId: varchar("team_id").notNull().references(() => teams.id, { onDelete: 'cascade' }),
  gameId: varchar("game_id").notNull().references(() => games.id, { onDelete: 'cascade' }),
  userId: varchar("user_id").references(() => users.id, { onDelete: 'cascade' }),
  round: integer("round").notNull(),
  tdp: integer("tdp").notNull(), // 1, 2, or 3
  fromLocationId: varchar("from_location_id").notNull().references(() => locations.id, { onDelete: 'cascade' }),
  toLocationId: varchar("to_location_id").notNull().references(() => locations.id, { onDelete: 'cascade' }),
  truckType: text("truck_type").notNull(), // '30' or '60' pallet
  numberOfTrucks: integer("number_of_trucks").notNull().default(0),
  status: text("status").notNull().default('draft'),
  version: integer("version").notNull().default(1),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const truckTypeEnum = z.enum(['30', '60']);

export const insertTruckBookingSchema = createInsertSchema(truckBookings).omit({
  id: true,
  createdAt: true,
}).extend({
  tdp: z.number().int("TDP must be a whole number").min(1).max(3, "TDP must be 1, 2, or 3"),
  truckType: truckTypeEnum,
  numberOfTrucks: z.number().int("Number of trucks must be a whole number").min(0, "Number of trucks cannot be negative").max(100, "Number of trucks exceeds maximum limit"),
});

export type InsertTruckBooking = z.infer<typeof insertTruckBookingSchema>;
export type TruckBooking = typeof truckBookings.$inferSelect;

// Round Submissions (Tracks batch submission status)
export const roundSubmissions = pgTable("round_submissions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  teamId: varchar("team_id").notNull().references(() => teams.id, { onDelete: 'cascade' }),
  gameId: varchar("game_id").notNull().references(() => games.id, { onDelete: 'cascade' }),
  round: integer("round").notNull(),
  submitted: boolean("submitted").notNull().default(false),
  submittedAt: timestamp("submitted_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertRoundSubmissionSchema = createInsertSchema(roundSubmissions).omit({
  id: true,
  createdAt: true,
  submittedAt: true,
});

export type InsertRoundSubmission = z.infer<typeof insertRoundSubmissionSchema>;
export type RoundSubmission = typeof roundSubmissions.$inferSelect;

// Round publication status table - tracks if round results are published for player access
export const roundPublications = pgTable("round_publications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  gameId: varchar("game_id").notNull().references(() => games.id, { onDelete: 'cascade' }),
  round: integer("round").notNull(),
  isPublished: boolean("is_published").notNull().default(false),
  publishedAt: timestamp("published_at"),
  publishedBy: varchar("published_by").references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertRoundPublicationSchema = createInsertSchema(roundPublications).omit({
  id: true,
  createdAt: true,
  publishedAt: true,
});

export type InsertRoundPublication = z.infer<typeof insertRoundPublicationSchema>;
export type RoundPublication = typeof roundPublications.$inferSelect;
