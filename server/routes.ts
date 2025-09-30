import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";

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
  // put application routes here
  // prefix all routes with /api

  // use storage to perform CRUD operations on the storage interface
  // e.g. storage.insertUser(user) or storage.getUserByUsername(username)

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
