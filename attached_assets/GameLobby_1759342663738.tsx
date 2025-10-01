

import React, { useState, useMemo } from 'react';
import { Game } from '../types';
import { CheckCircle, Clock, Copy, Users, Play, AlertTriangle, RefreshCw, ArrowLeft, Eye } from 'lucide-react';
// FIX: The 'User' type is not consistently exported from the top-level '@supabase/supabase-js' package in all environments. Importing directly from '@supabase/gotrue-js' provides a stable path to the type definition.
import type { User } from '@supabase/gotrue-js';
import { Briefing } from './Briefing';

interface GameLobbyProps {
    game: Game;
    onStartGame: () => void;
    isAdmin: boolean;
    currentUser: User;
    onRegenerateWorld: () => void;
    onRegenerateSales: () => void;
    onBack: () => void;
}

export const GameLobby: React.FC<GameLobbyProps> = ({ game, onStartGame, isAdmin, currentUser, onRegenerateWorld, onRegenerateSales, onBack }) => {
    const [copied, setCopied] = useState(false);
    const [isStarting, setIsStarting] = useState(false);
    const [showBriefing, setShowBriefing] = useState(false);
    
    const handleCopy = () => {
        navigator.clipboard.writeText(game.id);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };
    
    const handleStart = () => {
        setIsStarting(true);
        onStartGame();
    }

    const handleRegenWorld = () => {
        if (window.confirm("Are you sure you want to regenerate the game world? This will create new regions, products, and locations, and will erase any existing sales data.")) {
            onRegenerateWorld();
        }
    }

    const handleRegenSales = () => {
        if (window.confirm("Are you sure you want to regenerate the sales data? This will create new historical sales and production capacities based on the current world.")) {
            onRegenerateSales();
        }
    }

    const allPlayersJoined = useMemo(() => {
        const requiredEmails = new Set(game.game_config.humanTeamDetails.map(t => t.email));
        const joinedEmails = new Set(Object.keys(game.game_state.players || {}));
        
        for (const email of requiredEmails) {
            // FIX: Cast `email` to string to resolve an `unknown` type error.
            // This happens because the `game_config` object comes from Supabase as JSON,
            // and TypeScript can't always guarantee the type of its nested properties without assertion.
            if (!joinedEmails.has(email as string)) {
                return false;
            }
        }
        return true;
    }, [game.game_config.humanTeamDetails, game.game_state.players]);

    if (isAdmin && showBriefing) {
        return (
            <div className="min-h-screen bg-gray-100 p-4 sm:p-6 lg:p-8">
                <div className="max-w-7xl mx-auto bg-white rounded-lg shadow-xl p-8">
                    <div className="flex justify-between items-center mb-6">
                        <h2 className="text-2xl font-bold text-gray-800">Game World Preview</h2>
                        <button
                            onClick={() => setShowBriefing(false)}
                            className="flex items-center space-x-2 text-sm font-medium bg-gray-200 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-300"
                        >
                            <ArrowLeft size={16} />
                            <span>Back to Lobby</span>
                        </button>
                    </div>
                    <Briefing game={game} />
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
            <div className="w-full max-w-2xl bg-white rounded-lg shadow-xl p-8 space-y-6 relative">
                {isAdmin && (
                    <button 
                        onClick={onBack} 
                        className="absolute top-4 left-4 flex items-center space-x-2 text-sm font-medium text-gray-600 hover:text-gray-800"
                    >
                        <ArrowLeft size={16} />
                        <span>All Games</span>
                    </button>
                )}
                <div className="text-center pt-8">
                    <h1 className="text-3xl font-bold text-gray-800">Game Lobby</h1>
                    <p className="text-gray-500">Waiting for players to join your game: <span className="font-semibold text-brand-primary">{game.game_config.gameName}</span></p>
                </div>

                <div className="p-4 border-2 border-dashed rounded-lg text-center space-y-2">
                    <label className="text-sm font-medium text-gray-600">Share this Game ID with other players:</label>
                    <div className="flex items-center justify-center space-x-2">
                         <p className="text-2xl font-mono bg-gray-100 px-4 py-2 rounded">{game.id}</p>
                         <button onClick={handleCopy} className="p-2 rounded-md bg-gray-200 hover:bg-gray-300 transition-colors">
                             {copied ? <CheckCircle className="text-green-600" /> : <Copy />}
                         </button>
                    </div>
                     {copied && <p className="text-xs text-green-600">Copied to clipboard!</p>}
                </div>
                
                <div className="space-y-4">
                     <h3 className="text-lg font-semibold flex items-center"><Users className="mr-2 h-5 w-5 text-brand-primary" /> Player Status</h3>
                     <ul className="space-y-2">
                        {game.game_config.humanTeamDetails.map(team => {
                            const playerStatus = game.game_state.players[team.email]?.status || 'PENDING';
                            const isJoined = playerStatus === 'JOINED';
                            return (
                                <li key={team.name} className="flex items-center justify-between p-3 rounded-md bg-gray-50 border">
                                    <div>
                                        <p className="font-semibold text-gray-800">{team.name}</p>
                                        <p className="text-sm text-gray-500">{team.email}</p>
                                    </div>
                                    <div className={`flex items-center space-x-2 px-3 py-1 text-sm rounded-full ${isJoined ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>
                                        {isJoined ? <CheckCircle size={16} /> : <Clock size={16} />}
                                        <span>{isJoined ? 'Joined' : 'Waiting...'}</span>
                                    </div>
                                </li>
                            );
                        })}
                     </ul>
                </div>
                
                {isAdmin && (
                    <div className="border-t pt-6 space-y-4">
                         <h3 className="text-lg font-semibold text-center text-gray-700">Admin Controls</h3>
                        <div className="flex justify-center space-x-4">
                             <button onClick={() => setShowBriefing(true)} disabled={isStarting} className="flex items-center space-x-2 text-sm bg-blue-100 text-blue-700 px-4 py-2 rounded-lg font-semibold hover:bg-blue-200 disabled:bg-gray-200 disabled:text-gray-500 transition-colors">
                                <Eye size={14} />
                                <span>Preview World</span>
                            </button>
                            <button onClick={handleRegenWorld} disabled={isStarting} className="flex items-center space-x-2 text-sm bg-blue-100 text-blue-700 px-4 py-2 rounded-lg font-semibold hover:bg-blue-200 disabled:bg-gray-200 disabled:text-gray-500 transition-colors">
                                <RefreshCw size={14} />
                                <span>Regenerate World</span>
                            </button>
                            <button onClick={handleRegenSales} disabled={isStarting} className="flex items-center space-x-2 text-sm bg-blue-100 text-blue-700 px-4 py-2 rounded-lg font-semibold hover:bg-blue-200 disabled:bg-gray-200 disabled:text-gray-500 transition-colors">
                               <RefreshCw size={14} />
                                <span>Regenerate Sales Data</span>
                            </button>
                        </div>
                        <div className="text-center pt-4">
                            {!allPlayersJoined && (
                                <div className="text-sm text-amber-700 bg-amber-50 p-3 rounded-md mb-4 flex items-center justify-center space-x-2">
                                    <AlertTriangle size={16} />
                                    <span>The 'Start Game' button will be enabled once all players have joined.</span>
                                </div>
                            )}
                             <button 
                                 onClick={handleStart}
                                 disabled={!allPlayersJoined || isStarting}
                                 className="w-full flex justify-center items-center space-x-2 bg-brand-secondary text-white px-6 py-3 rounded-lg font-semibold shadow-md hover:bg-emerald-600 transition-all duration-200 disabled:bg-gray-400 disabled:cursor-not-allowed"
                             >
                                {isStarting ? <div className="w-5 h-5 border-2 border-t-transparent border-white rounded-full animate-spin"></div> : <Play />}
                                <span>{isStarting ? 'Starting Game...' : 'Start Game for All Players'}</span>
                            </button>
                        </div>
                    </div>
                )}
                
                {!isAdmin && (
                     <div className="text-center pt-4 text-gray-600">
                        <p>Waiting for the administrator to start the game...</p>
                    </div>
                )}

            </div>
        </div>
    );
};