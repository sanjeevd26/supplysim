import React, { useState, useMemo } from 'react';
import { Game, PlayerDecisions, ForecastPlan, MarketingPlan, ProductionPlan, DistributionPlan, TruckRequirement, TeamResult } from '../types';
import { TDP_OPTIONS, MONTH_OPTIONS } from '../constants';
import { PlusCircle, Trash2, TrendingUp, Megaphone, Factory, Truck, Package, Save, CheckCircle, AlertTriangle } from 'lucide-react';
import { supabase } from '../services/supabaseClient';

// --- PROPS INTERFACES ---

interface DecisionCenterProps {
    game: Game;
    playerDecisions: PlayerDecisions;
    setPlayerDecisions: React.Dispatch<React.SetStateAction<PlayerDecisions>>;
    onSubmitDecisions: () => void;
    isSubmitting: boolean;
    playerTeamResult: TeamResult | undefined;
    playerTeamName: string;
}

interface FormProps {
    game: Game;
    playerDecisions: PlayerDecisions;
    setPlayerDecisions: React.Dispatch<React.SetStateAction<PlayerDecisions>>;
    playerTeamResult: TeamResult | undefined;
}


// --- UI & UTILITY COMPONENTS ---

type DecisionTabType = 'forecast' | 'marketing' | 'production' | 'distribution' | 'trucking';

const TabButton: React.FC<{ label: string; icon: React.ReactNode; isActive: boolean; onClick: () => void }> = ({ label, icon, isActive, onClick }) => (
    <button
        onClick={onClick}
        className={`flex items-center space-x-2 px-4 py-2 text-sm font-medium rounded-t-lg border-b-2 transition-colors ${
            isActive 
            ? 'border-brand-primary text-brand-primary bg-white' 
            : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
        }`}
    >
        {icon}
        <span>{label}</span>
    </button>
);

const FormSection: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
    <div className="bg-white p-6 rounded-lg shadow-md">
        <h3 className="text-xl font-bold text-gray-800 mb-4">{title}</h3>
        {children}
    </div>
);

const TableRow: React.FC<{ children: React.ReactNode; isHeader?: boolean }> = ({ children, isHeader }) => (
    <tr className={isHeader ? '' : 'border-t'}>{children}</tr>
);
const TableCell: React.FC<{ children?: React.ReactNode; isHeader?: boolean; className?: string }> = ({ children, isHeader, className }) => {
    const Tag = isHeader ? 'th' : 'td';
    const baseClasses = 'px-4 py-2 text-sm';
    const headerClasses = 'text-left font-medium text-gray-500 uppercase tracking-wider';
    const cellClasses = 'text-gray-700 align-middle';
    return <Tag className={`${baseClasses} ${isHeader ? headerClasses : cellClasses} ${className}`}>{children}</Tag>;
};
const Input: React.FC<React.InputHTMLAttributes<HTMLInputElement>> = (props) => (
    <input {...props} className={`w-full p-1 border border-gray-300 rounded-md shadow-sm focus:ring-brand-primary focus:border-brand-primary text-sm ${props.className}`} />
);
const Select: React.FC<React.SelectHTMLAttributes<HTMLSelectElement>> = (props) => (
    <select {...props} className={`w-full p-1.5 border border-gray-300 rounded-md shadow-sm focus:ring-brand-primary focus:border-brand-primary text-sm ${props.className}`}>
        {props.children}
    </select>
);
const AddRowButton: React.FC<{ onClick: () => void, text: string }> = ({ onClick, text }) => (
     <button onClick={onClick} className="mt-4 flex items-center space-x-2 text-sm font-medium text-brand-primary hover:text-blue-800"><PlusCircle size={18} /><span>{text}</span></button>
);

// --- CUSTOM HOOK FOR FORM LOGIC ---

type DecisionKey = keyof PlayerDecisions;

