import { useState } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import GameLobbyCard from "@/components/GameLobbyCard";
import ThemeToggle from "@/components/ThemeToggle";
import { ArrowLeft, Plus } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Game } from "@shared/schema";

export default function Lobby() {
  const [, setLocation] = useLocation();
  const [gameName, setGameName] = useState('');
  const [maxPlayers, setMaxPlayers] = useState(8);
  const [aiOpponents, setAiOpponents] = useState(0);
  const { toast } = useToast();

  const { data: games = [], isLoading } = useQuery<Game[]>({
    queryKey: ['/api/games'],
  });

  const createGameMutation = useMutation({
    mutationFn: async () => {
      const game = await apiRequest<Game>('/api/games', {
        method: 'POST',
        body: JSON.stringify({ name: gameName, maxPlayers }),
      });
      
      // Create AI teams if requested
      for (let i = 0; i < aiOpponents; i++) {
        await apiRequest(`/api/games/${game.id}/teams`, {
          method: 'POST',
          body: JSON.stringify({ teamName: `AI Team ${i + 1}`, isAI: true }),
        });
      }
      
      return game;
    },
    onSuccess: (game) => {
      queryClient.invalidateQueries({ queryKey: ['/api/games'] });
      toast({ title: 'Game created successfully!' });
      setLocation(`/game?gameId=${game.id}`);
    },
    onError: (error: Error) => {
      toast({ title: 'Failed to create game', description: error.message, variant: 'destructive' });
    },
  });

  const handleCreateGame = () => {
    if (!gameName.trim()) {
      toast({ title: 'Please enter a game name', variant: 'destructive' });
      return;
    }
    createGameMutation.mutate();
  };

  const handleJoinGame = (gameId: string) => {
    setLocation(`/game?gameId=${gameId}`);
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button 
              variant="ghost" 
              size="icon"
              onClick={() => setLocation('/')}
              data-testid="button-back-home"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div className="text-2xl font-bold text-primary">SupplySim</div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-2">Game Lobby</h1>
          <p className="text-muted-foreground">Create a new game or join an existing one</p>
        </div>

        <Tabs defaultValue="browse" className="space-y-6">
          <TabsList>
            <TabsTrigger value="browse" data-testid="tab-browse">Browse Games</TabsTrigger>
            <TabsTrigger value="create" data-testid="tab-create">Create Game</TabsTrigger>
          </TabsList>

          <TabsContent value="browse" className="space-y-6">
            {isLoading ? (
              <div className="text-center py-12 text-muted-foreground">Loading games...</div>
            ) : games.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">No games available. Create one to get started!</div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {games.map(game => (
                  <GameLobbyCard
                    key={game.id}
                    gameName={game.name}
                    players={Math.floor(game.maxPlayers * Math.random())}
                    maxPlayers={game.maxPlayers}
                    status={game.status}
                    round={game.status === 'in-progress' ? game.currentRound : undefined}
                    onJoin={() => handleJoinGame(game.id)}
                  />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="create">
            <Card className="max-w-2xl">
              <CardHeader>
                <CardTitle>Create New Game</CardTitle>
                <CardDescription>Set up a new supply chain simulation game</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-2">
                  <Label htmlFor="game-name">Game Name</Label>
                  <Input
                    id="game-name"
                    placeholder="Enter game name"
                    value={gameName}
                    onChange={(e) => setGameName(e.target.value)}
                    data-testid="input-game-name"
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="max-players">Max Players</Label>
                    <Input
                      id="max-players"
                      type="number"
                      value={maxPlayers}
                      onChange={(e) => setMaxPlayers(parseInt(e.target.value) || 8)}
                      min="2"
                      max="8"
                      data-testid="input-max-players"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="ai-opponents">AI Opponents</Label>
                    <Input
                      id="ai-opponents"
                      type="number"
                      value={aiOpponents}
                      onChange={(e) => setAiOpponents(parseInt(e.target.value) || 0)}
                      min="0"
                      max="7"
                      data-testid="input-ai-opponents"
                    />
                  </div>
                </div>
                <Button 
                  className="w-full" 
                  onClick={handleCreateGame}
                  disabled={createGameMutation.isPending}
                  data-testid="button-create-game"
                >
                  <Plus className="mr-2 h-4 w-4" />
                  {createGameMutation.isPending ? 'Creating...' : 'Create Game'}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
