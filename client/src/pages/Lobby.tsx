import { useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import GameLobbyCard from "@/components/GameLobbyCard";
import ThemeToggle from "@/components/ThemeToggle";
import { ArrowLeft, Plus } from "lucide-react";

export default function Lobby() {
  const [, setLocation] = useLocation();
  const [gameName, setGameName] = useState('');

  //todo: remove mock functionality
  const mockGames = [
    { id: 1, gameName: 'Supply Chain Masters', players: 6, maxPlayers: 8, status: 'waiting' as const },
    { id: 2, gameName: 'Regional Competition', players: 8, maxPlayers: 8, status: 'in-progress' as const, round: 3 },
    { id: 3, gameName: 'Practice Round', players: 4, maxPlayers: 8, status: 'completed' as const },
    { id: 4, gameName: 'Elite Challenge', players: 5, maxPlayers: 8, status: 'waiting' as const },
  ];

  const handleCreateGame = () => {
    console.log('Creating game:', gameName);
    setLocation('/game');
  };

  const handleJoinGame = (gameId: number) => {
    console.log('Joining game:', gameId);
    setLocation('/game');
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
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {mockGames.map(game => (
                <GameLobbyCard
                  key={game.id}
                  gameName={game.gameName}
                  players={game.players}
                  maxPlayers={game.maxPlayers}
                  status={game.status}
                  round={game.round}
                  onJoin={() => handleJoinGame(game.id)}
                />
              ))}
            </div>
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
                      defaultValue="8"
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
                      defaultValue="0"
                      min="0"
                      max="7"
                      data-testid="input-ai-opponents"
                    />
                  </div>
                </div>
                <Button 
                  className="w-full" 
                  onClick={handleCreateGame}
                  data-testid="button-create-game"
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Create Game
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
