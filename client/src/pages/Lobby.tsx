import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import GameLobbyCard from "@/components/GameLobbyCard";
import GameSetupForm from "@/components/GameSetupForm";
import ThemeToggle from "@/components/ThemeToggle";
import { ArrowLeft } from "lucide-react";
import type { Game } from "@shared/schema";

export default function Lobby() {
  const [, setLocation] = useLocation();

  const { data: games = [], isLoading } = useQuery<Game[]>({
    queryKey: ['/api/games'],
  });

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
                    players={game.humanTeams || 0}
                    maxPlayers={game.totalTeams || 8}
                    status={game.status}
                    round={game.status === 'in-progress' ? game.currentRound : undefined}
                    onJoin={() => handleJoinGame(game.id)}
                  />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="create">
            <GameSetupForm />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
