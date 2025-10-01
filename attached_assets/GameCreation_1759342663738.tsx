
import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { Game, GameConfig, HumanTeam, AiTeam, AiStrategy } from '../types';
import { AI_STRATEGIES } from '../constants';
// FIX: The 'User' type is not consistently exported from the top-level '@supabase/supabase-js' package in all environments. Importing directly from '@supabase/gotrue-js' provides a stable path to the type definition.
import type { User } from '@supabase/gotrue-js';
import { ArrowLeft, PlusCircle, Trash2, Users, Bot, Save } from 'lucide-react';
import { invokeFunction } from '../services/api';

interface GameCreationProps {
    user: User | null;
    onGameCreated: (newGame: Game) => void;
    onGameModified: (updatedGame: Game) => void;
    onBack: () => void;
    setLoading: (loading: boolean) => void;
    setToast: (toast: { message: string, type: 'success' | 'error' | 'warning' } | null) => void;
    gameToEdit: Game | null;
}

const FormCard: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
    <div className="bg-white p-6 rounded-lg shadow-md">
        <h3 className="text-xl font-bold text-gray-800 mb-4">{title}</h3>
        {children}
    </div>
);

// --- Validation ---
const isEmailValid = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

type ValidationErrors = {
    gameName?: string;
    teams?: { name?: string; email?: string }[];
};


