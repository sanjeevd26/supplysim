
import React, { useState, useEffect } from 'react';
import { supabase } from '../services/supabaseClient';
import { Game, UserRole } from '../types';
import { Play, BarChart2, ServerCrash, AlertTriangle, LogIn, PlusCircle, Gamepad2, Users, Eye, Edit, Trash2, ShieldCheck } from 'lucide-react';
// FIX: The 'User' type is not consistently exported from the top-level '@supabase/supabase-js' package in all environments. Importing directly from '@supabase/gotrue-js' provides a stable path to the type definition.
import type { User } from '@supabase/gotrue-js';

const LoginForm: React.FC<{ setInfoMessage: (msg: string) => void, setError: (err: string) => void }> = ({ setInfoMessage, setError }) => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!email.trim() || !password.trim()) {
            setError("Email and password are required.");
            return;
        }
        if (!supabase) {
            setError("Authentication service is not available.");
            return;
        }
        setIsLoading(true);
        setError('');
        setInfoMessage('');

        const { error: authError } = await supabase.auth.signInWithPassword({ email, password });

        if (authError) {
            setError(`Authentication failed: ${authError.message}`);
        }
        setIsLoading(false);
    };
    
    return (
        <div className="w-full max-w-md bg-white p-8 rounded-lg shadow-2xl">
            <h2 className="text-2xl font-bold text-center text-gray-800 mb-6">Login</h2>
             <form onSubmit={handleSubmit} className="space-y-4">
                 <div>
                    <label htmlFor="email" className="block text-sm font-medium text-gray-700">Email Address</label>
                    <input
                        id="email"
                        type="email"
                        value={email}
                        onChange={e => setEmail(e.target.value)}
                        placeholder="Enter your email"
                        className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-brand-primary focus:border-brand-primary sm:text-sm"
                        required
                    />
                </div>
                <div>
                    <label htmlFor="password" className="block text-sm font-medium text-gray-700">Password</label>
                    <input
                        id="password"
                        type="password"
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-brand-primary focus:border-brand-primary sm:text-sm"
                        required
                    />
                </div>
                 <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full flex justify-center items-center space-x-2 bg-brand-primary text-white px-4 py-2 rounded-lg font-semibold shadow-lg hover:bg-blue-800 transition-all duration-300 disabled:bg-gray-400"
                >
                    {isLoading ? <div className="w-5 h-5 border-2 border-t-transparent border-white rounded-full animate-spin"></div> : <LogIn />}
                    <span>{isLoading ? 'Processing...' : 'Login'}</span>
                </button>
            </form>
            <p className="mt-6 text-center text-sm text-gray-600">
                Please use the credentials provided by the game administrator. The default player password is <code className="bg-gray-200 p-1 rounded">password123</code>.
            </p>
        </div>
    );
};


const JoinGameForm: React.FC<{ onJoin: (gameId: string) => Promise<void>, setInfoMessage: (msg: string) => void, setError: (err: string) => void }> = ({ onJoin, setInfoMessage, setError }) => {
    const [gameId, setGameId] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const handleJoin = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!gameId.trim()) {
            setError("Please enter a Game ID.");
            return;
        }
        setIsLoading(true);
        setError('');
        setInfoMessage('');
        
        await onJoin(gameId.trim());

        setIsLoading(false);
    };

    return (
        <div className="w-full max-w-md bg-white p-8 rounded-lg shadow-2xl">
            <h2 className="text-2xl font-bold text-center text-gray-800 mb-6">Join an Existing Game</h2>
            <p className="text-center text-sm text-gray-500 mb-4">Enter the Game ID provided by the administrator to join the lobby.</p>
            <form onSubmit={handleJoin} className="space-y-4">
                <div>
                    <label htmlFor="gameId" className="block text-sm font-medium text-gray-700">Game ID</label>
                    <input
                        id="gameId"
                        type="text"
                        value={gameId}
                        onChange={e => setGameId(e.target.value)}
                        placeholder="Paste Game ID from creator"
                        className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-brand-primary focus:border-brand-primary sm:text-sm"
                        required
                    />
                </div>
                <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full flex justify-center items-center space-x-2 bg-brand-secondary text-white px-4 py-2 rounded-lg font-semibold shadow-lg hover:bg-emerald-600 transition-all duration-300 disabled:bg-gray-400"
                >
                    {isLoading ? <div className="w-5 h-5 border-2 border-t-transparent border-white rounded-full animate-spin"></div> : <Play />}
                    <span>{isLoading ? 'Joining...' : 'Join Game'}</span>
                </button>
            </form>
        </div>
    );
};

