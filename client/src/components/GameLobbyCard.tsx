import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Users, Clock } from "lucide-react";

interface GameLobbyCardProps {
  gameName: string;
  players: number;
  maxPlayers: number;
  status: 'waiting' | 'in-progress' | 'completed';
  round?: number;
  onJoin?: () => void;
}

export default function GameLobbyCard({ gameName, players, maxPlayers, status, round, onJoin }: GameLobbyCardProps) {
  const statusColors = {
    waiting: 'bg-chart-3 text-white',
    'in-progress': 'bg-chart-2 text-white',
    completed: 'bg-muted text-muted-foreground'
  };

  return (
    <Card className="hover-elevate" data-testid={`card-game-${gameName.toLowerCase().replace(/\s+/g, '-')}`}>
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <CardTitle>{gameName}</CardTitle>
            <CardDescription className="mt-1">
              {status === 'in-progress' && `Round ${round} of 12`}
              {status === 'waiting' && 'Waiting for players'}
              {status === 'completed' && 'Game finished'}
            </CardDescription>
          </div>
          <Badge className={statusColors[status]} data-testid={`badge-status-${status}`}>
            {status === 'in-progress' ? 'In Progress' : status === 'waiting' ? 'Waiting' : 'Completed'}
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-1">
            <Users className="h-4 w-4" />
            <span data-testid={`text-players-${players}`}>{players}/{maxPlayers} Players</span>
          </div>
          {status === 'in-progress' && (
            <div className="flex items-center gap-1">
              <Clock className="h-4 w-4" />
              <span>5:30 left</span>
            </div>
          )}
        </div>
      </CardContent>
      {status === 'waiting' && (
        <CardFooter>
          <Button 
            className="w-full" 
            onClick={onJoin}
            data-testid="button-join-game"
          >
            Join Game
          </Button>
        </CardFooter>
      )}
    </Card>
  );
}