const useDecisionForm = <T extends any[]>(
    decisionKey: DecisionKey, 
    playerDecisions: PlayerDecisions, 
    setPlayerDecisions: React.Dispatch<React.SetStateAction<PlayerDecisions>>,
    initialRow: T[0]
) => {
    const items = (playerDecisions[decisionKey] as T) || [];
    
    const updateItem = (index: number, field: keyof T[0], value: any) => {
        const newItems = [...items];
        const fieldType = typeof initialRow[field];
        let parsedValue = value;
        if (fieldType === 'number') {
            const numericValue = typeof value === 'string' ? parseFloat(value) || 0 : value;
            parsedValue = Math.max(0, numericValue);
        }
        newItems[index] = { ...newItems[index], [field]: parsedValue };
        setPlayerDecisions(prev => ({ ...prev, [decisionKey]: newItems }));
    };

    const addItem = () => {
        setPlayerDecisions(prev => ({ ...prev, [decisionKey]: [...items, initialRow] }));
    };

    const removeItem = (index: number) => {
        setPlayerDecisions(prev => ({ ...prev, [decisionKey]: items.filter((_, i) => i !== index) }));
    };

    return { items, updateItem, addItem, removeItem };
};


// --- FORM COMPONENTS ---

const ForecastForm: React.FC<Omit<FormProps, 'playerTeamResult'>> = ({ game, playerDecisions, setPlayerDecisions }) => {
    const { items, updateItem, addItem, removeItem } = useDecisionForm<ForecastPlan[]>('forecast', playerDecisions, setPlayerDecisions, { region: '', depot: '', tdp: 1, product: '', quantity: 0 });
    
    const { game_world, generated_regions } = game;
    const allProducts = game_world ? [...game_world.products.personalCare, ...game_world.products.nutrition] : [];
    const allRegions = generated_regions?.map(r => r.name) || [];
    // FIX: Using Object.keys(...).flatMap(...) is a typesafe way to get all depots without casting to `any`.
    const allDepots = game_world ? Object.keys(game_world.locations).flatMap(regionName => game_world.locations[regionName].depots) : [];
    
    return (
        <FormSection title="Sales Forecast (Next 3 Months)">
            <table className="min-w-full">
                <thead>
                    <TableRow isHeader>
                        <TableCell isHeader>Region</TableCell>
                        <TableCell isHeader>Depot</TableCell>
                        <TableCell isHeader>Product</TableCell>
                        <TableCell isHeader>TDP</TableCell>
                        <TableCell isHeader>Quantity (Units)</TableCell>
                        <TableCell isHeader></TableCell>
                    </TableRow>
                </thead>
                <tbody>
                    {items.map((item, index) => (
                        <TableRow key={index}>
                            <TableCell><Select value={item.region} onChange={e => updateItem(index, 'region', e.target.value)}><option value="">Select</option>{allRegions.map(r => <option key={r} value={r}>{r}</option>)}</Select></TableCell>
                            <TableCell><Select value={item.depot} onChange={e => updateItem(index, 'depot', e.target.value)}><option value="">Select</option>{allDepots.map(d => <option key={d} value={d}>{d}</option>)}</Select></TableCell>
                            <TableCell><Select value={item.product} onChange={e => updateItem(index, 'product', e.target.value)}><option value="">Select</option>{allProducts.map(p => <option key={p} value={p}>{p}</option>)}</Select></TableCell>
                            <TableCell><Select value={item.tdp} onChange={e => updateItem(index, 'tdp', e.target.value)} >{TDP_OPTIONS.map(t => <option key={t} value={t}>{t}</option>)}</Select></TableCell>
                            <TableCell><Input type="number" value={item.quantity} onChange={e => updateItem(index, 'quantity', e.target.value)} min="0" /></TableCell>
                            <TableCell><button onClick={() => removeItem(index)} className="text-red-500 hover:text-red-700"><Trash2 size={18} /></button></TableCell>
                        </TableRow>
                    ))}
                </tbody>
            </table>
            <AddRowButton onClick={addItem} text="Add Forecast Row" />
        </FormSection>
    );
};

