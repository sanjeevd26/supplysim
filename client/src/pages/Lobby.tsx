import { useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import GameSetupForm from "@/components/GameSetupForm";
import { useAuth } from "@/hooks/use-auth";
import { UserCog, LogOut, Pencil, Trash2, Play } from "lucide-react";
import type { Game } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { NotificationCenter } from "@/components/NotificationCenter";
import { useState } from "react";
import logoImage from "@assets/stock_images/supply_chain_network_90458149.jpg";

export default function Lobby() {
  const [, setLocation] = useLocation();
  const { user, isAdmin, logoutMutation } = useAuth();
  const { toast } = useToast();
  const [selectedGames, setSelectedGames] = useState<Set<string>>(new Set());

  const { data: games = [], isLoading } = useQuery<Game[]>({
    queryKey: ['/api/games'],
  });

  const deleteGameMutation = useMutation({
    mutationFn: async (gameId: string) => {
      const response = await fetch(`/api/games/${gameId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to delete game');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games'] });
      toast({
        title: "Game deleted",
        description: "The game has been successfully deleted.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete game",
        variant: "destructive",
      });
    },
  });

  const bulkDeleteGamesMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      const response = await apiRequest("POST", "/api/games/bulk-delete", { ids });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to delete games');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games'] });
      setSelectedGames(new Set());
      toast({
        title: "Games deleted",
        description: "The selected games have been successfully deleted.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete games",
        variant: "destructive",
      });
    },
  });

  const startGameMutation = useMutation({
    mutationFn: async (gameId: string) => {
      const response = await apiRequest("POST", `/api/games/${gameId}/start`, {});
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to start game');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games'] });
      toast({
        title: "Game started",
        description: "The game has been activated. Players can now access it and Round 1 briefing is available.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to start game",
        variant: "destructive",
      });
    },
  });

  const handleJoinGame = (gameId: string) => {
    setLocation(`/game/${gameId}`);
  };

  const handleEditGame = (gameId: string) => {
    setLocation(`/game-setup?gameId=${gameId}`);
  };

  const handleDeleteGame = async (gameId: string, gameName: string) => {
    if (confirm(`Are you sure you want to delete "${gameName}"? This action cannot be undone.`)) {
      deleteGameMutation.mutate(gameId);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedGames.size === 0) return;
    
    if (confirm(`Are you sure you want to delete ${selectedGames.size} game(s)? This action cannot be undone.`)) {
      bulkDeleteGamesMutation.mutate(Array.from(selectedGames));
    }
  };

  const handleStartGame = async (gameId: string, gameName: string) => {
    if (confirm(`Start "${gameName}"? This will activate the game and send notifications to all players.`)) {
      startGameMutation.mutate(gameId);
    }
  };

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedGames(new Set(games.map(g => g.id)));
    } else {
      setSelectedGames(new Set());
    }
  };

  const handleSelectGame = (gameId: string, checked: boolean) => {
    const newSelected = new Set(selectedGames);
    if (checked) {
      newSelected.add(gameId);
    } else {
      newSelected.delete(gameId);
    }
    setSelectedGames(newSelected);
  };

  const handleLogout = async () => {
    await logoutMutation.mutateAsync();
    setLocation("/login");
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src={logoImage} alt="SupplySim AI Logo" className="w-10 h-10 rounded-md object-cover" data-testid="img-logo-header" />
            <div className="text-xl font-bold">SupplySim AI</div>
          </div>
          <div className="flex items-center gap-2">
            {user && (
              <span className="text-sm text-muted-foreground mr-2">{user.username}</span>
            )}
            {isAdmin && (
              <Button 
                variant="outline"
                size="sm"
                onClick={() => setLocation('/users')} 
                data-testid="button-nav-users"
              >
                <UserCog className="mr-2 h-4 w-4" />
                Users
              </Button>
            )}
            <NotificationCenter />
            <Button 
              variant="ghost"
              size="icon"
              onClick={handleLogout} 
              data-testid="button-logout-lobby"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 max-w-5xl">
        <div className="mb-6">
          <h1 className="text-2xl font-bold mb-1">Game Lobby</h1>
          <p className="text-sm text-muted-foreground">
            {isAdmin ? "Create and manage games" : "Browse and join games"}
          </p>
        </div>

        {isAdmin && (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Create New Game</CardTitle>
            </CardHeader>
            <CardContent>
              <GameSetupForm />
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Available Games</CardTitle>
              {isAdmin && selectedGames.size > 0 && (
                <Button 
                  variant="destructive"
                  size="sm"
                  onClick={handleBulkDelete}
                  disabled={bulkDeleteGamesMutation.isPending}
                  data-testid="button-bulk-delete-games"
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete Selected ({selectedGames.size})
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <p className="text-center py-8 text-muted-foreground">Loading...</p>
            ) : games.length === 0 ? (
              <p className="text-center py-8 text-muted-foreground">
                {isAdmin ? "Create your first game above" : "No games available yet"}
              </p>
            ) : (
              <>
                {isAdmin && games.length > 0 && (
                  <div className="flex items-center gap-2 mb-3 pb-3 border-b">
                    <Checkbox 
                      id="select-all-games"
                      checked={selectedGames.size === games.length && games.length > 0}
                      onCheckedChange={handleSelectAll}
                      data-testid="checkbox-select-all-games"
                    />
                    <label 
                      htmlFor="select-all-games" 
                      className="text-sm font-medium cursor-pointer"
                    >
                      Select All
                    </label>
                  </div>
                )}
                <div className="space-y-3">
                  {games.map(game => (
                    <div
                      key={game.id}
                      className="flex items-center gap-3 p-4 border rounded-lg hover-elevate"
                      data-testid={`game-${game.id}`}
                    >
                      {isAdmin && (
                        <Checkbox 
                          checked={selectedGames.has(game.id)}
                          onCheckedChange={(checked) => handleSelectGame(game.id, checked as boolean)}
                          data-testid={`checkbox-game-${game.id}`}
                        />
                      )}
                      <div className="flex-1 flex items-center justify-between">
                        <div>
                          <h3 className="font-semibold">{game.name}</h3>
                          <p className="text-sm text-muted-foreground">
                            {game.humanTeams}/{game.totalTeams} players • Round {game.currentRound}/{game.totalRounds}
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">
                            Created: {new Date(game.createdAt).toLocaleString()} • 
                            Last Modified: {new Date(game.updatedAt).toLocaleString()}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`text-xs px-2 py-1 rounded ${
                            game.status === 'waiting' ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200' :
                            game.status === 'in-progress' ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' :
                            'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200'
                          }`}>
                            {game.status}
                          </span>
                          {isAdmin && (
                            <>
                              {game.status === 'waiting' && (
                                <Button 
                                  variant="default"
                                  size="sm"
                                  onClick={() => handleStartGame(game.id, game.name)}
                                  disabled={startGameMutation.isPending}
                                  data-testid={`button-start-${game.id}`}
                                >
                                  <Play className="h-4 w-4 mr-1" />
                                  Start Game
                                </Button>
                              )}
                              <Button 
                                variant="outline"
                                size="icon"
                                onClick={() => handleEditGame(game.id)}
                                data-testid={`button-edit-${game.id}`}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button 
                                variant="outline"
                                size="icon"
                                onClick={() => handleDeleteGame(game.id, game.name)}
                                disabled={deleteGameMutation.isPending}
                                data-testid={`button-delete-${game.id}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </>
                          )}
                          <Button 
                            size="sm"
                            onClick={() => handleJoinGame(game.id)}
                            data-testid={`button-join-${game.id}`}
                          >
                            {isAdmin ? 'Manage' : 'Join'}
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
