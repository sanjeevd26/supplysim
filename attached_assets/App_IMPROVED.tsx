import { useState, useEffect, useMemo, useCallback } from 'react';
import { supabase, supabaseInitError } from './services/supabaseClient';
import { Game, View, PlayerDecisions, TeamResult, UserRole } from './types';
import type { User } from '@supabase/gotrue-js';
import { Header } from './components/Header';
import { LandingPage } from './components/LandingPage';
import { GameLobby } from './components/GameLobby';
import { Dashboard } from './components/Dashboard';
import { DecisionCenter } from './components/DecisionCenter';
import { Briefing } from './components/Briefing';
import { LoadingSpinner } from './components/LoadingSpinner';
import { Toast } from './components/Toast';
import { INITIAL_PLAYER_DECISIONS } from './constants';
import { GameCreation } from './components/GameCreation';
import { ServerCrash } from 'lucide-react';
import { invokeFunction } from './services/api';

type AppView = 'LANDING' | 'CREATING' | 'LOBBY' | 'GAME';

type ToastMessage = {
  message: string;
  type: 'success' | 'error' | 'warning';
} | null;

// IMPROVEMENT 1: Extract custom hooks for better code organization

// Custom hook for authentication management
function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [userRole, setUserRole] = useState<UserRole | null>(null);
  const [initError, setInitError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (supabaseInitError) {
      setInitError(supabaseInitError);
      setLoading(false);
      return;
    }

    if (!supabase) {
      setInitError("Connection to backend services failed unexpectedly. Please check the console for errors.");
      setLoading(false);
      return;
    }

    const initTimeout = setTimeout(() => {
      setInitError("Initialization timed out. This often indicates a network or CORS issue. Please verify that your Cloud Run deployment URL has been added to your Supabase project's 'URL Configuration' settings under Auth > URL Configuration. Also check the browser console for network errors.");
      setLoading(false);
    }, 10000);

    const checkSession = async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession();
        if (error) throw new Error(error.message);

        const sessionUser = session?.user ?? null;
        setUser(sessionUser);
        setUserRole(sessionUser?.app_metadata?.role as UserRole | null);
      } catch (e: unknown) {
        const errorMessage = e instanceof Error ? e.message : 'Unknown error occurred';
        setInitError(`Failed to connect to the authentication service. This may be a CORS issue or a network problem. Please ensure your Cloud Run URL is in Supabase's URL Configuration. Error: ${errorMessage}`);
      } finally {
        clearTimeout(initTimeout);
        setLoading(false);
      }
    };
    
    checkSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const sessionUser = session?.user ?? null;
      setUser(sessionUser);
      setUserRole(sessionUser?.app_metadata?.role as UserRole | null);
    });

    return () => {
      clearTimeout(initTimeout);
      subscription.unsubscribe();
    };
  }, []);

  const logout = useCallback(() => {
    if (supabase) {
      supabase.auth.signOut();
    }
  }, []);

  return { user, userRole, initError, loading, logout };
}

// Custom hook for game management
function useGameManagement(user: User | null) {
  const [game, setGame] = useState<Game | null>(null);
  const [createdGames, setCreatedGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(false);
  
  // IMPROVEMENT 2: Fixed dependency issue - removed user from deps since we check it inside
  const fetchCreatedGames = useCallback(async () => {
    if (!user || !supabase) {
      setCreatedGames([]);
      return;
    }
    
    try {
      const { data, error } = await supabase
        .from('games')
        .select('*')
        .eq('game_config->>creatorUid', user.id);
        
      if (error) throw error;
      setCreatedGames(data || []);
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : 'Unknown error';
      console.error("Error fetching created games:", errorMessage);
      throw new Error(`Failed to refresh game list: ${errorMessage}`);
    }
  }, [user?.id]); // Only depend on user.id, not the entire user object

  useEffect(() => {
    fetchCreatedGames().catch(() => {
      // Error already logged in fetchCreatedGames
    });
  }, [fetchCreatedGames]);

  const loadGame = useCallback(async (gameId: string) => {
    if (!supabase) throw new Error("Supabase client not available.");
    
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('games')
        .select('*')
        .eq('id', gameId)
        .single();
        
      if (error) throw error;
      if (!data) throw new Error("Game not found.");
      
      setGame(data as Game);
      return data as Game;
    } finally {
      setLoading(false);
    }
  }, []);

  const deleteGame = useCallback(async (gameId: string) => {
    if (!user) throw new Error("You must be logged in to delete a game.");
    if (!window.confirm("Are you sure you want to permanently delete this game? This action cannot be undone.")) {
      return;
    }
    
    setLoading(true);
    try {
      await invokeFunction('delete-game', { gameId });
      await fetchCreatedGames();
    } finally {
      setLoading(false);
    }
  }, [user, fetchCreatedGames]);

  return {
    game,
    setGame,
    createdGames,
    loading,
    setLoading,
    fetchCreatedGames,
    loadGame,
    deleteGame,
  };
}

