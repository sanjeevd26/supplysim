import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { db } from "./db";
import { teams, participants, productionLines } from "@shared/schema";
import { eq } from "drizzle-orm";
import { 
  insertGameSchema, 
  gameSetupSchema,
  insertGameTemplateSchema,
  insertTeamSchema, 
  insertParticipantSchema,
  insertForecastSchema,
  insertPricingSchema,
  insertDistributionSchema,
  insertProductionDecisionSchema,
  insertTruckBookingSchema,
  insertRoundSubmissionSchema,
  insertUserSchema,
  insertRegionSchema,
  insertCategorySchema,
  insertProductSchema,
  insertLocationSchema,
  insertProductionLineSchema,
  insertRouteSchema,
  insertSalesHistorySchema,
  insertLocationDiagramStateSchema,
  type Game,
  type Team,
  type Participant
} from "@shared/schema";
import { z } from "zod";
import { advanceRoundTDPbyTDP } from "./roundProgressionTDP";
import { broadcastToGame, gameConnections, observerConnections, sendNotification, type WSMessage } from "./ws";
import { setupAuth, requireAuth, requireAdmin, hashPassword } from "./auth";
import { randomBytes } from 'crypto';
import { calculateStartingInventory } from "./startingInventoryCalculator";
import { emailService } from "./emailService";
import { buildCompanyReport } from "./companyReportBuilder";
import { buildCompetitorReport } from "./competitorReportBuilder";

