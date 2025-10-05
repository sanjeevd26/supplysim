import { useEffect, useState } from 'react';
import { Clock, Pause } from 'lucide-react';

interface CountdownTimerProps {
  endTime: string | null;
  isPaused?: boolean;
  pausedTimeRemaining?: number | null;
}

export function CountdownTimer({ endTime, isPaused = false, pausedTimeRemaining }: CountdownTimerProps) {
  const [timeRemaining, setTimeRemaining] = useState<string>('');
  const [isUrgent, setIsUrgent] = useState(false);

  useEffect(() => {
    if (isPaused && pausedTimeRemaining) {
      // Show paused time
      const diff = pausedTimeRemaining;
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      setIsUrgent(diff < 60 * 60 * 1000);

      if (days > 0) {
        setTimeRemaining(`${days}d ${hours}h ${minutes}m`);
      } else if (hours > 0) {
        setTimeRemaining(`${hours}h ${minutes}m ${seconds}s`);
      } else {
        setTimeRemaining(`${minutes}m ${seconds}s`);
      }
      return;
    }

    if (!endTime) {
      setTimeRemaining('');
      return;
    }

    const calculateTimeRemaining = () => {
      const end = new Date(endTime).getTime();
      const now = new Date().getTime();
      const diff = end - now;

      if (diff <= 0) {
        setTimeRemaining('Time expired');
        setIsUrgent(true);
        return;
      }

      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      // Set urgent if less than 1 hour remaining
      setIsUrgent(diff < 60 * 60 * 1000);

      if (days > 0) {
        setTimeRemaining(`${days}d ${hours}h ${minutes}m`);
      } else if (hours > 0) {
        setTimeRemaining(`${hours}h ${minutes}m ${seconds}s`);
      } else {
        setTimeRemaining(`${minutes}m ${seconds}s`);
      }
    };

    calculateTimeRemaining();
    const interval = setInterval(calculateTimeRemaining, 1000);

    return () => clearInterval(interval);
  }, [endTime, isPaused, pausedTimeRemaining]);

  if (!timeRemaining && !isPaused) {
    return null;
  }

  return (
    <div 
      className={`flex items-center gap-2 px-3 py-2 rounded-md ${
        isPaused ? 'bg-muted text-muted-foreground' :
        isUrgent ? 'bg-destructive/10 text-destructive' : 'bg-primary/10 text-primary'
      }`}
      data-testid="countdown-timer"
    >
      {isPaused ? <Pause className="h-4 w-4" /> : <Clock className="h-4 w-4" />}
      <span className="font-medium text-sm" data-testid="text-time-remaining">
        {isPaused ? 'PAUSED: ' : ''}{timeRemaining}
      </span>
    </div>
  );
}