const MarketingForm: React.FC<FormProps> = ({ game, playerDecisions, setPlayerDecisions, playerTeamResult }) => {
    const { items, updateItem, addItem, removeItem } = useDecisionForm<MarketingPlan[]>('marketing', playerDecisions, setPlayerDecisions, { region: '', month: 1, product: '', price: 0, promotion: 0 });

    const { game_world, generated_regions } = game;
    const allProducts = game_world ? [...game_world.products.personalCare, ...game_world.products.nutrition] : [];
    const allRegions = generated_regions?.map(r => r.name) || [];

    const promotionBudget = useMemo(() => {
        if (game.game_state.currentRound === 1) return 1_000_000;
        return (playerTeamResult?.revenue ?? 0) * 0.10;
    }, [playerTeamResult, game.game_state.currentRound]);

    // FIX: Provide an initial value of 0 to the `reduce` function. Without it, the accumulator (`sum`) is inferred as the first object in the array (`MarketingPlan`), causing a type error when trying to add a number to it.
    const totalPromotionSpend = useMemo(() => items.reduce((sum, item) => sum + (item.promotion || 0), 0), [items]);
    const budgetRemaining = promotionBudget - totalPromotionSpend;
    const isOverBudget = budgetRemaining < 0;

    return (
        <FormSection title="Marketing Plan (Next Month)">
            <div className={`p-4 rounded-lg mb-4 flex justify-between items-center ${isOverBudget ? 'bg-red-100' : 'bg-green-100'}`}>
                <div>
                    <h4 className="font-semibold">{isOverBudget ? 'Budget Exceeded' : 'Promotion Budget'}</h4>
                    <p className="text-sm">{isOverBudget ? 'You have exceeded your available promotion budget.' : 'Your available budget is 10% of last round\'s revenue.'}</p>
                </div>
                <div className="text-right">
                    <p className="text-lg font-bold">{isOverBudget ? `-$${Math.abs(budgetRemaining).toLocaleString()}` : `$${budgetRemaining.toLocaleString()}`}</p>
                    <p className="text-xs">Total Budget: ${promotionBudget.toLocaleString()}</p>
                </div>
            </div>

            <table className="min-w-full">
                <thead>
                    <TableRow isHeader>
                        <TableCell isHeader>Region</TableCell>
                        <TableCell isHeader>Product</TableCell>
                        <TableCell isHeader>Month</TableCell>
                        <TableCell isHeader>Price ($/Unit)</TableCell>
                        <TableCell isHeader>Promotion Spend ($)</TableCell>
                        <TableCell isHeader></TableCell>
                    </TableRow>
                </thead>
                <tbody>
                    {items.map((item, index) => (
                        <TableRow key={index}>
                            <TableCell><Select value={item.region} onChange={e => updateItem(index, 'region', e.target.value)}><option value="">Select</option>{allRegions.map(r => <option key={r} value={r}>{r}</option>)}</Select></TableCell>
                            <TableCell><Select value={item.product} onChange={e => updateItem(index, 'product', e.target.value)}><option value="">Select</option>{allProducts.map(p => <option key={p} value={p}>{p}</option>)}</Select></TableCell>
                            <TableCell><Select value={item.month} onChange={e => updateItem(index, 'month', e.target.value)}>{MONTH_OPTIONS.map(m => <option key={m} value={m}>{m}</option>)}</Select></TableCell>
                            <TableCell><Input type="number" value={item.price} onChange={e => updateItem(index, 'price', e.target.value)} step="0.01" min="0" /></TableCell>
                            <TableCell><Input type="number" value={item.promotion} onChange={e => updateItem(index, 'promotion', e.target.value)} min="0" /></TableCell>
                            <TableCell><button onClick={() => removeItem(index)} className="text-red-500 hover:text-red-700"><Trash2 size={18} /></button></TableCell>
                        </TableRow>
                    ))}
                </tbody>
            </table>
            <AddRowButton onClick={addItem} text="Add Marketing Row" />
        </FormSection>
    );
};

