import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { 
  insertGameSchema, 
  gameSetupSchema,
  insertTeamSchema, 
  insertParticipantSchema,
  insertForecastSchema,
  insertPricingSchema,
  insertDistributionSchema,
  insertUserSchema,
  type Game,
  type Team
} from "@shared/schema";
import { z } from "zod";
import { advanceRound } from "./roundProgression";
import { broadcastToGame, gameConnections, type WSMessage } from "./ws";
import { setupAuth, requireAuth, requireAdmin, hashPassword } from "./auth";

export async function registerRoutes(app: Express): Promise<Server> {
  // Setup authentication routes
  setupAuth(app);

  // User management APIs (Admin only)
  
  // Get all users (Admin only)
  app.get('/api/users', requireAdmin, async (req, res) => {
    try {
      const users = await storage.getAllUsers();
      // Don't send passwords to client
      const usersWithoutPasswords = users.map(({ password, ...user }) => user);
      res.json(usersWithoutPasswords);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Create a new user (Admin only)
  app.post('/api/users', requireAdmin, async (req, res) => {
    try {
      const validated = insertUserSchema.parse(req.body);
      
      // Check if username or email already exists
      const existingUsername = await storage.getUserByUsername(validated.username);
      if (existingUsername) {
        return res.status(400).json({ message: 'Username already exists' });
      }

      const existingEmail = await storage.getUserByEmail(validated.email);
      if (existingEmail) {
        return res.status(400).json({ message: 'Email already exists' });
      }

      // Hash password before storing
      const hashedPassword = await hashPassword(validated.password);
      const user = await storage.createUser({
        ...validated,
        password: hashedPassword,
      });

      // Don't send password to client
      const { password, ...userWithoutPassword } = user;
      res.status(201).json(userWithoutPassword);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      res.status(400).json({ message: error.message });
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
      
      // Player only sees games where they have a team
      const userEmail = req.user!.email;
      const teams = await storage.getAllTeams();
      const userTeams = teams.filter((team: Team) => team.email === userEmail);
      const userGameIds = new Set(userTeams.map((team: Team) => team.gameId));
      const filteredGames = games.filter((game: Game) => userGameIds.has(game.id));
      
      res.json(filteredGames);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Create a new game with admin setup (Admin only)
  app.post('/api/games', requireAdmin, async (req, res) => {
    try {
      const validated = gameSetupSchema.parse({
        name: req.body.name,
        adminEmail: req.body.adminEmail,
        totalTeams: req.body.totalTeams || 8,
        humanTeams: req.body.humanTeams || 1,
        totalRounds: req.body.totalRounds || 12,
        roundDurationMinutes: req.body.roundDurationMinutes || 1440,
        currentRound: 1,
        status: 'waiting',
        humanTeamConfigs: req.body.humanTeamConfigs || [],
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

      // Create human teams
      for (const teamConfig of validated.humanTeamConfigs) {
        await storage.createTeam({
          gameId: game.id,
          teamName: teamConfig.teamName,
          email: teamConfig.email,
          isAI: false,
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
        await storage.seedSupplyChainForGame(game.id);
        // Fetch the updated game with configurationStatus = 'configured'
        const updatedGame = await storage.getGame(game.id);
        if (updatedGame) {
          res.json(updatedGame);
          // Broadcast game update to all connected clients
          broadcastToGame(updatedGame.id, { type: 'game_updated', game: updatedGame });
        } else {
          res.json(game);
        }
      } catch (seedError: any) {
        console.error('Failed to seed supply chain configuration:', seedError);
        // Return the game in draft status if seeding fails
        res.json(game);
      }
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      res.status(400).json({ message: error.message });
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
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Start a game
  app.post('/api/games/:gameId/start', async (req, res) => {
    try {
      const game = await storage.getGame(req.params.gameId);
      if (!game) {
        return res.status(404).json({ message: 'Game not found' });
      }

      if (game.status !== 'waiting') {
        return res.status(400).json({ message: 'Game already started' });
      }

      const updated = await storage.updateGame(req.params.gameId, { 
        status: 'in-progress' 
      });

      // Broadcast game update to all participants
      broadcastToGame(req.params.gameId, {
        type: 'game_updated',
        gameId: req.params.gameId,
        game: updated,
      });

      res.json(updated);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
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
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      res.status(400).json({ message: error.message });
    }
  });

  // Get teams for a game
  app.get('/api/games/:gameId/teams', async (req, res) => {
    try {
      const teams = await storage.getTeamsByGame(req.params.gameId);
      res.json(teams);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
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

      // Broadcast participant joined
      const participants = await storage.getParticipantsByGame(req.params.gameId);
      broadcastToGame(req.params.gameId, {
        type: 'game_updated',
        gameId: req.params.gameId,
        game: { ...game, participants },
      });

      res.json(participant);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      res.status(400).json({ message: error.message });
    }
  });

  // Get participants for a game
  app.get('/api/games/:gameId/participants', async (req, res) => {
    try {
      const participants = await storage.getParticipantsByGame(req.params.gameId);
      res.json(participants);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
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
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Decision submission APIs

  // Submit forecast decision (upsert)
  app.post('/api/games/:gameId/forecasts', async (req, res) => {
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
        round: req.body.round ?? game.currentRound,
        region: req.body.region,
        depot: req.body.depot,
        product: req.body.product,
        tdp1: req.body.tdp1 ?? 0,
        tdp2: req.body.tdp2 ?? 0,
        tdp3: req.body.tdp3 ?? 0,
      });

      const forecast = await storage.upsertForecast(validated);

      // Broadcast decision submitted
      broadcastToGame(req.params.gameId, {
        type: 'decision_submitted',
        gameId: req.params.gameId,
        teamId: req.body.teamId,
        decisionType: 'forecast',
      });

      res.json(forecast);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      res.status(400).json({ message: error.message });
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
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Submit pricing decision (upsert)
  app.post('/api/games/:gameId/pricing', async (req, res) => {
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
        round: req.body.round ?? game.currentRound,
        region: req.body.region,
        product: req.body.product,
        price: req.body.price,
        promotionBudget: req.body.promotionBudget ?? 0,
      });

      const pricing = await storage.upsertPricing(validated);

      // Broadcast decision submitted
      broadcastToGame(req.params.gameId, {
        type: 'decision_submitted',
        gameId: req.params.gameId,
        teamId: req.body.teamId,
        decisionType: 'pricing',
      });

      res.json(pricing);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      res.status(400).json({ message: error.message });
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
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Submit distribution decision (upsert)
  app.post('/api/games/:gameId/distribution', async (req, res) => {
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
        round: req.body.round ?? game.currentRound,
        fromLocation: req.body.fromLocation,
        toLocation: req.body.toLocation,
        truck30Count: req.body.truck30Count ?? 0,
        truck60Count: req.body.truck60Count ?? 0,
      });

      const distribution = await storage.upsertDistribution(validated);

      // Broadcast decision submitted
      broadcastToGame(req.params.gameId, {
        type: 'decision_submitted',
        gameId: req.params.gameId,
        teamId: req.body.teamId,
        decisionType: 'distribution',
      });

      res.json(distribution);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      res.status(400).json({ message: error.message });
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
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Round progression

  // Advance to next round (process current round and move to next)
  app.post('/api/games/:gameId/advance-round', async (req, res) => {
    try {
      await advanceRound(req.params.gameId);
      
      const game = await storage.getGame(req.params.gameId);
      res.json(game);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Get round results for a team and round
  app.get('/api/teams/:teamId/results', async (req, res) => {
    try {
      const round = req.query.round ? parseInt(req.query.round as string) : undefined;
      if (!round) {
        return res.status(400).json({ message: 'Round number is required' });
      }

      const result = await storage.getRoundResultsByTeamAndRound(req.params.teamId, round);
      res.json(result);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Get all round results for a game and round
  app.get('/api/games/:gameId/results', async (req, res) => {
    try {
      const round = req.query.round ? parseInt(req.query.round as string) : undefined;
      if (!round) {
        return res.status(400).json({ message: 'Round number is required' });
      }

      const results = await storage.getRoundResultsByGameAndRound(req.params.gameId, round);
      res.json(results);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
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
              const prevConnections = gameConnections.get(currentGameId);
              if (prevConnections) {
                prevConnections.delete(ws);
              }
            }

            // Join new game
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

          case 'leave_game':
            if (currentGameId) {
              const connections = gameConnections.get(currentGameId);
              if (connections) {
                connections.delete(ws);
              }
              currentGameId = null;
            }
            break;
        }
      } catch (error) {
        console.error('WebSocket message error:', error);
      }
    });

    ws.on('close', () => {
      // Remove from game connections on disconnect
      if (currentGameId) {
        const connections = gameConnections.get(currentGameId);
        if (connections) {
          connections.delete(ws);
          if (connections.size === 0) {
            gameConnections.delete(currentGameId);
          }
        }
      }
    });
  });

  return httpServer;
}
