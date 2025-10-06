import { useState } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { ArrowLeft, ArrowRight, Check, Plus } from "lucide-react";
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
import MatrixNetworkDiagram from "@/components/MatrixNetworkDiagram";
import RoutesTable from "@/components/RoutesTable";
import AddRouteDialog from "@/components/AddRouteDialog";
import SalesHistoryStep from "@/components/setup-wizard/SalesHistoryStep";
import FinalizeStep from "@/components/setup-wizard/FinalizeStep";

const STEPS = [
  { id: 1, title: "Parameters", description: "Configure game settings" },
  { id: 2, title: "Teams & Players", description: "Manage player accounts and team assignments" },
  { id: 3, title: "Regions", description: "Review and configure geographic regions" },
  { id: 4, title: "Products", description: "Review product portfolio and categories" },
  { id: 5, title: "Locations", description: "Configure factories, hubs, and depots" },
  { id: 6, title: "Production", description: "Set up production lines and capabilities" },
  { id: 7, title: "Network & Routes", description: "View network diagram and manage routes" },
  { id: 8, title: "History", description: "Review TDP-level sales data" },
  { id: 9, title: "Finalize", description: "Complete setup and start game" },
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

  const [currentStep, setCurrentStep] = useState(1);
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

  // Fetch participants for email validation
  const { data: participants = [] } = useQuery<Participant[]>({
    queryKey: ['/api/games', gameId, 'participants'],
    queryFn: () => fetch(`/api/games/${gameId}/participants`).then(r => r.json()),
  });

  // Fetch all users for email validation
  const { data: allUsers = [] } = useQuery<User[]>({
    queryKey: ['/api/users'],
  });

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

  const handleNext = () => {
    if (currentStep < STEPS.length) {
      setCurrentStep(currentStep + 1);
    } else if (currentStep === STEPS.length) {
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
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleStepClick = (stepId: number) => {
    setCurrentStep(stepId);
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

  const progressPercent = ((currentStep - 1) / (STEPS.length - 1)) * 100;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between mb-4">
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
            <div className="flex items-center gap-2">
              <NotificationCenter />
              <div className="text-sm text-muted-foreground">
                Step {currentStep} of {STEPS.length}
              </div>
            </div>
          </div>
          
          {/* Progress Bar */}
          <Progress value={progressPercent} className="h-2" />
        </div>
      </header>

      {/* Stepper Navigation */}
      <div className="border-b bg-card">
        <div className="container mx-auto px-4">
          <div className="flex overflow-x-auto py-4 gap-2">
            {STEPS.map((step, index) => (
              <button
                key={step.id}
                onClick={() => handleStepClick(step.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium whitespace-nowrap transition-colors ${
                  currentStep === step.id
                    ? 'bg-primary text-primary-foreground'
                    : currentStep > step.id
                    ? 'bg-secondary text-secondary-foreground'
                    : 'bg-muted text-muted-foreground hover-elevate'
                }`}
                data-testid={`step-button-${step.id}`}
              >
                {currentStep > step.id ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <span className="flex items-center justify-center w-5 h-5 rounded-full border">
                    {step.id}
                  </span>
                )}
                <span>{step.title}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-6 max-w-7xl">
        <Card>
          <CardHeader>
            <CardTitle>{STEPS[currentStep - 1].title}</CardTitle>
            <CardDescription>{STEPS[currentStep - 1].description}</CardDescription>
          </CardHeader>
          <CardContent>
            {currentStep === 1 && <GameParametersStep game={game} />}
            {currentStep === 2 && <TeamsPlayersStep gameId={gameId} />}
            {currentStep === 3 && <RegionsStep gameId={gameId} regions={regions} />}
            {currentStep === 4 && <ProductsStep gameId={gameId} categories={categories} products={products} />}
            {currentStep === 5 && <LocationsStep gameId={gameId} locations={locations} regions={regions} />}
            {currentStep === 6 && <ProductionLinesStep gameId={gameId} productionLines={productionLines} locations={locations} products={products} categories={categories} regions={regions} />}
            {currentStep === 7 && (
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
            )}
            {currentStep === 8 && <SalesHistoryStep gameId={gameId} salesHistory={salesHistory} products={products} locations={locations} regions={regions} categories={categories} />}
            {currentStep === 9 && <FinalizeStep game={game} regions={regions} products={products} locations={locations} productionLines={productionLines} routes={routes} salesHistory={salesHistory} />}
          </CardContent>
        </Card>

        {/* Navigation Buttons */}
        <div className="flex justify-between mt-6">
          <Button
            variant="outline"
            onClick={handleBack}
            disabled={currentStep === 1}
            data-testid="button-back-step"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
          <Button
            onClick={handleNext}
            disabled={finalizeMutation.isPending}
            data-testid="button-next-step"
          >
            {currentStep === STEPS.length ? (
              finalizeMutation.isPending ? 'Finalizing...' : 'Finalize Game'
            ) : (
              <>
                Next
                <ArrowRight className="ml-2 h-4 w-4" />
              </>
            )}
          </Button>
        </div>
      </main>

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