const ProductionForm: React.FC<Omit<FormProps, 'playerTeamResult'>> = ({ game, playerDecisions, setPlayerDecisions }) => {
    const { items, updateItem, addItem, removeItem } = useDecisionForm<ProductionPlan[]>('production', playerDecisions, setPlayerDecisions, { priority: 1, region: '', factory: '', tdp: 1, product: '', productionLine: '', quantity: 0 });
    
    const { game_world, generated_regions } = game;
    const allProducts = game_world ? [...game_world.products.personalCare, ...game_world.products.nutrition] : [];
    const allRegions = generated_regions?.map(r => r.name) || [];
    const allFactories = game_world ? game_world.productionMasters.map(m => m.factoryName).filter((v, i, a) => a.indexOf(v) === i) : [];

    return (
        <FormSection title="Production Plan (Next 3 TDPs)">
             <table className="min-w-full">
                <thead>
                    <TableRow isHeader>
                        <TableCell isHeader>Priority</TableCell>
                        <TableCell isHeader>Region</TableCell>
                        <TableCell isHeader>Factory</TableCell>
                        <TableCell isHeader>Product</TableCell>
                        <TableCell isHeader>Line #</TableCell>
                        <TableCell isHeader>TDP</TableCell>
                        <TableCell isHeader>Quantity (Units)</TableCell>
                        <TableCell isHeader></TableCell>
                    </TableRow>
                </thead>
                <tbody>
                    {items.map((item, index) => (
                        <TableRow key={index}>
                            <TableCell><Input type="number" value={item.priority} onChange={e => updateItem(index, 'priority', e.target.value)} min="1" /></TableCell>
                            <TableCell><Select value={item.region} onChange={e => updateItem(index, 'region', e.target.value)}><option value="">Select</option>{allRegions.map(r => <option key={r} value={r}>{r}</option>)}</Select></TableCell>
                            <TableCell><Select value={item.factory} onChange={e => updateItem(index, 'factory', e.target.value)}><option value="">Select</option>{allFactories.map(f => <option key={f} value={f}>{f}</option>)}</Select></TableCell>
                            <TableCell><Select value={item.product} onChange={e => updateItem(index, 'product', e.target.value)}><option value="">Select</option>{allProducts.map(p => <option key={p} value={p}>{p}</option>)}</Select></TableCell>
                            <TableCell><Input type="text" placeholder="e.g., 1" value={item.productionLine} onChange={e => updateItem(index, 'productionLine', e.target.value)} /></TableCell>
                            <TableCell><Select value={item.tdp} onChange={e => updateItem(index, 'tdp', e.target.value)}>{[1, 2, 3].map(t => <option key={t} value={t}>{t}</option>)}</Select></TableCell>
                            <TableCell><Input type="number" value={item.quantity} onChange={e => updateItem(index, 'quantity', e.target.value)} min="0" /></TableCell>
                            <TableCell><button onClick={() => removeItem(index)} className="text-red-500 hover:text-red-700"><Trash2 size={18} /></button></TableCell>
                        </TableRow>
                    ))}
                </tbody>
            </table>
            <AddRowButton onClick={addItem} text="Add Production Row" />
        </FormSection>
    );
};

const DistributionForm: React.FC<Omit<FormProps, 'playerTeamResult'>> = ({ game, playerDecisions, setPlayerDecisions }) => {
    const { items, updateItem, addItem, removeItem } = useDecisionForm<DistributionPlan[]>('distribution', playerDecisions, setPlayerDecisions, { priority: 1, region: '', source: '', destination: '', tdp: 1, product: '', typeOfTruck: '30P', quantity: 0 });
    
    const { game_world, generated_regions } = game;
    const allProducts = game_world ? [...game_world.products.personalCare, ...game_world.products.nutrition] : [];
    const allRegions = generated_regions?.map(r => r.name) || [];
    // FIX: Using Object.keys(...).flatMap(...) is a typesafe way to get all location nodes.
    const allNodes = game_world ? Object.keys(game_world.locations).flatMap(regionName => {
        const locs = game_world.locations[regionName];
        return [...locs.personalCareFactories, ...locs.nutritionFactories, ...locs.hubs, ...locs.depots];
    }) : [];

    return (
        <FormSection title="Distribution Plan (Next 3 TDPs)">
             <table className="min-w-full">
                <thead>
                    <TableRow isHeader>
                        <TableCell isHeader>Priority</TableCell>
                        <TableCell isHeader>Region</TableCell>
                        <TableCell isHeader>Source</TableCell>
                        <TableCell isHeader>Destination</TableCell>
                        <TableCell isHeader>Product</TableCell>
                        <TableCell isHeader>TDP</TableCell>
                        <TableCell isHeader>Truck</TableCell>
                        <TableCell isHeader>Quantity</TableCell>
                        <TableCell isHeader></TableCell>
                    </TableRow>
                </thead>
                <tbody>
                    {items.map((item, index) => (
                        <TableRow key={index}>
                            <TableCell><Input type="number" value={item.priority} onChange={e => updateItem(index, 'priority', e.target.value)} min="1" /></TableCell>
                            <TableCell><Select value={item.region} onChange={e => updateItem(index, 'region', e.target.value)}><option value="">Select</option>{allRegions.map(r => <option key={r} value={r}>{r}</option>)}</Select></TableCell>
                            <TableCell><Select value={item.source} onChange={e => updateItem(index, 'source', e.target.value)}><option value="">Select</option>{allNodes.map(n => <option key={n} value={n}>{n}</option>)}</Select></TableCell>
                            <TableCell><Select value={item.destination} onChange={e => updateItem(index, 'destination', e.target.value)}><option value="">Select</option>{allNodes.map(n => <option key={n} value={n}>{n}</option>)}</Select></TableCell>
                            <TableCell><Select value={item.product} onChange={e => updateItem(index, 'product', e.target.value)}><option value="">Select</option>{allProducts.map(p => <option key={p} value={p}>{p}</option>)}</Select></TableCell>
                            <TableCell><Select value={item.tdp} onChange={e => updateItem(index, 'tdp', e.target.value)}>{[1, 2, 3].map(t => <option key={t} value={t}>{t}</option>)}</Select></TableCell>
                            <TableCell><Select value={item.typeOfTruck} onChange={e => updateItem(index, 'typeOfTruck', e.target.value as '30P' | '60P')}><option value="30P">30 Pallet</option><option value="60P">60 Pallet</option></Select></TableCell>
                            <TableCell><Input type="number" value={item.quantity} onChange={e => updateItem(index, 'quantity', e.target.value)} min="0" /></TableCell>
                            <TableCell><button onClick={() => removeItem(index)} className="text-red-500 hover:text-red-700"><Trash2 size={18} /></button></TableCell>
                        </TableRow>
                    ))}
                </tbody>
            </table>
            <AddRowButton onClick={addItem} text="Add Distribution Row" />
        </FormSection>
    );
};

