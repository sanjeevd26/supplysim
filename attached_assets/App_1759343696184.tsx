
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { supabase, supabaseInitError } from './services/supabaseClient';
import { Game, View, PlayerDecisions, TeamResult, HistoricalData, GameConfig, HumanTeam, AiTeam, UserRole } from './types';
// FIX: The 'User' type is not consistently exported from the top-level '@supabase/supabase-js' package in all environments. Importing directly from '@supabase/gotrue-js' provides a stable path to the type definition.
import type { User } from '@supabase/gotrue-js';
import { Header } from './components/Header';
import { LandingPage } from './components/LandingPage';
import { GameLobby } from './components/GameLobby';
import { Dashboard } from './components/Dashboard';
import { DecisionCenter } from './components/DecisionCenter';
import { Briefing } from './components/Briefing';
import { LoadingSpinner } from './components/LoadingSpinner';
import { Toast } from './components/Toast';
import { INITIAL_PLAYER_DECISIONS, AI_STRATEGIES } from './constants';
import { GameCreation } from './components/GameCreation';
import { ServerCrash } from 'lucide-react';
import { invokeFunction } from './services/api';

type AppView = 'LANDING' | 'CREATING' | 'LOBBY' | 'GAME';

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [userRole, setUserRole] = useState<UserRole | null>(null);
  const [game, setGame] = useState<Game | null>(null);
  const [createdGames, setCreatedGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string, type: 'success' | 'error' | 'warning' } | null>(null);
  
  const [appView, setAppView] = useState<AppView>('LANDING');
  const [activeGameView, setActiveGameView] = useState<View>('DASHBOARD');

  const [playerDecisions, setPlayerDecisions] = useState<PlayerDecisions>(INITIAL_PLAYER_DECISIONS);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // --- Game Modification State ---
  const [gameToEdit, setGameToEdit] = useState<Game | null>(null);

  // --- Initialization State ---
  const [initError, setInitError] = useState<string | null>(null);


  // --- DERIVED STATE ---
  const isAdmin = useMemo(() => game?.game_config.creatorUid === user?.id, [game, user]);
  const playerTeamName = useMemo(() => {
    if (!user || !game) return '';
    const team = game.game_config.humanTeamDetails.find(t => t.email === user.email);
    return team?.name || 'Observer';
  }, [user, game]);

  const playerTeamResult = useMemo((): TeamResult | undefined => {
      if (!game || !playerTeamName) return undefined;
      // For Round 1, there's no result from a previous round.
      if (game.game_state.currentRound === 1) return undefined;
      return game.game_state.teamResults.find(r => r.teamName === playerTeamName);
  }, [game, playerTeamName]);

  // --- CORE DATA FETCHING ---
  const fetchCreatedGames = useCallback(async () => {
    if (user && supabase) {
        const { data, error } = await supabase.from('games').select('*').eq('game_config->>creatorUid', user.id);
        if (error) {
            console.error("Error fetching created games:", error);
            setToast({ message: `Failed to refresh game list: ${error.message}`, type: 'error' });
        } else {
            setCreatedGames(data || []);
        }
    } else {
        setCreatedGames([]);
    }
  }, [user]);


  // --- EFFECTS ---

  // Auth initialization and listener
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
    }, 10000); // 10-second timeout

    const checkSession = async () => {
        try {
            const { data: { session }, error } = await supabase.auth.getSession();
            if (error) throw new Error(error.message);

            // If we get here, the connection is alive.
            const sessionUser = session?.user ?? null;
            setUser(sessionUser);
            setUserRole(sessionUser?.app_metadata?.role as UserRole | null);
        } catch (e: any) {
             setInitError(`Failed to connect to the authentication service. This may be a CORS issue or a network problem. Please ensure your Cloud Run URL is in Supabase's URL Configuration. Error: ${e.message}`);
        } finally {
            clearTimeout(initTimeout);
            setLoading(false);
        }
    };
    
    checkSession();

    // Set up a listener for subsequent auth changes (login/logout)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
        const sessionUser = session?.user ?? null;
        setUser(sessionUser);
        setUserRole(sessionUser?.app_metadata?.role as UserRole | null);
        
        if (!session) {
            setGame(null);
            setAppView('LANDING');
        }
    });

    return () => {
        clearTimeout(initTimeout);
        subscription.unsubscribe();
    };
  }, []);
  
  // Fetch user's created games on login/logout
  useEffect(() => {
    fetchCreatedGames();
  }, [fetchCreatedGames, user]);

  // Game state subscription
  useEffect(() => {
    if (!game?.id || !supabase) return;

    const channel = supabase
      .channel(`game:${game.id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'games', filter: `id=eq.${game.id}` },
        (payload) => {
          console.log('Game state updated via subscription:', payload.new);
          const updatedGame = payload.new as Game;

          setGame(prevGame => {
            if (prevGame && prevGame.game_state.currentRound === 0 && updatedGame.game_state.currentRound > 0) {
                setAppView('GAME');
                setToast({ message: 'The game has started!', type: 'success' });
            }
            return updatedGame;
          });
          
          setLoading(false);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [game?.id, supabase]);

  // Fetch player decisions when round or game changes
  useEffect(() => {
      const fetchPlayerDecisions = async () => {
          if (game && user && playerTeamName && game.game_state.currentRound > 0 && supabase) {
              const { data, error } = await supabase
                  .from('decisions')
                  .select('decisions')
                  .eq('game_id', game.id)
                  .eq('round', game.game_state.currentRound)
                  .eq('team_name', playerTeamName)
                  .maybeSingle();

              if (error) {
                  console.error("Error fetching player decisions:", error);
              } else if (data) {
                  setPlayerDecisions(data.decisions as PlayerDecisions);
              } else {
                  setPlayerDecisions(INITIAL_PLAYER_DECISIONS);
              }
          }
      };
      fetchPlayerDecisions();
  }, [game?.id, game?.game_state.currentRound, user, playerTeamName]);

  // Decision state subscription for real-time collaboration
  useEffect(() => {
    if (!game?.id || !supabase || !playerTeamName || game.game_state.currentRound === 0) return;

    const channel = supabase
      .channel(`decisions:${game.id}:${playerTeamName}`)
      .on('postgres_changes', {
        event: '*', // Listen to INSERT, UPDATE, DELETE
        schema: 'public',
        table: 'decisions',
        filter: `game_id=eq.${game.id} and round=eq.${game.game_state.currentRound} and team_name=eq.${playerTeamName}`
      },
        (payload) => {
          console.log('Decision state updated via subscription:', payload);
          if (payload.eventType === 'DELETE' || !payload.new) {
              setPlayerDecisions(INITIAL_PLAYER_DECISIONS);
          } else {
              const updatedDecisions = payload.new as { decisions: PlayerDecisions };
              setPlayerDecisions(updatedDecisions.decisions);
              setToast({ message: 'Decisions updated by a teammate!', type: 'success' });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [game?.id, game?.game_state.currentRound, playerTeamName, supabase]);


  // --- HANDLERS ---

  const handleRunRound = useCallback(async () => {
      if (!game || !isAdmin) return;
      setLoading(true);
      setToast({ message: `Round ${game.game_state.currentRound} has ended. Simulating results...`, type: 'success' });
      try {
          await invokeFunction('run-round', { gameId: game.id });
      } catch (e: any) {
          setError(`Failed to run round: ${e.message}`);
      }
  }, [game, isAdmin]);
    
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
  }, [game?.game_state.roundEndTime, game?.game_state.isPaused, game?.game_state.currentRound, isAdmin, handleRunRound]);
  
  const handleJoinGame = useCallback(async (gameId: string) => {
      if (!user || !supabase) {
          setError("You must be logged in to join a game.");
          return;
      }
      setLoading(true);
      setError(null);

      try {
          const { data: gameData, error: fetchError } = await supabase.from('games').select('*').eq('id', gameId).single();
          if (fetchError || !gameData) throw fetchError || new Error("Game not found.");
          
          const playerEmail = user.email!;
          const isPlayerInGame = gameData.game_config.humanTeamDetails.some(p => p.email === playerEmail);
          if (!isPlayerInGame && gameData.game_config.creatorUid !== user.id) {
            throw new Error("You are not part of this game.");
          }

          const updatedPlayers = { ...gameData.game_state.players, [playerEmail]: { uid: user.id, status: 'JOINED' } };
          const { data: updatedGame, error: updateError } = await supabase
              .from('games')
              .update({ game_state: { ...gameData.game_state, players: updatedPlayers } })
              .eq('id', gameId)
              .select()
              .single();
              
          if (updateError) throw updateError;

          setGame(updatedGame);
          if (updatedGame.game_state.currentRound === 0) {
              setAppView('LOBBY');
          } else {
              setAppView('GAME');
          }
      } catch (e: any) {
          setError(`Failed to join game: ${e.message}`);
      } finally {
          setLoading(false);
      }
  }, [user, supabase]);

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
        setToast({ message: "Could not find the game to modify.", type: 'error' });
    }
  }, [createdGames]);
  
  const handleGameCreated = useCallback((newGame: Game) => {
      setGame(newGame);
      fetchCreatedGames();
      setAppView('LOBBY');
  }, [fetchCreatedGames]);

  const handleGameModified = useCallback((updatedGame: Game) => {
    setGameToEdit(null);
    fetchCreatedGames();
    setToast({ message: "Game settings updated successfully!", type: 'success' });
    setAppView('LANDING');
  }, [fetchCreatedGames]);

  const handleStartGame = useCallback(async () => {
      if (!game || !isAdmin) return;
      setLoading(true);
      try {
          await invokeFunction('start-game', { gameId: game.id });
      } catch (e: any) {
          setError(`Failed to start game: ${e.message}`);
          setLoading(false);
      }
  }, [game, isAdmin]);

  const handleLoadGame = useCallback(async (gameId: string) => {
      setLoading(true);
      try {
        if (!supabase) throw new Error("Supabase client not available.");
        const { data, error } = await supabase.from('games').select('*').eq('id', gameId).single();
        if (error) throw error;
        setGame(data);
        if (data.game_state.currentRound === 0) {
            setAppView('LOBBY');
        } else {
            setAppView('GAME');
        }
      } catch (e: any) {
        setError(`Failed to load game: ${e.message}`);
      } finally {
        setLoading(false);
      }
  }, [supabase]);

  const handleLogout = useCallback(() => {
      if (supabase) {
        supabase.auth.signOut();
      }
  }, [supabase]);

  const handleSubmitDecisions = useCallback(async () => {
    if (!game || !user || !supabase) return;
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
        setToast({ message: 'Decisions submitted successfully!', type: 'success' });
    } catch (e: any) {
        setToast({ message: `Failed to submit decisions: ${e.message}`, type: 'error' });
    } finally {
        setIsSubmitting(false);
    }
  }, [game, user, supabase, playerTeamName, playerDecisions]);
  
  const handleTogglePause = useCallback(async () => {
      if (!game || !isAdmin) return;
      try {
          await invokeFunction('toggle-pause', { gameId: game.id });
      } catch (e: any) {
          setToast({ message: `Failed to toggle pause: ${e.message}`, type: 'error' });
      }
  }, [game, isAdmin]);
  
    const handleRegenerateWorld = useCallback(async () => {
        if (!game || !isAdmin) return;
        if (!window.confirm("Are you sure you want to regenerate the game world? This will create new regions, products, and locations, and will erase any existing sales data.")) {
            return;
        }
        setLoading(true);
        setToast({ message: "Requesting a new game world from the AI...", type: 'warning' });
        try {
            await invokeFunction('regenerate-world', { gameId: game.id });
            setToast({ message: "Game world regenerated! You may need to regenerate sales data too.", type: 'success' });
        } catch (e: any) {
            setToast({ message: `Failed to regenerate world: ${e.message}`, type: 'error' });
        } finally {
            setLoading(false);
        }
    }, [game, isAdmin]);

    const handleRegenerateSales = useCallback(async () => {
        if (!game || !isAdmin) return;
        if (!window.confirm("Are you sure you want to regenerate the sales data? This will create new historical sales and production capacities based on the current world.")) {
            return;
        }
        setLoading(true);
        setToast({ message: "Generating new historical sales data...", type: 'warning' });
        try {
            await invokeFunction('regenerate-sales', { gameId: game.id });
            setToast({ message: "Historical data and capacities have been regenerated.", type: 'success' });
        } catch (e: any) {
            setToast({ message: `Failed to regenerate sales data: ${e.message}`, type: 'error' });
        } finally {
            setLoading(false);
        }
    }, [game, isAdmin]);

  const handleDeleteGame = useCallback(async (gameId: string) => {
      if (!window.confirm("Are you sure you want to permanently delete this game? This action cannot be undone.") || !user) {
          return;
      }
      setLoading(true);
      try {
          await invokeFunction('delete-game', { gameId });
          setToast({ message: 'Game deleted successfully.', type: 'success' });
          await fetchCreatedGames();
      } catch (e: any) {
          setToast({ message: `Failed to delete game: ${e.message}`, type: 'error' });
      } finally {
          setLoading(false);
      }
  }, [user, fetchCreatedGames]);

  const handleBackToLanding = useCallback(() => {
      setGame(null);
      setActiveGameView('DASHBOARD');
      setAppView('LANDING');
  }, []);

  // --- RENDER LOGIC ---
  if (initError) {
    const isCorsError = initError.toLowerCase().includes("cors") || initError.toLowerCase().includes("network") || initError.toLowerCase().includes("timed out") || initError.toLowerCase().includes("failed to fetch");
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
          
          {isLocalConfigError ? (
            <div className="mt-6">
              <h2 className="text-xl font-bold text-gray-700 mb-2">How to Fix This: Local Development Setup</h2>
              <p className="text-gray-600 mb-4">
                The application works on Cloud Run because it uses environment variables set there. To run it locally, you need to provide your Supabase credentials in the source code.
              </p>
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 space-y-3">
                <p className="font-semibold text-gray-800">Follow these steps to configure your local environment:</p>
                <ol className="list-decimal list-inside text-gray-700 space-y-2">
                  <li>Open the file: <code className="bg-gray-200 text-sm p-1 rounded">services/supabaseClient.ts</code></li>
                  <li>Find the placeholder constants <code className="bg-gray-200 text-sm p-1 rounded">SUPABASE_URL_FALLBACK</code> and <code className="bg-gray-200 text-sm p-1 rounded">SUPABASE_ANON_KEY_FALLBACK</code>.</li>
                  <li>Replace the placeholder strings with your actual Supabase Project URL and Public Anon Key.</li>
                  <li>You can find these credentials in your Supabase project dashboard under <span className="font-semibold">Settings &gt; API</span>.</li>
                  <li>Save the file. The application should automatically reload with the correct configuration.</li>
                </ol>
              </div>
            </div>
          ) : isEnvVarError ? (
            <div className="mt-6">
              <h2 className="text-xl font-bold text-gray-700 mb-2">How to Fix This: Environment Variables</h2>
              <p className="text-gray-600 mb-4">
                Your application is missing the required connection details for its backend. You need to provide these as environment variables in your Google Cloud Run service configuration.
              </p>
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 space-y-3">
                <p className="font-semibold text-gray-800">Follow these steps in the Google Cloud Console:</p>
                <ol className="list-decimal list-inside text-gray-700 space-y-2">
                  <li>Navigate to your service in the <span className="font-semibold">Cloud Run</span> section.</li>
                  <li>Click <span className="font-semibold">"Edit & Deploy New Revision"</span>.</li>
                  <li>Under the "Container(s)" section, expand the settings for your container.</li>
                  <li>Go to the <span className="font-semibold">"Variables & Secrets"</span> tab.</li>
                  <li>Add two variables:
                    <ul className="list-disc list-inside ml-6 mt-2 space-y-1">
                        <li>Name: <code className="bg-gray-200 text-sm p-1 rounded">SUPABASE_URL</code>, Value: Your project's URL from Supabase.</li>
                        <li>Name: <code className="bg-gray-200 text-sm p-1 rounded">SUPABASE_ANON_KEY</code>, Value: Your project's "anon" public key.</li>
                    </ul>
                  </li>
                  <li>Click <span className="font-semibold">"Deploy"</span> to apply the changes and restart your service.</li>
                </ol>
              </div>
            </div>
          ) : isCorsError ? (
            <div className="mt-6">
              <h2 className="text-xl font-bold text-gray-700 mb-2">How to Fix This (Most Common Issue)</h2>
              <p className="text-gray-600 mb-4">
                This error usually happens during deployment (like on Cloud Run) when your backend service (Supabase) doesn't trust your frontend's URL. This is a security feature called CORS.
              </p>
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 space-y-3">
                <p className="font-semibold text-gray-800">You must add your application's URL to the Supabase configuration:</p>
                <ol className="list-decimal list-inside text-gray-700 space-y-2">
                  <li>Find your full Cloud Run service URL. It looks like: <code className="bg-gray-200 text-sm p-1 rounded">https://your-service-name-....run.app</code></li>
                  <li>Go to your <a href="https://app.supabase.com" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">Supabase Project Dashboard</a>.</li>
                  <li>Navigate to <span className="font-semibold">Authentication</span> in the left sidebar (person icon).</li>
                  <li>Click on <span className="font-semibold">URL Configuration</span>.</li>
                  <li>Add your full Cloud Run URL to the <span className="font-semibold">Site URL</span> field.</li>
                  <li>In the <span className="font-semibold">Redirect URLs</span> section, add your URL to the list.</li>
                  <li>Click <span className="font-semibold">Save</span> and then refresh this page.</li>
                </ol>
              </div>
            </div>
          ) : (
            <div className="mt-6">
                 <h2 className="text-xl font-bold text-gray-700 mb-2">Troubleshooting</h2>
                 <p className="text-gray-600">An unexpected error occurred. Please check the browser console for more details and verify your service configuration.</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (loading && !game) {
    return <LoadingSpinner message="Initializing..."/>;
  }
  
  const renderContent = () => {
      switch(appView) {
          case 'LANDING':
              return <LandingPage user={user} userRole={userRole} onJoin={handleJoinGame} onCreate={handleCreateRequest} createdGames={createdGames} onLoadGame={handleLoadGame} onDeleteGame={handleDeleteGame} onRequestModify={handleRequestModify} />;
          case 'CREATING':
              return <GameCreation 
                user={user} 
                onGameCreated={handleGameCreated}
                onGameModified={handleGameModified}
                onBack={() => setAppView('LANDING')}
                setLoading={setLoading}
                setToast={setToast}
                gameToEdit={gameToEdit}
              />;
          case 'LOBBY':
              if (!game || !user) {
                  setAppView('LANDING');
                  return null;
              }
              // FIX: Correctly pass the `handleRegenerateSales` function to the `onRegenerateSales` prop. The original code had a typo, referencing an undefined variable `onRegenerateSales`.
              return <GameLobby game={game} onStartGame={handleStartGame} isAdmin={isAdmin} currentUser={user} onRegenerateWorld={handleRegenerateWorld} onRegenerateSales={handleRegenerateSales} onBack={handleBackToLanding} />;
          case 'GAME':
              if (!game || !user) {
                  setAppView('LANDING');
                  return null;
              }
              const roundDuration = (parseInt(game.game_config.roundLength.split('_')[0], 10) || 24) * (game.game_config.roundLength.includes('hours') ? 3600000 : 86400000);
              return (
                  <div className="bg-gray-100 min-h-screen">
                    <Header 
                        user={user}
                        onLogout={handleLogout}
                        activeView={activeGameView}
                        setActiveView={setActiveGameView}
                        roundEndTime={game.game_state.roundEndTime}
                        roundDuration={roundDuration}
                        isPaused={game.game_state.isPaused}
                        isAdmin={isAdmin}
                        onTogglePause={handleTogglePause}
                        onBackToLanding={handleBackToLanding}
                    />
                    <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
                      {activeGameView === 'DASHBOARD' && <Dashboard currentRound={game.game_state.currentRound} totalRounds={game.game_config.totalRounds} teamResults={game.game_state.teamResults} lastRoundNews={game.game_state.lastRoundNews} playerTeamResult={playerTeamResult} historicalData={game.game_state.historicalData || []} playerTeamName={playerTeamName} />}
                      {activeGameView === 'DECISIONS' && <DecisionCenter game={game} playerDecisions={playerDecisions} setPlayerDecisions={setPlayerDecisions} onSubmitDecisions={handleSubmitDecisions} isSubmitting={isSubmitting} playerTeamResult={playerTeamResult} playerTeamName={playerTeamName}/>}
                      {activeGameView === 'BRIEFING' && <Briefing game={game} />}
                    </main>
                  </div>
              );
          default:
              return <div>Invalid application state.</div>;
      }
  };

  return (
    <>
      {loading && <LoadingSpinner message={appView === 'GAME' ? "Processing Round..." : "Loading..."} />}
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
      {error && <Toast message={error} type="error" onClose={() => setError(null)} />}
      {renderContent()}
    </>
  );
}

export default App;