export const GameCreation: React.FC<GameCreationProps> = ({ user, onGameCreated, onGameModified, onBack, setLoading, setToast, gameToEdit }) => {
    const isEditMode = !!gameToEdit;

    // Form State
    const [gameName, setGameName] = useState('');
    const [totalRounds, setTotalRounds] = useState(12);
    const [roundLength, setRoundLength] = useState<'3_hours' | '12_hours' | '1_day' | '3_days' | '7_days'>('1_day');
    const [totalTeams, setTotalTeams] = useState(4);
    const [humanTeams, setHumanTeams] = useState(1);
    const [humanTeamDetails, setHumanTeamDetails] = useState<HumanTeam[]>([]);
    const [aiTeamStrategies, setAiTeamStrategies] = useState<{ [key: string]: AiStrategy }>({});
    const [validationErrors, setValidationErrors] = useState<ValidationErrors>({});
    const [isFormValid, setIsFormValid] = useState(false);

    // Effect to populate form when in edit mode or for new game
    useEffect(() => {
        if (isEditMode && gameToEdit) {
            const config = gameToEdit.game_config;
            setGameName(config.gameName);
            setTotalRounds(config.totalRounds);
            setRoundLength(config.roundLength as '3_hours' | '12_hours' | '1_day' | '3_days' | '7_days');
            setTotalTeams(config.totalTeams);
            setHumanTeams(config.humanTeams);
            setHumanTeamDetails(config.humanTeamDetails);
            const initialStrategies: { [key: string]: AiStrategy } = {};
            config.aiTeamDetails.forEach(team => {
                initialStrategies[team.name] = team.strategy;
            });
            setAiTeamStrategies(initialStrategies);
        } else {
            // Default state for creation mode
            setGameName('My Supply Chain Game');
            setTotalRounds(12);
            setRoundLength('1_day');
            setTotalTeams(4);
            setHumanTeams(1);
            setHumanTeamDetails([{ name: 'Player 1', email: user?.email || '' }]);
            setAiTeamStrategies({});
        }
    }, [gameToEdit, isEditMode, user]);

    // Validation Effect
    const validateForm = useCallback(() => {
        const errors: ValidationErrors = { teams: [] };
        let isValid = true;

        if (!gameName.trim()) {
            errors.gameName = 'Game name is required.';
            isValid = false;
        }

        const emails = new Set<string>();
        humanTeamDetails.forEach((team, index) => {
            const teamErrors: { name?: string; email?: string } = {};
            if (!team.name.trim()) {
                teamErrors.name = 'Team name is required.';
                isValid = false;
            }
            if (!team.email.trim()) {
                teamErrors.email = 'Email is required.';
                isValid = false;
            } else if (!isEmailValid(team.email)) {
                teamErrors.email = 'Invalid email format.';
                isValid = false;
            } else if (emails.has(team.email)) {
                teamErrors.email = 'Email must be unique.';
                isValid = false;
            } else {
                emails.add(team.email);
            }
            if (Object.keys(teamErrors).length > 0) {
                errors.teams![index] = teamErrors;
            }
        });
        
        setValidationErrors(errors);
        setIsFormValid(isValid);
        return isValid;
    }, [gameName, humanTeamDetails]);

    useEffect(() => {
        validateForm();
    }, [validateForm]);


    // Derived State
    const numAiTeams = useMemo(() => totalTeams - humanTeams, [totalTeams, humanTeams]);
    
    // Handlers
    const handleHumanTeamChange = (index: number, field: keyof HumanTeam, value: string) => {
        const newDetails = [...humanTeamDetails];
        newDetails[index] = { ...newDetails[index], [field]: value };
        setHumanTeamDetails(newDetails);
    };

    const handleHumanTeamsCountChange = (count: number) => {
        setHumanTeams(count);
        const currentCount = humanTeamDetails.length;
        if (count > currentCount) {
            const newPlayers = Array(count - currentCount).fill(0).map((_, i) => ({ name: `Player ${currentCount + i + 1}`, email: '' }));
            setHumanTeamDetails([...humanTeamDetails, ...newPlayers]);
        } else if (count < currentCount) {
            setHumanTeamDetails(humanTeamDetails.slice(0, count));
        }
    };

    const handleAiStrategyChange = (aiTeamName: string, strategy: AiStrategy) => {
        setAiTeamStrategies(prev => ({...prev, [aiTeamName]: strategy}));
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!validateForm()) {
            setToast({ message: "Please fix the errors before submitting.", type: 'warning' });
            return;
        }
        if (!user) {
            setToast({ message: "You must be logged in to create a game.", type: 'error' });
            return;
        }

        setLoading(true);
        setToast(null);

        try {
            // 1. Construct AI team details
            const aiTeamDetails: AiTeam[] = Array(numAiTeams).fill(0).map((_, i) => {
                const name = `AI Team ${i + 1}`;
                return { name, strategy: aiTeamStrategies[name] || 'BALANCED' };
            });

            // 2. Construct game config
            const config: Omit<GameConfig, 'creatorUid'> = {
                gameName,
                totalTeams,
                humanTeams,
                humanTeamDetails,
                aiTeamDetails,
                totalRounds,
                roundLength,
            };
            
            if (isEditMode && gameToEdit) {
                // --- UPDATE LOGIC ---
                const data = await invokeFunction('update-game', { gameId: gameToEdit.id, config });
                onGameModified(data.game as Game);
            } else {
                // --- CREATE LOGIC ---
                const setupData = await invokeFunction('setup-game', { config });
                const { game: newGame } = setupData;
                
                setToast({ message: "Game world created! Generating initial sales data...", type: 'success' });

                const finalData = await invokeFunction('generate-sales-and-capacities', { gameId: newGame.id });
                onGameCreated(finalData.game as Game);
            }

        } catch (err: any) {
            setToast({ message: err.message, type: 'error' });
            console.error(err);
        } finally {
            setLoading(false);
        }
    };
    
    // Render logic
    return (
        <div className="min-h-screen bg-gray-100 p-8">
            <div className="max-w-4xl mx-auto">
                <button onClick={onBack} className="flex items-center space-x-2 text-sm font-medium text-gray-600 hover:text-gray-800 mb-6">
                    <ArrowLeft size={16} />
                    <span>Back to Landing Page</span>
                </button>
                <h2 className="text-3xl font-bold text-gray-800 mb-6">{isEditMode ? 'Modify Game' : 'Create New Game'}</h2>

                <form onSubmit={handleSubmit} className="space-y-6">
                    <FormCard title="Basic Settings">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label htmlFor="gameName" className="block text-sm font-medium text-gray-700">Game Name</label>
                                <input id="gameName" type="text" value={gameName} onChange={e => setGameName(e.target.value)} className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-brand-primary focus:border-brand-primary" required />
                                {validationErrors.gameName && <p className="text-xs text-red-600 mt-1">{validationErrors.gameName}</p>}
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Total Rounds</label>
                                <select value={totalRounds} onChange={e => setTotalRounds(parseInt(e.target.value, 10))} className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-brand-primary focus:border-brand-primary">
                                    {[3, 6, 9, 12].map(r => <option key={r} value={r}>{r} Rounds</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Round Length</label>
                                 <select value={roundLength} onChange={e => setRoundLength(e.target.value as '3_hours' | '12_hours' | '1_day' | '3_days' | '7_days')} className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-brand-primary focus:border-brand-primary">
                                    <option value="3_hours">3 Hours</option>
                                    <option value="12_hours">12 Hours</option>
                                    <option value="1_day">1 Day</option>
                                    <option value="3_days">3 Days</option>
                                    <option value="7_days">7 Days</option>
                                </select>
                            </div>
                        </div>
                    </FormCard>

                    <FormCard title="Team Composition">
                         <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Total Teams: {totalTeams}</label>
                                <input type="range" min="4" max="8" value={totalTeams} onChange={e => {
                                    const newTotal = parseInt(e.target.value, 10);
                                    setTotalTeams(newTotal);
                                    if (humanTeams > newTotal) handleHumanTeamsCountChange(newTotal);
                                }} className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer" disabled={isEditMode} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Human Players: {humanTeams}</label>
                                <input type="range" min="1" max={totalTeams} value={humanTeams} onChange={e => handleHumanTeamsCountChange(parseInt(e.target.value, 10))} className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer" disabled={isEditMode} />
                            </div>
                            <div className="text-center font-semibold text-gray-700">
                                <p>This game will have {humanTeams} human team(s) and {numAiTeams} AI opponent(s).</p>
                                {isEditMode && <p className="text-sm text-amber-600 mt-1">Team composition cannot be changed after creation.</p>}
                            </div>
                        </div>
                    </FormCard>
                    
                    <FormCard title="Human Player Details">
                         <div className="space-y-4">
                            {humanTeamDetails.map((team, index) => (
                                <div key={index} className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                                    <div>
                                        <input type="text" placeholder={`Team ${index + 1} Name`} value={team.name} onChange={e => handleHumanTeamChange(index, 'name', e.target.value)} className="block w-full px-3 py-2 border border-gray-300 rounded-md" required disabled={isEditMode} />
                                        {validationErrors.teams?.[index]?.name && <p className="text-xs text-red-600 mt-1">{validationErrors.teams[index]?.name}</p>}
                                    </div>
                                    <div>
                                        <input type="email" placeholder={`Player ${index + 1} Email`} value={team.email} onChange={e => handleHumanTeamChange(index, 'email', e.target.value)} className="block w-full px-3 py-2 border border-gray-300 rounded-md" required disabled={isEditMode || index === 0} />
                                        {validationErrors.teams?.[index]?.email && <p className="text-xs text-red-600 mt-1">{validationErrors.teams[index]?.email}</p>}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </FormCard>

                    {numAiTeams > 0 && (
                        <FormCard title="AI Opponent Strategies">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {Array(numAiTeams).fill(0).map((_, i) => {
                                    const aiName = `AI Team ${i + 1}`;
                                    return (
                                        <div key={aiName} className="flex items-center space-x-3">
                                            <Bot className="text-gray-500" />
                                            <label className="font-medium text-gray-700 flex-1">{aiName}</label>
                                            <select value={aiTeamStrategies[aiName] || 'BALANCED'} onChange={e => handleAiStrategyChange(aiName, e.target.value as AiStrategy)} className="block w-1/2 px-3 py-2 border border-gray-300 rounded-md">
                                                {AI_STRATEGIES.map(s => <option key={s} value={s}>{s.replace(/_/g, ' ').toLowerCase()}</option>)}
                                            </select>
                                        </div>
                                    )
                                })}
                            </div>
                        </FormCard>
                    )}

                    <div className="flex justify-end">
                        <button 
                            type="submit" 
                            disabled={!isFormValid}
                            className="flex items-center space-x-2 bg-brand-secondary text-white px-6 py-3 rounded-lg font-semibold shadow-md hover:bg-emerald-600 transition-all duration-300 disabled:bg-gray-400 disabled:cursor-not-allowed"
                        >
                            <Save />
                            <span>{isEditMode ? 'Save Changes' : 'Create and Launch Game'}</span>
                        </button>
                    </div>

                </form>
            </div>
        </div>
    );
};
