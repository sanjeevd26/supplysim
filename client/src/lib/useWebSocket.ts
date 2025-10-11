import { useEffect, useRef, useCallback, useState } from 'react';
import type { Game, Team } from '@shared/schema';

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

type WSMessage = 
  | { type: 'join_game', gameId: string, playerId: string }
  | { type: 'join_game_as_observer', gameId: string }
  | { type: 'leave_game', gameId: string, playerId: string }
  | { type: 'leave_observer', gameId: string }
  | { type: 'game_updated', gameId: string, game: Game }
  | { type: 'team_updated', gameId: string, team: Team }
  | { type: 'decision_submitted', gameId: string, teamId: string, decisionType: string }
  | { type: 'decision_saved', gameId: string, teamId: string, decisionType: string, round: number }
  | { type: 'round_completed', gameId: string, round: number }
  | { type: 'participant_ready', gameId: string, participantId: string, ready: boolean }
  | { type: 'joined', gameId: string }
  | { type: 'observer_joined', gameId: string }
  | { type: 'notification', gameId: string, notification: Notification }
  | { type: 'error', reason: string };

type MessageHandler = (message: WSMessage) => void;

// Debug logging (only in development)
const DEBUG = import.meta.env.DEV;
const wsLog = (...args: unknown[]) => {
  if (DEBUG) console.log('[WebSocket]', ...args);
};
const wsError = (...args: unknown[]) => {
  if (DEBUG) console.error('[WebSocket]', ...args);
};

export function useWebSocket() {
  const ws = useRef<WebSocket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const handlers = useRef<Set<MessageHandler>>(new Set());
  const messageQueue = useRef<WSMessage[]>([]);
  const reconnectAttempt = useRef(0);
  const reconnectTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastGameId = useRef<string | null>(null);
  const lastPlayerId = useRef<string | null>(null);
  
  // Message queue cap to prevent unbounded growth during long disconnections
  const MAX_QUEUE_SIZE = 200;

  const connect = useCallback(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    
    const socket = new WebSocket(wsUrl);
    
    socket.onopen = () => {
      setIsConnected(true);
      const isReconnect = reconnectAttempt.current > 0;
      reconnectAttempt.current = 0;
      wsLog('Connected');

      // Send queued messages
      while (messageQueue.current.length > 0) {
        const msg = messageQueue.current.shift();
        if (msg) {
          socket.send(JSON.stringify(msg));
        }
      }

      // Auto-rejoin last game if this is a reconnection (not initial connect)
      if (isReconnect && lastGameId.current && lastPlayerId.current) {
        socket.send(JSON.stringify({ 
          type: 'join_game', 
          gameId: lastGameId.current, 
          playerId: lastPlayerId.current 
        }));
      }
    };

    socket.onmessage = (event) => {
      try {
        const message: WSMessage = JSON.parse(event.data);
        handlers.current.forEach(handler => handler(message));
      } catch (error) {
        wsError('Failed to parse message:', error);
      }
    };

    socket.onclose = () => {
      setIsConnected(false);
      wsLog('Disconnected');

      // Attempt reconnection with exponential backoff
      const delay = Math.min(1000 * Math.pow(2, reconnectAttempt.current), 30000);
      reconnectAttempt.current++;
      
      reconnectTimeout.current = setTimeout(() => {
        wsLog(`Reconnecting (attempt ${reconnectAttempt.current})...`);
        connect();
      }, delay);
    };

    socket.onerror = (error) => {
      wsError('Connection error:', error);
    };

    ws.current = socket;
  }, []);

  useEffect(() => {
    connect();

    return () => {
      if (reconnectTimeout.current) {
        clearTimeout(reconnectTimeout.current);
      }
      ws.current?.close();
    };
  }, [connect]);

  const send = useCallback((message: WSMessage) => {
    if (ws.current?.readyState === WebSocket.OPEN) {
      ws.current.send(JSON.stringify(message));
    } else {
      // Queue message if not connected (with cap to prevent unbounded growth)
      if (messageQueue.current.length < MAX_QUEUE_SIZE) {
        messageQueue.current.push(message);
      } else {
        wsLog(`Message queue full (${MAX_QUEUE_SIZE}), dropping oldest message`);
        messageQueue.current.shift();
        messageQueue.current.push(message);
      }
    }
  }, []);

  const subscribe = useCallback((handler: MessageHandler) => {
    handlers.current.add(handler);
    return () => {
      handlers.current.delete(handler);
    };
  }, []);

  const joinGame = useCallback((gameId: string, playerId: string) => {
    lastGameId.current = gameId;
    lastPlayerId.current = playerId;
    send({ type: 'join_game', gameId, playerId });
  }, [send]);

  const leaveGame = useCallback((gameId: string, playerId: string) => {
    lastGameId.current = null;
    lastPlayerId.current = null;
    send({ type: 'leave_game', gameId, playerId });
  }, [send]);

  const joinGameAsObserver = useCallback((gameId: string) => {
    lastGameId.current = gameId;
    lastPlayerId.current = null;
    send({ type: 'join_game_as_observer', gameId });
  }, [send]);

  const leaveObserver = useCallback((gameId: string) => {
    lastGameId.current = null;
    lastPlayerId.current = null;
    send({ type: 'leave_observer', gameId });
  }, [send]);

  return {
    isConnected,
    send,
    subscribe,
    joinGame,
    leaveGame,
    joinGameAsObserver,
    leaveObserver,
  };
}
