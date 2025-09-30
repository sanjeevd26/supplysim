import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { insertGameSchema, insertTeamSchema, insertParticipantSchema } from "@shared/schema";
import { z } from "zod";

// WebSocket message types
type WSMessage = 
  | { type: 'join_game', gameId: string, playerId: string }
  | { type: 'leave_game', gameId: string, playerId: string }
  | { type: 'game_updated', gameId: string, game: any }
  | { type: 'team_updated', gameId: string, team: any }
  | { type: 'decision_submitted', gameId: string, teamId: string, decisionType: string }
  | { type: 'round_completed', gameId: string, round: number }
  | { type: 'participant_ready', gameId: string, participantId: string, ready: boolean }
  | { type: 'joined', gameId: string }
  | { type: 'error', reason: string };

// Store WebSocket connections by game ID
const gameConnections = new Map<string, Set<WebSocket>>();

// Helper to broadcast message to all clients in a game
export function broadcastToGame(gameId: string, message: WSMessage) {
  const connections = gameConnections.get(gameId);
  if (!connections) return;

  const messageStr = JSON.stringify(message);
  connections.forEach(ws => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(messageStr);
    }
  });
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Game management APIs
  
  // Get all games
  app.get('/api/games', async (req, res) => {
    try {
      const games = await storage.getAllGames();
      res.json(games);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Create a new game
  app.post('/api/games', async (req, res) => {
    try {
      const validated = insertGameSchema.parse({
        name: req.body.name || req.body.gameName,
        maxPlayers: req.body.maxPlayers || 8,
        totalRounds: req.body.totalRounds || 12,
        currentRound: 1,
        status: 'waiting',
      });
      
      const game = await storage.createGame(validated);
      res.json(game);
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

      const validated = insertTeamSchema.parse({
        gameId: req.params.gameId,
        teamName: req.body.teamName,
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