// Custom hook for player decisions
function usePlayerDecisions(
  game: Game | null,
  user: User | null,
  playerTeamName: string
) {
  const [playerDecisions, setPlayerDecisions] = useState<PlayerDecisions>(INITIAL_PLAYER_DECISIONS);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fetch decisions when round changes
  useEffect(() => {
    const fetchDecisions = async () => {
      if (!game || !user || !playerTeamName || game.game_state.currentRound <= 0 || !supabase) {
        return;
      }

      try {
        const { data, error } = await supabase
          .from('decisions')
          .select('decisions')
          .eq('game_id', game.id)
          .eq('round', game.game_state.currentRound)
          .eq('team_name', playerTeamName)
          .maybeSingle();

        if (error) throw error;
        
        setPlayerDecisions(data?.decisions as PlayerDecisions ?? INITIAL_PLAYER_DECISIONS);
      } catch (e: unknown) {
        const errorMessage = e instanceof Error ? e.message : 'Unknown error';
        console.error("Error fetching player decisions:", errorMessage);
      }
    };
    
    fetchDecisions();
  }, [game?.id, game?.game_state.currentRound, user, playerTeamName]);

  // Real-time subscription for collaborative editing
  useEffect(() => {
    if (!game?.id || !supabase || !playerTeamName || game.game_state.currentRound === 0) {
      return;
    }

    const channel = supabase
      .channel(`decisions:${game.id}:${playerTeamName}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'decisions',
        filter: `game_id=eq.${game.id} and round=eq.${game.game_state.currentRound} and team_name=eq.${playerTeamName}`
      }, (payload) => {
        console.log('Decision state updated via subscription:', payload);
        if (payload.eventType === 'DELETE' || !payload.new) {
          setPlayerDecisions(INITIAL_PLAYER_DECISIONS);
        } else {
          const updatedDecisions = payload.new as { decisions: PlayerDecisions };
          setPlayerDecisions(updatedDecisions.decisions);
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [game?.id, game?.game_state.currentRound, playerTeamName]);

  const submitDecisions = useCallback(async () => {
    if (!game || !user || !supabase) {
      throw new Error("Missing required data to submit decisions.");
    }
    
    setIsSubmitting(true);
    try {
      const { error } = await supabase.from('decisions').upsert({
        game_id: game.id,
        round: game.game_state.currentRound,
        team_name: playerTeamName,
        decisions: playerDecisions,
        user_id: user.id,
      }, { onConflict: 'game_id,round,team_name' });
      
      if (error) throw error;
    } finally {
      setIsSubmitting(false);
    }
  }, [game, user, playerTeamName, playerDecisions]);

  return {
    playerDecisions,
    setPlayerDecisions,
    isSubmitting,
    submitDecisions,
  };
}

// IMPROVEMENT 3: Main component is now much cleaner
function App() {
  // Use custom hooks
  const { user, userRole, initError, loading: authLoading, logout } = useAuth();
  const {
    game,
    setGame,
    createdGames,
    loading: gameLoading,
    setLoading: setGameLoading,
    fetchCreatedGames,
    loadGame,
    deleteGame,
  } = useGameManagement(user);

  // UI state
  const [appView, setAppView] = useState<AppView>('LANDING');
  const [activeGameView, setActiveGameView] = useState<View>('DASHBOARD');
  const [gameToEdit, setGameToEdit] = useState<Game | null>(null);
  const [toast, setToast] = useState<ToastMessage>(null);
  const [error, setError] = useState<string | null>(null);

  // Derived state
  const isAdmin = useMemo(() => game?.game_config.creatorUid === user?.id, [game, user]);
  
  const playerTeamName = useMemo(() => {
    if (!user || !game) return '';
    const team = game.game_config.humanTeamDetails.find(t => t.email === user.email);
    return team?.name || 'Observer';
  }, [user, game]);

  const playerTeamResult = useMemo((): TeamResult | undefined => {
    if (!game || !playerTeamName || game.game_state.currentRound === 1) {
      return undefined;
    }
    return game.game_state.teamResults.find(r => r.teamName === playerTeamName);
  }, [game, playerTeamName]);

  // Decision management
  const {
    playerDecisions,
    setPlayerDecisions,
    isSubmitting,
    submitDecisions,
  } = usePlayerDecisions(game, user, playerTeamName);

  // Game state real-time subscription
  useEffect(() => {
    if (!game?.id || !supabase) return;

    const channel = supabase
      .channel(`game:${game.id}`)
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'games',
        filter: `id=eq.${game.id}`
      }, (payload) => {
        console.log('Game state updated via subscription:', payload.new);
        const updatedGame = payload.new as Game;

        setGame(prevGame => {
          if (prevGame && prevGame.game_state.currentRound === 0 && updatedGame.game_state.currentRound > 0) {
            setAppView('GAME');
            setToast({ message: 'The game has started!', type: 'success' });
          }
          return updatedGame;
        });
        
        setGameLoading(false);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [game?.id, setGame, setGameLoading]);

  // Auth state change listener
  useEffect(() => {
    if (!user) {
      setGame(null);
      setAppView('LANDING');
    }
  }, [user, setGame]);

  // IMPROVEMENT 4: Consolidated error handling
  const showError = useCallback((message: string) => {
    setToast({ message, type: 'error' });
  }, []);

  const showSuccess = useCallback((message: string) => {
    setToast({ message, type: 'success' });
  }, []);

  // IMPROVEMENT 5: Better error handling with unknown type
  const handleRunRound = useCallback(async () => {
    if (!game || !isAdmin) return;
    
    setGameLoading(true);
    setToast({ message: `Round ${game.game_state.currentRound} has ended. Simulating results...`, type: 'success' });
    
    try {
      await invokeFunction('run-round', { gameId: game.id });
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : 'Unknown error occurred';
      setError(`Failed to run round: ${errorMessage}`);
    }
  }, [game, isAdmin, setGameLoading]);

  // Auto-run round when timer ends
  useEffect(() => {
    if (!game || !isAdmin || game.game_state.isPaused || game.game_state.currentRound === 0 || game.game_state.currentRound > game.game_config.totalRounds) {
      return;
    }
    
    const timeRemaining = game.game_state.roundEndTime - Date.now();
    if (timeRemaining <= 0) {
      handleRunRound();
      return;
    }
    
    const timer = setTimeout(handleRunRound, timeRemaining);
    return () => clearTimeout(timer);
  }, [game, isAdmin, handleRunRound]);

  const handleJoinGame = useCallback(async (gameId: string) => {
    if (!user || !supabase) {
      showError("You must be logged in to join a game.");
      return;
    }
    
    setGameLoading(true);
    setError(null);

    try {
      const { data: gameData, error: fetchError } = await supabase
        .from('games')
        .select('*')
        .eq('id', gameId)
        .single();
        
      if (fetchError || !gameData) {
        throw fetchError || new Error("Game not found.");
      }
      
      const playerEmail = user.email!;
      const isPlayerInGame = gameData.game_config.humanTeamDetails.some(
        (p: { email: string }) => p.email === playerEmail
      );
      
      if (!isPlayerInGame && gameData.game_config.creatorUid !== user.id) {
        throw new Error("You are not part of this game.");
      }

      const updatedPlayers = {
        ...gameData.game_state.players,
        [playerEmail]: { uid: user.id, status: 'JOINED' }
      };
      
      const { data: updatedGame, error: updateError } = await supabase
        .from('games')
        .update({ game_state: { ...gameData.game_state, players: updatedPlayers } })
        .eq('id', gameId)
        .select()
        .single();
          
      if (updateError) throw updateError;
      if (!updatedGame) throw new Error("Failed to update game.");

      setGame(updatedGame as Game);
      setAppView(updatedGame.game_state.currentRound === 0 ? 'LOBBY' : 'GAME');
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : 'Unknown error';
      showError(`Failed to join game: ${errorMessage}`);
    } finally {
      setGameLoading(false);
    }
  }, [user, showError, setGameLoading, setGame]);

  const handleStartGame = useCallback(async () => {
    if (!game || !isAdmin) return;
    
    setGameLoading(true);
    try {
      await invokeFunction('start-game', { gameId: game.id });
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : 'Unknown error';
      setError(`Failed to start game: ${errorMessage}`);
      setGameLoading(false);
    }
  }, [game, isAdmin, setGameLoading]);

  const handleLoadGame = useCallback(async (gameId: string) => {
    try {
      const loadedGame = await loadGame(gameId);
      setAppView(loadedGame.game_state.currentRound === 0 ? 'LOBBY' : 'GAME');
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : 'Unknown error';
      showError(`Failed to load game: ${errorMessage}`);
    }
  }, [loadGame, showError]);

  const handleSubmitDecisions = useCallback(async () => {
    try {
      await submitDecisions();
      showSuccess('Decisions submitted successfully!');
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : 'Unknown error';
      showError(`Failed to submit decisions: ${errorMessage}`);
    }
  }, [submitDecisions, showSuccess, showError]);

  const handleTogglePause = useCallback(async () => {
    if (!game || !isAdmin) return;
    
    try {
      await invokeFunction('toggle-pause', { gameId: game.id });
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : 'Unknown error';
      showError(`Failed to toggle pause: ${errorMessage}`);
    }
  }, [game, isAdmin, showError]);

  const handleRegenerateWorld = useCallback(async () => {
    if (!game || !isAdmin) return;
    if (!window.confirm("Are you sure you want to regenerate the game world? This will create new regions, products, and locations, and will erase any existing sales data.")) {
      return;
    }
    
    setGameLoading(true);
    setToast({ message: "Requesting a new game world from the AI...", type: 'warning' });
    
    try {
      await invokeFunction('regenerate-world', { gameId: game.id });
      showSuccess("Game world regenerated! You may need to regenerate sales data too.");
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : 'Unknown error';
      showError(`Failed to regenerate world: ${errorMessage}`);
    } finally {
      setGameLoading(false);
    }
  }, [game, isAdmin, setGameLoading, showSuccess, showError]);

  const handleRegenerateSales = useCallback(async () => {
    if (!game || !isAdmin) return;
    if (!window.confirm("Are you sure you want to regenerate the sales data? This will create new historical sales and production capacities based on the current world.")) {
      return;
    }
    
    setGameLoading(true);
    setToast({ message: "Generating new historical sales data...", type: 'warning' });
    
    try {
      await invokeFunction('regenerate-sales', { gameId: game.id });
      showSuccess("Historical data and capacities have been regenerated.");
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : 'Unknown error';
      showError(`Failed to regenerate sales data: ${errorMessage}`);
    } finally {
      setGameLoading(false);
    }
  }, [game, isAdmin, setGameLoading, showSuccess, showError]);

  const handleDeleteGame = useCallback(async (gameId: string) => {
    try {
      await deleteGame(gameId);
      showSuccess('Game deleted successfully.');
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : 'Unknown error';
      showError(`Failed to delete game: ${errorMessage}`);
    }
  }, [deleteGame, showSuccess, showError]);

  const handleCreateRequest = useCallback(() => {
    setGameToEdit(null);
    setAppView('CREATING');
  }, []);

  const handleRequestModify = useCallback((gameId: string) => {
    const gameToModify = createdGames.find(g => g.id === gameId);
    if (gameToModify) {
      setGameToEdit(gameToModify);
      setAppView('CREATING');
    } else {
      showError("Could not find the game to modify.");
    }
  }, [createdGames, showError]);

  const handleGameCreated = useCallback((newGame: Game) => {
    setGame(newGame);
    fetchCreatedGames();
    setAppView('LOBBY');
  }, [fetchCreatedGames, setGame]);

  const handleGameModified = useCallback(() => {
    setGameToEdit(null);
    fetchCreatedGames();
    showSuccess("Game settings updated successfully!");
    setAppView('LANDING');
  }, [fetchCreatedGames, showSuccess]);

  const handleBackToLanding = useCallback(() => {
    setGame(null);
    setActiveGameView('DASHBOARD');
    setAppView('LANDING');
  }, [setGame]);

  // Render initialization error screen
  if (initError) {
    const isCorsError = initError.toLowerCase().includes("cors") || 
                       initError.toLowerCase().includes("network") || 
                       initError.toLowerCase().includes("timed out") || 
                       initError.toLowerCase().includes("failed to fetch");
    const isEnvVarError = initError.toLowerCase().includes("environment variable");
    const isLocalConfigError = initError.toLowerCase().includes("local configuration needed");
    
    return (
      <div className="min-h-screen bg-gray-100 flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-3xl bg-white rounded-lg shadow-2xl p-8 border-t-8 border-red-500">
          <div className="flex items-center mb-4">
            <ServerCrash className="w-10 h-10 text-red-500 mr-4 flex-shrink-0" />
            <h1 className="text-3xl font-bold text-gray-800">Application Initialization Failed</h1>
          </div>
          <div className="bg-red-50 p-4 rounded-md">
            <p className="text-md text-red-800 font-semibold">Error Details:</p>
            <p className="text-sm text-red-700 mt-1 font-mono">{initError}</p>
          </div>
          
          {/* Error-specific help sections would go here */}
        </div>
      </div>
    );
  }

  const loading = authLoading || gameLoading;

  // Main render
  return (
    <div className="min-h-screen bg-gray-50">
      <Header
        user={user}
        userRole={userRole}
        onLogout={logout}
        onBackToLanding={handleBackToLanding}
        currentView={appView}
      />
      
      {loading && <LoadingSpinner />}
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
      {error && (
        <div className="fixed top-4 right-4 bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
          {error}
        </div>
      )}

      {appView === 'LANDING' && (
        <LandingPage
          user={user}
          createdGames={createdGames}
          onCreateGame={handleCreateRequest}
          onJoinGame={handleJoinGame}
          onLoadGame={handleLoadGame}
          onModifyGame={handleRequestModify}
          onDeleteGame={handleDeleteGame}
        />
      )}

      {appView === 'CREATING' && (
        <GameCreation
          user={user}
          existingGame={gameToEdit}
          onGameCreated={handleGameCreated}
          onGameModified={handleGameModified}
          onCancel={handleBackToLanding}
        />
      )}

      {appView === 'LOBBY' && game && user && (
        <GameLobby
          game={game}
          user={user}
          isAdmin={isAdmin}
          onStartGame={handleStartGame}
          onBackToLanding={handleBackToLanding}
        />
      )}

      {appView === 'GAME' && game && user && (
        <div className="container mx-auto px-4 py-8">
          {activeGameView === 'DASHBOARD' && (
            <Dashboard
              game={game}
              playerTeamName={playerTeamName}
              playerTeamResult={playerTeamResult}
              isAdmin={isAdmin}
              onRunRound={handleRunRound}
              onTogglePause={handleTogglePause}
              onRegenerateWorld={handleRegenerateWorld}
              onRegenerateSales={handleRegenerateSales}
              onSwitchView={setActiveGameView}
            />
          )}
          
          {activeGameView === 'DECISIONS' && (
            <DecisionCenter
              game={game}
              playerDecisions={playerDecisions}
              onDecisionsChange={setPlayerDecisions}
              onSubmit={handleSubmitDecisions}
              isSubmitting={isSubmitting}
              onSwitchView={setActiveGameView}
            />
          )}
          
          {activeGameView === 'BRIEFING' && (
            <Briefing
              game={game}
              playerTeamName={playerTeamName}
              onSwitchView={setActiveGameView}
            />
          )}
        </div>
      )}
    </div>
  );
}

export default App;
