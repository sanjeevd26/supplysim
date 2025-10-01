import { WebSocket } from "ws";
import type { Game, Team } from "@shared/schema";

// WebSocket message types
export type WSMessage = 
  | { type: 'join_game', gameId: string, playerId: string }
  | { type: 'leave_game', gameId: string, playerId: string }
  | { type: 'game_updated', gameId: string, game: Game }
  | { type: 'game_deleted', gameId: string }
  | { type: 'team_updated', gameId: string, team: Team }
  | { type: 'decision_submitted', gameId: string, teamId: string, decisionType: string }
  | { type: 'round_completed', gameId: string, round: number }
  | { type: 'participant_ready', gameId: string, participantId: string, ready: boolean }
  | { type: 'joined', gameId: string }
  | { type: 'error', reason: string };

// Store WebSocket connections by game ID
export const gameConnections = new Map<string, Set<WebSocket>>();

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
