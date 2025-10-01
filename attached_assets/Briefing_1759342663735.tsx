import React from 'react';
import { Game, ProductionLineMaster, GeneratedRegion } from '../types';
import { DistributionNetworkDiagram } from './DistributionNetworkDiagram';
import { Globe, Package, Factory, DollarSign, BarChart, Users } from 'lucide-react';

interface BriefingProps {
    game: Game;
}

const InfoCard: React.FC<{ title: string; icon: React.ReactNode; children: React.ReactNode }> = ({ title, icon, children }) => (
    <div className="bg-white p-6 rounded-lg shadow-md">
        <h3 className="text-xl font-bold text-gray-800 mb-4 flex items-center">
            {icon}
            <span className="ml-2">{title}</span>
        </h3>
        <div className="text-gray-600 space-y-2">
            {children}
        </div>
    </div>
);

const RegionCard: React.FC<{ region: GeneratedRegion }> = ({ region }) => (
    <div className="bg-gray-50 p-4 rounded-md border">
        <h4 className="font-semibold text-lg text-brand-primary">{region.name}</h4>
        <p className="text-sm italic text-gray-500 mb-2">{region.marketType}</p>
        <p className="text-sm mb-3">{region.description}</p>
        <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
            <div className="flex items-center"><Users size={14} className="mr-1.5 text-gray-400" /> <strong>Population:</strong></div> <span>{(region.population / 1_000_000).toFixed(1)}M</span>
            <div className="flex items-center"><BarChart size={14} className="mr-1.5 text-gray-400" /> <strong>GDP:</strong></div> <span>${region.gdp}B</span>
            <div className="flex items-center"><DollarSign size={14} className="mr-1.5 text-gray-400" /> <strong>Per Capita:</strong></div> <span>${region.perCapitaIncome.toLocaleString()}</span>
        </div>
    </div>
);

const ProductionCapacityTable: React.FC<{ masters: ProductionLineMaster[] }> = ({ masters }) => (
    <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
                <tr>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Factory</th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Line #</th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Products & Capacity (Units/TDP)</th>
                </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
                {masters.map((line, index) => (
                    <tr key={index}>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{line.factoryName}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{line.lineNumber}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {line.capacities.map(cap => `${cap.productName} (${cap.capacityPerTDP.toLocaleString()})`).join(' / ')}
                        </td>
                    </tr>
                ))}
            </tbody>
        </table>
    </div>
);

export const Briefing: React.FC<BriefingProps> = ({ game }) => {
    const { generated_regions, game_world } = game;

    if (!generated_regions || !game_world) {
        return <div>Loading briefing data...</div>;
    }

    return (
        <div className="space-y-6">
            <h2 className="text-3xl font-bold text-gray-800">Game Briefing</h2>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <InfoCard title="Market Overview" icon={<Globe className="text-blue-500" />}>
                    <div className="space-y-4">
                        {generated_regions.map(region => <RegionCard key={region.name} region={region} />)}
                    </div>
                </InfoCard>

                <InfoCard title="Product Portfolio" icon={<Package className="text-emerald-500" />}>
                     <div>
                        <h4 className="font-semibold text-gray-700">Personal Care</h4>
                        <ul className="list-disc list-inside ml-2">
                            {game_world.products.personalCare.map(p => <li key={p}>{p}</li>)}
                        </ul>
                    </div>
                     <div>
                        <h4 className="font-semibold text-gray-700">Nutrition</h4>
                        <ul className="list-disc list-inside ml-2">
                             {game_world.products.nutrition.map(p => <li key={p}>{p}</li>)}
                        </ul>
                    </div>
                </InfoCard>
            </div>
            
            <InfoCard title="Distribution Network" icon={<Factory className="text-amber-500" />}>
                <p>This diagram shows the flow of goods from factories to hubs, and from hubs to the final sales depots in each region.</p>
                <div className="mt-4 bg-gray-50 p-4 rounded-lg border">
                    <DistributionNetworkDiagram gameWorld={game_world} regions={generated_regions} />
                </div>
            </InfoCard>

            <InfoCard title="Production Capacities" icon={<Factory className="text-indigo-500" />}>
                 <p>The table below outlines the production capabilities of each line in every factory. Capacities are measured in units per Ten-Day Period (TDP).</p>
                <div className="mt-4">
                   <ProductionCapacityTable masters={game_world.productionMasters} />
                </div>
            </InfoCard>
            
        </div>
    );
};
