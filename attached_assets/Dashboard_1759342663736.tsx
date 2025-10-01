import React, { useMemo } from 'react';
import { TeamResult, HistoricalData } from '../types';
import { Award, TrendingUp, TrendingDown, Minus, Newspaper, Star, BarChart, DollarSign, ShoppingCart, ShieldCheck, Percent, LineChart } from 'lucide-react';
import { ResponsiveContainer, LineChart as RechartsLineChart, CartesianGrid, XAxis, YAxis, Tooltip, Legend, Line } from 'recharts';


interface DashboardProps {
    currentRound: number;
    totalRounds: number;
    teamResults: TeamResult[];
    lastRoundNews: string | null;
    playerTeamResult: TeamResult | undefined;
    historicalData: HistoricalData[];
    playerTeamName: string;
}

const StatCard: React.FC<{ title: string; value: string; icon: React.ReactNode; change?: number; unit?: string }> = ({ title, value, icon, change, unit }) => {
    const changeIndicator =
        change === undefined ? null : change > 0 ? (
            <span className="text-xs font-semibold text-green-600 flex items-center">
                <TrendingUp size={14} className="mr-1" /> +{change.toFixed(1)}{unit}
            </span>
        ) : change < 0 ? (
            <span className="text-xs font-semibold text-red-600 flex items-center">
                <TrendingDown size={14} className="mr-1" /> {change.toFixed(1)}{unit}
            </span>
        ) : (
            <span className="text-xs font-semibold text-gray-500 flex items-center">
                <Minus size={14} className="mr-1" /> 0.0{unit}
            </span>
        );

    return (
        <div className="bg-white p-4 rounded-lg shadow flex items-start">
            <div className="bg-gray-100 p-3 rounded-full mr-4">
                {icon}
            </div>
            <div>
                <p className="text-sm text-gray-500">{title}</p>
                <p className="text-2xl font-bold text-gray-800">{value}</p>
                {changeIndicator}
            </div>
        </div>
    );
};

