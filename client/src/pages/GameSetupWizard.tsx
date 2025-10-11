import { useState } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, CheckCircle2, AlertCircle, Plus } from "lucide-react";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { NotificationCenter } from "@/components/NotificationCenter";
import type { Game, Region, Category, Product, Location, ProductionLine, Route, SalesHistory, Participant, User } from "@shared/schema";

// Import step components
import GameParametersStep from "@/components/setup-wizard/GameParametersStep";
import TeamsPlayersStep from "@/components/setup-wizard/TeamsPlayersStep";
import RegionsStep from "@/components/setup-wizard/RegionsStep";
import ProductsStep from "@/components/setup-wizard/ProductsStep";
import LocationsStep from "@/components/setup-wizard/LocationsStep";
import ProductionLinesStep from "@/components/setup-wizard/ProductionLinesStep";
import StartingInventoryStep from "@/components/setup-wizard/StartingInventoryStep";
import MatrixNetworkDiagram from "@/components/MatrixNetworkDiagram";
import RoutesTable from "@/components/RoutesTable";
import AddRouteDialog from "@/components/AddRouteDialog";
import SalesHistoryStep from "@/components/setup-wizard/SalesHistoryStep";
import FinalizeStep from "@/components/setup-wizard/FinalizeStep";

interface SetupSection {
  id: string;
  title: string;
  description: string;
  subsections: {
    id: string;
    title: string;
    component: string;
  }[];
}

const SETUP_SECTIONS: SetupSection[] = [
  {
    id: "foundation",
    title: "Foundation",
    description: "Basic game configuration and team setup",
    subsections: [
      { id: "parameters", title: "Game Parameters", component: "parameters" },
      { id: "teams", title: "Teams & Players", component: "teams" },
    ],
  },
  {
    id: "supply-chain",
    title: "Supply Chain Network",
    description: "Configure the physical supply chain infrastructure",
    subsections: [
      { id: "regions", title: "Regions", component: "regions" },
      { id: "products", title: "Products & Categories", component: "products" },
      { id: "locations", title: "Locations", component: "locations" },
      { id: "production", title: "Production Lines", component: "production" },
      { id: "network", title: "Network & Routes", component: "network" },
      { id: "inventory", title: "Starting Inventory", component: "inventory" },
    ],
  },
  {
    id: "intelligence",
    title: "Market Intelligence",
    description: "Historical sales data and demand patterns",
    subsections: [
      { id: "history", title: "Sales History", component: "history" },
    ],
  },
  {
    id: "launch",
    title: "Review & Launch",
    description: "Final review and game activation",
    subsections: [
      { id: "finalize", title: "Review & Finalize", component: "finalize" },
    ],
  },
];