const AdminGameList: React.FC<{ games: Game[], onLoadGame: (gameId: string) => void, onDeleteGame: (gameId: string) => void, onRequestModify: (gameId: string) => void }> = ({ games, onLoadGame, onDeleteGame, onRequestModify }) => {
    const getGameStatus = (game: Game) => {
        if (game.game_state.currentRound === 0) return { text: 'Lobby', color: 'bg-yellow-100 text-yellow-800' };
        if (game.game_state.currentRound > game.game_config.totalRounds) return { text: 'Finished', color: 'bg-gray-100 text-gray-800' };
        return { text: `Round ${game.game_state.currentRound}`, color: 'bg-green-100 text-green-800' };
    };

    return (
        <div className="w-full max-w-4xl bg-white p-6 rounded-lg shadow-2xl">
            {games.length === 0 ? (
                <div className="text-center text-gray-500 py-8">
                    <p>You haven't created any games yet.</p>
                    <p>Click "Create New Game" above to get started.</p>
                </div>
            ) : (
                <div className="space-y-3">
                    {games.map(game => {
                        const status = getGameStatus(game);
                        const isModifiable = game.game_state.currentRound === 0;
                        return (
                            <div key={game.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-md border">
                                <div>
                                    <p className="font-semibold text-brand-primary">{game.game_config.gameName}</p>
                                    <div className="flex items-center space-x-4 text-sm text-gray-500 mt-1">
                                        <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${status.color}`}>{status.text}</span>
                                        <div className="flex items-center"><Users size={14} className="mr-1"/>{game.game_config.totalTeams} Teams</div>
                                    </div>
                                </div>
                                <div className="flex items-center space-x-2">
                                    <button
                                        onClick={() => onRequestModify(game.id)}
                                        title={isModifiable ? "Modify Game" : "Cannot modify a game that has already started"}
                                        disabled={!isModifiable}
                                        className="p-2 rounded-md text-gray-500 hover:bg-gray-200 hover:text-gray-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        <Edit size={18} />
                                    </button>
                                    <button
                                        onClick={() => onDeleteGame(game.id)}
                                        title="Delete Game"
                                        className="p-2 rounded-md text-red-500 hover:bg-red-100 hover:text-red-700 transition-colors"
                                    >
                                        <Trash2 size={18} />
                                    </button>
                                    <button
                                        onClick={() => onLoadGame(game.id)}
                                        className="flex items-center space-x-2 bg-blue-100 text-blue-800 px-4 py-2 rounded-lg font-semibold hover:bg-blue-200 transition-colors"
                                    >
                                        <Eye size={16} />
                                        <span>Manage</span>
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

const AdminRoleNag: React.FC = () => (
    <div className="w-full max-w-4xl bg-orange-100 border-l-4 border-orange-500 text-orange-700 p-4 rounded-r-lg mb-6">
        <div className="flex">
            <div className="py-1"><ShieldCheck className="h-6 w-6 text-orange-500 mr-4" /></div>
            <div>
                <p className="font-bold">Admin Role Required</p>
                <p className="text-sm">To access all administrative features, your account must have the 'admin' role. Follow these one-time steps:</p>
                <ol className="list-decimal list-inside text-sm mt-2">
                    <li>Go to your Supabase project dashboard: <span className="font-semibold">Authentication &gt; Users</span>.</li>
                    <li>Find your user and click "Edit user".</li>
                    <li>Under "User App Metadata", add: <code className="bg-orange-200 text-xs p-1 rounded">{`{ "role": "admin" }`}</code></li>
                    <li>Save, then log out and log back in here.</li>
                </ol>
            </div>
        </div>
    </div>
);


interface LandingPageProps {
    user: User | null;
    userRole: UserRole | null;
    onJoin: (gameId: string) => Promise<void>;
    onCreate: () => void;
    createdGames: Game[];
    onLoadGame: (gameId: string) => void;
    onDeleteGame: (gameId: string) => void;
    onRequestModify: (gameId: string) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ user, userRole, onJoin, onCreate, createdGames, onLoadGame, onDeleteGame, onRequestModify }) => {
    const [error, setError] = useState<string | null>(null);
    const [infoMessage, setInfoMessage] = useState<string | null>(null);
    
    // Specific check for the designated admin user to guide them if their role is not set.
    const showAdminNag = user?.email === 'd.sanjeev@gmail.com' && userRole !== 'admin';

     useEffect(() => {
        const urlParams = new URLSearchParams(window.location.hash.substring(1));
        const urlError = urlParams.get('error_description');
        if (urlError) {
            setError(urlError.replace(/\+/g, ' '));
            window.history.replaceState({}, document.title, window.location.pathname + window.location.search);
        }
    }, []);


    return (
        <div className="min-h-screen bg-base-200 text-base-content flex flex-col items-center justify-center p-4 sm:p-6 lg:p-8">
            <div className="text-center mb-8">
                <div className="flex items-center justify-center space-x-3 mb-2">
                    <BarChart2 className="w-12 h-12 text-brand-primary" />
                    <h1 className="text-5xl font-bold text-gray-800">SupplySim AI</h1>
                </div>
                <p className="text-lg text-gray-600">A Dynamic Supply Chain Challenge</p>
            </div>
            
            {error && (
                 <div className="text-center bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-lg max-w-xl mb-4">
                    <div className="flex items-center justify-center">
                       <ServerCrash className="h-6 w-6 mr-2"/>
                       <strong className="font-bold">An Error Occurred</strong>
                    </div>
                    <p className="text-sm mt-1">{error}</p>
                 </div>
            )}
            {infoMessage && (
                 <div className="text-center bg-blue-100 border border-blue-400 text-blue-800 px-4 py-3 rounded-lg max-w-xl mb-4">
                    <p className="text-sm">{infoMessage}</p>
                 </div>
            )}


            {!supabase && (
                <div className="text-center bg-amber-100 border border-amber-400 text-amber-800 px-4 py-3 rounded-lg max-w-2xl mb-4">
                    <div className="flex items-center justify-center">
                        <AlertTriangle className="h-6 w-6 mr-2"/>
                        <strong className="font-bold">Configuration Needed</strong>
                    </div>
                    <p className="text-sm mt-1">Multiplayer is not configured. Please add your Supabase URL and Key in <strong>services/supabaseClient.ts</strong> to enable this feature.</p>
                </div>
            )}

            {user ? (
                <>
                    {showAdminNag && <AdminRoleNag />}
                    
                    {userRole === 'admin' ? (
                        <>
                            <div className="w-full max-w-4xl flex justify-between items-center mb-6">
                                <h2 className="text-2xl font-bold text-gray-800">Admin Dashboard</h2>
                                 <button
                                    onClick={onCreate}
                                    className="flex justify-center items-center space-x-2 bg-brand-primary text-white px-4 py-2 rounded-lg font-semibold shadow-lg hover:bg-blue-800 transition-all duration-300"
                                >
                                    <PlusCircle />
                                    <span>Create New Game</span>
                                </button>
                            </div>
                            <AdminGameList games={createdGames} onLoadGame={onLoadGame} onDeleteGame={onDeleteGame} onRequestModify={onRequestModify} />
                        </>
                    ) : (
                        // Player or New User View
                        <div className="w-full max-w-md">
                            <JoinGameForm onJoin={onJoin} setInfoMessage={setInfoMessage} setError={setError} />
                        </div>
                    )}
                </>
            ) : (
                supabase && <LoginForm setInfoMessage={setInfoMessage} setError={setError} />
            )}
        </div>
    );
};