const TruckingForm: React.FC<Omit<FormProps, 'playerTeamResult'>> = ({ game, playerDecisions, setPlayerDecisions }) => {
    const { items, updateItem, addItem, removeItem } = useDecisionForm<TruckRequirement[]>('trucking', playerDecisions, setPlayerDecisions, { region: '', source: '', destination: '', tdp: 1, typeOfTruck: '30P', numberOfTrucks: 0 });
    
    const { game_world, generated_regions } = game;
    const allRegions = generated_regions?.map(r => r.name) || [];
    // FIX: Using Object.keys(...).flatMap(...) is a typesafe way to get all location nodes.
    const allNodes = game_world ? Object.keys(game_world.locations).flatMap(regionName => {
        const locs = game_world.locations[regionName];
        return [...locs.personalCareFactories, ...locs.nutritionFactories, ...locs.hubs, ...locs.depots];
    }) : [];

    return (
        <FormSection title="Truck Booking (Next 3 TDPs)">
             <table className="min-w-full">
                <thead>
                    <TableRow isHeader>
                        <TableCell isHeader>Region</TableCell>
                        <TableCell isHeader>Source</TableCell>
                        <TableCell isHeader>Destination</TableCell>
                        <TableCell isHeader>TDP</TableCell>
                        <TableCell isHeader>Truck Type</TableCell>
                        <TableCell isHeader># of Trucks</TableCell>
                        <TableCell isHeader></TableCell>
                    </TableRow>
                </thead>
                <tbody>
                    {items.map((item, index) => (
                        <TableRow key={index}>
                            <TableCell><Select value={item.region} onChange={e => updateItem(index, 'region', e.target.value)}><option value="">Select</option>{allRegions.map(r => <option key={r} value={r}>{r}</option>)}</Select></TableCell>
                            <TableCell><Select value={item.source} onChange={e => updateItem(index, 'source', e.target.value)}><option value="">Select</option>{allNodes.map(n => <option key={n} value={n}>{n}</option>)}</Select></TableCell>
                            <TableCell><Select value={item.destination} onChange={e => updateItem(index, 'destination', e.target.value)}><option value="">Select</option>{allNodes.map(n => <option key={n} value={n}>{n}</option>)}</Select></TableCell>
                            <TableCell><Select value={item.tdp} onChange={e => updateItem(index, 'tdp', e.target.value)}>{[1, 2, 3].map(t => <option key={t} value={t}>{t}</option>)}</Select></TableCell>
                            <TableCell><Select value={item.typeOfTruck} onChange={e => updateItem(index, 'typeOfTruck', e.target.value as '30P' | '60P')}><option value="30P">30 Pallet</option><option value="60P">60 Pallet</option></Select></TableCell>
                            <TableCell><Input type="number" value={item.numberOfTrucks} onChange={e => updateItem(index, 'numberOfTrucks', e.target.value)} min="0" /></TableCell>
                            <TableCell><button onClick={() => removeItem(index)} className="text-red-500 hover:text-red-700"><Trash2 size={18} /></button></TableCell>
                        </TableRow>
                    ))}
                </tbody>
            </table>
            <AddRowButton onClick={addItem} text="Add Trucking Row" />
        </FormSection>
    );
};


