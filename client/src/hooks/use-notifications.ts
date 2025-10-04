import { useState, useEffect, useCallback } from 'react';
import { useWebSocket, type Notification } from '@/lib/useWebSocket';
import { useToast } from '@/hooks/use-toast';

const STORAGE_KEY = 'supplysim-notifications';
const MAX_NOTIFICATIONS = 50;

export function useNotifications() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const { subscribe } = useWebSocket();
  const { toast } = useToast();

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        setNotifications(parsed);
      } catch (error) {
        console.error('Failed to parse stored notifications:', error);
      }
    }
  }, []);

  const persistNotifications = useCallback((notifs: Notification[]) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notifs));
    } catch (error) {
      console.error('Failed to persist notifications:', error);
    }
  }, []);

  const addNotification = useCallback((notification: Notification) => {
    setNotifications(prev => {
      const newNotifications = [notification, ...prev].slice(0, MAX_NOTIFICATIONS);
      persistNotifications(newNotifications);
      return newNotifications;
    });

    toast({
      title: notification.title,
      description: notification.message,
    });
  }, [persistNotifications, toast]);

  useEffect(() => {
    const unsubscribe = subscribe((message) => {
      if (message.type === 'notification') {
        addNotification(message.notification);
      }
    });

    return unsubscribe;
  }, [subscribe, addNotification]);

  const markAsRead = useCallback((notificationId: string) => {
    setNotifications(prev => {
      const updated = prev.map(n => 
        n.id === notificationId ? { ...n, read: true } : n
      );
      persistNotifications(updated);
      return updated;
    });
  }, [persistNotifications]);

  const markAllAsRead = useCallback(() => {
    setNotifications(prev => {
      const updated = prev.map(n => ({ ...n, read: true }));
      persistNotifications(updated);
      return updated;
    });
  }, [persistNotifications]);

  const clearAll = useCallback(() => {
    setNotifications([]);
    persistNotifications([]);
  }, [persistNotifications]);

  const unreadCount = notifications.filter(n => !n.read).length;

  return {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    clearAll,
  };
}