export async function registerRoutes(app: Express): Promise<Server> {
  // Setup authentication routes
  setupAuth(app);

  // Health check endpoint for Railway and other hosting platforms
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // User management APIs (Admin only)
  
  // Get all users with participation info (Admin only)
  app.get('/api/users', requireAdmin, async (req, res) => {
    try {
      const users = await storage.getUsersWithParticipation();
      res.json(users);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Create a new user (Admin only)
  app.post('/api/users', requireAdmin, async (req, res) => {
    try {
      const { gameId, teamId, ...userData } = req.body;
      
      // Validate required game and team assignment
      if (!gameId || !teamId) {
        return res.status(400).json({ message: 'Game and team assignment are required for all users' });
      }
      
      const validated = insertUserSchema.parse(userData);
      
      // Verify that the team belongs to the specified game
      const team = await storage.getTeam(teamId);
      if (!team || team.gameId !== gameId) {
        return res.status(400).json({ message: 'Invalid team selection for the specified game' });
      }
      
      // Check if username or email already exists
      const existingUsername = await storage.getUserByUsername(validated.username);
      if (existingUsername) {
        return res.status(400).json({ message: 'Username already exists' });
      }

      if (validated.email) {
        const existingEmail = await storage.getUserByEmail(validated.email);
        if (existingEmail) {
          return res.status(400).json({ message: 'Email already exists' });
        }
      }

      // Hash password before storing
      const hashedPassword = await hashPassword(validated.password);
      const user = await storage.createUser({
        ...validated,
        password: hashedPassword,
      });

      // Create participant record linking user to game and team
      await storage.createParticipant({
        gameId,
        userId: user.id,
        teamId,
        playerName: user.username,
        ready: false,
      });

      // Send welcome email with credentials (async, don't block response)
      if (validated.email) {
        const game = await storage.getGame(gameId);
        const gameUrl = process.env.REPLIT_DOMAINS 
          ? `https://${process.env.REPLIT_DOMAINS}/game/${gameId}`
          : `http://localhost:5000/game/${gameId}`;
        
        emailService.sendGameSetupEmail(
          { email: validated.email, name: validated.username },
          {
            gameName: game!.name,
            teamName: team.teamName,
            username: validated.username,
            password: userData.password,
            gameUrl
          }
        ).catch(err => console.error('[Email] Failed to send setup email:', err));
      }

      // Don't send password to client
      const { password, ...userWithoutPassword } = user;
      res.status(201).json(userWithoutPassword);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Update a user (Admin only)
  app.patch('/api/users/:id', requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const updates = req.body;

      // If password is being updated, hash it
      if (updates.password) {
        updates.password = await hashPassword(updates.password);
      }

      // Check if username or email already exists (if being changed)
      if (updates.username) {
        const existingUsername = await storage.getUserByUsername(updates.username);
        if (existingUsername && existingUsername.id !== id) {
          return res.status(400).json({ message: 'Username already exists' });
        }
      }

      if (updates.email) {
        const existingEmail = await storage.getUserByEmail(updates.email);
        if (existingEmail && existingEmail.id !== id) {
          return res.status(400).json({ message: 'Email already exists' });
        }
      }

      const user = await storage.updateUser(id, updates);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }

      const { password, ...userWithoutPassword } = user;
      res.json(userWithoutPassword);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Delete a user (Admin only)
  app.delete('/api/users/:id', requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;

      // Prevent deleting yourself
      if (req.user!.id === id) {
        return res.status(400).json({ message: 'Cannot delete your own account' });
      }

      const deleted = await storage.deleteUser(id);
      if (!deleted) {
        return res.status(404).json({ message: 'User not found' });
      }

      res.json({ message: 'User deleted successfully' });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Bulk create test users for a team (Admin only)
  app.post('/api/test-users/bulk', requireAdmin, async (req, res) => {
    try {
      const { gameId, teamId, count = 8 } = req.body;
      
      if (!gameId || !teamId) {
        return res.status(400).json({ message: 'Game and team are required' });
      }
      
      // Verify team exists and belongs to game
      const team = await storage.getTeam(teamId);
      if (!team || team.gameId !== gameId) {
        return res.status(400).json({ message: 'Invalid team selection for the specified game' });
      }
      
      const game = await storage.getGame(gameId);
      if (!game) {
        return res.status(400).json({ message: 'Game not found' });
      }
      
      const createdUsers = [];
      const teamNameClean = team.teamName.toLowerCase().replace(/\s+/g, '');
      
      for (let i = 1; i <= count; i++) {
        const username = `${teamNameClean}_user${i}`;
        const password = 'password123'; // Simple password for testing
        
        // Check if user already exists
        const existing = await storage.getUserByUsername(username);
        if (existing) {
          console.log(`User ${username} already exists, skipping...`);
          continue;
        }
        
        // Create user
        const hashedPassword = await hashPassword(password);
        const user = await storage.createUser({
          username,
          password: hashedPassword,
          role: 'player',
        });
        
        // Create participant record
        await storage.createParticipant({
          gameId,
          userId: user.id,
          teamId,
          playerName: `${team.teamName} Member ${i}`,
          ready: false,
        });
        
        const { password: _, ...userWithoutPassword } = user;
        createdUsers.push({
          ...userWithoutPassword,
          plainPassword: password // Include for testing convenience
        });
      }
      
      res.status(201).json({
        message: `Created ${createdUsers.length} test users for ${team.teamName}`,
        users: createdUsers
      });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Bulk delete users (Admin only)
  app.post('/api/users/bulk-delete', requireAdmin, async (req, res) => {
    try {
      // Validate request body
      const bulkDeleteSchema = z.object({
        ids: z.array(z.string()).min(1, "At least one ID is required")
      });
      
      const { ids } = bulkDeleteSchema.parse(req.body);

      // Prevent deleting yourself
      if (ids.includes(req.user!.id)) {
        return res.status(400).json({ message: 'Cannot delete your own account' });
      }

      // Verify all users exist before deleting
      const existingUsers = await Promise.all(
        ids.map(id => storage.getUser(id))
      );

      const notFound = ids.filter((id, index) => !existingUsers[index]);
      if (notFound.length > 0) {
        return res.status(404).json({ 
          message: `Users not found: ${notFound.join(', ')}` 
        });
      }

      // Delete all users
      let deletedCount = 0;
      const errors: string[] = [];

      for (const id of ids) {
        try {
          const deleted = await storage.deleteUser(id);
          if (deleted) {
            deletedCount++;
          }
        } catch (error: unknown) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          errors.push(`Failed to delete user ${id}: ${errorMessage}`);
        }
      }

      if (errors.length > 0) {
        return res.status(500).json({ 
          message: `Partially deleted ${deletedCount} of ${ids.length} user(s)`,
          deletedCount,
          errors
        });
      }

      res.json({ 
        message: `Successfully deleted ${deletedCount} user(s)`,
        deletedCount
      });
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Game management APIs
  
  // Get all games (Admin sees all, Player sees only their own)
  app.get('/api/games', requireAuth, async (req, res) => {
    try {
      const games = await storage.getAllGames();
      
      // Admin sees all games
      if (req.user!.role === 'admin') {
        return res.json(games);
      }
      
      // Player only sees games where they are a participant
      const userId = req.user!.id;
      const allParticipants = await storage.getAllParticipants();
      const userParticipants = allParticipants.filter((p: Participant) => p.userId === userId);
      const userGameIds = new Set(userParticipants.map((p: Participant) => p.gameId));
      const filteredGames = games.filter((game: Game) => userGameIds.has(game.id));
      
      res.json(filteredGames);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Create a new game with admin setup (Admin only)
  app.post('/api/games', requireAdmin, async (req, res) => {
    try {
      const validated = gameSetupSchema.parse({
        name: req.body.name,
        adminEmail: req.body.adminEmail,
        totalTeams: req.body.totalTeams ?? 8,
        humanTeams: req.body.humanTeams ?? 0,
        totalRounds: req.body.totalRounds ?? 12,
        roundDurationMinutes: req.body.roundDurationMinutes ?? 1440,
        currentRound: 1,
        status: 'waiting',
        humanTeamConfigs: req.body.humanTeamConfigs ?? [],
      });
      
      // Validate that humanTeamConfigs count matches humanTeams
      if (validated.humanTeamConfigs.length !== validated.humanTeams) {
        return res.status(400).json({ 
          message: `Expected ${validated.humanTeams} human team configurations, but got ${validated.humanTeamConfigs.length}` 
        });
      }

      // Validate that humanTeams doesn't exceed totalTeams
      if (validated.humanTeams > validated.totalTeams) {
        return res.status(400).json({ 
          message: 'Number of human teams cannot exceed total teams' 
        });
      }
      
      // Create the game
      const game = await storage.createGame({
        name: validated.name,
        adminEmail: validated.adminEmail,
        totalTeams: validated.totalTeams,
        humanTeams: validated.humanTeams,
        totalRounds: validated.totalRounds,
        roundDurationMinutes: validated.roundDurationMinutes,
        currentRound: validated.currentRound,
        status: validated.status || 'waiting',
      });

      // Create human teams with cryptographically secure random passwords
      const teamCredentials: Array<{ teamName: string; password: string }> = [];
      const teamIdMap = new Map<string, string>(); // Map temp IDs to actual team IDs
      const teamNameMap = new Map<string, string>(); // Map actual team IDs to team names
      
      for (const teamConfig of validated.humanTeamConfigs) {
        // Generate a cryptographically secure random password (16 characters, alphanumeric)
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
        const bytes = randomBytes(16);
        const randomPassword = Array.from(
          bytes,
          (byte) => chars[byte % chars.length]
        ).join('');
        const hashedPassword = await hashPassword(randomPassword);
        
        const team = await storage.createTeam({
          gameId: game.id,
          teamName: teamConfig.teamName,
          email: teamConfig.email,
          password: hashedPassword,
          isAI: false,
        });
        
        // Map temp ID to actual team ID for player assignment
        if (teamConfig.tempId) {
          teamIdMap.set(teamConfig.tempId, team.id);
        }
        teamNameMap.set(team.id, teamConfig.teamName);
        
        // Store credentials to return to admin
        teamCredentials.push({
          teamName: teamConfig.teamName,
          password: randomPassword
        });
      }

      // Create player accounts if provided
      const players = req.body.players || [];
      const playerCredentials: Array<{ username: string; password: string; teamName: string }> = [];
      
      // Validate player data
      if (players.length > 0) {
        // Check for empty usernames or passwords
        const invalidPlayer = players.find((p: any) => !p.username?.trim() || !p.password?.trim() || !p.tempTeamId);
        if (invalidPlayer) {
          return res.status(400).json({ 
            message: 'All players must have a username, password, and team assignment' 
          });
        }
      }
      
      for (const playerData of players) {
        // Find the team ID using temp team ID
        const teamId = teamIdMap.get(playerData.tempTeamId);
        if (!teamId) {
          console.error(`[Player Creation] Team not found for player ${playerData.username}, temp ID: ${playerData.tempTeamId}`);
          continue;
        }
        
        const teamName = teamNameMap.get(teamId) || 'Unknown Team';

        // Hash the player's password
        const hashedPassword = await hashPassword(playerData.password);
        
        // Create the user account
        const user = await storage.createUser({
          username: playerData.username,
          email: playerData.email,
          password: hashedPassword,
          role: 'player',
        });
        
        // Create participant record to link player to team
        await storage.createParticipant({
          gameId: game.id,
          userId: user.id,
          teamId: teamId,
          playerName: playerData.username,
          ready: false,
        });
        
        // Store credentials to return to admin
        playerCredentials.push({
          username: playerData.username,
          password: playerData.password, // Store plain password for display
          teamName: teamName
        });
      }

      // Create AI teams
      const aiTeamsCount = validated.totalTeams - validated.humanTeams;
      for (let i = 0; i < aiTeamsCount; i++) {
        await storage.createTeam({
          gameId: game.id,
          teamName: `AI Team ${i + 1}`,
          isAI: true,
        });
      }

      // Seed supply chain configuration
      try {
        console.log('[Game Creation] Starting supply chain seeding...');
        await storage.seedSupplyChainForGame(game.id);
        console.log('[Game Creation] Seeding completed, calculating starting inventory...');
        await calculateStartingInventory(game.id);
        console.log('[Game Creation] Starting inventory calculated, fetching game...');
        // Fetch the updated game with configurationStatus = 'configured'
        const updatedGame = await storage.getGame(game.id);
        console.log('[Game Creation] Game fetched, preparing response...');
        if (updatedGame) {
          // Include player or team credentials in response for admin to distribute
          console.log('[Game Creation] Sending response with credentials...');
          res.json({ 
            ...updatedGame, 
            playerCredentials: playerCredentials.length > 0 ? playerCredentials : undefined,
            teamCredentials: teamCredentials.length > 0 && playerCredentials.length === 0 ? teamCredentials : undefined 
          });
          console.log('[Game Creation] Response sent, broadcasting...');
          // Broadcast game update to all connected clients
          broadcastToGame(updatedGame.id, { 
            type: 'game_updated', 
            gameId: updatedGame.id,
            game: updatedGame 
          });
          console.log('[Game Creation] Broadcast complete');
        } else {
          console.log('[Game Creation] Game not found after seeding, sending original game');
          res.json(game);
        }
      } catch (seedError: unknown) {
        console.error('[Game Creation] Failed to seed supply chain configuration:', seedError);
        if (seedError instanceof Error) {
          console.error('[Game Creation] Stack:', seedError.stack);
        }
        // Return the game in draft status if seeding fails
        res.json(game);
      }
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Get game by ID
  app.get('/api/games/:gameId', async (req, res) => {
    try {
      const game = await storage.getGame(req.params.gameId);
      if (!game) {
        return res.status(404).json({ message: 'Game not found' });
      }
      res.json(game);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Update game
  app.patch('/api/games/:gameId', requireAdmin, async (req, res) => {
    try {
      const game = await storage.getGame(req.params.gameId);
      if (!game) {
        return res.status(404).json({ message: 'Game not found' });
      }

      // Validate update payload - allow partial updates (id is already omitted in insertGameSchema)
      const updateSchema = insertGameSchema.partial();
      const validated = updateSchema.parse(req.body);
      
      // Email validation when finalizing game (production only)
      if (validated.configurationStatus === 'finalized' && process.env.NODE_ENV === 'production') {
        // Get all participants for this game
        const participants = await storage.getParticipantsByGame(req.params.gameId);
        const gameUserIds = participants.filter(p => p.userId).map(p => p.userId!);
        
        // Get all users (admins and game players)
        const allUsers = await storage.getAllUsers();
        const gameUsers = allUsers.filter(u => gameUserIds.includes(u.id));
        const adminUsers = allUsers.filter(u => u.role === 'admin');
        
        // Check for missing emails
        const playersWithoutEmail = gameUsers.filter(u => !u.email);
        const adminsWithoutEmail = adminUsers.filter(u => !u.email);
        
        if (playersWithoutEmail.length > 0 || adminsWithoutEmail.length > 0) {
          const missingEmails: string[] = [];
          
          if (playersWithoutEmail.length > 0) {
            missingEmails.push(`Players: ${playersWithoutEmail.map(u => u.username).join(', ')}`);
          }
          
          if (adminsWithoutEmail.length > 0) {
            missingEmails.push(`Admins: ${adminsWithoutEmail.map(u => u.username).join(', ')}`);
          }
          
          return res.status(400).json({ 
            message: `Email addresses are required for all users in production. Missing emails for: ${missingEmails.join(' | ')}` 
          });
        }
      }
      
      const updated = await storage.updateGame(req.params.gameId, validated);
      
      if (!updated) {
        return res.status(404).json({ message: 'Failed to update game' });
      }
      
      // Broadcast game update to all participants
      broadcastToGame(req.params.gameId, {
        type: 'game_updated',
        gameId: req.params.gameId,
        game: updated,
      });

      res.json(updated);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Delete game
  app.delete('/api/games/:gameId', requireAdmin, async (req, res) => {
    try {
      const game = await storage.getGame(req.params.gameId);
      if (!game) {
        return res.status(404).json({ message: 'Game not found' });
      }

      const deleted = await storage.deleteGame(req.params.gameId);
      
      if (deleted) {
        // Notify all connected clients about game deletion
        broadcastToGame(req.params.gameId, {
          type: 'game_deleted',
          gameId: req.params.gameId,
        });
        
        res.json({ message: 'Game deleted successfully' });
      } else {
        res.status(500).json({ message: 'Failed to delete game' });
      }
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Bulk delete games (Admin only)
  app.post('/api/games/bulk-delete', requireAdmin, async (req, res) => {
    try {
      // Validate request body
      const bulkDeleteSchema = z.object({
        ids: z.array(z.string()).min(1, "At least one ID is required")
      });
      
      const { ids } = bulkDeleteSchema.parse(req.body);

      // Verify all games exist and check status
      const games = await Promise.all(
        ids.map(id => storage.getGame(id))
      );

      const notFound = ids.filter((id, index) => !games[index]);
      if (notFound.length > 0) {
        return res.status(404).json({ 
          message: `Games not found: ${notFound.join(', ')}` 
        });
      }

      // Check for in-progress games
      const inProgressGames = games.filter(g => g && g.status === 'in-progress');
      if (inProgressGames.length > 0) {
        return res.status(400).json({ 
          message: `Cannot delete in-progress games: ${inProgressGames.map(g => g?.name).join(', ')}. Please complete or end these games first.` 
        });
      }

      // Delete all games
      let deletedCount = 0;
      const errors: string[] = [];

      for (const gameId of ids) {
        try {
          const deleted = await storage.deleteGame(gameId);
          if (deleted) {
            deletedCount++;
            // Notify all connected clients about game deletion
            broadcastToGame(gameId, {
              type: 'game_deleted',
              gameId: gameId,
            });
          }
        } catch (error: unknown) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          errors.push(`Failed to delete game ${gameId}: ${errorMessage}`);
        }
      }

      if (errors.length > 0) {
        return res.status(500).json({ 
          message: `Partially deleted ${deletedCount} of ${ids.length} game(s)`,
          deletedCount,
          errors
        });
      }

      res.json({ 
        message: `Successfully deleted ${deletedCount} game(s)`,
        deletedCount
      });
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Start a game (activate)
  app.post('/api/games/:gameId/start', async (req, res) => {
    try {
      const game = await storage.getGame(req.params.gameId);
      if (!game) {
        return res.status(404).json({ message: 'Game not found' });
      }

      if (game.status !== 'waiting') {
        return res.status(400).json({ message: 'Game already started' });
      }

      // Activate game and set to Round 1 Briefing
      const updated = await storage.updateGame(req.params.gameId, { 
        status: 'in-progress',
        currentRound: 1,
        roundStatus: 'briefing'
      });

      if (!updated) {
        return res.status(404).json({ message: 'Failed to start game' });
      }

      // Broadcast game update to all participants
      broadcastToGame(req.params.gameId, {
        type: 'game_updated',
        gameId: req.params.gameId,
        game: updated,
      });

      // Send game activation emails to all players and admins (async, don't block response)
      const teams = await storage.getTeamsByGame(req.params.gameId);
      const gameUrl = process.env.REPLIT_DOMAINS 
        ? `https://${process.env.REPLIT_DOMAINS}/game/${req.params.gameId}`
        : `http://localhost:5000/game/${req.params.gameId}`;

      // Get all admin users
      const allUsers = await storage.getAllUsers();
      const admins = allUsers.filter(u => u.role === 'admin' && u.email);

      for (const team of teams) {
        const participants = await storage.getParticipantsByTeam(team.id);
        
        for (const participant of participants) {
          if (participant.userId) {
            const user = await storage.getUser(participant.userId);
            if (user?.email) {
              emailService.sendGameActivatedEmail(
                { email: user.email, name: user.username },
                {
                  gameName: game.name,
                  teamName: team.teamName,
                  gameUrl,
                  totalRounds: game.totalRounds
                }
              ).catch(err => console.error('[Email] Failed to send game activated email:', err));
            }
          }
        }
      }

      // Send to all admins
      for (const admin of admins) {
        emailService.sendGameActivatedEmail(
          { email: admin.email!, name: admin.username },
          {
            gameName: game.name,
            teamName: 'Admin',
            gameUrl,
            totalRounds: game.totalRounds
          }
        ).catch(err => console.error('[Email] Failed to send game activated email to admin:', err));
      }

      res.json(updated);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Game Template APIs (Admin only)
  
  // Create a game template
  app.post('/api/templates', requireAdmin, async (req, res) => {
    try {
      const validated = insertGameTemplateSchema.parse({
        name: req.body.name,
        description: req.body.description,
        createdBy: req.user!.id,
        configuration: req.body.configuration,
      });

      const template = await storage.createGameTemplate(validated);
      res.status(201).json(template);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Get all templates
  app.get('/api/templates', requireAdmin, async (req, res) => {
    try {
      const templates = await storage.getAllGameTemplates();
      res.json(templates);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Get single template
  app.get('/api/templates/:id', requireAdmin, async (req, res) => {
    try {
      const template = await storage.getGameTemplate(req.params.id);
      if (!template) {
        return res.status(404).json({ message: 'Template not found' });
      }
      res.json(template);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Delete template
  app.delete('/api/templates/:id', requireAdmin, async (req, res) => {
    try {
      const deleted = await storage.deleteGameTemplate(req.params.id);
      if (!deleted) {
        return res.status(404).json({ message: 'Template not found' });
      }
      res.json({ message: 'Template deleted successfully' });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Create a team for a game
  app.post('/api/games/:gameId/teams', async (req, res) => {
    try {
      // Validate game exists
      const game = await storage.getGame(req.params.gameId);
      if (!game) {
        return res.status(404).json({ message: 'Game not found' });
      }

      // Check team cap - enforce totalTeams limit
      const existingTeams = await storage.getTeamsByGame(req.params.gameId);
      if (existingTeams.length >= game.totalTeams) {
        return res.status(400).json({ 
          message: `Cannot create team - game already has ${game.totalTeams} teams (maximum allowed)` 
        });
      }

      const validated = insertTeamSchema.parse({
        gameId: req.params.gameId,
        teamName: req.body.teamName,
        email: req.body.email,
        isAI: req.body.isAI || false,
      });
      
      const team = await storage.createTeam(validated);

      // Broadcast team created
      broadcastToGame(req.params.gameId, {
        type: 'team_updated',
        gameId: req.params.gameId,
        team,
      });

      res.json(team);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Get teams for a game
  app.get('/api/games/:gameId/teams', async (req, res) => {
    try {
      const teams = await storage.getTeamsByGame(req.params.gameId);
      res.json(teams);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Update a team
  app.patch('/api/teams/:id', requireAdmin, async (req, res) => {
    try {
      const team = await storage.getTeam(req.params.id);
      if (!team) {
        return res.status(404).json({ message: 'Team not found' });
      }

      const updateData: any = {};
      if (req.body.teamName !== undefined) {
        updateData.teamName = req.body.teamName;
      }
      if (req.body.isAI !== undefined) {
        updateData.isAI = req.body.isAI;
      }

      const updatedTeam = await storage.updateTeam(req.params.id, updateData);
      
      if (!updatedTeam) {
        return res.status(404).json({ message: 'Failed to update team' });
      }

      // Broadcast team updated
      broadcastToGame(team.gameId, {
        type: 'team_updated',
        gameId: team.gameId,
        team: updatedTeam,
      });

      res.json(updatedTeam);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Delete a team
  app.delete('/api/teams/:id', requireAdmin, async (req, res) => {
    try {
      const team = await storage.getTeam(req.params.id);
      if (!team) {
        return res.status(404).json({ message: 'Team not found' });
      }

      // Delete associated participants first
      const gameParticipants = await storage.getParticipantsByGame(team.gameId);
      const teamParticipants = gameParticipants.filter(p => p.teamId === req.params.id);
      
      for (const participant of teamParticipants) {
        if (participant.userId) {
          await storage.deleteUser(participant.userId);
        }
        // Delete participant record
        await db.delete(participants).where(eq(participants.id, participant.id));
      }

      // Delete the team from database
      await db.delete(teams).where(eq(teams.id, req.params.id));

      // Broadcast game update (teams changed)
      const updatedGame = await storage.getGame(team.gameId);
      if (updatedGame) {
        broadcastToGame(team.gameId, {
          type: 'game_updated',
          gameId: team.gameId,
          game: updatedGame,
        });
      }

      res.json({ message: 'Team deleted successfully' });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Join a game as a participant
  app.post('/api/games/:gameId/participants', async (req, res) => {
    try {
      // Validate game exists
      const game = await storage.getGame(req.params.gameId);
      if (!game) {
        return res.status(404).json({ message: 'Game not found' });
      }

      // Validate team exists and belongs to this game
      const team = await storage.getTeam(req.body.teamId);
      if (!team) {
        return res.status(404).json({ message: 'Team not found' });
      }
      if (team.gameId !== req.params.gameId) {
        return res.status(400).json({ message: 'Team does not belong to this game' });
      }

      const validated = insertParticipantSchema.parse({
        gameId: req.params.gameId,
        teamId: req.body.teamId,
        playerName: req.body.playerName,
        userId: req.body.userId ?? undefined,
        ready: false,
      });

      const participant = await storage.createParticipant(validated);

      // Broadcast game update with participant info
      broadcastToGame(req.params.gameId, {
        type: 'game_updated',
        gameId: req.params.gameId,
        game: game,
      });

      // Send notification to all team members
      sendNotification(
        req.params.gameId,
        'team_joined',
        'New Team Member',
        `${validated.playerName} has joined ${team.teamName}`,
        `/game/${req.params.gameId}`
      );

      res.json(participant);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Get participants for a game
  app.get('/api/games/:gameId/participants', async (req, res) => {
    try {
      const participants = await storage.getParticipantsByGame(req.params.gameId);
      res.json(participants);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Auto-join a game (finds available team and creates participant atomically)
  app.post('/api/games/:gameId/auto-join', requireAuth, async (req, res) => {
    try {
      const gameId = req.params.gameId;
      const userId = req.user!.id;
      const playerName = req.body.playerName || req.user!.username;

      // Admins don't get participant records - they can view without joining
      if (req.user!.role === 'admin') {
        return res.status(403).json({ message: 'Admins cannot join games as participants' });
      }

      // Validate game exists
      const game = await storage.getGame(gameId);
      if (!game) {
        return res.status(404).json({ message: 'Game not found' });
      }

      // Check if user already has a participant record for this game
      const participants = await storage.getParticipantsByGame(gameId);
      const existingParticipant = participants.find(p => p.userId === userId);
      if (existingParticipant) {
        return res.json(existingParticipant);
      }

      // Get all teams for this game
      const teams = await storage.getTeamsByGame(gameId);
      
      // Find teams that already have participants
      const occupiedTeamIds = new Set(participants.map(p => p.teamId));
      
      // Try to join teams until successful (handles race conditions)
      let participant;
      let attempts = 0;
      const maxAttempts = teams.length + 1; // Try all teams plus one new team creation
      
      while (!participant && attempts < maxAttempts) {
        attempts++;
        
        // Find an available human team (without participants)
        let teamToJoin = teams.find(t => !t.isAI && !occupiedTeamIds.has(t.id));
        
        if (!teamToJoin) {
          // No available human teams, try to create a new team
          const humanTeamCount = teams.filter(t => !t.isAI).length;
          if (humanTeamCount < game.totalTeams) {
            try {
              // Create a new team
              teamToJoin = await storage.createTeam({
                gameId,
                teamName: `Team ${humanTeamCount + 1}`,
                isAI: false,
              });
              teams.push(teamToJoin); // Add to local list for future attempts
            } catch (error) {
              // Team creation might fail if max reached concurrently, try AI team
              teamToJoin = teams.find(t => t.isAI);
            }
          } else {
            // Max teams reached, join an AI team
            teamToJoin = teams.find(t => t.isAI);
          }
          
          if (!teamToJoin) {
            return res.status(400).json({ message: 'No available teams to join' });
          }
        }

        // Try to create participant record
        try {
          participant = await storage.createParticipant({
            gameId,
            teamId: teamToJoin.id,
            playerName,
            userId,
            ready: false,
          });
        } catch (error: unknown) {
          // If team already has participant, mark it as occupied and try next team
          const errorMessage = error instanceof Error ? error.message : '';
          if (errorMessage === 'Team already has a participant') {
            occupiedTeamIds.add(teamToJoin.id);
            continue;
          }
          // Other errors should bubble up
          throw error;
        }
      }

      if (!participant) {
        return res.status(400).json({ message: 'Unable to join game - all teams are full' });
      }

      // Get team info for notification
      const joinedTeam = await storage.getTeam(participant.teamId);

      // Broadcast game update
      broadcastToGame(gameId, {
        type: 'game_updated',
        gameId,
        game,
      });

      // Send notification to all participants
      if (joinedTeam) {
        sendNotification(
          gameId,
          'team_joined',
          'New Team Member',
          `${playerName} has joined ${joinedTeam.teamName}`,
          `/game/${gameId}`
        );
      }

      res.json(participant);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Update participant ready status
  app.patch('/api/participants/:participantId/ready', async (req, res) => {
    try {
      const { ready } = req.body;
      
      const participant = await storage.updateParticipant(req.params.participantId, { ready });
      
      if (!participant) {
        return res.status(404).json({ message: 'Participant not found' });
      }

      // Broadcast ready status update
      broadcastToGame(participant.gameId, {
        type: 'participant_ready',
        gameId: participant.gameId,
        participantId: req.params.participantId,
        ready,
      });

      res.json(participant);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Decision submission APIs

  // Submit forecast decision (upsert)
  app.post('/api/games/:gameId/forecasts', requireAuth, async (req, res) => {
    try {
      // Validate game exists and is in progress
      const game = await storage.getGame(req.params.gameId);
      if (!game) {
        return res.status(404).json({ message: 'Game not found' });
      }
      if (game.status !== 'in-progress') {
        return res.status(400).json({ message: 'Game is not in progress' });
      }

      // Validate team exists and belongs to game
      const team = await storage.getTeam(req.body.teamId);
      if (!team || team.gameId !== req.params.gameId) {
        return res.status(400).json({ message: 'Invalid team for this game' });
      }

      const validated = insertForecastSchema.parse({
        gameId: req.params.gameId,
        teamId: req.body.teamId,
        userId: req.user!.id,
        round: req.body.round ?? game.currentRound,
        region: req.body.region,
        depot: req.body.depot,
        product: req.body.product,
        tdp1: req.body.tdp1 ?? 0,
        tdp2: req.body.tdp2 ?? 0,
        tdp3: req.body.tdp3 ?? 0,
        tdp4: req.body.tdp4 ?? 0,
        tdp5: req.body.tdp5 ?? 0,
        tdp6: req.body.tdp6 ?? 0,
        tdp7: req.body.tdp7 ?? 0,
        tdp8: req.body.tdp8 ?? 0,
        tdp9: req.body.tdp9 ?? 0,
      });

      const forecast = await storage.upsertForecast(validated);

      // Broadcast decision saved for real-time sync
      broadcastToGame(req.params.gameId, {
        type: 'decision_saved',
        gameId: req.params.gameId,
        teamId: req.body.teamId,
        decisionType: 'forecast',
        round: validated.round,
      });

      res.json(forecast);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Get forecasts for a team and round
  app.get('/api/teams/:teamId/forecasts', async (req, res) => {
    try {
      const round = req.query.round ? parseInt(req.query.round as string) : undefined;
      if (!round) {
        return res.status(400).json({ message: 'Round number is required' });
      }

      const forecasts = await storage.getForecastsByTeamAndRound(req.params.teamId, round);
      res.json(forecasts);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Submit pricing decision (upsert)
  app.post('/api/games/:gameId/pricing', requireAuth, async (req, res) => {
    try {
      // Validate game exists and is in progress
      const game = await storage.getGame(req.params.gameId);
      if (!game) {
        return res.status(404).json({ message: 'Game not found' });
      }
      if (game.status !== 'in-progress') {
        return res.status(400).json({ message: 'Game is not in progress' });
      }

      // Validate team exists and belongs to game
      const team = await storage.getTeam(req.body.teamId);
      if (!team || team.gameId !== req.params.gameId) {
        return res.status(400).json({ message: 'Invalid team for this game' });
      }

      const validated = insertPricingSchema.parse({
        gameId: req.params.gameId,
        teamId: req.body.teamId,
        userId: req.user!.id,
        round: req.body.round ?? game.currentRound,
        region: req.body.region,
        product: req.body.product,
        price: req.body.price,
        promotionBudget: req.body.promotionBudget ?? 0,
      });

      const pricing = await storage.upsertPricing(validated);

      // Broadcast decision saved for real-time sync
      broadcastToGame(req.params.gameId, {
        type: 'decision_saved',
        gameId: req.params.gameId,
        teamId: req.body.teamId,
        decisionType: 'pricing',
        round: validated.round,
      });

      res.json(pricing);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Get pricing for a team and round
  app.get('/api/teams/:teamId/pricing', async (req, res) => {
    try {
      const round = req.query.round ? parseInt(req.query.round as string) : undefined;
      if (!round) {
        return res.status(400).json({ message: 'Round number is required' });
      }

      const pricing = await storage.getPricingByTeamAndRound(req.params.teamId, round);
      res.json(pricing);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Submit distribution decision (upsert)
  app.post('/api/games/:gameId/distribution', requireAuth, async (req, res) => {
    try {
      // Validate game exists and is in progress
      const game = await storage.getGame(req.params.gameId);
      if (!game) {
        return res.status(404).json({ message: 'Game not found' });
      }
      if (game.status !== 'in-progress') {
        return res.status(400).json({ message: 'Game is not in progress' });
      }

      // Validate team exists and belongs to game
      const team = await storage.getTeam(req.body.teamId);
      if (!team || team.gameId !== req.params.gameId) {
        return res.status(400).json({ message: 'Invalid team for this game' });
      }

      const validated = insertDistributionSchema.parse({
        gameId: req.params.gameId,
        teamId: req.body.teamId,
        userId: req.user!.id,
        round: req.body.round ?? game.currentRound,
        priority: req.body.priority ?? 1,
        tdp: req.body.tdp,
        regionId: req.body.regionId || null,
        fromLocation: req.body.fromLocation,
        toLocation: req.body.toLocation,
        fromLocationId: req.body.fromLocationId,
        toLocationId: req.body.toLocationId,
        productId: req.body.productId,
        quantityRequested: req.body.quantityRequested ?? 0,
        truck30Count: req.body.truck30Count ?? 0,
        truck60Count: req.body.truck60Count ?? 0,
      });

      const distribution = await storage.upsertDistribution(validated);

      // Broadcast decision saved for real-time sync
      broadcastToGame(req.params.gameId, {
        type: 'decision_saved',
        gameId: req.params.gameId,
        teamId: req.body.teamId,
        decisionType: 'distribution',
        round: validated.round,
      });

      res.json(distribution);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Get distribution for a team and round
  app.get('/api/teams/:teamId/distribution', async (req, res) => {
    try {
      const round = req.query.round ? parseInt(req.query.round as string) : undefined;
      if (!round) {
        return res.status(400).json({ message: 'Round number is required' });
      }

      const distribution = await storage.getDistributionByTeamAndRound(req.params.teamId, round);
      res.json(distribution);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Delete distribution decision
  app.delete('/api/distribution/:id', async (req, res) => {
    try {
      const success = await storage.deleteDistribution(req.params.id);
      if (!success) {
        return res.status(404).json({ message: 'Distribution decision not found' });
      }
      res.json({ success: true });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Submit production decision (upsert)
  app.post('/api/games/:gameId/production', requireAuth, async (req, res) => {
    try {
      // Validate game exists and is in progress
      const game = await storage.getGame(req.params.gameId);
      if (!game) {
        return res.status(404).json({ message: 'Game not found' });
      }
      if (game.status !== 'in-progress') {
        return res.status(400).json({ message: 'Game is not in progress' });
      }

      // Validate team exists and belongs to game
      const team = await storage.getTeam(req.body.teamId);
      if (!team || team.gameId !== req.params.gameId) {
        return res.status(400).json({ message: 'Invalid team for this game' });
      }

      const validated = insertProductionDecisionSchema.parse({
        gameId: req.params.gameId,
        teamId: req.body.teamId,
        userId: req.user!.id,
        round: req.body.round ?? game.currentRound,
        productionLineId: req.body.productionLineId,
        productId: req.body.productId,
        tdp: req.body.tdp,
        quantity: req.body.quantity,
        priority: req.body.priority,
      });

      // Validate that the production line exists and can produce the selected product
      const productionLine = await storage.getProductionLine(validated.productionLineId);
      if (!productionLine) {
        return res.status(400).json({ message: 'Production line not found' });
      }
      if (productionLine.gameId !== req.params.gameId) {
        return res.status(400).json({ message: 'Production line does not belong to this game' });
      }
      if (!productionLine.productIds || !productionLine.productIds.includes(validated.productId)) {
        return res.status(400).json({ message: 'Selected production line cannot produce this product' });
      }

      // Validate that the product exists and belongs to the game
      const product = await storage.getProduct(validated.productId);
      if (!product) {
        return res.status(400).json({ message: 'Product not found' });
      }
      if (product.gameId !== req.params.gameId) {
        return res.status(400).json({ message: 'Product does not belong to this game' });
      }

      const production = await storage.upsertProductionDecision(validated);

      // Broadcast decision saved for real-time sync
      broadcastToGame(req.params.gameId, {
        type: 'decision_saved',
        gameId: req.params.gameId,
        teamId: req.body.teamId,
        decisionType: 'production',
        round: validated.round,
      });

      res.json(production);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Get production decisions for a team and round
  app.get('/api/teams/:teamId/production', async (req, res) => {
    try {
      const round = req.query.round ? parseInt(req.query.round as string) : undefined;
      if (!round) {
        return res.status(400).json({ message: 'Round number is required' });
      }

      const production = await storage.getProductionDecisionsByTeamAndRound(req.params.teamId, round);
      res.json(production);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Delete production decision
  app.delete('/api/production/:id', async (req, res) => {
    try {
      const success = await storage.deleteProductionDecision(req.params.id);
      if (!success) {
        return res.status(404).json({ message: 'Production decision not found' });
      }
      res.json({ success: true });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Submit truck booking decision (upsert)
  app.post('/api/games/:gameId/truck-bookings', async (req, res) => {
    try {
      const game = await storage.getGame(req.params.gameId);
      if (!game) {
        return res.status(404).json({ message: 'Game not found' });
      }
      if (game.status !== 'in-progress') {
        return res.status(400).json({ message: 'Game is not in progress' });
      }

      const team = await storage.getTeam(req.body.teamId);
      if (!team || team.gameId !== req.params.gameId) {
        return res.status(400).json({ message: 'Invalid team for this game' });
      }

      const validated = insertTruckBookingSchema.parse({
        gameId: req.params.gameId,
        teamId: req.body.teamId,
        round: req.body.round ?? game.currentRound,
        tdp: req.body.tdp,
        fromLocationId: req.body.fromLocationId,
        toLocationId: req.body.toLocationId,
        truckType: req.body.truckType,
        numberOfTrucks: req.body.numberOfTrucks ?? 0,
      });

      const booking = await storage.upsertTruckBooking(validated);

      // Broadcast decision saved for real-time sync
      broadcastToGame(req.params.gameId, {
        type: 'decision_saved',
        gameId: req.params.gameId,
        teamId: req.body.teamId,
        decisionType: 'truck_booking',
        round: validated.round,
      });

      res.json(booking);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Get truck bookings for a team and round
  app.get('/api/teams/:teamId/truck-bookings', async (req, res) => {
    try {
      const round = req.query.round ? parseInt(req.query.round as string) : undefined;
      if (!round) {
        return res.status(400).json({ message: 'Round number is required' });
      }

      const bookings = await storage.getTruckBookingsByTeamAndRound(req.params.teamId, round);
      res.json(bookings);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Delete truck booking
  app.delete('/api/truck-bookings/:id', async (req, res) => {
    try {
      const success = await storage.deleteTruckBooking(req.params.id);
      if (!success) {
        return res.status(404).json({ message: 'Truck booking not found' });
      }
      res.json({ success: true });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Submit round submission (upsert)
  app.post('/api/games/:gameId/round-submissions', async (req, res) => {
    try {
      const game = await storage.getGame(req.params.gameId);
      if (!game) {
        return res.status(404).json({ message: 'Game not found' });
      }
      if (game.status !== 'in-progress') {
        return res.status(400).json({ message: 'Game is not in progress' });
      }

      const team = await storage.getTeam(req.body.teamId);
      if (!team || team.gameId !== req.params.gameId) {
        return res.status(400).json({ message: 'Invalid team for this game' });
      }

      const validated = insertRoundSubmissionSchema.parse({
        gameId: req.params.gameId,
        teamId: req.body.teamId,
        round: req.body.round ?? game.currentRound,
        submitted: req.body.submitted ?? false,
      });

      const submission = await storage.upsertRoundSubmission(validated);

      if (validated.submitted) {
        broadcastToGame(req.params.gameId, {
          type: 'round_submitted',
          gameId: req.params.gameId,
          teamId: req.body.teamId,
          round: validated.round,
        });
      }

      res.json(submission);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Get round submission for a team and round
  app.get('/api/teams/:teamId/round-submissions', async (req, res) => {
    try {
      const round = req.query.round ? parseInt(req.query.round as string) : undefined;
      if (!round) {
        return res.status(400).json({ message: 'Round number is required' });
      }

      const submission = await storage.getRoundSubmissionByTeamAndRound(req.params.teamId, round);
      res.json(submission);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Get all submissions for a game and round (admin)
  app.get('/api/games/:gameId/submissions', requireAuth, requireAdmin, async (req, res) => {
    try {
      const game = await storage.getGame(req.params.gameId);
      if (!game) {
        return res.status(404).json({ message: 'Game not found' });
      }

      const teams = await storage.getTeamsByGame(req.params.gameId);
      const allSubmissions: any[] = [];
      
      for (const team of teams) {
        const submission = await storage.getRoundSubmissionByTeamAndRound(team.id, game.currentRound);
        if (submission) {
          allSubmissions.push(submission);
        }
      }

      res.json(allSubmissions);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Game-level GET routes for decisions (used by Decision Center)
  // Admin sees all teams; players see only their own team's data.
  async function getPlayerTeamId(req: any, gameId: string): Promise<string | null> {
    if (req.user?.role === 'admin') return null; // null = all teams
    const session = req.session as any;
    const userId = session?.user?.id || req.user?.id;
    if (!userId) return undefined as any; // triggers 401 in caller
    const participants = await storage.getParticipantsByGame(gameId);
    const mine = participants.find((p: any) => p.userId === userId);
    return mine ? mine.teamId : undefined as any;
  }

  app.get('/api/games/:gameId/forecasts', requireAuth, async (req, res) => {
    try {
      const game = await storage.getGame(req.params.gameId);
      if (!game) return res.status(404).json({ message: 'Game not found' });

      const myTeamId = await getPlayerTeamId(req, req.params.gameId);
      if (myTeamId === (undefined as any)) return res.status(403).json({ message: 'Not a participant in this game' });

      const teams = myTeamId
        ? [{ id: myTeamId }]
        : await storage.getTeamsByGame(req.params.gameId);
      const allForecasts: any[] = [];
      for (const team of teams) {
        const forecasts = await storage.getForecastsByTeamAndRound(team.id, game.currentRound, 'draft');
        allForecasts.push(...forecasts);
      }
      res.json(allForecasts);
    } catch (error: unknown) {
      res.status(400).json({ message: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  app.get('/api/games/:gameId/marketing', requireAuth, async (req, res) => {
    try {
      const game = await storage.getGame(req.params.gameId);
      if (!game) return res.status(404).json({ message: 'Game not found' });

      const myTeamId = await getPlayerTeamId(req, req.params.gameId);
      if (myTeamId === (undefined as any)) return res.status(403).json({ message: 'Not a participant in this game' });

      const teams = myTeamId
        ? [{ id: myTeamId }]
        : await storage.getTeamsByGame(req.params.gameId);
      const allPricing: any[] = [];
      for (const team of teams) {
        const pricing = await storage.getPricingByTeamAndRound(team.id, game.currentRound, 'draft');
        allPricing.push(...pricing);
      }
      res.json(allPricing);
    } catch (error: unknown) {
      res.status(400).json({ message: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  app.get('/api/games/:gameId/distribution', requireAuth, async (req, res) => {
    try {
      const game = await storage.getGame(req.params.gameId);
      if (!game) return res.status(404).json({ message: 'Game not found' });

      const myTeamId = await getPlayerTeamId(req, req.params.gameId);
      if (myTeamId === (undefined as any)) return res.status(403).json({ message: 'Not a participant in this game' });

      const teams = myTeamId
        ? [{ id: myTeamId }]
        : await storage.getTeamsByGame(req.params.gameId);
      const allDistribution: any[] = [];
      for (const team of teams) {
        const distribution = await storage.getDistributionByTeamAndRound(team.id, game.currentRound, 'draft');
        allDistribution.push(...distribution);
      }
      res.json(allDistribution);
    } catch (error: unknown) {
      res.status(400).json({ message: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  app.get('/api/games/:gameId/production', requireAuth, async (req, res) => {
    try {
      const game = await storage.getGame(req.params.gameId);
      if (!game) return res.status(404).json({ message: 'Game not found' });

      const myTeamId = await getPlayerTeamId(req, req.params.gameId);
      if (myTeamId === (undefined as any)) return res.status(403).json({ message: 'Not a participant in this game' });

      const teams = myTeamId
        ? [{ id: myTeamId }]
        : await storage.getTeamsByGame(req.params.gameId);
      const allProduction: any[] = [];
      for (const team of teams) {
        const production = await storage.getProductionDecisionsByTeamAndRound(team.id, game.currentRound, 'draft');
        allProduction.push(...production);
      }
      res.json(allProduction);
    } catch (error: unknown) {
      res.status(400).json({ message: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  app.get('/api/games/:gameId/trucks', requireAuth, async (req, res) => {
    try {
      const game = await storage.getGame(req.params.gameId);
      if (!game) return res.status(404).json({ message: 'Game not found' });

      const myTeamId = await getPlayerTeamId(req, req.params.gameId);
      if (myTeamId === (undefined as any)) return res.status(403).json({ message: 'Not a participant in this game' });

      const teams = myTeamId
        ? [{ id: myTeamId }]
        : await storage.getTeamsByGame(req.params.gameId);
      const allBookings: any[] = [];
      for (const team of teams) {
        const bookings = await storage.getTruckBookingsByTeamAndRound(team.id, game.currentRound, 'draft');
        allBookings.push(...bookings);
      }
      res.json(allBookings);
    } catch (error: unknown) {
      res.status(400).json({ message: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  app.get('/api/games/:gameId/round-submission', requireAuth, async (req, res) => {
    try {
      const game = await storage.getGame(req.params.gameId);
      if (!game) {
        return res.status(404).json({ message: 'Game not found' });
      }

      // Get submission status for the requesting user's team
      const session = req.session as any;
      if (!session?.user?.id) {
        return res.status(401).json({ message: 'Not authenticated' });
      }

      const participants = await storage.getParticipantsByGame(req.params.gameId);
      const myParticipant = participants.find((p: any) => p.userId === session.user.id);
      
      if (!myParticipant) {
        return res.status(404).json({ message: 'Not a participant in this game' });
      }

      const submission = await storage.getRoundSubmissionByTeamAndRound(myParticipant.teamId, game.currentRound);
      res.json(submission || { submitted: false });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Alias routes for Decision Center compatibility
  app.post('/api/games/:gameId/marketing', requireAuth, async (req, res) => {
    // Alias for pricing route
    try {
      const game = await storage.getGame(req.params.gameId);
      if (!game) {
        return res.status(404).json({ message: 'Game not found' });
      }
      if (game.status !== 'in-progress') {
        return res.status(400).json({ message: 'Game is not in progress' });
      }

      const team = await storage.getTeam(req.body.teamId);
      if (!team || team.gameId !== req.params.gameId) {
        return res.status(400).json({ message: 'Invalid team for this game' });
      }

      const validated = insertPricingSchema.parse({
        gameId: req.params.gameId,
        teamId: req.body.teamId,
        userId: req.user!.id,
        round: req.body.round ?? game.currentRound,
        region: req.body.region,
        product: req.body.product,
        price: req.body.price,
        promotionBudget: req.body.promotionBudget ?? 0,
      });

      const pricing = await storage.upsertPricing(validated);

      broadcastToGame(req.params.gameId, {
        type: 'decision_submitted',
        gameId: req.params.gameId,
        teamId: req.body.teamId,
        decisionType: 'pricing',
      });

      res.json(pricing);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  app.post('/api/games/:gameId/trucks', requireAuth, async (req, res) => {
    // Alias for truck-bookings route
    try {
      const game = await storage.getGame(req.params.gameId);
      if (!game) {
        return res.status(404).json({ message: 'Game not found' });
      }
      if (game.status !== 'in-progress') {
        return res.status(400).json({ message: 'Game is not in progress' });
      }

      const team = await storage.getTeam(req.body.teamId);
      if (!team || team.gameId !== req.params.gameId) {
        return res.status(400).json({ message: 'Invalid team for this game' });
      }

      const validated = insertTruckBookingSchema.parse({
        gameId: req.params.gameId,
        teamId: req.body.teamId,
        userId: req.user!.id,
        round: req.body.round ?? game.currentRound,
        tdp: req.body.tdp,
        fromLocationId: req.body.fromLocationId,
        toLocationId: req.body.toLocationId,
        truckType: req.body.truckType,
        numberOfTrucks: req.body.numberOfTrucks ?? 0,
      });

      const booking = await storage.upsertTruckBooking(validated);

      // Broadcast decision saved for real-time sync
      broadcastToGame(req.params.gameId, {
        type: 'decision_saved',
        gameId: req.params.gameId,
        teamId: req.body.teamId,
        decisionType: 'truck_booking',
        round: validated.round,
      });

      res.json(booking);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  app.post('/api/games/:gameId/submit-round', requireAuth, async (req, res) => {
    // Submit all team decisions and mark round as submitted
    try {
      const game = await storage.getGame(req.params.gameId);
      if (!game) {
        return res.status(404).json({ message: 'Game not found' });
      }
      if (game.status !== 'in-progress') {
        return res.status(400).json({ message: 'Game is not in progress' });
      }

      const team = await storage.getTeam(req.body.teamId);
      if (!team || team.gameId !== req.params.gameId) {
        return res.status(400).json({ message: 'Invalid team for this game' });
      }

      const validated = insertRoundSubmissionSchema.parse({
        gameId: req.params.gameId,
        teamId: req.body.teamId,
        round: req.body.round ?? game.currentRound,
        submitted: true,
      });

      // Submit all draft decisions (change status from draft to submitted)
      const decisionsSubmitted = await storage.submitTeamRoundDecisions(validated.teamId, validated.round);

      // Mark round submission as completed
      const submission = await storage.upsertRoundSubmission(validated);

      broadcastToGame(req.params.gameId, {
        type: 'round_submitted',
        gameId: req.params.gameId,
        teamId: req.body.teamId,
        round: validated.round,
        decisionsSubmitted,
      });

      res.json(submission);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Round progression

  // Advance to next round (process current round month TDP-by-TDP and move to next)
  app.post('/api/games/:gameId/advance-round', requireAdmin, async (req, res) => {
    try {
      await advanceRoundTDPbyTDP(req.params.gameId);
      
      const game = await storage.getGame(req.params.gameId);
      res.json(game);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Alias for advance-round (frontend uses this endpoint)
  app.post('/api/games/:gameId/process-round', requireAdmin, async (req, res) => {
    // Increase timeout to 5 minutes for round processing
    req.setTimeout(300000); // 5 minutes
    res.setTimeout(300000); // 5 minutes
    
    try {
      console.log(`Starting round processing for game ${req.params.gameId}...`);
      await advanceRoundTDPbyTDP(req.params.gameId);
      
      const game = await storage.getGame(req.params.gameId);
      console.log(`Round processing completed for game ${req.params.gameId}`);
      res.json(game);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error(`Round processing failed for game ${req.params.gameId}:`, errorMessage);
      res.status(400).json({ message: errorMessage });
    }
  });

  // Round lifecycle management (Admin only)

  // Start round - opens decision center for players
  app.post('/api/games/:gameId/start-round', requireAdmin, async (req, res) => {
    try {
      const game = await storage.getGame(req.params.gameId);
      if (!game) {
        return res.status(404).json({ message: 'Game not found' });
      }

      if (game.roundStatus !== 'briefing') {
        return res.status(400).json({ message: 'Round can only be started from briefing status' });
      }

      const roundStartedAt = new Date();
      const roundEndsAt = new Date(roundStartedAt.getTime() + game.roundDurationMinutes * 60 * 1000);

      const updated = await storage.updateGame(req.params.gameId, {
        status: 'in-progress',
        roundStatus: 'decision',
        roundStartedAt,
        roundEndsAt,
      });

      broadcastToGame(req.params.gameId, {
        type: 'round_started',
        gameId: req.params.gameId,
        round: game.currentRound,
        roundEndsAt: roundEndsAt.toISOString(),
      });

      // Generate AI decisions immediately when round starts (async, don't block response)
      const teams = await storage.getTeamsByGame(req.params.gameId);
      for (const team of teams) {
        if (team.isAI) {
          const { generateMLAIDecisions } = await import('./mlAIEngine');
          generateMLAIDecisions(req.params.gameId, team.id, game.currentRound)
            .catch(err => console.error(`[AI Engine] Failed to generate decisions for team ${team.id}:`, err));
        }
      }

      // Send decision phase emails to all players and admins (async, don't block response)
      const gameUrl = process.env.REPLIT_DOMAINS 
        ? `https://${process.env.REPLIT_DOMAINS}/game/${req.params.gameId}`
        : `http://localhost:5000/game/${req.params.gameId}`;

      // Get all admin users
      const allUsers = await storage.getAllUsers();
      const admins = allUsers.filter(u => u.role === 'admin' && u.email);

      for (const team of teams) {
        const participants = await storage.getParticipantsByTeam(team.id);
        
        for (const participant of participants) {
          if (participant.userId) {
            const user = await storage.getUser(participant.userId);
            if (user?.email) {
              emailService.sendDecisionPhaseEmail(
                { email: user.email, name: user.username },
                {
                  gameName: game.name,
                  teamName: team.teamName,
                  round: game.currentRound,
                  phase: 'decision',
                  gameUrl,
                  decisionDeadline: roundEndsAt
                }
              ).catch(err => console.error('[Email] Failed to send decision phase email:', err));
            }
          }
        }
      }

      // Send to all admins
      for (const admin of admins) {
        emailService.sendDecisionPhaseEmail(
          { email: admin.email!, name: admin.username },
          {
            gameName: game.name,
            teamName: 'Admin',
            round: game.currentRound,
            phase: 'decision',
            gameUrl,
            decisionDeadline: roundEndsAt
          }
        ).catch(err => console.error('[Email] Failed to send decision phase email to admin:', err));
      }

      res.json(updated);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Pause timer - pauses the round countdown
  app.post('/api/games/:gameId/pause-timer', requireAdmin, async (req, res) => {
    try {
      const game = await storage.getGame(req.params.gameId);
      if (!game) {
        return res.status(404).json({ message: 'Game not found' });
      }

      if (game.roundStatus !== 'decision') {
        return res.status(400).json({ message: 'Timer can only be paused during decision phase' });
      }

      if (game.isTimerPaused) {
        return res.status(400).json({ message: 'Timer is already paused' });
      }

      // Calculate time remaining
      const now = new Date();
      const endsAt = game.roundEndsAt ? new Date(game.roundEndsAt) : null;
      const timeRemaining = endsAt ? endsAt.getTime() - now.getTime() : null;

      const updated = await storage.updateGame(req.params.gameId, {
        isTimerPaused: true,
        pausedTimeRemaining: timeRemaining,
      });

      broadcastToGame(req.params.gameId, {
        type: 'timer_paused',
        gameId: req.params.gameId,
      });

      res.json(updated);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Resume timer - resumes the round countdown
  app.post('/api/games/:gameId/resume-timer', requireAdmin, async (req, res) => {
    try {
      const game = await storage.getGame(req.params.gameId);
      if (!game) {
        return res.status(404).json({ message: 'Game not found' });
      }

      if (!game.isTimerPaused) {
        return res.status(400).json({ message: 'Timer is not paused' });
      }

      // Calculate new end time based on paused time remaining
      const now = new Date();
      const newEndTime = game.pausedTimeRemaining 
        ? new Date(now.getTime() + game.pausedTimeRemaining)
        : new Date(now.getTime() + game.roundDurationMinutes * 60 * 1000);

      const updated = await storage.updateGame(req.params.gameId, {
        isTimerPaused: false,
        pausedTimeRemaining: null,
        roundEndsAt: newEndTime,
      });

      broadcastToGame(req.params.gameId, {
        type: 'timer_resumed',
        gameId: req.params.gameId,
        roundEndsAt: newEndTime.toISOString(),
      });

      res.json(updated);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Generate AI decisions for all AI teams in current round
  app.post('/api/games/:gameId/generate-ai-decisions', requireAdmin, async (req, res) => {
    try {
      const game = await storage.getGame(req.params.gameId);
      if (!game) {
        return res.status(404).json({ message: 'Game not found' });
      }

      const teams = await storage.getTeamsByGame(req.params.gameId);
      const aiTeams = teams.filter(t => t.isAI);
      
      const isDev = process.env.NODE_ENV !== 'production';
      if (isDev) {
        console.log(`[Generate AI] Generating decisions for ${aiTeams.length} AI teams in round ${game.currentRound}`);
      }

      // Generate decisions for all AI teams
      const { generateMLAIDecisions } = await import('./mlAIEngine');
      
      for (const team of aiTeams) {
        const forecasts = await storage.getForecastsByTeamAndRound(team.id, game.currentRound);
        const pricing = await storage.getPricingByTeamAndRound(team.id, game.currentRound);
        
        // Only generate if they haven't submitted yet
        if (forecasts.length === 0 || pricing.length === 0) {
          if (isDev) {
            console.log(`[Generate AI] Generating for team ${team.teamName}`);
          }
          await generateMLAIDecisions(req.params.gameId, team.id, game.currentRound);
        }
      }

      const response = { success: true, aiTeamsCount: aiTeams.length };
      if (isDev) {
        console.log(`[Generate AI] Responding with:`, response);
      }
      res.json(response);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      const isDev = process.env.NODE_ENV !== 'production';
      if (isDev) {
        console.error(`[Generate AI] Error:`, error);
      }
      res.status(400).json({ message: errorMessage });
    }
  });

  // Lock round - prevents further decision submissions
  app.post('/api/games/:gameId/lock-round', requireAdmin, async (req, res) => {
    try {
      const game = await storage.getGame(req.params.gameId);
      if (!game) {
        return res.status(404).json({ message: 'Game not found' });
      }

      if (game.roundStatus !== 'decision') {
        return res.status(400).json({ message: 'Round can only be locked from decision status' });
      }

      const updated = await storage.updateGame(req.params.gameId, {
        roundStatus: 'locked',
      });

      broadcastToGame(req.params.gameId, {
        type: 'round_locked',
        gameId: req.params.gameId,
        round: game.currentRound,
      });

      // Send round locked emails to all players and admins (async, don't block response)
      const teams = await storage.getTeamsByGame(req.params.gameId);
      const gameUrl = process.env.REPLIT_DOMAINS 
        ? `https://${process.env.REPLIT_DOMAINS}/game/${req.params.gameId}`
        : `http://localhost:5000/game/${req.params.gameId}`;

      // Get all admin users
      const allUsers = await storage.getAllUsers();
      const admins = allUsers.filter(u => u.role === 'admin' && u.email);

      for (const team of teams) {
        const participants = await storage.getParticipantsByTeam(team.id);
        
        for (const participant of participants) {
          if (participant.userId) {
            const user = await storage.getUser(participant.userId);
            if (user?.email) {
              emailService.sendRoundLockedEmail(
                { email: user.email, name: user.username },
                {
                  gameName: game.name,
                  teamName: team.teamName,
                  round: game.currentRound,
                  phase: 'locked',
                  gameUrl
                }
              ).catch(err => console.error('[Email] Failed to send locked email:', err));
            }
          }
        }
      }

      // Send to all admins
      for (const admin of admins) {
        emailService.sendRoundLockedEmail(
          { email: admin.email!, name: admin.username },
          {
            gameName: game.name,
            teamName: 'Admin',
            round: game.currentRound,
            phase: 'locked',
            gameUrl
          }
        ).catch(err => console.error('[Email] Failed to send locked email to admin:', err));
      }

      res.json(updated);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Publish round results for player access
  app.post('/api/games/:gameId/rounds/:round/publish', requireAdmin, async (req, res) => {
    try {
      const game = await storage.getGame(req.params.gameId);
      if (!game) {
        return res.status(404).json({ message: 'Game not found' });
      }

      const round = parseInt(req.params.round);
      const { publish } = req.body; // true to publish, false to unpublish

      // Check if round results exist
      const results = await storage.getRoundResultsByGameAndRound(req.params.gameId, round);
      if (results.length === 0) {
        return res.status(404).json({ message: 'No results found for this round' });
      }

      // Update publication status
      await storage.upsertRoundPublication({
        gameId: req.params.gameId,
        round,
        isPublished: publish !== false,
        publishedBy: req.user!.id
      });

      broadcastToGame(req.params.gameId, {
        type: 'results_publication_updated',
        gameId: req.params.gameId,
        round,
        published: publish !== false,
      });

      res.json({ 
        success: true, 
        message: publish !== false ? 'Results published' : 'Results unpublished',
        round,
        published: publish !== false
      });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Get publication status for rounds
  app.get('/api/games/:gameId/publication-status', requireAuth, async (req, res) => {
    try {
      const publishedRounds = await storage.getPublishedRoundsByGame(req.params.gameId);
      res.json({ publishedRounds });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Publish results - opens analytics/results view for players  
  app.post('/api/games/:gameId/publish-results', requireAdmin, async (req, res) => {
    try {
      const game = await storage.getGame(req.params.gameId);
      if (!game) {
        return res.status(404).json({ message: 'Game not found' });
      }

      if (game.roundStatus !== 'admin_review') {
        return res.status(400).json({ message: 'Results can only be published from admin review status' });
      }

      // Mark round results as published in the new system
      await storage.upsertRoundPublication({
        gameId: req.params.gameId,
        round: game.currentRound,
        isPublished: true,
        publishedBy: req.user!.id
      });

      // Check if this is the last round
      const isLastRound = game.currentRound >= game.totalRounds;
      
      let updated;
      if (isLastRound) {
        // If last round, move to results and mark game as completed
        updated = await storage.updateGame(req.params.gameId, {
          roundStatus: 'results',
          status: 'completed',
        });
      } else {
        // If not last round, move to results and then advance to next round briefing
        updated = await storage.updateGame(req.params.gameId, {
          roundStatus: 'results',
          currentRound: game.currentRound + 1,
        });
      }

      broadcastToGame(req.params.gameId, {
        type: 'results_published',
        gameId: req.params.gameId,
        round: game.currentRound,
      });

      // Send results published emails to all players and admins (async, don't block response)
      const teams = await storage.getTeamsByGame(req.params.gameId);
      const gameUrl = process.env.REPLIT_DOMAINS 
        ? `https://${process.env.REPLIT_DOMAINS}/game/${req.params.gameId}`
        : `http://localhost:5000/game/${req.params.gameId}`;

      // Get all admin users
      const allUsers = await storage.getAllUsers();
      const admins = allUsers.filter(u => u.role === 'admin' && u.email);

      for (const team of teams) {
        const participants = await storage.getParticipantsByTeam(team.id);
        
        for (const participant of participants) {
          if (participant.userId) {
            const user = await storage.getUser(participant.userId);
            if (user?.email) {
              emailService.sendResultsPublishedEmail(
                { email: user.email, name: user.username },
                {
                  gameName: game.name,
                  teamName: team.teamName,
                  round: game.currentRound,
                  phase: 'results',
                  gameUrl
                }
              ).catch(err => console.error('[Email] Failed to send results email:', err));
            }
          }
        }
      }

      // Send to all admins
      for (const admin of admins) {
        emailService.sendResultsPublishedEmail(
          { email: admin.email!, name: admin.username },
          {
            gameName: game.name,
            teamName: 'Admin',
            round: game.currentRound,
            phase: 'results',
            gameUrl
          }
        ).catch(err => console.error('[Email] Failed to send results email to admin:', err));
      }

      res.json(updated);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Move to next round briefing - resets to briefing for next round
  app.post('/api/games/:gameId/next-round', requireAdmin, async (req, res) => {
    try {
      const game = await storage.getGame(req.params.gameId);
      if (!game) {
        return res.status(404).json({ message: 'Game not found' });
      }

      if (game.roundStatus !== 'results') {
        return res.status(400).json({ message: 'Can only move to next round from results status' });
      }

      // Note: currentRound is already incremented when publishing results
      const isGameCompleted = game.currentRound > game.totalRounds;

      const updated = await storage.updateGame(req.params.gameId, {
        status: isGameCompleted ? 'completed' : 'in-progress',
        roundStatus: isGameCompleted ? 'results' : 'briefing',
        roundStartedAt: null,
        roundEndsAt: null,
      });

      broadcastToGame(req.params.gameId, {
        type: isGameCompleted ? 'game_completed' : 'next_round',
        gameId: req.params.gameId,
        round: game.currentRound,
      });

      // Send briefing emails for next round to all players and admins (async, don't block response)
      if (!isGameCompleted) {
        const teams = await storage.getTeamsByGame(req.params.gameId);
        const gameUrl = process.env.REPLIT_DOMAINS 
          ? `https://${process.env.REPLIT_DOMAINS}/game/${req.params.gameId}`
          : `http://localhost:5000/game/${req.params.gameId}`;

        // Get all admin users
        const allUsers = await storage.getAllUsers();
        const admins = allUsers.filter(u => u.role === 'admin' && u.email);

        for (const team of teams) {
          const participants = await storage.getParticipantsByTeam(team.id);
          
          for (const participant of participants) {
            if (participant.userId) {
              const user = await storage.getUser(participant.userId);
              if (user?.email) {
                emailService.sendRoundBriefingEmail(
                  { email: user.email, name: user.username },
                  {
                    gameName: game.name,
                    teamName: team.teamName,
                    round: game.currentRound,
                    phase: 'briefing',
                    gameUrl
                  }
                ).catch(err => console.error('[Email] Failed to send briefing email:', err));
              }
            }
          }
        }

        // Send to all admins
        for (const admin of admins) {
          emailService.sendRoundBriefingEmail(
            { email: admin.email!, name: admin.username },
            {
              gameName: game.name,
              teamName: 'Admin',
              round: game.currentRound,
              phase: 'briefing',
              gameUrl
            }
          ).catch(err => console.error('[Email] Failed to send briefing email to admin:', err));
        }
      }

      res.json(updated);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Get round results for a team and round
  app.get('/api/teams/:teamId/results', requireAuth, async (req, res) => {
    try {
      const round = req.query.round ? parseInt(req.query.round as string) : undefined;
      if (!round) {
        return res.status(400).json({ message: 'Round number is required' });
      }

      // Get team to check game ID
      const team = await storage.getTeam(req.params.teamId);
      if (!team) {
        return res.status(404).json({ message: 'Team not found' });
      }

      // Check if user is admin or if results are published
      const isAdmin = req.user!.role === 'admin';
      const isPublished = await storage.getRoundPublicationStatus(team.gameId, round);
      
      if (!isAdmin && !isPublished) {
        return res.status(403).json({ message: 'Results for this round have not been published yet' });
      }

      const result = await storage.getRoundResultsByTeamAndRound(req.params.teamId, round);
      res.json(result);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Get promotion caps for the current round (10% of previous round's per-product-region revenue)
  // Returns: [{ teamId, region, product, cap }] — cap is null for Round 1 (no limit)
  app.get('/api/games/:gameId/promotion-caps', requireAuth, async (req, res) => {
    try {
      const game = await storage.getGame(req.params.gameId);
      if (!game) return res.status(404).json({ message: 'Game not found' });

      const currentRound = game.currentRound;

      // Round 1 has no previous revenue → no cap
      if (currentRound <= 1) {
        return res.json({ round: currentRound, caps: [], noCapRound: true });
      }

      const previousRound = currentRound - 1;
      const salesResults = await storage.getSalesResultsByGameAndRound(req.params.gameId, previousRound);
      const locations = await storage.getLocationsByGame(req.params.gameId);
      const products = await storage.getProductsByGame(req.params.gameId);
      const regions = await storage.getRegionsByGame(req.params.gameId);

      // Build lookup maps
      const locationToRegion = new Map<string, string>(); // locationId → region name
      for (const loc of locations) {
        const region = regions.find(r => r.id === loc.regionId);
        if (region) locationToRegion.set(loc.id, region.name);
      }
      const productIdToName = new Map<string, string>();
      for (const p of products) productIdToName.set(p.id, p.name);

      // Aggregate revenue per teamId-region-product
      const revenueMap = new Map<string, number>(); // key: teamId|region|product
      for (const sale of salesResults) {
        const regionName = locationToRegion.get(sale.depotId);
        const productName = productIdToName.get(sale.productId);
        if (!regionName || !productName) continue;
        const key = `${sale.teamId}|${regionName}|${productName}`;
        revenueMap.set(key, (revenueMap.get(key) || 0) + sale.revenue);
      }

      // Build caps array
      const caps: { teamId: string; region: string; product: string; previousRevenue: number; cap: number }[] = [];
      for (const [key, revenue] of Array.from(revenueMap.entries())) {
        const [teamId, region, product] = key.split('|');
        caps.push({ teamId, region, product, previousRevenue: revenue, cap: revenue * 0.10 });
      }

      return res.json({ round: currentRound, caps, noCapRound: false });
    } catch (error) {
      console.error('Error fetching promotion caps:', error);
      return res.status(500).json({ message: 'Failed to fetch promotion caps' });
    }
  });

  // Get all round results for a game and round
  app.get('/api/games/:gameId/results', requireAuth, async (req, res) => {
    try {
      const round = req.query.round ? parseInt(req.query.round as string) : undefined;
      if (!round) {
        return res.status(400).json({ message: 'Round number is required' });
      }
      
      const consolidated = req.query.consolidated === 'true';

      // Check if user is admin or if results are published
      const isAdmin = req.user!.role === 'admin';
      const isPublished = await storage.getRoundPublicationStatus(req.params.gameId, round);
      
      if (!isAdmin && !isPublished) {
        return res.status(403).json({ message: 'Results for this round have not been published yet' });
      }

      if (consolidated) {
        // Aggregate results from round 1 to current round (only published rounds for non-admins)
        const allResults = [];
        for (let r = 1; r <= round; r++) {
          // Check publication status for each round if not admin
          if (!isAdmin) {
            const roundPublished = await storage.getRoundPublicationStatus(req.params.gameId, r);
            if (!roundPublished) {
              continue; // Skip unpublished rounds for non-admins
            }
          }
          const roundResults = await storage.getRoundResultsByGameAndRound(req.params.gameId, r);
          allResults.push(...roundResults);
        }
        
        // Group by team and sum metrics
        const teamMap = new Map<string, any>();
        for (const result of allResults) {
          if (!teamMap.has(result.teamId)) {
            teamMap.set(result.teamId, {
              id: result.id, // Use latest round result ID
              teamId: result.teamId,
              gameId: result.gameId,
              round: round,
              revenue: 0,
              cogs: 0,
              productionCost: 0,
              fixedCost: 0,
              serviceLevel: 0,
              forecastAccuracy: 0,
              inventoryCost: 0,
              distributionCost: 0,
              grossProfit: 0,
              grossMargin: 0,
              daysOnHand: 0,
              marketShare: 0,
              capacityUtilization: 0,
              projectedServiceLevel: 0,
              truckUtilization: 0,
              spotReliance: 0,
              score: 0,
              zScore: 0,
              count: 0
            });
          }
          
          const team = teamMap.get(result.teamId)!;
          team.id = result.id; // Keep updating to latest
          team.revenue += result.revenue;
          team.cogs += result.cogs;
          team.productionCost += result.productionCost || 0;
          team.fixedCost += result.fixedCost || 0;
          team.inventoryCost += result.inventoryCost;
          team.distributionCost += result.distributionCost;
          team.grossProfit += result.grossProfit;
          team.score += result.score;
          team.zScore += result.zScore;
          
          // Average metrics
          team.serviceLevel += result.serviceLevel;
          team.forecastAccuracy += result.forecastAccuracy;
          team.grossMargin += result.grossMargin;
          team.daysOnHand += result.daysOnHand;
          team.marketShare += result.marketShare;
          team.capacityUtilization += result.capacityUtilization;
          team.projectedServiceLevel += result.projectedServiceLevel;
          team.truckUtilization += result.truckUtilization;
          team.spotReliance += result.spotReliance;
          
          team.count++;
        }
        
        // Calculate averages and return
        const consolidatedResults = Array.from(teamMap.values()).map(team => ({
          ...team,
          serviceLevel: team.serviceLevel / team.count,
          forecastAccuracy: team.forecastAccuracy / team.count,
          grossMargin: team.grossMargin / team.count,
          daysOnHand: team.daysOnHand / team.count,
          marketShare: team.marketShare / team.count,
          capacityUtilization: team.capacityUtilization / team.count,
          projectedServiceLevel: team.projectedServiceLevel / team.count,
          truckUtilization: team.truckUtilization / team.count,
          spotReliance: team.spotReliance / team.count,
          count: undefined // Remove count from response
        }));
        
        res.json(consolidatedResults);
      } else {
        const results = await storage.getRoundResultsByGameAndRound(req.params.gameId, round);
        res.json(results);
      }
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Get detailed results for a team and round
  app.get('/api/teams/:teamId/detailed-results', requireAuth, async (req, res) => {
    try {
      const round = req.query.round ? parseInt(req.query.round as string) : undefined;
      if (!round) {
        return res.status(400).json({ message: 'Round number is required' });
      }

      // Get team to find game ID
      const team = await storage.getTeam(req.params.teamId);
      if (!team) {
        return res.status(404).json({ message: 'Team not found' });
      }

      // Check if user is admin or if results are published
      const isAdmin = req.user!.role === 'admin';
      const isPublished = await storage.getRoundPublicationStatus(team.gameId, round);
      
      if (!isAdmin && !isPublished) {
        return res.status(403).json({ message: 'Results for this round have not been published yet' });
      }

      // Fetch all production results for all TDPs and filter by team
      const productionResults = [];
      for (let tdp = 1; tdp <= 3; tdp++) {
        const tdpResults = await storage.getProductionResultsByGameRoundTDP(team.gameId, round, tdp);
        productionResults.push(...tdpResults.filter(r => r.teamId === req.params.teamId));
      }

      const allDistributionResults = await storage.getDistributionResultsByGameAndRound(team.gameId, round);
      const distributionResults = allDistributionResults.filter(r => r.teamId === req.params.teamId);

      const allSalesResults = await storage.getSalesResultsByGameAndRound(team.gameId, round);
      const salesResults = allSalesResults.filter(r => r.teamId === req.params.teamId);

      // Fetch game data for aggregations
      const [regions, products, categories, locations, routes, forecasts, pricing] = await Promise.all([
        storage.getRegionsByGame(team.gameId),
        storage.getProductsByGame(team.gameId),
        storage.getCategoriesByGame(team.gameId),
        storage.getLocationsByGame(team.gameId),
        storage.getRoutesByGame(team.gameId),
        storage.getForecastsByTeamAndRound(req.params.teamId, round),
        storage.getPricingByTeamAndRound(req.params.teamId, round)
      ]);

      // Build aggregated report data
      const report = buildCompanyReport({
        teamId: req.params.teamId,
        round,
        productionResults,
        distributionResults,
        salesResults,
        regions,
        products,
        categories,
        locations,
        routes,
        forecasts,
        pricing
      });

      res.json(report);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Get team comparison data for a specific round
  app.get('/api/games/:gameId/comparison', requireAuth, async (req, res) => {
    try {
      const round = req.query.round ? parseInt(req.query.round as string) : undefined;
      if (!round) {
        return res.status(400).json({ message: 'Round number is required' });
      }

      const game = await storage.getGame(req.params.gameId);
      if (!game) {
        return res.status(404).json({ message: 'Game not found' });
      }

      // Check if user is admin or if results are published
      const isAdmin = req.user!.role === 'admin';
      const isPublished = await storage.getRoundPublicationStatus(req.params.gameId, round);
      
      if (!isAdmin && !isPublished) {
        return res.status(403).json({ message: 'Results for this round have not been published yet' });
      }

      const results = await storage.getRoundResultsByGameAndRound(req.params.gameId, round);
      const teams = await storage.getTeamsByGame(req.params.gameId);
      
      // Enrich results with team names and calculate rankings
      const teamResultsWithNames = results.map(result => {
        const team = teams.find(t => t.id === result.teamId);
        return {
          ...result,
          teamName: team?.teamName || 'Unknown',
          isAI: team?.isAI || false,
        };
      });

      // Sort by zScore to determine rankings
      const sortedByScore = [...teamResultsWithNames].sort((a, b) => b.zScore - a.zScore);
      const rankings = sortedByScore.map((team, index) => ({
        teamId: team.teamId,
        rank: index + 1,
      }));

      res.json({
        round,
        totalRounds: game.totalRounds,
        teams: teamResultsWithNames,
        rankings,
      });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Get competitor report for a specific round
  app.get('/api/games/:gameId/competitor-report', requireAuth, async (req, res) => {
    try {
      const round = req.query.round ? parseInt(req.query.round as string) : undefined;
      if (!round) {
        return res.status(400).json({ message: 'Round number is required' });
      }

      const game = await storage.getGame(req.params.gameId);
      if (!game) {
        return res.status(404).json({ message: 'Game not found' });
      }

      // Get round results for all teams
      const roundResults = await storage.getRoundResultsByGameAndRound(req.params.gameId, round);
      const teams = await storage.getTeamsByGame(req.params.gameId);
      
      // Build team names map
      const teamNames: Record<string, string> = {};
      teams.forEach(team => {
        teamNames[team.id] = team.teamName;
      });

      // Fetch all sales results for the round
      const salesResults = await storage.getSalesResultsByGameAndRound(req.params.gameId, round);

      // Fetch all pricing for the round
      const allPricing = [];
      for (const team of teams) {
        const teamPricing = await storage.getPricingByTeamAndRound(team.id, round);
        allPricing.push(...teamPricing);
      }

      // Fetch game data
      const [regions, categories, products, locations] = await Promise.all([
        storage.getRegionsByGame(req.params.gameId),
        storage.getCategoriesByGame(req.params.gameId),
        storage.getProductsByGame(req.params.gameId),
        storage.getLocationsByGame(req.params.gameId)
      ]);

      // Build competitor report
      const report = buildCompetitorReport({
        round,
        roundResults,
        teamNames,
        salesResults,
        pricing: allPricing,
        regions,
        categories,
        products,
        locations
      });

      res.json(report);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Get detailed data for download/analysis (admin only)
  app.get('/api/games/:gameId/detailed-data', requireAuth, async (req, res) => {
    try {
      // Check if user is admin
      const session = req.session as any;
      if (session?.user?.role?.toLowerCase() !== 'admin') {
        return res.status(403).json({ message: 'Admin access required' });
      }

      const round = req.query.round ? parseInt(req.query.round as string) : undefined;
      const teamId = req.query.teamId as string | undefined;
      
      if (!round) {
        return res.status(400).json({ message: 'Round number is required' });
      }

      const game = await storage.getGame(req.params.gameId);
      if (!game) {
        return res.status(404).json({ message: 'Game not found' });
      }

      const teams = await storage.getTeamsByGame(req.params.gameId);
      const teamsToFetch = teamId ? teams.filter(t => t.id === teamId) : teams;

      // Fetch all game configuration data
      const [regions, products, categories, locations] = await Promise.all([
        storage.getRegionsByGame(req.params.gameId),
        storage.getProductsByGame(req.params.gameId),
        storage.getCategoriesByGame(req.params.gameId),
        storage.getLocationsByGame(req.params.gameId)
      ]);

      const detailedData: any = {
        round,
        gameId: req.params.gameId,
        gameName: game.name,
        teams: []
      };

      // For each team, fetch all their data
      for (const team of teamsToFetch) {
        const [
          forecasts,
          pricing,
          distribution,
          trucking,
          production,
          productionResults,
          distributionResults,
          salesResults
        ] = await Promise.all([
          storage.getForecastsByTeamAndRound(team.id, round),
          storage.getPricingByTeamAndRound(team.id, round),
          storage.getDistributionByTeamAndRound(team.id, round),
          storage.getTruckBookingsByTeamAndRound(team.id, round),
          storage.getProductionDecisionsByTeamAndRound(team.id, round),
          storage.getProductionResultsByTeamAndRound(team.id, round),
          storage.getDistributionResultsByTeamAndRound(team.id, round),
          storage.getSalesResultsByTeamAndRound(team.id, round)
        ]);

        // Transform data with human-readable names
        const teamData = {
          teamId: team.id,
          teamName: team.teamName,
          isAI: team.isAI,
          
          // Player Decisions
          forecasts: forecasts.map(f => ({
            depot: f.depot,
            product: f.product,
            tdp1: f.tdp1,
            tdp2: f.tdp2,
            tdp3: f.tdp3,
            total: f.tdp1 + f.tdp2 + f.tdp3
          })),
          
          pricing: pricing.map(p => ({
            region: p.region,
            product: p.product,
            price: p.price,
            promotionBudget: p.promotionBudget
          })),
          
          distribution: distribution.map(d => ({
            from: d.from,
            to: d.to,
            product: d.product,
            quantity: d.quantity
          })),
          
          trucking: trucking.map(t => ({
            from: t.from,
            to: t.to,
            truck30Count: t.truck30Count,
            truck60Count: t.truck60Count,
            totalCapacity: (t.truck30Count * 30) + (t.truck60Count * 60)
          })),
          
          production: production.map(p => ({
            factory: p.factory,
            product: p.product,
            quantity: p.quantity,
            priority: p.priority
          })),
          
          // Engine Results
          productionResults: productionResults.map(p => {
            const location = locations.find(l => l.id === p.factoryId);
            const product = products.find(pr => pr.id === p.productId);
            return {
              tdp: p.tdp,
              factory: location?.name || 'Unknown',
              product: product?.name || 'Unknown',
              plannedQuantity: p.plannedQuantity,
              producedQuantity: p.producedQuantity,
              efficiencyLoss: p.efficiencyLoss,
              changeoverApplied: p.changeoverApplied
            };
          }),
          
          distributionResults: distributionResults.map(d => {
            const fromLoc = locations.find(l => l.id === d.fromLocationId);
            const toLoc = locations.find(l => l.id === d.toLocationId);
            const product = products.find(p => p.id === d.productId);
            return {
              tdp: d.tdp,
              from: fromLoc?.name || 'Unknown',
              to: toLoc?.name || 'Unknown',
              product: product?.name || 'Unknown',
              dispatchedQuantity: d.dispatchedQuantity,
              arrivedQuantity: d.arrivedQuantity,
              transitLoss: d.transitLoss,
              arrivalTdp: d.arrivalTdp
            };
          }),
          
          salesResults: salesResults.map(s => {
            const depot = locations.find(l => l.id === s.depotId);
            const product = products.find(p => p.id === s.productId);
            const serviceLevel = s.demandedUnits > 0 ? (s.fulfilledUnits / s.demandedUnits) * 100 : 0;
            return {
              tdp: s.tdp,
              depot: depot?.name || 'Unknown',
              product: product?.name || 'Unknown',
              demandedUnits: s.demandedUnits,
              fulfilledUnits: s.fulfilledUnits,
              lostSales: s.lostSales,
              revenue: s.revenue,
              serviceLevel: serviceLevel.toFixed(2) + '%'
            };
          })
        };

        detailedData.teams.push(teamData);
      }

      // Add reference data
      detailedData.reference = {
        regions: regions.map(r => ({ id: r.id, name: r.name, marketType: r.marketType })),
        products: products.map(p => ({ id: p.id, name: p.name, categoryId: p.categoryId })),
        categories: categories.map(c => ({ id: c.id, name: c.name })),
        locations: locations.map(l => ({ id: l.id, name: l.name, type: l.type, regionId: l.regionId }))
      };

      res.json(detailedData);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Get analytics data for dashboard
  app.get('/api/games/:gameId/analytics', requireAuth, async (req, res) => {
    try {
      const { gameId } = req.params;
      const round = req.query.round ? parseInt(req.query.round as string) : undefined;

      const game = await storage.getGame(gameId);
      if (!game) {
        return res.status(404).json({ message: 'Game not found' });
      }

      const teams = await storage.getTeamsByGame(gameId);
      
      // Get all round results up to the current round or specified round
      const maxRound = round || game.currentRound;
      
      // Check if user is admin
      const isAdmin = req.user!.role === 'admin';
      
      // Get published rounds for non-admin users
      const publishedRounds = isAdmin ? null : await storage.getPublishedRoundsByGame(gameId);
      
      // Fetch all round results for this game
      const allResults: any[] = [];
      for (let r = 1; r <= maxRound; r++) {
        // Skip unpublished rounds for non-admins
        if (!isAdmin && publishedRounds && !publishedRounds.includes(r)) {
          continue;
        }
        const roundResults = await storage.getRoundResultsByGameAndRound(gameId, r);
        allResults.push(...roundResults);
      }
      
      const filteredResults = allResults;

      // Group results by team for trend analysis
      const teamTrends = teams.map(team => {
        const teamResults = filteredResults
          .filter((r: any) => r.teamId === team.id)
          .sort((a: any, b: any) => a.round - b.round);

        return {
          teamId: team.id,
          teamName: team.teamName,
          isAI: team.isAI,
          rounds: teamResults.map((r: any) => ({
            round: r.round,
            revenue: r.revenue,
            serviceLevel: r.serviceLevel,
            inventoryCost: r.inventoryCost,
            distributionCost: r.distributionCost,
            grossProfit: r.grossProfit,
            grossMargin: r.grossMargin,
            forecastAccuracy: r.forecastAccuracy,
            cogs: r.cogs,
            daysOnHand: r.daysOnHand,
            marketShare: r.marketShare,
            capacityUtilization: r.capacityUtilization,
            costToServe: r.costToServe,
            truckUtilization: r.truckUtilization,
            spotReliance: r.spotReliance,
            score: r.score,
            zScore: r.zScore,
          })),
        };
      });

      // Calculate cumulative scores over time
      const cumulativeData = teams.map(team => {
        const teamResults = filteredResults
          .filter((r: any) => r.teamId === team.id)
          .sort((a: any, b: any) => a.round - b.round);

        let cumulative = 0;
        return {
          teamId: team.id,
          teamName: team.teamName,
          isAI: team.isAI,
          data: teamResults.map((r: any) => {
            cumulative += r.score;
            return {
              round: r.round,
              cumulativeScore: cumulative,
            };
          }),
        };
      });

      // Calculate latest round metrics for comparison
      const latestRoundResults = filteredResults.filter((r: any) => r.round === maxRound);
      const teamComparison = latestRoundResults.map((r: any) => {
        const team = teams.find(t => t.id === r.teamId);
        return {
          teamId: r.teamId,
          teamName: team?.teamName || 'Unknown',
          isAI: team?.isAI || false,
          revenue: r.revenue,
          serviceLevel: r.serviceLevel,
          grossMargin: r.grossMargin,
          forecastAccuracy: r.forecastAccuracy,
          marketShare: r.marketShare,
          score: r.score,
        };
      }).sort((a, b) => b.score - a.score);

      // Calculate trends (comparing last round to previous round)
      const trends = teams.map(team => {
        const teamResults = filteredResults
          .filter((r: any) => r.teamId === team.id)
          .sort((a: any, b: any) => a.round - b.round);

        if (teamResults.length < 2) {
          return {
            teamId: team.id,
            teamName: team.teamName,
            revenueTrend: 0,
            serviceLevelTrend: 0,
            grossMarginTrend: 0,
            scoreTrend: 0,
          };
        }

        const latest = teamResults[teamResults.length - 1];
        const previous = teamResults[teamResults.length - 2];

        return {
          teamId: team.id,
          teamName: team.teamName,
          revenueTrend: previous.revenue ? ((latest.revenue - previous.revenue) / previous.revenue) * 100 : 0,
          serviceLevelTrend: previous.serviceLevel ? ((latest.serviceLevel - previous.serviceLevel) / previous.serviceLevel) * 100 : 0,
          grossMarginTrend: previous.grossMargin ? ((latest.grossMargin - previous.grossMargin) / previous.grossMargin) * 100 : 0,
          scoreTrend: previous.score ? ((latest.score - previous.score) / previous.score) * 100 : 0,
        };
      });

      // Identify best performers
      const bestRevenue = teamComparison.reduce((best: any, current: any) => 
        current.revenue > best.revenue ? current : best, teamComparison[0]);
      const bestServiceLevel = teamComparison.reduce((best: any, current: any) => 
        current.serviceLevel > best.serviceLevel ? current : best, teamComparison[0]);
      const bestMargin = teamComparison.reduce((best: any, current: any) => 
        current.grossMargin > best.grossMargin ? current : best, teamComparison[0]);

      res.json({
        round: maxRound,
        totalRounds: game.totalRounds,
        teamTrends,
        cumulativeData,
        teamComparison,
        trends,
        insights: {
          bestRevenue: bestRevenue ? {
            teamName: bestRevenue.teamName,
            value: bestRevenue.revenue,
          } : null,
          bestServiceLevel: bestServiceLevel ? {
            teamName: bestServiceLevel.teamName,
            value: bestServiceLevel.serviceLevel,
          } : null,
          bestMargin: bestMargin ? {
            teamName: bestMargin.teamName,
            value: bestMargin.grossMargin,
          } : null,
        },
      });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Export round results as CSV
  app.get('/api/games/:gameId/export/csv', requireAuth, async (req, res) => {
    try {
      const round = req.query.round ? parseInt(req.query.round as string) : undefined;
      if (!round) {
        return res.status(400).json({ message: 'Round number is required' });
      }

      const { exportGameResultsToCSV } = await import('./exportUtils');
      const csvData = await exportGameResultsToCSV(req.params.gameId, round);

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="round-${round}-results.csv"`);
      res.send(csvData);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Export round results as Excel
  app.get('/api/games/:gameId/export/excel', requireAuth, async (req, res) => {
    try {
      const round = req.query.round ? parseInt(req.query.round as string) : undefined;
      if (!round) {
        return res.status(400).json({ message: 'Round number is required' });
      }

      const { exportGameResultsToExcel } = await import('./exportUtils');
      const excelBuffer = await exportGameResultsToExcel(req.params.gameId, round);

      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="round-${round}-results.xlsx"`);
      res.send(excelBuffer);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Get scorecard (cumulative rankings across all rounds)
  app.get('/api/games/:gameId/scorecard', requireAuth, async (req, res) => {
    try {
      const teams = await storage.getTeamsByGame(req.params.gameId);
      
      // Sort by cumulative score (descending) and assign ranks
      const sortedTeams = [...teams].sort((a, b) => b.cumulativeScore - a.cumulativeScore);
      
      const scorecard = sortedTeams.map((team, index) => ({
        rank: index + 1,
        teamId: team.id,
        teamName: team.teamName,
        isAI: team.isAI,
        compositeScore: team.cumulativeScore,
        revenue: team.revenue,
        marketShare: team.marketShare,
        serviceLevel: team.serviceLevel,
        forecastAccuracy: team.forecastAccuracy,
        grossMargin: team.grossMargin,
        daysOnHand: team.daysOnHand,
        capacityUtilization: team.capacityUtilization,
        projectedServiceLevel: team.projectedServiceLevel,
        truckUtilization: team.truckUtilization,
        spotReliance: team.spotReliance,
      }));
      
      res.json(scorecard);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // ===== Supply Chain Configuration Routes =====

  // Regions
  app.get('/api/games/:gameId/regions', requireAuth, async (req, res) => {
    try {
      const regions = await storage.getRegionsByGame(req.params.gameId);
      res.json(regions);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  app.post('/api/games/:gameId/regions', requireAdmin, async (req, res) => {
    try {
      const validated = insertRegionSchema.parse({
        gameId: req.params.gameId,
        ...req.body
      });
      const region = await storage.createRegion(validated);
      res.json(region);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  app.patch('/api/regions/:id', requireAdmin, async (req, res) => {
    try {
      // Validate update payload (partial schema, no gameId/id changes)
      const updateSchema = insertRegionSchema.partial().omit({ gameId: true });
      const validated = updateSchema.parse(req.body);
      
      const updated = await storage.updateRegion(req.params.id, validated);
      if (!updated) {
        return res.status(404).json({ message: 'Region not found' });
      }
      res.json(updated);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  app.delete('/api/regions/:id', requireAdmin, async (req, res) => {
    try {
      const success = await storage.deleteRegion(req.params.id);
      if (!success) {
        return res.status(404).json({ message: 'Region not found' });
      }
      res.json({ success: true });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Categories
  app.get('/api/games/:gameId/categories', requireAuth, async (req, res) => {
    try {
      const categories = await storage.getCategoriesByGame(req.params.gameId);
      res.json(categories);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  app.post('/api/games/:gameId/categories', requireAdmin, async (req, res) => {
    try {
      const validated = insertCategorySchema.parse({
        gameId: req.params.gameId,
        ...req.body
      });
      const category = await storage.createCategory(validated);
      res.json(category);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  app.patch('/api/categories/:id', requireAdmin, async (req, res) => {
    try {
      // Validate update payload (partial schema, no gameId/id changes)
      const updateSchema = insertCategorySchema.partial().omit({ gameId: true });
      const validated = updateSchema.parse(req.body);
      
      const updated = await storage.updateCategory(req.params.id, validated);
      if (!updated) {
        return res.status(404).json({ message: 'Category not found' });
      }
      res.json(updated);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  app.delete('/api/categories/:id', requireAdmin, async (req, res) => {
    try {
      const success = await storage.deleteCategory(req.params.id);
      if (!success) {
        return res.status(404).json({ message: 'Category not found' });
      }
      res.json({ success: true });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Products
  app.get('/api/games/:gameId/products', requireAuth, async (req, res) => {
    try {
      const products = await storage.getProductsByGame(req.params.gameId);
      res.json(products);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  app.post('/api/games/:gameId/products', requireAdmin, async (req, res) => {
    try {
      const validated = insertProductSchema.parse({
        gameId: req.params.gameId,
        ...req.body
      });
      const product = await storage.createProduct(validated);
      res.json(product);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  app.patch('/api/products/:id', requireAdmin, async (req, res) => {
    try {
      // Validate update payload (partial schema, no gameId/id changes)
      const updateSchema = insertProductSchema.partial().omit({ gameId: true });
      const validated = updateSchema.parse(req.body);
      
      const updated = await storage.updateProduct(req.params.id, validated);
      if (!updated) {
        return res.status(404).json({ message: 'Product not found' });
      }
      res.json(updated);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  app.delete('/api/products/:id', requireAdmin, async (req, res) => {
    try {
      const success = await storage.deleteProduct(req.params.id);
      if (!success) {
        return res.status(404).json({ message: 'Product not found' });
      }
      res.json({ success: true });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Locations
  app.get('/api/games/:gameId/locations', requireAuth, async (req, res) => {
    try {
      const locations = await storage.getLocationsByGame(req.params.gameId);
      res.json(locations);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  app.post('/api/games/:gameId/locations', requireAdmin, async (req, res) => {
    try {
      const validated = insertLocationSchema.parse({
        gameId: req.params.gameId,
        ...req.body
      });
      const location = await storage.createLocation(validated);
      res.json(location);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  app.patch('/api/locations/:id', requireAdmin, async (req, res) => {
    try {
      // Validate update payload (partial schema, no gameId/id changes)
      const updateSchema = insertLocationSchema.partial().omit({ gameId: true });
      const validated = updateSchema.parse(req.body);
      
      const updated = await storage.updateLocation(req.params.id, validated);
      if (!updated) {
        return res.status(404).json({ message: 'Location not found' });
      }
      res.json(updated);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  app.delete('/api/locations/:id', requireAdmin, async (req, res) => {
    try {
      const success = await storage.deleteLocation(req.params.id);
      if (!success) {
        return res.status(404).json({ message: 'Location not found' });
      }
      res.json({ success: true });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Production Lines
  app.get('/api/games/:gameId/production-lines', requireAuth, async (req, res) => {
    try {
      const lines = await storage.getProductionLinesByGame(req.params.gameId);
      res.json(lines);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  async function validateProductionLineCategoryExclusivity(
    gameId: string, 
    factoryId: string, 
    productIds: string[], 
    excludeLineId?: string
  ): Promise<{ valid: boolean; message?: string }> {
    const products = await storage.getProductsByGame(gameId);
    const categories = await storage.getCategoriesByGame(gameId);
    const allLines = await storage.getProductionLinesByGame(gameId);
    
    const getCategoryName = (productId: string) => {
      const product = products.find(p => p.id === productId);
      if (!product) return undefined;
      const category = categories.find(c => c.id === product.categoryId);
      return category?.name;
    };
    
    const proposedCategories = new Set(
      productIds.map(pid => getCategoryName(pid)).filter(Boolean)
    );
    
    const existingLinesAtFactory = allLines.filter(
      l => l.factoryId === factoryId && l.id !== excludeLineId
    );
    const existingCategories = new Set<string>();
    
    for (const line of existingLinesAtFactory) {
      for (const pid of line.productIds) {
        const categoryName = getCategoryName(pid);
        if (categoryName) {
          existingCategories.add(categoryName);
        }
      }
    }
    
    const allCategories = new Set([...Array.from(existingCategories), ...Array.from(proposedCategories)]);
    const hasNutrition = allCategories.has('Nutrition');
    const hasPersonalCare = allCategories.has('Personal Care');
    
    if (hasNutrition && hasPersonalCare) {
      return {
        valid: false,
        message: 'Factories cannot produce both Nutrition and Personal Care products. This factory already produces products from one category.',
      };
    }
    
    return { valid: true };
  }

  app.post('/api/games/:gameId/production-lines', requireAdmin, async (req, res) => {
    try {
      const validated = insertProductionLineSchema.parse({
        gameId: req.params.gameId,
        ...req.body
      });
      
      const validation = await validateProductionLineCategoryExclusivity(
        req.params.gameId,
        validated.factoryId,
        validated.productIds
      );
      
      if (!validation.valid) {
        return res.status(400).json({ message: validation.message });
      }
      
      const line = await storage.createProductionLine(validated);
      res.json(line);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  app.patch('/api/production-lines/:id', requireAdmin, async (req, res) => {
    try {
      const updateSchema = insertProductionLineSchema.partial().omit({ gameId: true });
      const validated = updateSchema.parse(req.body);
      
      const [currentLine] = await db.select().from(productionLines).where(eq(productionLines.id, req.params.id));
      if (!currentLine) {
        return res.status(404).json({ message: 'Production line not found' });
      }
      
      const updatedFactoryId = validated.factoryId || currentLine.factoryId;
      const updatedProductIds = validated.productIds || currentLine.productIds;
      
      const validation = await validateProductionLineCategoryExclusivity(
        currentLine.gameId,
        updatedFactoryId,
        updatedProductIds,
        req.params.id
      );
      
      if (!validation.valid) {
        return res.status(400).json({ message: validation.message });
      }
      
      const updated = await storage.updateProductionLine(req.params.id, validated);
      if (!updated) {
        return res.status(404).json({ message: 'Production line not found' });
      }
      res.json(updated);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  app.delete('/api/production-lines/:id', requireAdmin, async (req, res) => {
    try {
      const success = await storage.deleteProductionLine(req.params.id);
      if (!success) {
        return res.status(404).json({ message: 'Production line not found' });
      }
      res.json({ success: true });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Routes
  app.get('/api/games/:gameId/routes', requireAuth, async (req, res) => {
    try {
      const routes = await storage.getRoutesByGame(req.params.gameId);
      res.json(routes);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  app.post('/api/games/:gameId/routes', requireAdmin, async (req, res) => {
    try {
      const validated = insertRouteSchema.parse({
        gameId: req.params.gameId,
        ...req.body
      });
      const route = await storage.createRoute(validated);
      res.json(route);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  app.patch('/api/routes/:id', requireAdmin, async (req, res) => {
    try {
      // Validate update payload (partial schema, no gameId/id changes)
      const updateSchema = insertRouteSchema.partial().omit({ gameId: true });
      const validated = updateSchema.parse(req.body);
      
      const updated = await storage.updateRoute(req.params.id, validated);
      if (!updated) {
        return res.status(404).json({ message: 'Route not found' });
      }
      res.json(updated);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  app.delete('/api/routes/:id', requireAdmin, async (req, res) => {
    try {
      const success = await storage.deleteRoute(req.params.id);
      if (!success) {
        return res.status(404).json({ message: 'Route not found' });
      }
      res.json({ success: true });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Location Diagram State
  app.get('/api/games/:gameId/diagram-state', requireAuth, async (req, res) => {
    try {
      const states = await storage.getLocationDiagramStatesByGame(req.params.gameId);
      res.json(states);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  app.post('/api/games/:gameId/diagram-state', requireAdmin, async (req, res) => {
    try {
      const validated = insertLocationDiagramStateSchema.parse({
        gameId: req.params.gameId,
        ...req.body
      });
      const state = await storage.upsertLocationDiagramState(validated);
      res.json(state);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Batch update diagram states
  app.post('/api/games/:gameId/diagram-state/batch', requireAdmin, async (req, res) => {
    try {
      const { states } = req.body;
      if (!Array.isArray(states)) {
        return res.status(400).json({ message: 'States must be an array' });
      }

      const updatedStates = [];
      for (const stateData of states) {
        const validated = insertLocationDiagramStateSchema.parse({
          gameId: req.params.gameId,
          ...stateData
        });
        const state = await storage.upsertLocationDiagramState(validated);
        updatedStates.push(state);
      }
      
      res.json(updatedStates);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Sales History
  app.get('/api/games/:gameId/sales-history', requireAuth, async (req, res) => {
    try {
      const history = await storage.getSalesHistoryByGame(req.params.gameId);
      res.json(history);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  app.post('/api/games/:gameId/sales-history', requireAdmin, async (req, res) => {
    try {
      const validated = insertSalesHistorySchema.parse({
        gameId: req.params.gameId,
        ...req.body
      });
      const history = await storage.createSalesHistory(validated);
      res.json(history);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  app.delete('/api/sales-history/:id', requireAdmin, async (req, res) => {
    try {
      const success = await storage.deleteSalesHistory(req.params.id);
      if (!success) {
        return res.status(404).json({ message: 'Sales history not found' });
      }
      res.json({ success: true });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Starting Inventory - Retrieve stored values for Round 1, TDP 1
  app.get('/api/games/:gameId/starting-inventory', requireAuth, async (req, res) => {
    try {
      const gameId = req.params.gameId;
      
      // Get the stored inventory for Round 1, TDP 1 (the initial starting inventory)
      const inventoryRecords = await storage.getLocationInventoryByGameRoundTDP(gameId, 1, 1);
      
      // Get teams, locations, products, categories, and regions for enriching the data
      const [teams, locations, products, categories, regions] = await Promise.all([
        storage.getTeamsByGame(gameId),
        storage.getLocationsByGame(gameId),
        storage.getProductsByGame(gameId),
        storage.getCategoriesByGame(gameId),
        storage.getRegionsByGame(gameId)
      ]);
      
      // Create lookup maps
      const locationMap = new Map(locations.map(l => [l.id, l]));
      const productMap = new Map(products.map(p => [p.id, p]));
      const categoryMap = new Map(categories.map(c => [c.id, c]));
      const regionMap = new Map(regions.map(r => [r.id, r]));
      
      // Format the response to match the expected structure
      // Aggregate inventory across all teams (they all have the same starting values)
      const inventoryByLocationProduct = new Map<string, number>();
      
      for (const record of inventoryRecords) {
        const key = `${record.locationId}|||${record.productId}`;
        // Since all teams have same starting inventory, just take the first team's values
        if (teams.length > 0 && record.teamId === teams[0].id) {
          inventoryByLocationProduct.set(key, record.quantity);
        }
      }
      
      // Convert to array format with enriched data
      const startingInventory = [];
      for (const [key, quantity] of Array.from(inventoryByLocationProduct.entries())) {
        const [locationId, productId] = key.split('|||');
        const location = locationMap.get(locationId);
        const product = productMap.get(productId);
        
        if (location && product) {
          const category = categoryMap.get(product.categoryId);
          const region = regionMap.get(location.regionId);
          
          startingInventory.push({
            locationId,
            locationName: location.name,
            locationType: location.type,
            regionId: location.regionId,
            regionName: region?.name || '',
            productId,
            productName: product.name,
            categoryId: product.categoryId,
            categoryName: category?.name || '',
            quantity
          });
        }
      }
      res.json(startingInventory);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  // Location Inventory
  app.get('/api/games/:gameId/location-inventory', requireAuth, async (req, res) => {
    try {
      const inventory = await storage.getLocationInventoryByGame(req.params.gameId);
      res.json(inventory);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(400).json({ message: errorMessage });
    }
  });

  const httpServer = createServer(app);

  // Set up WebSocket server
  const wss = new WebSocketServer({ 
    server: httpServer,
    path: '/ws'
  });

  wss.on('connection', (ws: WebSocket) => {
    let currentGameId: string | null = null;
    let isObserver = false;

    ws.on('message', async (data: Buffer) => {
      try {
        const message: WSMessage = JSON.parse(data.toString());

        switch (message.type) {
          case 'join_game':
            // Validate game exists
            const game = await storage.getGame(message.gameId);
            if (!game) {
              ws.send(JSON.stringify({ 
                type: 'error', 
                reason: 'Game not found' 
              }));
              break;
            }

            // Leave previous game if any
            if (currentGameId) {
              if (isObserver) {
                const prevObservers = observerConnections.get(currentGameId);
                if (prevObservers) {
                  prevObservers.delete(ws);
                }
              } else {
                const prevConnections = gameConnections.get(currentGameId);
                if (prevConnections) {
                  prevConnections.delete(ws);
                }
              }
            }

            // Join new game
            isObserver = false;
            currentGameId = message.gameId;
            if (!gameConnections.has(currentGameId)) {
              gameConnections.set(currentGameId, new Set());
            }
            gameConnections.get(currentGameId)!.add(ws);

            // Send acknowledgement
            ws.send(JSON.stringify({ 
              type: 'joined', 
              gameId: currentGameId 
            }));
            break;

          case 'join_game_as_observer':
            // Validate game exists
            const observedGame = await storage.getGame(message.gameId);
            if (!observedGame) {
              ws.send(JSON.stringify({ 
                type: 'error', 
                reason: 'Game not found' 
              }));
              break;
            }

            // Leave previous game/observer mode if any
            if (currentGameId) {
              if (isObserver) {
                const prevObservers = observerConnections.get(currentGameId);
                if (prevObservers) {
                  prevObservers.delete(ws);
                }
              } else {
                const prevConnections = gameConnections.get(currentGameId);
                if (prevConnections) {
                  prevConnections.delete(ws);
                }
              }
            }

            // Join as observer
            isObserver = true;
            currentGameId = message.gameId;
            if (!observerConnections.has(currentGameId)) {
              observerConnections.set(currentGameId, new Set());
            }
            observerConnections.get(currentGameId)!.add(ws);

            // Send acknowledgement
            ws.send(JSON.stringify({ 
              type: 'observer_joined', 
              gameId: currentGameId 
            }));
            break;

          case 'leave_game':
            if (currentGameId && !isObserver) {
              const connections = gameConnections.get(currentGameId);
              if (connections) {
                connections.delete(ws);
              }
              currentGameId = null;
            }
            break;

          case 'leave_observer':
            if (currentGameId && isObserver) {
              const observers = observerConnections.get(currentGameId);
              if (observers) {
                observers.delete(ws);
              }
              currentGameId = null;
              isObserver = false;
            }
            break;
        }
      } catch (error) {
        console.error('WebSocket message error:', error);
      }
    });

    ws.on('close', () => {
      // Remove from connections on disconnect
      if (currentGameId) {
        if (isObserver) {
          const observers = observerConnections.get(currentGameId);
          if (observers) {
            observers.delete(ws);
            if (observers.size === 0) {
              observerConnections.delete(currentGameId);
            }
          }
        } else {
          const connections = gameConnections.get(currentGameId);
          if (connections) {
            connections.delete(ws);
            if (connections.size === 0) {
              gameConnections.delete(currentGameId);
            }
          }
        }
      }
    });
  });

  return httpServer;
}
