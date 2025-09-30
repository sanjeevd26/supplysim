import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, boolean, jsonb, timestamp, real } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Users table
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  email: text("email").notNull().unique(),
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
  email: z.string().email("Invalid email address"),
  username: z.string().min(3, "Username must be at least 3 characters"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

// Games table
export const games = pgTable("games", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  adminEmail: text("admin_email").notNull(),
  totalTeams: integer("total_teams").notNull().default(8),
  humanTeams: integer("human_teams").notNull().default(1),
  currentRound: integer("current_round").notNull().default(1),
  totalRounds: integer("total_rounds").notNull().default(12),
  roundDurationMinutes: integer("round_duration_minutes").notNull().default(1440), // default 1 day
  status: text("status").notNull().default('waiting'), // waiting, in-progress, completed
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const gameStatusEnum = z.enum(['waiting', 'in-progress', 'completed']);

export const insertGameSchema = createInsertSchema(games).omit({
  id: true,
  createdAt: true,
}).extend({
  status: gameStatusEnum.optional(),
  roundDurationMinutes: z.number().min(120, "Minimum round duration is 2 hours").max(10080, "Maximum round duration is 7 days").optional(),
  adminEmail: z.string().email("Invalid admin email"),
  totalTeams: z.number().min(4, "Must have at least 4 teams").max(8, "Maximum 8 teams"),
  humanTeams: z.number().min(1, "Must have at least 1 human team"),
  totalRounds: z.number().refine((val) => [3, 6, 9, 12].includes(val), {
    message: "Total rounds must be 3, 6, 9, or 12",
  }).optional(),
});

export type InsertGame = z.infer<typeof insertGameSchema>;
export type Game = typeof games.$inferSelect;

// Schema for human team configuration during game setup
export const humanTeamConfigSchema = z.object({
  teamName: z.string().min(1, "Team name is required"),
  email: z.string().email("Invalid email address"),
});

export type HumanTeamConfig = z.infer<typeof humanTeamConfigSchema>;

// Schema for game setup request
export const gameSetupSchema = insertGameSchema.extend({
  humanTeamConfigs: z.array(humanTeamConfigSchema).optional().default([]),
});

export type GameSetup = z.infer<typeof gameSetupSchema>;

// Teams table
export const teams = pgTable("teams", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  gameId: varchar("game_id").notNull().references(() => games.id, { onDelete: 'cascade' }),
  teamName: text("team_name").notNull(),
  email: text("email"), // for human teams
  isAI: boolean("is_ai").notNull().default(false),
  score: integer("score").notNull().default(0),
  revenue: real("revenue").notNull().default(0),
  serviceLevel: real("service_level").notNull().default(94),
  inventoryCost: real("inventory_cost").notNull().default(0),
  grossMargin: real("gross_margin").notNull().default(30),
});

export const insertTeamSchema = createInsertSchema(teams).omit({
  id: true,
}).extend({
  email: z.string().email("Invalid team email").optional(),
});

export type InsertTeam = z.infer<typeof insertTeamSchema>;
export type Team = typeof teams.$inferSelect;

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
  round: integer("round").notNull(),
  region: text("region").notNull(),
  depot: text("depot").notNull(),
  product: text("product").notNull(),
  tdp1: integer("tdp1").notNull().default(0),
  tdp2: integer("tdp2").notNull().default(0),
  tdp3: integer("tdp3").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertForecastSchema = createInsertSchema(forecasts).omit({
  id: true,
  createdAt: true,
}).extend({
  tdp1: z.number().min(0, "Forecast cannot be negative").optional(),
  tdp2: z.number().min(0, "Forecast cannot be negative").optional(),
  tdp3: z.number().min(0, "Forecast cannot be negative").optional(),
});

export type InsertForecast = z.infer<typeof insertForecastSchema>;
export type Forecast = typeof forecasts.$inferSelect;

// Pricing decisions
export const pricing = pgTable("pricing", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  teamId: varchar("team_id").notNull().references(() => teams.id, { onDelete: 'cascade' }),
  gameId: varchar("game_id").notNull().references(() => games.id, { onDelete: 'cascade' }),
  round: integer("round").notNull(),
  region: text("region").notNull(),
  product: text("product").notNull(),
  price: real("price").notNull(),
  promotionBudget: real("promotion_budget").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertPricingSchema = createInsertSchema(pricing).omit({
  id: true,
  createdAt: true,
}).extend({
  price: z.number().positive("Price must be positive"),
  promotionBudget: z.number().min(0, "Promotion budget cannot be negative").optional(),
});

export type InsertPricing = z.infer<typeof insertPricingSchema>;
export type Pricing = typeof pricing.$inferSelect;

// Distribution decisions
export const distribution = pgTable("distribution", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  teamId: varchar("team_id").notNull().references(() => teams.id, { onDelete: 'cascade' }),
  gameId: varchar("game_id").notNull().references(() => games.id, { onDelete: 'cascade' }),
  round: integer("round").notNull(),
  fromLocation: text("from_location").notNull(),
  toLocation: text("to_location").notNull(),
  truck30Count: integer("truck30_count").notNull().default(0),
  truck60Count: integer("truck60_count").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertDistributionSchema = createInsertSchema(distribution).omit({
  id: true,
  createdAt: true,
}).extend({
  truck30Count: z.number().min(0, "Truck count cannot be negative").optional(),
  truck60Count: z.number().min(0, "Truck count cannot be negative").optional(),
});

export type InsertDistribution = z.infer<typeof insertDistributionSchema>;
export type Distribution = typeof distribution.$inferSelect;

// Round results
export const roundResults = pgTable("round_results", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  teamId: varchar("team_id").notNull().references(() => teams.id, { onDelete: 'cascade' }),
  gameId: varchar("game_id").notNull().references(() => games.id, { onDelete: 'cascade' }),
  round: integer("round").notNull(),
  revenue: real("revenue").notNull(),
  cogs: real("cogs").notNull(),
  serviceLevel: real("service_level").notNull(),
  inventoryCost: real("inventory_cost").notNull(),
  distributionCost: real("distribution_cost").notNull(),
  grossProfit: real("gross_profit").notNull(),
  grossMargin: real("gross_margin").notNull(),
  score: integer("score").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertRoundResultSchema = createInsertSchema(roundResults).omit({
  id: true,
  createdAt: true,
});

export type InsertRoundResult = z.infer<typeof insertRoundResultSchema>;
export type RoundResult = typeof roundResults.$inferSelect;