const Leaderboard: React.FC<{ results: TeamResult[], playerTeamName: string }> = ({ results, playerTeamName }) => {
    const sortedResults = [...results].sort((a, b) => a.rank - b.rank);
    return (
        <div className="bg-white p-6 rounded-lg shadow-md">
            <h3 className="text-xl font-bold text-gray-800 mb-4 flex items-center">
                <Award className="text-amber-500 mr-2" /> Leaderboard
            </h3>
            <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                        <tr>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Rank</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Team</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Score</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Market Share</th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                        {sortedResults.map((team) => (
                            <tr key={team.teamName} className={team.teamName === playerTeamName ? 'bg-blue-50' : ''}>
                                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{team.rank}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{team.teamName}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{team.totalScore.toFixed(2)}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{(team.marketShare * 100).toFixed(2)}%</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
};


const PerformanceChart: React.FC<{ historicalData: HistoricalData[], playerTeamName: string }> = ({ historicalData, playerTeamName }) => {
    const chartData = useMemo(() => {
        if (!historicalData) return [];
        return historicalData.map(entry => {
            const playerResult = entry.results.find(r => r.teamName === playerTeamName);
            const opponentResults = entry.results.filter(r => r.teamName !== playerTeamName);
            
            const opponentTotalProfit = opponentResults.reduce((sum, r) => sum + r.grossProfit, 0);
            const averageOpponentProfit = opponentResults.length > 0 ? opponentTotalProfit / opponentResults.length : 0;

            return {
                round: `R${entry.round}`,
                playerProfit: playerResult?.grossProfit ?? 0,
                averageOpponentProfit: averageOpponentProfit,
            };
        });
    }, [historicalData, playerTeamName]);

    if (chartData.length === 0) {
         return (
            <div className="flex items-center justify-center h-full text-gray-500">
                Performance data will appear here after Round 1.
            </div>
        );
    }

    return (
        <ResponsiveContainer width="100%" height={300}>
            <RechartsLineChart data={chartData} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="round" />
                <YAxis tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(value: number) => `$${value.toLocaleString()}`} />
                <Legend />
                <Line type="monotone" dataKey="playerProfit" name="Your Profit" stroke="#10b981" strokeWidth={2} />
                <Line type="monotone" dataKey="averageOpponentProfit" name="Opponent Avg. Profit" stroke="#f59e0b" strokeWidth={2} strokeDasharray="5 5" />
            </RechartsLineChart>
        </ResponsiveContainer>
    );
};


export const Dashboard: React.FC<DashboardProps> = ({
    currentRound,
    totalRounds,
    teamResults,
    lastRoundNews,
    playerTeamResult,
    historicalData,
    playerTeamName,
}) => {
    
    const getKpiChange = (kpi: keyof TeamResult) => {
        if (!historicalData || historicalData.length < 2) return undefined;
        
        const currentRoundHistory = historicalData.find(h => h.round === currentRound - 1);
        const prevRoundHistory = historicalData.find(h => h.round === currentRound - 2);

        if (!currentRoundHistory || !prevRoundHistory) return undefined;

        const currentVal = currentRoundHistory.results.find(r => r.teamName === playerTeamName)?.[kpi];
        const prevVal = prevRoundHistory.results.find(r => r.teamName === playerTeamName)?.[kpi];

        if (typeof currentVal === 'number' && typeof prevVal === 'number') {
            return currentVal - prevVal;
        }
        return undefined;
    };


    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h2 className="text-3xl font-bold text-gray-800">Dashboard</h2>
                <div className="text-right">
                    <p className="text-gray-500">Round</p>
                    <p className="text-2xl font-bold text-brand-primary">{currentRound > totalRounds ? 'Finished' : currentRound} <span className="text-lg text-gray-400">/ {totalRounds}</span></p>
                </div>
            </div>

            {lastRoundNews && (
                <div className="bg-blue-50 border-l-4 border-blue-500 text-blue-800 p-4 rounded-r-lg shadow" role="alert">
                    <div className="flex">
                        <Newspaper className="h-5 w-5 mr-3 flex-shrink-0" />
                        <div>
                            <p className="font-bold">Market Update</p>
                            <p>{lastRoundNews}</p>
                        </div>
                    </div>
                </div>
            )}
            
            {playerTeamResult && (
                <div>
                    <h3 className="text-xl font-bold text-gray-800 mb-4 flex items-center">
                        <Star className="text-brand-secondary mr-2" /> Your Team's Performance ({playerTeamName})
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                        <StatCard title="Revenue" value={`$${(playerTeamResult.revenue / 1_000_000).toFixed(2)}M`} icon={<DollarSign className="text-green-500"/>} change={getKpiChange('revenue') ? getKpiChange('revenue')! / 1_000_000 : undefined} unit="M" />
                        <StatCard title="Market Share" value={`${(playerTeamResult.marketShare * 100).toFixed(2)}%`} icon={<ShoppingCart className="text-blue-500"/>} change={getKpiChange('marketShare') ? getKpiChange('marketShare')! * 100 : undefined} unit="%"/>
                        <StatCard title="Service Level" value={`${(playerTeamResult.serviceLevel * 100).toFixed(2)}%`} icon={<ShieldCheck className="text-indigo-500"/>} change={getKpiChange('serviceLevel') ? getKpiChange('serviceLevel')! * 100 : undefined} unit="%"/>
                        <StatCard title="Operating Margin" value={`${(playerTeamResult.operatingMargin * 100).toFixed(2)}%`} icon={<Percent className="text-amber-500"/>} change={getKpiChange('operatingMargin') ? getKpiChange('operatingMargin')! * 100 : undefined} unit="%"/>
                    </div>
                </div>
            )}
            
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2">
                    <Leaderboard results={teamResults} playerTeamName={playerTeamName} />
                </div>
                
                <div className="bg-white p-6 rounded-lg shadow-md">
                    <h3 className="text-xl font-bold text-gray-800 mb-4 flex items-center">
                        <LineChart className="text-fuchsia-500 mr-2" /> Performance Over Time
                    </h3>
                    <PerformanceChart historicalData={historicalData} playerTeamName={playerTeamName} />
                </div>
            </div>
        </div>
    );
};