// --- MAIN COMPONENT ---

export const DecisionCenter: React.FC<DecisionCenterProps> = (props) => {
    const { game, playerDecisions, setPlayerDecisions, onSubmitDecisions, isSubmitting, playerTeamResult, playerTeamName } = props;
    const [activeTab, setActiveTab] = useState<DecisionTabType>('marketing');
    const [hasSubmitted, setHasSubmitted] = useState(false);

    React.useEffect(() => {
        const checkSubmission = async () => {
            if (!game) return;
            const { data, error } = await supabase
                .from('decisions')
                .select('id')
                .eq('game_id', game.id)
                .eq('round', game.game_state.currentRound)
                .eq('team_name', playerTeamName)
                .maybeSingle();

            if (data) {
                setHasSubmitted(true);
            } else {
                setHasSubmitted(false);
            }
        };
        checkSubmission();
    }, [game, playerTeamName, isSubmitting, game.game_state.currentRound]);
    
    const renderActiveTab = () => {
        const formProps = { game, playerDecisions, setPlayerDecisions, playerTeamResult };
        switch (activeTab) {
            case 'forecast': return <ForecastForm {...formProps} />;
            case 'marketing': return <MarketingForm {...formProps} />;
            case 'production': return <ProductionForm {...formProps} />;
            case 'distribution': return <DistributionForm {...formProps} />;
            case 'trucking': return <TruckingForm {...formProps} />;
            default: return null;
        }
    };
    
    return (
        <div className="space-y-6">
             {game.game_state.isPaused && (
                <div className="bg-yellow-100 border-l-4 border-yellow-500 text-yellow-700 p-4 rounded-r-lg shadow" role="alert">
                  <div className="flex items-center">
                    <AlertTriangle className="mr-3" />
                    <div>
                        <p className="font-bold">Game Paused by Administrator</p>
                        <p>Decision making is currently disabled. Please wait for the game to be resumed.</p>
                    </div>
                  </div>
                </div>
            )}
            <div className="flex justify-between items-center">
                <h2 className="text-3xl font-bold text-gray-800">Decision Center</h2>
                <button 
                    onClick={onSubmitDecisions}
                    disabled={isSubmitting || game.game_state.isPaused || hasSubmitted}
                    className={`flex items-center space-x-2 px-4 py-2 rounded-lg font-semibold shadow-md transition-all duration-300 ${
                        hasSubmitted 
                        ? 'bg-green-600 text-white'
                        : 'bg-brand-secondary text-white hover:bg-emerald-600 disabled:bg-gray-400'
                    }`}
                >
                    {isSubmitting ? <div className="w-5 h-5 border-2 border-t-transparent border-white rounded-full animate-spin"></div> : (hasSubmitted ? <CheckCircle size={18} /> : <Save size={18}/>)}
                    <span>{isSubmitting ? 'Submitting...' : (hasSubmitted ? 'Decisions Submitted' : 'Submit Decisions')}</span>
                </button>
            </div>
            
            <div className="bg-gray-100 p-1 rounded-lg">
                <nav className="flex space-x-2 border-b bg-gray-100">
                    <TabButton label="Marketing" icon={<Megaphone size={16} />} isActive={activeTab === 'marketing'} onClick={() => setActiveTab('marketing')} />
                    <TabButton label="Forecast" icon={<TrendingUp size={16} />} isActive={activeTab === 'forecast'} onClick={() => setActiveTab('forecast')} />
                    <TabButton label="Production" icon={<Factory size={16} />} isActive={activeTab === 'production'} onClick={() => setActiveTab('production')} />
                    <TabButton label="Distribution" icon={<Package size={16} />} isActive={activeTab === 'distribution'} onClick={() => setActiveTab('distribution')} />
                    <TabButton label="Trucking" icon={<Truck size={16} />} isActive={activeTab === 'trucking'} onClick={() => setActiveTab('trucking')} />
                </nav>
            </div>
            
            <fieldset disabled={isSubmitting || game.game_state.isPaused || hasSubmitted}>
                {renderActiveTab()}
            </fieldset>
        </div>
    );
};