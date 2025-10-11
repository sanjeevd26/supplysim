import { WebSocket } from "ws";
import type { Game, Team } from "@shared/schema";

export type NotificationType = 
  | 'round_started'
  | 'round_ended'
  | 'decision_deadline'
  | 'results_ready'
  | 'team_joined';

export interface Notification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  timestamp: number;
  link?: string;
  read?: boolean;
}

// WebSocket message types
export type WSMessage = 
  | { type: 'join_game', gameId: string, playerId: string }
  | { type: 'join_game_as_observer', gameId: string }
  | { type: 'leave_game', gameId: string, playerId: string }
  | { type: 'leave_observer', gameId: string }
  | { type: 'game_updated', gameId: string, game: Game }
  | { type: 'game_deleted', gameId: string }
  | { type: 'team_updated', gameId: string, team: Team }
  | { type: 'decision_submitted', gameId: string, teamId: string, decisionType: string }
  | { type: 'decision_saved', gameId: string, teamId: string, decisionType: string, round: number }
  | { type: 'round_submitted', gameId: string, teamId: string, round: number }
  | { type: 'round_completed', gameId: string, round: number }
  | { type: 'round_started', gameId: string, round: number, roundEndsAt: string }
  | { type: 'round_locked', gameId: string, round: number }
  | { type: 'timer_paused', gameId: string }
  | { type: 'timer_resumed', gameId: string, roundEndsAt: string }
  | { type: 'results_published', gameId: string, round: number }
  | { type: 'next_round', gameId: string, round: number }
  | { type: 'game_completed', gameId: string, round: number }
  | { type: 'participant_ready', gameId: string, participantId: string, ready: boolean }
  | { type: 'joined', gameId: string }
  | { type: 'observer_joined', gameId: string }
  | { type: 'notification', gameId: string, notification: Notification }
  | { type: 'error', reason: string };

// Store WebSocket connections by game ID
export const gameConnections = new Map<string, Set<WebSocket>>();

// Store observer connections separately (admins watching games)
export const observerConnections = new Map<string, Set<WebSocket>>();

// Helper to broadcast message to all clients in a game (including observers)
export function broadcastToGame(gameId: string, message: WSMessage) {
  const connections = gameConnections.get(gameId);
  const observers = observerConnections.get(gameId);
  
  const messageStr = JSON.stringify(message);
  
  // Send to regular participants
  if (connections) {
    connections.forEach(ws => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(messageStr);
      }
    });
  }
  
  // Send to observers
  if (observers) {
    observers.forEach(ws => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(messageStr);
      }
    });
  }
}

// Helper to send notification to all participants in a game
export function sendNotification(
  gameId: string,
  type: NotificationType,
  title: string,
  message: string,
  link?: string
) {
  const notification: Notification = {
    id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    type,
    title,
    message,
    timestamp: Date.now(),
    link,
    read: false,
  };

  broadcastToGame(gameId, {
    type: 'notification',
    gameId,
    notification,
  });
}