export default function GameSetupWizard() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  
  // Get gameId from URL params
  const searchParams = new URLSearchParams(window.location.search);
  const gameId = searchParams.get('gameId');

  if (!gameId) {
    setLocation('/');
    return null;
  }

  const [activeSection, setActiveSection] = useState<string>("foundation");
  const [activeSubsection, setActiveSubsection] = useState<string>("parameters");
  const [showAddRoute, setShowAddRoute] = useState(false);

  // Fetch game data
  const { data: game, isLoading: gameLoading } = useQuery<Game>({
    queryKey: ['/api/games', gameId],
    queryFn: () => fetch(`/api/games/${gameId}`).then(r => r.json()),
  });

  // Fetch configuration data
  const { data: regions = [] } = useQuery<Region[]>({
    queryKey: ['/api/games', gameId, 'regions'],
    queryFn: () => fetch(`/api/games/${gameId}/regions`).then(r => r.json()),
  });

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ['/api/games', gameId, 'categories'],
    queryFn: () => fetch(`/api/games/${gameId}/categories`).then(r => r.json()),
  });

  const { data: products = [] } = useQuery<Product[]>({
    queryKey: ['/api/games', gameId, 'products'],
    queryFn: () => fetch(`/api/games/${gameId}/products`).then(r => r.json()),
  });

  const { data: locations = [] } = useQuery<Location[]>({
    queryKey: ['/api/games', gameId, 'locations'],
    queryFn: () => fetch(`/api/games/${gameId}/locations`).then(r => r.json()),
  });

  const { data: productionLines = [] } = useQuery<ProductionLine[]>({
    queryKey: ['/api/games', gameId, 'production-lines'],
    queryFn: () => fetch(`/api/games/${gameId}/production-lines`).then(r => r.json()),
  });

  const { data: routes = [] } = useQuery<Route[]>({
    queryKey: ['/api/games', gameId, 'routes'],
    queryFn: () => fetch(`/api/games/${gameId}/routes`).then(r => r.json()),
  });

  const { data: salesHistory = [] } = useQuery<SalesHistory[]>({
    queryKey: ['/api/games', gameId, 'sales-history'],
    queryFn: () => fetch(`/api/games/${gameId}/sales-history`).then(r => r.json()),
  });

  const { data: startingInventory = [] } = useQuery<any[]>({
    queryKey: ['/api/games', gameId, 'starting-inventory'],
    queryFn: () => fetch(`/api/games/${gameId}/starting-inventory`).then(r => r.json()),
  });

  // Fetch participants and teams for completion status
  const { data: participants = [] } = useQuery<Participant[]>({
    queryKey: ['/api/games', gameId, 'participants'],
    queryFn: () => fetch(`/api/games/${gameId}/participants`).then(r => r.json()),
  });

  const { data: teams = [] } = useQuery<any[]>({
    queryKey: ['/api/games', gameId, 'teams'],
    queryFn: () => fetch(`/api/games/${gameId}/teams`).then(r => r.json()),
  });

  // Fetch all users for email validation
  const { data: allUsers = [] } = useQuery<User[]>({
    queryKey: ['/api/users'],
  });

  // Check subsection completion status
  const getSubsectionStatus = (subsectionId: string): 'complete' | 'incomplete' | 'warning' => {
    switch (subsectionId) {
      case 'parameters':
        return game?.name && game?.totalRounds > 0 ? 'complete' : 'incomplete';
      case 'teams':
        return teams.length > 0 && participants.length > 0 ? 'complete' : 'incomplete';
      case 'regions':
        return regions.length >= 2 ? 'complete' : 'incomplete';
      case 'products':
        return products.length > 0 && categories.length > 0 ? 'complete' : 'incomplete';
      case 'locations':
        const hasFactories = locations.some(l => l.type === 'factory');
        const hasDepots = locations.some(l => l.type === 'depot');
        return hasFactories && hasDepots ? 'complete' : 'incomplete';
      case 'production':
        return productionLines.length > 0 ? 'complete' : 'incomplete';
      case 'network':
        return routes.length > 0 ? 'complete' : 'incomplete';
      case 'inventory':
        return startingInventory.length > 0 ? 'complete' : 'warning';
      case 'history':
        return salesHistory.length > 0 ? 'complete' : 'warning';
      case 'finalize':
        return game?.configurationStatus === 'finalized' ? 'complete' : 'incomplete';
      default:
        return 'incomplete';
    }
  };

  // Count completed subsections in a section
  const getSectionCompletionCount = (sectionId: string): { completed: number; total: number } => {
    const section = SETUP_SECTIONS.find(s => s.id === sectionId);
    if (!section) return { completed: 0, total: 0 };
    
    const completed = section.subsections.filter(
      sub => getSubsectionStatus(sub.id) === 'complete'
    ).length;
    
    return { completed, total: section.subsections.length };
  };

  const finalizeMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('PATCH', `/api/games/${gameId}`, { configurationStatus: 'finalized' });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games'] });
      toast({
        title: "Game Finalized",
        description: "The game is now ready to start!",
      });
      setLocation('/lobby');
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleFinalize = () => {
    // Email validation - only enforced in production
    const isProduction = import.meta.env.MODE === 'production';
    
    if (isProduction) {
      // Get users for this game
      const gameUserIds = new Set(participants.filter(p => p.userId).map(p => p.userId));
      const gameUsers = allUsers.filter(u => gameUserIds.has(u.id));
      
      // Get admin users
      const adminUsers = allUsers.filter(u => u.role === 'admin');
      
      // Check for missing emails in game users (players)
      const playersWithoutEmail = gameUsers.filter(u => !u.email);
      
      // Check for missing emails in admins
      const adminsWithoutEmail = adminUsers.filter(u => !u.email);
      
      // Show error if any users are missing emails
      if (playersWithoutEmail.length > 0 || adminsWithoutEmail.length > 0) {
        const missingEmails: string[] = [];
        
        if (playersWithoutEmail.length > 0) {
          missingEmails.push(`Players: ${playersWithoutEmail.map(u => u.username).join(', ')}`);
        }
        
        if (adminsWithoutEmail.length > 0) {
          missingEmails.push(`Admins: ${adminsWithoutEmail.map(u => u.username).join(', ')}`);
        }
        
        toast({
          title: "Email Required",
          description: `Email addresses are required for all users in production. Missing emails for: ${missingEmails.join(' | ')}`,
          variant: "destructive",
        });
        return;
      }
    }
    
    // Proceed with finalization
    finalizeMutation.mutate();
  };

  if (gameLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">Loading game configuration...</p>
      </div>
    );
  }

  if (!game) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-destructive">Game not found</p>
      </div>
    );
  }

  // Render current component
  const renderComponent = () => {
    switch (activeSubsection) {
      case 'parameters':
        return <GameParametersStep game={game} />;
      case 'teams':
        return <TeamsPlayersStep gameId={gameId} />;
      case 'regions':
        return <RegionsStep gameId={gameId} regions={regions} />;
      case 'products':
        return <ProductsStep gameId={gameId} categories={categories} products={products} />;
      case 'locations':
        return <LocationsStep gameId={gameId} locations={locations} regions={regions} />;
      case 'production':
        return <ProductionLinesStep gameId={gameId} productionLines={productionLines} locations={locations} products={products} categories={categories} regions={regions} />;
      case 'network':
        return (
          <div className="space-y-6">
            <MatrixNetworkDiagram
              locations={locations}
              routes={routes}
              products={products}
              productionLines={productionLines}
              categories={categories}
              regions={regions}
            />
            <div>
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold">Routes Management</h3>
                <Button onClick={() => setShowAddRoute(true)} data-testid="button-add-route">
                  <Plus className="h-4 w-4 mr-2" />
                  Add Route
                </Button>
              </div>
              <RoutesTable
                gameId={gameId}
                routes={routes}
                locations={locations}
                regions={regions}
                categories={categories}
              />
            </div>
          </div>
        );
      case 'inventory':
        return <StartingInventoryStep gameId={gameId} regions={regions} products={products} locations={locations} />;
      case 'history':
        return <SalesHistoryStep gameId={gameId} salesHistory={salesHistory} products={products} locations={locations} regions={regions} categories={categories} />;
      case 'finalize':
        return <FinalizeStep game={game} regions={regions} products={products} locations={locations} productionLines={productionLines} routes={routes} salesHistory={salesHistory} />;
      default:
        return null;
    }
  };

  const getCurrentSubsectionTitle = () => {
    for (const section of SETUP_SECTIONS) {
      const subsection = section.subsections.find(s => s.id === activeSubsection);
      if (subsection) return subsection.title;
    }
    return '';
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button 
                variant="ghost" 
                size="icon"
                onClick={() => setLocation('/lobby')}
                data-testid="button-back-lobby"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <div>
                <h1 className="text-xl font-bold">Game Setup: {game.name}</h1>
                <p className="text-sm text-muted-foreground">Configure your supply chain simulation</p>
              </div>
            </div>
            <NotificationCenter />
          </div>
        </div>
      </header>

      {/* Main Layout */}
      <div className="flex">
        {/* Sidebar Navigation */}
        <aside className="w-80 border-r bg-card min-h-[calc(100vh-73px)] sticky top-[73px] overflow-y-auto">
          <div className="p-4">
            <Accordion type="single" value={activeSection} onValueChange={setActiveSection} collapsible>
              {SETUP_SECTIONS.map((section) => {
                const { completed, total } = getSectionCompletionCount(section.id);
                const isComplete = completed === total;
                
                return (
                  <AccordionItem key={section.id} value={section.id}>
                    <AccordionTrigger className="hover:no-underline" data-testid={`accordion-${section.id}`}>
                      <div className="flex items-center justify-between w-full pr-2">
                        <div className="flex items-center gap-3">
                          {isComplete ? (
                            <CheckCircle2 className="h-5 w-5 text-green-600" />
                          ) : (
                            <AlertCircle className="h-5 w-5 text-muted-foreground" />
                          )}
                          <div className="text-left">
                            <p className="font-semibold">{section.title}</p>
                            <p className="text-xs text-muted-foreground">{section.description}</p>
                          </div>
                        </div>
                        <Badge variant={isComplete ? "default" : "secondary"} className="ml-2">
                          {completed}/{total}
                        </Badge>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent>
                      <div className="space-y-1 pt-2">
                        {section.subsections.map((subsection) => {
                          const status = getSubsectionStatus(subsection.id);
                          const isActive = activeSubsection === subsection.id;
                          
                          return (
                            <button
                              key={subsection.id}
                              onClick={() => setActiveSubsection(subsection.id)}
                              className={`w-full flex items-center gap-3 px-4 py-2 rounded-md text-sm transition-colors ${
                                isActive 
                                  ? 'bg-primary text-primary-foreground' 
                                  : 'hover-elevate text-foreground'
                              }`}
                              data-testid={`subsection-${subsection.id}`}
                            >
                              {status === 'complete' ? (
                                <CheckCircle2 className="h-4 w-4 text-green-600" />
                              ) : status === 'warning' ? (
                                <AlertCircle className="h-4 w-4 text-yellow-600" />
                              ) : (
                                <div className="h-4 w-4 rounded-full border-2" />
                              )}
                              <span>{subsection.title}</span>
                            </button>
                          );
                        })}
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                );
              })}
            </Accordion>

            {/* Finalize Button */}
            <div className="mt-6 pt-6 border-t">
              <Button 
                onClick={handleFinalize}
                disabled={finalizeMutation.isPending}
                className="w-full"
                size="lg"
                data-testid="button-finalize-game"
              >
                {finalizeMutation.isPending ? 'Finalizing...' : 'Finalize & Launch Game'}
              </Button>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 p-6 max-w-7xl mx-auto w-full">
          <Card>
            <CardHeader>
              <CardTitle>{getCurrentSubsectionTitle()}</CardTitle>
            </CardHeader>
            <CardContent>
              {renderComponent()}
            </CardContent>
          </Card>
        </main>
      </div>

      <AddRouteDialog
        open={showAddRoute}
        onOpenChange={setShowAddRoute}
        gameId={gameId}
        locations={locations}
        categories={categories}
      />
    </div>
  );
}
