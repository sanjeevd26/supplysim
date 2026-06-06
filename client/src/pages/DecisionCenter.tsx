import { useParams, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, CheckCircle2, AlertCircle, Save, GripVertical, Trash2, Lock } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { ValidationRules, formatNumberInput, formatDisplayNumber, formatCurrency } from "@/lib/validation";
import { useWebSocket } from "@/lib/useWebSocket";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

export default function DecisionCenter() {
  const { gameId } = useParams<{ gameId: string }>();
  const [, navigate] = useLocation();
  const [activeTab, setActiveTab] = useState("forecast");
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [showSubmitDialog, setShowSubmitDialog] = useState(false);
  const { toast } = useToast();

  const { data: game, isLoading: gameLoading } = useQuery({
    queryKey: ["/api/games", gameId],
  });

  const { data: session, isLoading: sessionLoading } = useQuery({
    queryKey: ["/api/session"],
  });

  const { data: teams = [], isLoading: teamsLoading } = useQuery<any[]>({
    queryKey: ["/api/games", gameId, "teams"],
  });

  const { data: participants = [], isLoading: participantsLoading } = useQuery<any[]>({
    queryKey: ["/api/games", gameId, "participants"],
  });

  // Create userId → username map for displaying "Last Modified By"
  const userMap = participants.reduce((map: any, p: any) => {
    if (p.userId && p.username) {
      map[p.userId] = p.username;
    }
    return map;
  }, {} as Record<string, string>);

  const isAdmin = session?.user?.role === 'admin';

  const myParticipant = participants.find(
    (p: any) => p.userId === session?.user?.id
  );

  const playerTeam = teams.find((t: any) => t.id === myParticipant?.teamId);
  
  // For admins, use selected team; for players, use their assigned team
  const myTeam = isAdmin 
    ? teams.find((t: any) => t.id === selectedTeamId)
    : playerTeam;

  // Auto-select first team for admins if none selected
  useEffect(() => {
    if (isAdmin && !selectedTeamId && teams.length > 0) {
      setSelectedTeamId(teams[0].id);
    }
  }, [isAdmin, selectedTeamId, teams]);

  // WebSocket real-time sync
  const { subscribe } = useWebSocket();

  useEffect(() => {
    if (!gameId || !myTeam) return;

    const unsubscribe = subscribe((message) => {
      // Handle decision_saved messages for real-time sync
      if (message.type === 'decision_saved' && message.gameId === gameId && message.teamId === myTeam.id) {
        // Invalidate the appropriate query based on decision type
        const decisionTypeMap: Record<string, string> = {
          'forecast': 'forecasts',
          'pricing': 'marketing',
          'distribution': 'distribution',
          'production': 'production',
          'truck_booking': 'trucks',
        };

        const queryKey = decisionTypeMap[message.decisionType];
        if (queryKey) {
          queryClient.invalidateQueries({ queryKey: ["/api/games", gameId, queryKey] });
        }
      }
    });

    return unsubscribe;
  }, [subscribe, gameId, myTeam?.id]);

  // Reference data queries
  const { data: products = [] } = useQuery<any[]>({
    queryKey: ["/api/games", gameId, "products"],
    enabled: !!gameId && !!myTeam,
  });

  const { data: regions = [] } = useQuery<any[]>({
    queryKey: ["/api/games", gameId, "regions"],
    enabled: !!gameId && !!myTeam,
  });

  const { data: categories = [] } = useQuery<any[]>({
    queryKey: ["/api/games", gameId, "categories"],
    enabled: !!gameId && !!myTeam,
  });

  const { data: locations = [] } = useQuery<any[]>({
    queryKey: ["/api/games", gameId, "locations"],
    enabled: !!gameId && !!myTeam,
  });

  const { data: routes = [] } = useQuery<any[]>({
    queryKey: ["/api/games", gameId, "routes"],
    enabled: !!gameId && !!myTeam,
  });

  const { data: productionLines = [] } = useQuery<any[]>({
    queryKey: ["/api/games", gameId, "production-lines"],
    enabled: !!gameId && !!myTeam,
  });

  // Decision data queries
  const { data: forecasts = [] } = useQuery<any[]>({
    queryKey: ["/api/games", gameId, "forecasts"],
    enabled: !!gameId && !!myTeam,
  });

  const { data: marketingDecisions = [] } = useQuery<any[]>({
    queryKey: ["/api/games", gameId, "marketing"],
    enabled: !!gameId && !!myTeam,
  });

  const { data: distributionDecisions = [] } = useQuery<any[]>({
    queryKey: ["/api/games", gameId, "distribution"],
    enabled: !!gameId && !!myTeam,
  });

  const { data: truckBookings = [] } = useQuery<any[]>({
    queryKey: ["/api/games", gameId, "trucks"],
    enabled: !!gameId && !!myTeam,
  });

  const { data: productionDecisions = [] } = useQuery<any[]>({
    queryKey: ["/api/games", gameId, "production"],
    enabled: !!gameId && !!myTeam,
  });

  const { data: roundSubmission } = useQuery<any>({
    queryKey: ["/api/games", gameId, "round-submission"],
    enabled: !!gameId && !!myTeam,
  });

  const { data: promotionCapsData } = useQuery<any>({
    queryKey: ["/api/games", gameId, "promotion-caps"],
    enabled: !!gameId && !!myTeam,
  });

  // Helper: get promotion cap for a team's region-product combination
  const getPromotionCap = (region: string, product: string): number | null => {
    if (!promotionCapsData || promotionCapsData.noCapRound) return null;
    const cap = promotionCapsData.caps?.find(
      (c: any) => c.teamId === myTeam?.id && c.region === region && c.product === product
    );
    return cap ? cap.cap : null;
  };

  // Helper function to handle mutation errors with version conflict detection
  const handleMutationError = (error: any, queryKey: string[], errorTitle: string) => {
    const isVersionConflict = error.message?.includes("Version conflict");
    
    if (isVersionConflict) {
      // Auto-refresh all related data on version conflict
      queryClient.invalidateQueries({ queryKey });
      // Also invalidate team-level queries to ensure consistency
      if (myTeam?.id) {
        queryClient.invalidateQueries({ queryKey: ["/api/teams", myTeam.id] });
      }
      
      toast({
        title: "Changes detected",
        description: "Another team member just saved changes. Your view has been refreshed with the latest data.",
        variant: "default",
      });
    } else {
      toast({
        title: errorTitle,
        description: error.message || "An error occurred while saving",
        variant: "destructive",
      });
    }
  };

  // Mutations
  const saveForecastMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", `/api/games/${gameId}/forecasts`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/games", gameId, "forecasts"] });
    },
    onError: (error: any) => {
      handleMutationError(error, ["/api/games", gameId, "forecasts"], "Error saving forecast");
    },
  });

  const saveMarketingMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", `/api/games/${gameId}/marketing`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/games", gameId, "marketing"] });
    },
    onError: (error: any) => {
      handleMutationError(error, ["/api/games", gameId, "marketing"], "Error saving marketing");
    },
  });

  const saveDistributionMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", `/api/games/${gameId}/distribution`, {
        ...data,
        tdp: parseInt(data.tdp),
        quantityRequested: parseInt(data.quantityRequested) || 0,
        truck30Count: parseInt(data.truck30Count) || 0,
        truck60Count: parseInt(data.truck60Count) || 0,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/games", gameId, "distribution"] });
      toast({ 
        title: "Distribution saved", 
        description: "Your distribution decision has been saved successfully.", 
      });
    },
    onError: (error: any) => {
      handleMutationError(error, ["/api/games", gameId, "distribution"], "Error saving distribution");
    },
  });

  const saveTruckMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", `/api/games/${gameId}/trucks`, {
        ...data,
        tdp: parseInt(data.tdp),
        numberOfTrucks: parseInt(data.numberOfTrucks) || 0,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/games", gameId, "trucks"] });
    },
    onError: (error: any) => {
      handleMutationError(error, ["/api/games", gameId, "trucks"], "Error saving trucking");
    },
  });

  const saveProductionMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", `/api/games/${gameId}/production`, {
        ...data,
        tdp: parseInt(data.tdp),
        quantity: parseInt(data.quantity) || 0,
        priority: parseInt(data.priority) || 1,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/games", gameId, "production"] });
    },
    onError: (error: any) => {
      handleMutationError(error, ["/api/games", gameId, "production"], "Error saving production");
    },
  });

  const submitRoundMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/games/${gameId}/submit-round`, {
        teamId: myTeam.id,
        round: game.currentRound,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/games", gameId, "round-submission"] });
      toast({ title: "Round decisions submitted!", description: "Your decisions have been locked for this round." });
    },
  });

  // Helper functions for forecasts
  const getRegionsDepotsProducts = () => {
    const depots = locations.filter((l: any) => l.type === "depot");
    const combinations: any[] = [];
    
    depots.forEach((depot: any) => {
      const region = regions.find((r: any) => r.id === depot.regionId);
      products.forEach((product: any) => {
        combinations.push({
          region: region?.name || depot.regionId,
          depot: depot.name,
          product: product.name,
        });
      });
    });
    
    return combinations;
  };

  // Local state for Forecast input values
  const [forecastInputValues, setForecastInputValues] = useState<any>({});
  
  const getForecastValue = (region: string, depot: string, product: string, tdp: number) => {
    const key = `${region}-${depot}-${product}-${tdp}`;
    
    // First check local state
    if (forecastInputValues[key] !== undefined) {
      return forecastInputValues[key];
    }
    
    // Then check saved values
    const forecast = forecasts.find(
      (f: any) => 
        f.teamId === myTeam.id &&
        f.round === game.currentRound &&
        f.region === region &&
        f.depot === depot &&
        f.product === product
    );
    if (!forecast) return "";
    return forecast[`tdp${tdp}`] || "";
  };
  
  const updateForecastInput = (region: string, depot: string, product: string, tdp: number, value: string) => {
    const key = `${region}-${depot}-${product}-${tdp}`;
    setForecastInputValues((prev: any) => ({ ...prev, [key]: value }));
  };

  // Get last modified user for forecast
  const getForecastModifiedBy = (region: string, depot: string, product: string) => {
    const forecast = forecasts.find(
      (f: any) => 
        f.teamId === myTeam.id &&
        f.round === game.currentRound &&
        f.region === region &&
        f.depot === depot &&
        f.product === product
    );
    return forecast?.userId ? (userMap[forecast.userId] || 'Unknown') : '-';
  };

  // Get last modified user for marketing/pricing
  const getMarketingModifiedBy = (region: string, product: string) => {
    const marketing = marketingDecisions.find(
      (m: any) => 
        m.teamId === myTeam.id &&
        m.round === game.currentRound &&
        m.region === region &&
        m.product === product
    );
    return marketing?.userId ? (userMap[marketing.userId] || 'Unknown') : '-';
  };

  // Get last modified user for distribution
  const getDistributionModifiedBy = (distId: string) => {
    const dist = distributionDecisions.find((d: any) => d.id === distId);
    return dist?.userId ? (userMap[dist.userId] || 'Unknown') : '-';
  };

  // Get last modified user for truck booking
  const getTruckModifiedBy = (truckId: string) => {
    const truck = truckBookings.find((t: any) => t.id === truckId);
    return truck?.userId ? (userMap[truck.userId] || 'Unknown') : '-';
  };

  // Get last modified user for production
  const getProductionModifiedBy = (prodId: string) => {
    const prod = productionDecisions.find((p: any) => p.id === prodId);
    return prod?.userId ? (userMap[prod.userId] || 'Unknown') : '-';
  };

  const saveForecast = (region: string, depot: string, product: string, tdp: number, value: string) => {
    // Format input to remove non-numeric characters
    const formattedValue = formatNumberInput(value, false);
    
    // Validate the input
    const validation = ValidationRules.validateForecast(formattedValue);
    if (!validation.valid) {
      toast({
        title: "Validation Error",
        description: validation.error || "Invalid forecast value",
        variant: "destructive",
      });
      return;
    }
    
    const numValue = parseInt(formattedValue);

    saveForecastMutation.mutate({
      teamId: myTeam.id,
      gameId,
      round: game.currentRound,
      region,
      depot,
      product,
      [`tdp${tdp}`]: numValue,
    });
  };

  const handleForecastPaste = async (
    e: React.ClipboardEvent<HTMLInputElement>,
    currentCombo: any,
    currentTdp: number,
    rowIndex: number
  ) => {
    const pasteData = e.clipboardData.getData('text');
    
    // Parse pasted data - could be tab-separated (from Excel) or comma-separated
    const rows = pasteData.split('\n').filter(row => row.trim());
    
    if (rows.length === 0) return;
    
    // Prevent default paste behavior
    e.preventDefault();
    
    // Collect all updates grouped by region/depot/product
    const updateMap = new Map<string, any>();
    
    rows.forEach((row, rowOffset) => {
      const values = row.split(/[\t,]/).map(v => v.trim()).filter(v => v);
      
      if (values.length === 0) return;
      
      const targetRowIndex = rowIndex + rowOffset;
      const targetCombo = forecastCombinations[targetRowIndex];
      
      if (!targetCombo) return;
      
      const key = `${targetCombo.region}|${targetCombo.depot}|${targetCombo.product}`;
      
      if (!updateMap.has(key)) {
        updateMap.set(key, {
          teamId: myTeam.id,
          gameId,
          round: game.currentRound,
          region: targetCombo.region,
          depot: targetCombo.depot,
          product: targetCombo.product,
        });
      }
      
      const update = updateMap.get(key);
      
      values.forEach((value, colOffset) => {
        const targetTdp = currentTdp + colOffset;
        
        if (targetTdp > 9) return;
        
        const numValue = parseInt(value);
        if (!isNaN(numValue) && numValue >= 0) {
          update[`tdp${targetTdp}`] = numValue;
        }
      });
    });
    
    // Execute all updates in parallel - one request per region/depot/product combination
    if (updateMap.size > 0) {
      const updates = Array.from(updateMap.values());
      await Promise.all(updates.map(update => 
        apiRequest("POST", `/api/games/${gameId}/forecasts`, update)
      ));
      
      // Invalidate once after all updates
      queryClient.invalidateQueries({ queryKey: ["/api/games", gameId, "forecasts"] });
      
      const totalValues = updates.reduce((sum, u) => {
        return sum + [1,2,3,4,5,6,7,8,9].filter(tdp => u[`tdp${tdp}`] !== undefined).length;
      }, 0);
      toast({ title: `${totalValues} forecast value${totalValues > 1 ? 's' : ''} pasted successfully` });
    }
  };

  // Helper functions for marketing
  const getRegionProducts = () => {
    const depotRegionIds = [...new Set(locations.filter((l: any) => l.type === "depot").map((l: any) => l.regionId))];
    const combinations: any[] = [];
    
    depotRegionIds.forEach((regionId: string) => {
      const region = regions.find((r: any) => r.id === regionId);
      const regionName = region?.name || regionId;
      products.forEach((product: any) => {
        const category = categories.find((c: any) => c.id === product.categoryId);
        combinations.push({ 
          region: regionName, 
          product: product.name,
          category: category?.name || ''
        });
      });
    });
    
    return combinations;
  };

  // Local state for Marketing input values
  const [marketingInputValues, setMarketingInputValues] = useState<any>({});
  
  const getMarketingValue = (region: string, product: string, field: string) => {
    const key = `${region}-${product}-${field}`;
    
    // First check local state
    if (marketingInputValues[key] !== undefined) {
      return marketingInputValues[key];
    }
    
    // Then check saved values
    const marketing = marketingDecisions.find(
      (m: any) => 
        m.teamId === myTeam.id &&
        m.round === game.currentRound &&
        m.region === region &&
        m.product === product
    );
    return marketing?.[field] || "";
  };
  
  const updateMarketingInput = (region: string, product: string, field: string, value: string) => {
    const key = `${region}-${product}-${field}`;
    setMarketingInputValues((prev: any) => ({ ...prev, [key]: value }));
  };

  const saveMarketing = (region: string, product: string, field: string, value: string) => {
    // Format and validate based on field type
    let formattedValue: string;
    let validation: { valid: boolean; error?: string };
    
    if (field === 'price') {
      formattedValue = formatNumberInput(value, true); // Allow decimals for price
      validation = ValidationRules.validatePrice(formattedValue);
    } else {
      formattedValue = formatNumberInput(value, false); // No decimals for promotion budget
      validation = ValidationRules.validatePromotionBudget(formattedValue);
    }
    
    if (!validation.valid) {
      toast({
        title: "Validation Error",
        description: validation.error || `Invalid ${field} value`,
        variant: "destructive",
      });
      return;
    }
    
    const numValue = field === 'price' ? parseFloat(formattedValue) : parseInt(formattedValue);

    const existing = marketingDecisions.find(
      (m: any) => 
        m.teamId === myTeam.id &&
        m.round === game.currentRound &&
        m.region === region &&
        m.product === product
    );

    saveMarketingMutation.mutate({
      teamId: myTeam.id,
      gameId,
      round: game.currentRound,
      region,
      product,
      price: field === 'price' ? numValue : (existing?.price || 0),
      promotionBudget: field === 'promotionBudget' ? numValue : (existing?.promotionBudget || 0),
    });
  };

  const isLoading = gameLoading || sessionLoading || teamsLoading || participantsLoading;
  
  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <header className="border-b">
          <div className="container mx-auto px-4 py-3">
            <Skeleton className="h-8 w-48" />
          </div>
        </header>
        <main className="container mx-auto px-4 py-6">
          <Skeleton className="h-96 w-full" />
        </main>
      </div>
    );
  }

  // Allow access if: game exists, session exists, and (user is admin OR has a team)
  if (!game || !session || (!isAdmin && !myTeam)) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <AlertCircle className="h-5 w-5" />
              Access Denied
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground mb-4">
              You don't have access to this game or you're not assigned to a team.
            </p>
            <Button onClick={() => navigate("/lobby")} data-testid="button-back-lobby">
              Back to Lobby
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }
  
  // For team-dependent data, don't proceed if no team is selected
  if (!myTeam) {
    return (
      <div className="min-h-screen bg-background">
        <header className="border-b bg-card">
          <div className="container mx-auto px-4 py-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Button 
                  variant="ghost" 
                  size="icon"
                  onClick={() => navigate(`/game/${gameId}`)}
                  data-testid="button-back-game"
                >
                  <ArrowLeft className="h-4 w-4" />
                </Button>
                <div>
                  <h1 className="font-bold text-lg">Decision Center</h1>
                  <p className="text-xs text-muted-foreground">
                    {game.name} - Round {game.currentRound} of {game.totalRounds}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </header>
        <main className="container mx-auto px-4 py-6">
          <Card>
            <CardHeader>
              <CardTitle>Select a Team</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground mb-4">
                Please select a team to view their decisions.
              </p>
              {isAdmin && (
                <Select value={selectedTeamId || ''} onValueChange={setSelectedTeamId}>
                  <SelectTrigger className="w-full max-w-md" data-testid="select-admin-team-empty">
                    <SelectValue placeholder="Select team" />
                  </SelectTrigger>
                  <SelectContent>
                    {teams.map((team: any) => (
                      <SelectItem key={team.id} value={team.id}>
                        {team.teamName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  const isSubmitted = roundSubmission?.submitted;
  const forecastCombinations = getRegionsDepotsProducts();
  const marketingCombinations = getRegionProducts();

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button 
                variant="ghost" 
                size="icon"
                onClick={() => navigate(`/game/${gameId}`)}
                data-testid="button-back-game"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <div>
                <h1 className="font-bold text-lg">Decision Center</h1>
                <p className="text-xs text-muted-foreground">
                  {game.name} - Round {game.currentRound} of {game.totalRounds}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {isAdmin ? (
                <div className="flex items-center gap-3">
                  <Select value={selectedTeamId || ''} onValueChange={setSelectedTeamId}>
                    <SelectTrigger className="w-48" data-testid="select-admin-team">
                      <SelectValue placeholder="Select team" />
                    </SelectTrigger>
                    <SelectContent>
                      {teams.map((team: any) => (
                        <SelectItem key={team.id} value={team.id}>
                          {team.teamName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <div className="text-right text-sm">
                    <p className="font-medium">{myTeam.teamName}</p>
                    <p className="text-xs text-muted-foreground">Score: {myTeam.cumulativeScore?.toFixed(2) || '0.00'}</p>
                  </div>
                </div>
              ) : (
                <div className="text-right text-sm">
                  <p className="font-medium">{myTeam.teamName}</p>
                  <p className="text-xs text-muted-foreground">Team Score: {myTeam.cumulativeScore?.toFixed(2) || '0.00'}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 max-w-7xl">
        {isSubmitted && (
          <div className="mb-4 p-4 border rounded-lg bg-primary/10 border-primary">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-primary" />
              <p className="font-medium">Round {game.currentRound} decisions have been submitted and locked.</p>
            </div>
          </div>
        )}

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="grid w-full grid-cols-6" data-testid="tabs-decision-center">
            <TabsTrigger value="forecast" data-testid="tab-forecast">
              Forecast Plan
            </TabsTrigger>
            <TabsTrigger value="marketing" data-testid="tab-marketing">
              Marketing Plan
            </TabsTrigger>
            <TabsTrigger value="distribution" data-testid="tab-distribution">
              Distribution Plan
            </TabsTrigger>
            <TabsTrigger value="trucking" data-testid="tab-trucking">
              Trucking Plan
            </TabsTrigger>
            <TabsTrigger value="production" data-testid="tab-production">
              Production Plan
            </TabsTrigger>
            <TabsTrigger value="summary" data-testid="tab-summary">
              Summary & Submit
            </TabsTrigger>
          </TabsList>

          <TabsContent value="forecast" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Forecast Planning - Next 3 Months (9 TDPs)</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="mb-4 space-y-2">
                  <p className="text-sm text-muted-foreground">
                    Submit demand forecasts for each region, depot, and product combination. Each month has 3 TDPs.
                  </p>
                  <p className="text-xs text-muted-foreground bg-muted/50 p-2 rounded border">
                    💡 Tip: Copy forecast data from Excel and paste into any cell to fill multiple cells at once. 
                    Values will spread across columns and rows automatically.
                  </p>
                </div>
                <div className="border rounded-lg overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-16 text-center">#</TableHead>
                        <TableHead className="w-32">Region</TableHead>
                        <TableHead className="w-32">Depot</TableHead>
                        <TableHead className="w-32">Product</TableHead>
                        <TableHead className="w-24 text-center">Month 1 TDP 1</TableHead>
                        <TableHead className="w-24 text-center">Month 1 TDP 2</TableHead>
                        <TableHead className="w-24 text-center">Month 1 TDP 3</TableHead>
                        <TableHead className="w-24 text-center">Month 2 TDP 1</TableHead>
                        <TableHead className="w-24 text-center">Month 2 TDP 2</TableHead>
                        <TableHead className="w-24 text-center">Month 2 TDP 3</TableHead>
                        <TableHead className="w-24 text-center">Month 3 TDP 1</TableHead>
                        <TableHead className="w-24 text-center">Month 3 TDP 2</TableHead>
                        <TableHead className="w-24 text-center">Month 3 TDP 3</TableHead>
                        <TableHead className="w-32">Last Modified By</TableHead>
                        <TableHead className="w-20 text-center">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {forecastCombinations.map((combo: any, idx: number) => (
                        <TableRow key={idx}>
                          <TableCell className="text-center text-sm text-muted-foreground">{idx + 1}</TableCell>
                          <TableCell className="font-medium text-sm">{combo.region}</TableCell>
                          <TableCell className="text-sm">{combo.depot}</TableCell>
                          <TableCell className="text-sm">{combo.product}</TableCell>
                          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((tdp) => (
                            <TableCell key={tdp} className="p-1">
                              <Input
                                type="number"
                                min="0"
                                className="h-8 text-center [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                value={getForecastValue(combo.region, combo.depot, combo.product, tdp)}
                                onChange={(e) => updateForecastInput(combo.region, combo.depot, combo.product, tdp, e.target.value)}
                                onPaste={(e) => handleForecastPaste(e, combo, tdp, idx)}
                                disabled={isSubmitted}
                                data-testid={`input-forecast-${combo.region}-${combo.depot}-${combo.product}-${tdp}`}
                              />
                            </TableCell>
                          ))}
                          <TableCell className="text-sm text-muted-foreground" data-testid={`text-forecast-modified-${idx}`}>
                            {getForecastModifiedBy(combo.region, combo.depot, combo.product)}
                          </TableCell>
                          <TableCell className="p-1">
                            <Button
                              size="icon"
                              variant="default"
                              onClick={() => {
                                // Save all TDP values for this row
                                [1, 2, 3, 4, 5, 6, 7, 8, 9].forEach((tdp) => {
                                  const value = getForecastValue(combo.region, combo.depot, combo.product, tdp);
                                  if (value) {
                                    saveForecast(combo.region, combo.depot, combo.product, tdp, value);
                                  }
                                });
                              }}
                              disabled={isSubmitted}
                              data-testid={`button-save-forecast-${idx}`}
                              className="h-8 w-8"
                            >
                              <Save className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
              <div className="p-4 border-t bg-muted/20">
                <div className="flex items-center justify-end">
                  <Button 
                    size="lg"
                    disabled={isSubmitted || submitRoundMutation.isPending}
                    data-testid="button-save-forecast"
                    onClick={() => submitRoundMutation.mutate()}
                  >
                    {submitRoundMutation.isPending ? "Saving..." : "Save Forecast"}
                  </Button>
                </div>
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="marketing" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Marketing & Pricing Strategy</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-4">
                  Set prices and promotion budgets for each region-product combination.
                </p>
                <div className="border rounded-lg overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-16 text-center">#</TableHead>
                        <TableHead className="w-48">Region</TableHead>
                        <TableHead className="w-32">Category</TableHead>
                        <TableHead className="w-48">Product</TableHead>
                        <TableHead className="w-40">Price ($)</TableHead>
                        <TableHead className="w-40">Promotion Budget ($)</TableHead>
                        <TableHead className="w-40">Promo Cap</TableHead>
                        <TableHead className="w-32">Last Modified By</TableHead>
                        <TableHead className="w-20 text-center">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {marketingCombinations.map((combo: any, idx: number) => {
                        const promoCap = getPromotionCap(combo.region, combo.product);
                        const currentPromo = parseFloat(getMarketingValue(combo.region, combo.product, "promotionBudget")) || 0;
                        const isOverCap = promoCap !== null && currentPromo > promoCap;
                        return (
                        <TableRow key={idx}>
                          <TableCell className="text-center text-sm text-muted-foreground">{idx + 1}</TableCell>
                          <TableCell className="font-medium">{combo.region}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">{combo.category}</TableCell>
                          <TableCell>{combo.product}</TableCell>
                          <TableCell className="p-1">
                            <Input
                              type="number"
                              min="0"
                              step="0.01"
                              className="h-9"
                              placeholder="0.00"
                              value={getMarketingValue(combo.region, combo.product, "price")}
                              onChange={(e) => updateMarketingInput(combo.region, combo.product, "price", e.target.value)}
                              disabled={isSubmitted}
                              data-testid={`input-price-${combo.region}-${combo.product}`}
                            />
                          </TableCell>
                          <TableCell className="p-1">
                            <Input
                              type="number"
                              min="0"
                              step="0.01"
                              className={`h-9 ${isOverCap ? "border-destructive ring-1 ring-destructive" : ""}`}
                              placeholder="0.00"
                              value={getMarketingValue(combo.region, combo.product, "promotionBudget")}
                              onChange={(e) => updateMarketingInput(combo.region, combo.product, "promotionBudget", e.target.value)}
                              disabled={isSubmitted}
                              data-testid={`input-promotion-${combo.region}-${combo.product}`}
                            />
                            {isOverCap && (
                              <p className="text-xs text-destructive mt-1">Exceeds cap of ${promoCap!.toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
                            )}
                          </TableCell>
                          <TableCell className="text-sm">
                            {promotionCapsData?.noCapRound ? (
                              <span className="text-muted-foreground italic">No limit (Round 1)</span>
                            ) : promoCap !== null ? (
                              <span className={`font-medium ${isOverCap ? "text-destructive" : "text-muted-foreground"}`}>
                                ${promoCap.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                              </span>
                            ) : (
                              <span className="text-muted-foreground text-xs">No sales last round</span>
                            )}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground" data-testid={`text-marketing-modified-${idx}`}>
                            {getMarketingModifiedBy(combo.region, combo.product)}
                          </TableCell>
                          <TableCell className="p-1">
                            <Button
                              size="icon"
                              variant="default"
                              onClick={() => {
                                // Save both price and promotion budget for this row
                                const price = getMarketingValue(combo.region, combo.product, "price");
                                const promotionBudget = getMarketingValue(combo.region, combo.product, "promotionBudget");
                                if (price) {
                                  saveMarketing(combo.region, combo.product, "price", price);
                                }
                                if (promotionBudget) {
                                  saveMarketing(combo.region, combo.product, "promotionBudget", promotionBudget);
                                }
                              }}
                              disabled={isSubmitted}
                              data-testid={`button-save-marketing-${idx}`}
                              className="h-8 w-8"
                            >
                              <Save className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
              <div className="p-4 border-t bg-muted/20">
                <div className="flex items-center justify-end">
                  <Button 
                    size="lg"
                    disabled={isSubmitted || submitRoundMutation.isPending}
                    data-testid="button-save-marketing"
                    onClick={() => submitRoundMutation.mutate()}
                  >
                    {submitRoundMutation.isPending ? "Saving..." : "Save Marketing Plan"}
                  </Button>
                </div>
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="distribution" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Distribution Planning</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-4">
                  Plan shipments across the supply chain network. Specify routes, TDPs, products, and quantities.
                </p>
                <DistributionTable
                  routes={routes}
                  products={products}
                  decisions={distributionDecisions}
                  teamId={myTeam.id}
                  gameId={gameId}
                  currentRound={game.currentRound}
                  isSubmitted={isSubmitted}
                  onSave={saveDistributionMutation.mutate}
                  locations={locations}
                  regions={regions}
                  productionLines={productionLines}
                />
              </CardContent>
              <div className="p-4 border-t bg-muted/20">
                <div className="flex items-center justify-end">
                  <Button 
                    size="lg"
                    disabled={isSubmitted || submitRoundMutation.isPending}
                    data-testid="button-save-distribution"
                    onClick={() => submitRoundMutation.mutate()}
                  >
                    {submitRoundMutation.isPending ? "Saving..." : "Save Distribution Plan"}
                  </Button>
                </div>
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="trucking" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Trucking Capacity Booking</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-4">
                  Reserve trucking capacity for shipments. Choose between 30-pallet and 60-pallet trucks.
                </p>
                <TruckingTable
                  routes={routes}
                  bookings={truckBookings}
                  teamId={myTeam.id}
                  gameId={gameId}
                  currentRound={game.currentRound}
                  isSubmitted={isSubmitted}
                  onSave={saveTruckMutation.mutate}
                  locations={locations}
                  regions={regions}
                />
              </CardContent>
              <div className="p-4 border-t bg-muted/20">
                <div className="flex items-center justify-end">
                  <Button 
                    size="lg"
                    disabled={isSubmitted || submitRoundMutation.isPending}
                    data-testid="button-save-trucking"
                    onClick={() => submitRoundMutation.mutate()}
                  >
                    {submitRoundMutation.isPending ? "Saving..." : "Save Trucking Plan"}
                  </Button>
                </div>
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="production" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Production Scheduling</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-4">
                  Schedule production across facilities. Set quantities and priorities (1 = highest priority).
                </p>
                <ProductionTable
                  productionLines={productionLines}
                  products={products}
                  decisions={productionDecisions}
                  teamId={myTeam.id}
                  gameId={gameId}
                  currentRound={game.currentRound}
                  isSubmitted={isSubmitted}
                  onSave={saveProductionMutation.mutate}
                  locations={locations}
                  regions={regions}
                  categories={categories}
                />
              </CardContent>
              <div className="p-4 border-t bg-muted/20">
                <div className="flex items-center justify-end">
                  <Button 
                    size="lg"
                    disabled={isSubmitted || submitRoundMutation.isPending}
                    data-testid="button-save-production"
                    onClick={() => submitRoundMutation.mutate()}
                  >
                    {submitRoundMutation.isPending ? "Saving..." : "Save Production Plan"}
                  </Button>
                </div>
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="summary" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Summary & Validation</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <p className="text-sm text-muted-foreground">
                  Review the completion status of all plans before submitting your decisions for Round {game.currentRound}.
                </p>

                <div className="space-y-3">
                  {/* Forecast Plan Validation */}
                  <ValidationItem
                    title="Forecast Plan"
                    description="Demand forecasts for all regions, depots, and products"
                    isComplete={forecasts.filter((f: any) => f.teamId === myTeam.id && f.round === game.currentRound).length > 0}
                    count={forecasts.filter((f: any) => f.teamId === myTeam.id && f.round === game.currentRound).length}
                    total={forecastCombinations.length * 9}
                    onClick={() => setActiveTab("forecast")}
                  />

                  {/* Marketing Plan Validation */}
                  <ValidationItem
                    title="Marketing Plan"
                    description="Pricing and promotion decisions"
                    isComplete={marketingDecisions.filter((m: any) => m.teamId === myTeam.id && m.round === game.currentRound).length > 0}
                    count={marketingDecisions.filter((m: any) => m.teamId === myTeam.id && m.round === game.currentRound).length}
                    total={marketingCombinations.length}
                    onClick={() => setActiveTab("marketing")}
                  />

                  {/* Distribution Plan Validation */}
                  <ValidationItem
                    title="Distribution Plan"
                    description="Shipment routing and quantities"
                    isComplete={distributionDecisions.filter((d: any) => d.teamId === myTeam.id && d.round === game.currentRound).length > 0}
                    count={distributionDecisions.filter((d: any) => d.teamId === myTeam.id && d.round === game.currentRound).length}
                    total={null}
                    onClick={() => setActiveTab("distribution")}
                  />

                  {/* Trucking Plan Validation */}
                  <ValidationItem
                    title="Trucking Plan"
                    description="Truck capacity bookings"
                    isComplete={truckBookings.filter((t: any) => t.teamId === myTeam.id && t.round === game.currentRound).length > 0}
                    count={truckBookings.filter((t: any) => t.teamId === myTeam.id && t.round === game.currentRound).length}
                    total={null}
                    onClick={() => setActiveTab("trucking")}
                  />

                  {/* Production Plan Validation */}
                  <ValidationItem
                    title="Production Plan"
                    description="Production scheduling and priorities"
                    isComplete={productionDecisions.filter((p: any) => p.teamId === myTeam.id && p.round === game.currentRound).length > 0}
                    count={productionDecisions.filter((p: any) => p.teamId === myTeam.id && p.round === game.currentRound).length}
                    total={null}
                    onClick={() => setActiveTab("production")}
                  />
                </div>

                {!isSubmitted && (
                  <div className="mt-8 p-4 border rounded-lg bg-muted/30">
                    <div className="flex items-start gap-3">
                      <AlertCircle className="h-5 w-5 text-primary mt-0.5" />
                      <div className="flex-1">
                        <p className="font-medium text-sm mb-1">Ready to Submit?</p>
                        <p className="text-xs text-muted-foreground">
                          Once submitted, you won't be able to make changes until the admin unlocks the next round. 
                          Make sure all plans are complete and accurate.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-end pt-4 border-t">
                  <Button 
                    size="lg"
                    disabled={isSubmitted || submitRoundMutation.isPending}
                    data-testid="button-submit-round"
                    onClick={() => setShowSubmitDialog(true)}
                  >
                    {submitRoundMutation.isPending ? "Submitting..." : isSubmitted ? "Already Submitted" : "Submit All Decisions"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      {/* Submit Confirmation Dialog */}
      <AlertDialog open={showSubmitDialog} onOpenChange={setShowSubmitDialog}>
        <AlertDialogContent data-testid="dialog-submit-confirmation">
          <AlertDialogHeader>
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-primary/10 rounded-full">
                <Lock className="h-5 w-5 text-primary" />
              </div>
              <AlertDialogTitle className="text-xl">Submit Round {game?.currentRound} Decisions?</AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-base space-y-3 pt-2">
              <p>
                This will <strong>lock all your team's decisions</strong> for Round {game?.currentRound}. 
                Once submitted, your team won't be able to make any changes until the admin advances to the next round.
              </p>
              <div className="bg-muted/50 p-3 rounded-md border">
                <div className="flex items-center gap-2 mb-2">
                  <AlertCircle className="h-4 w-4 text-primary" />
                  <p className="text-sm font-medium text-foreground">Before submitting, verify:</p>
                </div>
                <ul className="text-sm space-y-1 ml-6 list-disc">
                  <li>All forecasts are complete and accurate</li>
                  <li>Pricing and promotion budgets are set</li>
                  <li>Distribution routes are planned</li>
                  <li>Truck bookings are confirmed</li>
                  <li>Production schedules are finalized</li>
                </ul>
              </div>
              <p className="text-sm text-muted-foreground">
                All team members will be notified of this submission.
              </p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-submit">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setShowSubmitDialog(false);
                submitRoundMutation.mutate();
              }}
              data-testid="button-confirm-submit"
              className="bg-primary hover:bg-primary/90"
            >
              Yes, Submit Round
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// Validation Item Component
function ValidationItem({ title, description, isComplete, count, total, onClick }: any) {
  return (
    <div 
      className="flex items-center justify-between p-4 border rounded-lg hover-elevate cursor-pointer"
      onClick={onClick}
      data-testid={`validation-${title.toLowerCase().replace(/\s+/g, '-')}`}
    >
      <div className="flex items-start gap-3 flex-1">
        {isComplete ? (
          <CheckCircle2 className="h-5 w-5 text-primary mt-0.5" />
        ) : (
          <AlertCircle className="h-5 w-5 text-muted-foreground mt-0.5" />
        )}
        <div className="flex-1">
          <h3 className="font-medium text-sm">{title}</h3>
          <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
        </div>
      </div>
      <div className="text-right">
        <p className="text-sm font-medium">
          {count} {total !== null && `/ ${total}`}
        </p>
        <p className="text-xs text-muted-foreground">
          {total !== null ? 'entries' : 'decision(s)'}
        </p>
      </div>
    </div>
  );
}

// Distribution Table Component
function DistributionTable({ routes, products, decisions, teamId, gameId, currentRound, isSubmitted, onSave, locations, regions, productionLines }: any) {
  const [rows, setRows] = useState<any[]>(() => {
    // Initialize from existing decisions on component mount
    const existingRows = decisions
      .filter((d: any) => d.teamId === teamId && d.round === currentRound)
      .sort((a: any, b: any) => (a.priority || 0) - (b.priority || 0))
      .map((d: any, idx: number) => ({
        id: d.id || `existing-${idx}`,
        regionId: d.regionId || '',
        sourceId: d.fromLocationId || '',
        destinationId: d.toLocationId || '',
        tdp: d.tdp || 1,
        productId: d.productId || products[0]?.id || '',
        truckType: d.truck30Count > 0 ? '30P' : '60P',
        quantity: d.quantityRequested || 0,
        priority: idx + 1,
      }));
    
    if (existingRows.length > 0) {
      return existingRows;
    } else {
      return [{
        id: `new-${Date.now()}-${Math.random()}`,
        regionId: regions[0]?.id || '',
        sourceId: '',
        destinationId: '',
        tdp: 1,
        productId: products[0]?.id || '',
        truckType: '30P',
        quantity: 0,
        priority: 1,
      }];
    }
  });
  
  const [lastRound, setLastRound] = useState(currentRound);
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Re-initialize only when round changes
  useEffect(() => {
    if (currentRound !== lastRound) {
      const existingRows = decisions
        .filter((d: any) => d.teamId === teamId && d.round === currentRound)
        .sort((a: any, b: any) => (a.priority || 0) - (b.priority || 0))
        .map((d: any, idx: number) => ({
          id: d.id || `existing-${idx}`,
          regionId: d.regionId || '',
          sourceId: d.fromLocationId || '',
          destinationId: d.toLocationId || '',
          tdp: d.tdp || 1,
          productId: d.productId || products[0]?.id || '',
          truckType: d.truck30Count > 0 ? '30P' : '60P',
          quantity: d.quantityRequested || 0,
          priority: idx + 1,
        }));
      
      if (existingRows.length > 0) {
        setRows(existingRows);
      } else {
        setRows([{
          id: `new-${Date.now()}-${Math.random()}`,
          regionId: regions[0]?.id || '',
          sourceId: '',
          destinationId: '',
          tdp: 1,
          productId: products[0]?.id || '',
          truckType: '30P',
          quantity: 0,
          priority: 1,
        }]);
      }
      setLastRound(currentRound);
    }
  }, [currentRound, teamId]); // Only reinitialize on round change

  const addRow = () => {
    setRows([...rows, {
      id: `new-${Date.now()}-${Math.random()}`,
      regionId: regions[0]?.id || '',
      sourceId: '',
      destinationId: '',
      tdp: 1,
      productId: products[0]?.id || '',
      truckType: '30P',
      quantity: 0,
      priority: rows.length + 1,
    }]);
  };

  const updateRow = (index: number, field: string, value: any) => {
    const newRows = [...rows];
    let processedValue = value;
    
    // Validate numeric fields
    if (field === 'quantity') {
      const formattedValue = formatNumberInput(value.toString(), false);
      const validation = ValidationRules.validateQuantity(formattedValue);
      if (!validation.valid) {
        return; // Don't update if validation fails
      }
      processedValue = parseInt(formattedValue);
    } else if (field === 'tdp') {
      const validation = ValidationRules.validateTDP(value);
      if (!validation.valid) {
        return; // Don't update if validation fails
      }
      processedValue = parseInt(value);
    }
    
    newRows[index] = { ...newRows[index], [field]: processedValue };
    
    // Reset dependent fields when parent changes
    if (field === 'regionId') {
      newRows[index].sourceId = '';
      newRows[index].destinationId = '';
      newRows[index].productId = products[0]?.id || '';
    } else if (field === 'sourceId') {
      newRows[index].destinationId = '';
      // Reset product if the new source doesn't support the currently selected product
      const availableProducts = getProductOptions(value);
      if (!availableProducts.find((p: any) => p.id === newRows[index].productId)) {
        newRows[index].productId = availableProducts[0]?.id || '';
      }
    }
    
    setRows(newRows);
    // Remove auto-save - user will explicitly save with button
  };

  const saveRow = (row: any) => {
    if (!row.sourceId || !row.destinationId || !row.productId) return;
    
    const source = locations.find((l: any) => l.id === row.sourceId);
    const destination = locations.find((l: any) => l.id === row.destinationId);
    
    const truck30Count = row.truckType === '30P' ? 1 : 0;
    const truck60Count = row.truckType === '60P' ? 1 : 0;
    
    const saveData = {
      teamId,
      gameId,
      round: currentRound,
      priority: row.priority,
      tdp: parseInt(row.tdp),
      fromLocation: source?.name,
      toLocation: destination?.name,
      fromLocationId: row.sourceId,
      toLocationId: row.destinationId,
      productId: row.productId,
      quantityRequested: parseInt(row.quantity) || 0,
      truck30Count,
      truck60Count,
      regionId: row.regionId,
    };
    
    onSave(saveData);
  };

  const removeRow = async (index: number) => {
    const row = rows[index];
    
    // If the row has a database ID, delete it from the backend
    if (row.id && !row.id.toString().startsWith('existing-') && !row.id.toString().startsWith('new-')) {
      try {
        await apiRequest(`/api/distribution/${row.id}`, 'DELETE');
        // Invalidate the query to refresh the data
        queryClient.invalidateQueries({ queryKey: ['/api/teams', teamId, 'distribution'] });
      } catch (error: any) {
        const isVersionConflict = error.message?.includes("Version conflict");
        if (isVersionConflict) {
          queryClient.invalidateQueries({ queryKey: ["/api/games", gameId, "distribution"] });
          if (myTeam?.id) {
            queryClient.invalidateQueries({ queryKey: ["/api/teams", myTeam.id] });
          }
          toast({
            title: "Changes detected",
            description: "Another team member just saved changes. Your view has been refreshed.",
            variant: "default",
          });
        } else {
          toast({
            title: "Error deleting distribution",
            description: error.message || "Failed to delete distribution decision",
            variant: "destructive",
          });
        }
        return; // Don't remove from UI if backend deletion failed
      }
    }
    
    const newRows = rows.filter((_: any, i: number) => i !== index);
    // Update priorities
    const updatedRows = newRows.map((row: any, idx: number) => ({
      ...row,
      priority: idx + 1
    }));
    setRows(updatedRows);
  };

  const handleDragEnd = (event: any) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = rows.findIndex((r: any) => r.id === active.id);
    const newIndex = rows.findIndex((r: any) => r.id === over.id);

    const reordered = arrayMove(rows, oldIndex, newIndex).map((row: any, index: number) => ({
      ...row,
      priority: index + 1,
    }));

    setRows(reordered);
    // Remove auto-save after reordering - user will save with button
  };

  const getSourceOptions = (regionId: string) => {
    return locations.filter((l: any) => 
      l.regionId === regionId && (l.type === 'factory' || l.type === 'hub')
    );
  };

  const getDestinationOptions = (sourceId: string) => {
    if (!sourceId) return [];
    
    const connectedRoutes = routes.filter((r: any) => r.fromLocationId === sourceId);
    const destinationIds = connectedRoutes.map((r: any) => r.toLocationId);
    
    return locations.filter((l: any) => 
      destinationIds.includes(l.id) && (l.type === 'hub' || l.type === 'depot')
    );
  };

  const getProductOptions = (sourceId: string) => {
    if (!sourceId) return products;
    
    const sourceLocation = locations.find((l: any) => l.id === sourceId);
    
    // If source is a factory, only show products that can be produced there
    if (sourceLocation?.type === 'factory') {
      const factoryLines = productionLines.filter((pl: any) => pl.factoryId === sourceId);
      const availableProductIds = new Set<string>();
      
      factoryLines.forEach((line: any) => {
        if (line.productIds && Array.isArray(line.productIds)) {
          line.productIds.forEach((id: string) => availableProductIds.add(id));
        }
      });
      
      return products.filter((p: any) => availableProductIds.has(p.id));
    }
    
    // For hubs and depots, all products are available
    return products;
  };

  return (
    <div className="space-y-4">
      <div className="border rounded-lg overflow-x-auto">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext items={rows.map((r: any) => r.id)} strategy={verticalListSortingStrategy}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-20">Priority</TableHead>
                  <TableHead className="w-36">Region</TableHead>
                  <TableHead className="w-40">Source</TableHead>
                  <TableHead className="w-40">Destination</TableHead>
                  <TableHead className="w-28">TDP</TableHead>
                  <TableHead className="w-40">Product</TableHead>
                  <TableHead className="w-32">Type of Truck</TableHead>
                  <TableHead className="w-28">Quantity</TableHead>
                  <TableHead className="w-32">Last Modified By</TableHead>
                  <TableHead className="w-28 text-center">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row: any, index: number) => (
                  <SortableDistributionRow
                    key={row.id}
                    id={row.id}
                    row={row}
                    index={index}
                    isSubmitted={isSubmitted}
                    updateRow={updateRow}
                    saveRow={saveRow}
                    removeRow={removeRow}
                    regions={regions}
                    getSourceOptions={getSourceOptions}
                    getDestinationOptions={getDestinationOptions}
                    getProductOptions={getProductOptions}
                  />
                ))}
              </TableBody>
            </Table>
          </SortableContext>
        </DndContext>
      </div>
      
      {!isSubmitted && (
        <Button 
          variant="outline" 
          onClick={addRow}
          data-testid="button-add-distribution-row"
        >
          + Add Row
        </Button>
      )}
    </div>
  );
}

function SortableDistributionRow({ id, row, index, isSubmitted, updateRow, saveRow, removeRow, regions, getSourceOptions, getDestinationOptions, getProductOptions }: any) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id, disabled: isSubmitted });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <TableRow 
      ref={setNodeRef} 
      style={style}
      data-testid={`row-distribution-${index}`}
      className={isDragging ? 'bg-muted' : ''}
    >
      <TableCell className="p-1">
        <div className="flex items-center gap-2">
          <button
            {...attributes}
            {...listeners}
            className="cursor-grab active:cursor-grabbing p-1 hover-elevate rounded"
            disabled={isSubmitted}
            data-testid={`drag-handle-${index}`}
          >
            <GripVertical className="h-4 w-4 text-muted-foreground" />
          </button>
          <span className="text-sm font-medium">{row.priority}</span>
        </div>
      </TableCell>
      <TableCell className="p-1">
        <Select
          value={row.regionId}
          onValueChange={(val) => updateRow(index, 'regionId', val)}
          disabled={isSubmitted}
        >
          <SelectTrigger className="h-8" data-testid={`select-region-${index}`}>
            <SelectValue placeholder="Select region" />
          </SelectTrigger>
          <SelectContent>
            {regions.map((r: any) => (
              <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </TableCell>
      <TableCell className="p-1">
        <Select
          value={row.sourceId}
          onValueChange={(val) => updateRow(index, 'sourceId', val)}
          disabled={isSubmitted || !row.regionId}
        >
          <SelectTrigger className="h-8" data-testid={`select-source-${index}`}>
            <SelectValue placeholder="Select source" />
          </SelectTrigger>
          <SelectContent>
            {getSourceOptions(row.regionId).map((l: any) => (
              <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </TableCell>
      <TableCell className="p-1">
        <Select
          value={row.destinationId}
          onValueChange={(val) => updateRow(index, 'destinationId', val)}
          disabled={isSubmitted || !row.sourceId}
        >
          <SelectTrigger className="h-8" data-testid={`select-destination-${index}`}>
            <SelectValue placeholder="Select destination" />
          </SelectTrigger>
          <SelectContent>
            {getDestinationOptions(row.sourceId).map((l: any) => (
              <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </TableCell>
      <TableCell className="p-1">
        <Select
          value={row.tdp?.toString()}
          onValueChange={(val) => updateRow(index, 'tdp', val)}
          disabled={isSubmitted}
        >
          <SelectTrigger className="h-8" data-testid={`select-tdp-${index}`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="1">TDP1</SelectItem>
            <SelectItem value="2">TDP2</SelectItem>
            <SelectItem value="3">TDP3</SelectItem>
          </SelectContent>
        </Select>
      </TableCell>
      <TableCell className="p-1">
        <Select
          value={row.productId}
          onValueChange={(val) => updateRow(index, 'productId', val)}
          disabled={isSubmitted || !row.sourceId}
        >
          <SelectTrigger className="h-8" data-testid={`select-product-${index}`}>
            <SelectValue placeholder="Select product" />
          </SelectTrigger>
          <SelectContent>
            {getProductOptions(row.sourceId).map((p: any) => (
              <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </TableCell>
      <TableCell className="p-1">
        <Select
          value={row.truckType}
          onValueChange={(val) => updateRow(index, 'truckType', val)}
          disabled={isSubmitted}
        >
          <SelectTrigger className="h-8" data-testid={`select-truck-${index}`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="30P">30P</SelectItem>
            <SelectItem value="60P">60P</SelectItem>
          </SelectContent>
        </Select>
      </TableCell>
      <TableCell className="p-1">
        <Input
          type="number"
          min="0"
          className="h-8 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
          value={row.quantity}
          onChange={(e) => updateRow(index, 'quantity', e.target.value)}
          disabled={isSubmitted}
          data-testid={`input-quantity-${index}`}
        />
      </TableCell>
      <TableCell className="text-sm text-muted-foreground" data-testid={`text-distribution-modified-${index}`}>
        {row.id && !row.id.startsWith('new-') ? getDistributionModifiedBy(row.id) : '-'}
      </TableCell>
      <TableCell className="p-1">
        <div className="flex items-center gap-1">
          <Button
            size="icon"
            variant="default"
            onClick={() => saveRow(row)}
            disabled={isSubmitted || !row.sourceId || !row.destinationId || !row.productId}
            data-testid={`button-save-distribution-${index}`}
            className="h-8 w-8"
          >
            <Save className="h-4 w-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => removeRow(index)}
            disabled={isSubmitted}
            data-testid={`button-delete-distribution-${index}`}
            className="h-8 w-8"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );
}

// Trucking Table Component
function TruckingTable({ routes, bookings, teamId, gameId, currentRound, isSubmitted, onSave, locations, regions }: any) {
  const [rows, setRows] = useState<any[]>(() => {
    // Initialize from existing bookings on component mount
    const existingRows = bookings
      .filter((b: any) => b.teamId === teamId && b.round === currentRound)
      .map((b: any) => ({
        id: `${b.fromLocationId}-${b.toLocationId}-${b.tdp}`,
        savedTruckId: b.id, // Store database ID for "Last Modified By"
        regionId: locations.find((l: any) => l.id === b.fromLocationId)?.regionId || '',
        sourceId: b.fromLocationId || '',
        destinationId: b.toLocationId || '',
        tdp: b.tdp || 1,
        trucks30P: b.truckType === '30' ? b.numberOfTrucks : 0,
        trucks60P: b.truckType === '60' ? b.numberOfTrucks : 0,
      }));
    
    if (existingRows.length > 0) {
      return existingRows;
    } else {
      return [{
        id: `new-${Date.now()}-${Math.random()}`,
        regionId: regions[0]?.id || '',
        sourceId: '',
        destinationId: '',
        tdp: 1,
        trucks30P: 0,
        trucks60P: 0,
      }];
    }
  });
  
  const [lastRound, setLastRound] = useState(currentRound);

  // Re-initialize only when round changes
  useEffect(() => {
    if (currentRound !== lastRound) {
      const existingRows = bookings
        .filter((b: any) => b.teamId === teamId && b.round === currentRound)
        .map((b: any) => ({
          id: `${b.fromLocationId}-${b.toLocationId}-${b.tdp}`,
          savedTruckId: b.id, // Store database ID for "Last Modified By"
          regionId: locations.find((l: any) => l.id === b.fromLocationId)?.regionId || '',
          sourceId: b.fromLocationId || '',
          destinationId: b.toLocationId || '',
          tdp: b.tdp || 1,
          trucks30P: b.truckType === '30' ? b.numberOfTrucks : 0,
          trucks60P: b.truckType === '60' ? b.numberOfTrucks : 0,
        }));
      
      if (existingRows.length > 0) {
        setRows(existingRows);
      } else {
        setRows([{
          id: `new-${Date.now()}-${Math.random()}`,
          regionId: regions[0]?.id || '',
          sourceId: '',
          destinationId: '',
          tdp: 1,
          trucks30P: 0,
          trucks60P: 0,
        }]);
      }
      setLastRound(currentRound);
    }
  }, [currentRound, teamId, bookings]); // Include bookings to load initial data

  const addRow = () => {
    setRows([...rows, {
      id: `new-${Date.now()}-${Math.random()}`,
      regionId: regions[0]?.id || '',
      sourceId: '',
      destinationId: '',
      tdp: 1,
      trucks30P: 0,
      trucks60P: 0,
    }]);
  };

  const updateRow = (index: number, field: string, value: any) => {
    const newRows = [...rows];
    let processedValue = value;
    
    // Validate numeric fields
    if (field === 'trucks30P' || field === 'trucks60P') {
      const formattedValue = formatNumberInput(value.toString(), false);
      const validation = ValidationRules.validateTruckCount(formattedValue);
      if (!validation.valid) {
        return; // Don't update if validation fails
      }
      processedValue = parseInt(formattedValue);
    } else if (field === 'tdp') {
      const validation = ValidationRules.validateTDP(value);
      if (!validation.valid) {
        return; // Don't update if validation fails
      }
      processedValue = parseInt(value);
    }
    
    newRows[index] = { ...newRows[index], [field]: processedValue };
    
    // Reset dependent fields when parent changes
    if (field === 'regionId') {
      newRows[index].sourceId = '';
      newRows[index].destinationId = '';
    } else if (field === 'sourceId') {
      newRows[index].destinationId = '';
    }
    
    setRows(newRows);
    // Remove auto-save - user will explicitly save with button
  };

  const removeRow = async (index: number) => {
    const row = rows[index];
    
    // If the row has a database ID (from bookings), delete from backend
    const bookingId = bookings.find((b: any) => 
      b.fromLocationId === row.sourceId && 
      b.toLocationId === row.destinationId && 
      b.tdp === row.tdp && 
      b.teamId === teamId && 
      b.round === currentRound
    )?.id;
    
    if (bookingId) {
      try {
        await apiRequest(`/api/truck-bookings/${bookingId}`, 'DELETE');
        // Invalidate the query to refresh the data
        queryClient.invalidateQueries({ queryKey: ['/api/teams', teamId, 'truck-bookings'] });
      } catch (error: any) {
        const isVersionConflict = error.message?.includes("Version conflict");
        if (isVersionConflict) {
          queryClient.invalidateQueries({ queryKey: ["/api/games", gameId, "trucks"] });
          if (myTeam?.id) {
            queryClient.invalidateQueries({ queryKey: ["/api/teams", myTeam.id] });
          }
          toast({
            title: "Changes detected",
            description: "Another team member just saved changes. Your view has been refreshed.",
            variant: "default",
          });
        } else {
          toast({
            title: "Error deleting truck booking",
            description: error.message || "Failed to delete truck booking",
            variant: "destructive",
          });
        }
        return; // Don't remove from UI if backend deletion failed
      }
    }
    
    const newRows = rows.filter((_: any, i: number) => i !== index);
    setRows(newRows);
  };

  const saveRow = (row: any) => {
    if (!row.sourceId || !row.destinationId) return;
    
    // Save 30P truck booking if quantity > 0
    if (row.trucks30P > 0) {
      onSave({
        teamId,
        gameId,
        round: currentRound,
        tdp: parseInt(row.tdp),
        fromLocationId: row.sourceId,
        toLocationId: row.destinationId,
        truckType: '30',
        numberOfTrucks: parseInt(row.trucks30P) || 0,
      });
    }
    
    // Save 60P truck booking if quantity > 0
    if (row.trucks60P > 0) {
      onSave({
        teamId,
        gameId,
        round: currentRound,
        tdp: parseInt(row.tdp),
        fromLocationId: row.sourceId,
        toLocationId: row.destinationId,
        truckType: '60',
        numberOfTrucks: parseInt(row.trucks60P) || 0,
      });
    }
  };

  const getSourceOptions = (regionId: string) => {
    return locations.filter((l: any) => 
      l.regionId === regionId && (l.type === 'factory' || l.type === 'hub')
    );
  };

  const getDestinationOptions = (sourceId: string) => {
    if (!sourceId) return [];
    
    const connectedRoutes = routes.filter((r: any) => r.fromLocationId === sourceId);
    const destinationIds = connectedRoutes.map((r: any) => r.toLocationId);
    
    return locations.filter((l: any) => 
      destinationIds.includes(l.id) && (l.type === 'hub' || l.type === 'depot')
    );
  };

  return (
    <div className="space-y-4">
      <div className="border rounded-lg overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-16 text-center">#</TableHead>
              <TableHead className="w-36">Region</TableHead>
              <TableHead className="w-40">Source</TableHead>
              <TableHead className="w-40">Destination</TableHead>
              <TableHead className="w-28">TDP</TableHead>
              <TableHead className="w-32">30P Trucks</TableHead>
              <TableHead className="w-32">60P Trucks</TableHead>
              <TableHead className="w-32">Last Modified By</TableHead>
              <TableHead className="w-28 text-center">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row: any, index: number) => (
              <TableRow key={row.id} data-testid={`row-trucking-${index}`}>
                <TableCell className="text-center text-sm text-muted-foreground">{index + 1}</TableCell>
                <TableCell className="p-1">
                  <Select
                    value={row.regionId}
                    onValueChange={(val) => updateRow(index, 'regionId', val)}
                    disabled={isSubmitted}
                  >
                    <SelectTrigger className="h-8" data-testid={`select-region-${index}`}>
                      <SelectValue placeholder="Select region" />
                    </SelectTrigger>
                    <SelectContent>
                      {regions.map((r: any) => (
                        <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell className="p-1">
                  <Select
                    value={row.sourceId}
                    onValueChange={(val) => updateRow(index, 'sourceId', val)}
                    disabled={isSubmitted || !row.regionId}
                  >
                    <SelectTrigger className="h-8" data-testid={`select-source-${index}`}>
                      <SelectValue placeholder="Select source" />
                    </SelectTrigger>
                    <SelectContent>
                      {getSourceOptions(row.regionId).map((l: any) => (
                        <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell className="p-1">
                  <Select
                    value={row.destinationId}
                    onValueChange={(val) => updateRow(index, 'destinationId', val)}
                    disabled={isSubmitted || !row.sourceId}
                  >
                    <SelectTrigger className="h-8" data-testid={`select-destination-${index}`}>
                      <SelectValue placeholder="Select destination" />
                    </SelectTrigger>
                    <SelectContent>
                      {getDestinationOptions(row.sourceId).map((l: any) => (
                        <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell className="p-1">
                  <Select
                    value={row.tdp?.toString()}
                    onValueChange={(val) => updateRow(index, 'tdp', val)}
                    disabled={isSubmitted}
                  >
                    <SelectTrigger className="h-8" data-testid={`select-tdp-${index}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">TDP1</SelectItem>
                      <SelectItem value="2">TDP2</SelectItem>
                      <SelectItem value="3">TDP3</SelectItem>
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell className="p-1">
                  <Input
                    type="number"
                    min="0"
                    className="h-8 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    value={row.trucks30P}
                    onChange={(e) => updateRow(index, 'trucks30P', e.target.value)}
                    disabled={isSubmitted}
                    data-testid={`input-30p-${index}`}
                  />
                </TableCell>
                <TableCell className="p-1">
                  <Input
                    type="number"
                    min="0"
                    className="h-8 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    value={row.trucks60P}
                    onChange={(e) => updateRow(index, 'trucks60P', e.target.value)}
                    disabled={isSubmitted}
                    data-testid={`input-60p-${index}`}
                  />
                </TableCell>
                <TableCell className="text-sm text-muted-foreground" data-testid={`text-trucking-modified-${index}`}>
                  {row.savedTruckId ? getTruckModifiedBy(row.savedTruckId) : '-'}
                </TableCell>
                <TableCell className="p-1">
                  <div className="flex items-center gap-1">
                    <Button
                      size="icon"
                      variant="default"
                      onClick={() => saveRow(row)}
                      disabled={isSubmitted || !row.sourceId || !row.destinationId || (row.trucks30P === 0 && row.trucks60P === 0)}
                      data-testid={`button-save-trucking-${index}`}
                      className="h-8 w-8"
                    >
                      <Save className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => removeRow(index)}
                      disabled={isSubmitted}
                      data-testid={`button-delete-trucking-${index}`}
                      className="h-8 w-8"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      
      {!isSubmitted && (
        <Button 
          variant="outline" 
          onClick={addRow}
          data-testid="button-add-trucking-row"
        >
          + Add Row
        </Button>
      )}
    </div>
  );
}

// Production Table Component
function ProductionTable({ 
  productionLines, 
  products, 
  decisions, 
  teamId, 
  gameId, 
  currentRound, 
  isSubmitted, 
  onSave,
  locations,
  regions,
  categories
}: any) {
  const [rows, setRows] = useState<any[]>(() => {
    // Initialize from existing decisions on component mount
    const existingRows = decisions
      .filter((d: any) => d.teamId === teamId && d.round === currentRound)
      .sort((a: any, b: any) => (a.priority || 0) - (b.priority || 0))
      .map((d: any, index: number) => {
        const line = productionLines.find((l: any) => l.id === d.productionLineId);
        const factory = locations.find((loc: any) => loc.id === line?.factoryId);
        const product = products.find((p: any) => p.id === d.productId);
        
        return {
          id: d.id || `existing-${index}`,
          priority: index + 1,
          regionId: factory?.regionId || '',
          factoryId: line?.factoryId || '',
          tdp: d.tdp || 1,
          categoryId: product?.categoryId || '',
          productId: d.productId || '',
          productionLineId: d.productionLineId || '',
          quantity: d.quantity || 0,
        };
      });
    
    if (existingRows.length > 0) {
      return existingRows;
    } else {
      return [{
        id: `new-${Date.now()}-${Math.random()}`,
        priority: 1,
        regionId: regions[0]?.id || '',
        factoryId: '',
        tdp: 1,
        categoryId: categories[0]?.id || '',
        productId: '',
        productionLineId: '',
        quantity: 0,
      }];
    }
  });
  
  const [lastRound, setLastRound] = useState(currentRound);
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Re-initialize only when round changes
  useEffect(() => {
    if (currentRound !== lastRound) {
      const existingRows = decisions
        .filter((d: any) => d.teamId === teamId && d.round === currentRound)
        .sort((a: any, b: any) => (a.priority || 0) - (b.priority || 0))
        .map((d: any, index: number) => {
          const line = productionLines.find((l: any) => l.id === d.productionLineId);
          const factory = locations.find((loc: any) => loc.id === line?.factoryId);
          const product = products.find((p: any) => p.id === d.productId);
          
          return {
            id: d.id || `existing-${index}`,
            priority: index + 1,
            regionId: factory?.regionId || '',
            factoryId: line?.factoryId || '',
            tdp: d.tdp || 1,
            categoryId: product?.categoryId || '',
            productId: d.productId || '',
            productionLineId: d.productionLineId || '',
            quantity: d.quantity || 0,
          };
        });
      
      if (existingRows.length > 0) {
        setRows(existingRows);
      } else {
        setRows([{
          id: `new-${Date.now()}-${Math.random()}`,
          priority: 1,
          regionId: regions[0]?.id || '',
          factoryId: '',
          tdp: 1,
          categoryId: categories[0]?.id || '',
          productId: '',
          productionLineId: '',
          quantity: 0,
        }]);
      }
      setLastRound(currentRound);
    }
  }, [currentRound, teamId]); // Only reinitialize on round change

  const addRow = () => {
    setRows([...rows, {
      id: `new-${Date.now()}-${Math.random()}`,
      priority: rows.length + 1,
      regionId: regions[0]?.id || '',
      factoryId: '',
      tdp: 1,
      categoryId: categories[0]?.id || '',
      productId: '',
      productionLineId: '',
      quantity: 0,
    }]);
  };

  const updateRow = (index: number, field: string, value: any) => {
    const newRows = [...rows];
    let processedValue = value;
    
    // Validate numeric fields
    if (field === 'quantity') {
      const formattedValue = formatNumberInput(value.toString(), false);
      const validation = ValidationRules.validateQuantity(formattedValue);
      if (!validation.valid) {
        return; // Don't update if validation fails
      }
      processedValue = parseInt(formattedValue);
    } else if (field === 'tdp') {
      const validation = ValidationRules.validateTDP(value);
      if (!validation.valid) {
        return; // Don't update if validation fails
      }
      processedValue = parseInt(value);
    }
    
    newRows[index] = { ...newRows[index], [field]: processedValue };
    
    if (field === 'regionId') {
      newRows[index].factoryId = '';
      newRows[index].categoryId = '';
      newRows[index].productionLineId = '';
      newRows[index].productId = '';
    } else if (field === 'factoryId') {
      newRows[index].categoryId = '';
      newRows[index].productionLineId = '';
      newRows[index].productId = '';
    } else if (field === 'categoryId') {
      newRows[index].productId = '';
      newRows[index].productionLineId = '';
    } else if (field === 'productId') {
      newRows[index].productionLineId = '';
    }
    
    setRows(newRows);
    // Remove auto-save - user will explicitly save with button
  };

  const removeRow = async (index: number) => {
    const row = rows[index];
    
    // If the row has a database ID, delete from backend
    const productionId = decisions.find((d: any) => 
      d.productionLineId === row.productionLineId && 
      d.productId === row.productId && 
      d.tdp === row.tdp && 
      d.teamId === teamId && 
      d.round === currentRound
    )?.id;
    
    if (productionId) {
      try {
        await apiRequest(`/api/production/${productionId}`, 'DELETE');
        // Invalidate the query to refresh the data
        queryClient.invalidateQueries({ queryKey: ['/api/teams', teamId, 'production'] });
      } catch (error: any) {
        const isVersionConflict = error.message?.includes("Version conflict");
        if (isVersionConflict) {
          queryClient.invalidateQueries({ queryKey: ["/api/games", gameId, "production"] });
          if (myTeam?.id) {
            queryClient.invalidateQueries({ queryKey: ["/api/teams", myTeam.id] });
          }
          toast({
            title: "Changes detected",
            description: "Another team member just saved changes. Your view has been refreshed.",
            variant: "default",
          });
        } else {
          toast({
            title: "Error deleting production",
            description: error.message || "Failed to delete production decision",
            variant: "destructive",
          });
        }
        return; // Don't remove from UI if backend deletion failed
      }
    }
    
    const newRows = rows.filter((_: any, i: number) => i !== index);
    // Update priorities
    const updatedRows = newRows.map((row: any, idx: number) => ({
      ...row,
      priority: idx + 1
    }));
    setRows(updatedRows);
  };

  const saveRow = (row: any) => {
    if (!row.factoryId || !row.productId || !row.productionLineId) return;
    
    onSave({
      teamId,
      gameId,
      round: currentRound,
      productionLineId: row.productionLineId,
      productId: row.productId,
      tdp: parseInt(row.tdp),
      quantity: parseInt(row.quantity) || 0,
      priority: row.priority,
    });
  };

  const handleDragEnd = (event: any) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = rows.findIndex((r: any) => r.id === active.id);
    const newIndex = rows.findIndex((r: any) => r.id === over.id);

    const reordered = arrayMove(rows, oldIndex, newIndex).map((row: any, index: number) => ({
      ...row,
      priority: index + 1,
    }));

    setRows(reordered);
    // Remove auto-save after reordering - user will save with button
  };

  const getFactoryOptions = (regionId: string) => {
    return locations.filter((l: any) => 
      l.regionId === regionId && l.type === 'factory'
    );
  };

  const getCategoryOptions = (factoryId: string) => {
    if (!factoryId) return categories;
    
    // Get all production lines for this factory
    const factoryLines = productionLines.filter((pl: any) => pl.factoryId === factoryId);
    
    // Get all product IDs that this factory can produce
    const factoryProductIds = new Set(factoryLines.flatMap((pl: any) => pl.productIds));
    
    // Get all products that this factory can produce
    const factoryProducts = products.filter((p: any) => factoryProductIds.has(p.id));
    
    // Get unique category IDs from those products
    const factoryCategoryIds = new Set(factoryProducts.map((p: any) => p.categoryId));
    
    // Return only categories that this factory can produce
    return categories.filter((c: any) => factoryCategoryIds.has(c.id));
  };

  const getProductOptions = (categoryId: string, factoryId: string) => {
    if (!categoryId || !factoryId) return [];
    
    const factoryLines = productionLines.filter((pl: any) => pl.factoryId === factoryId);
    const factoryProductIds = new Set(factoryLines.flatMap((pl: any) => pl.productIds));
    
    return products.filter((p: any) => 
      p.categoryId === categoryId && factoryProductIds.has(p.id)
    );
  };

  const getProductionLineOptions = (factoryId: string, productId: string) => {
    if (!factoryId || !productId) return [];
    
    return productionLines.filter((pl: any) => 
      pl.factoryId === factoryId && pl.productIds.includes(productId)
    );
  };

  return (
    <div className="space-y-4">
      <div className="border rounded-lg overflow-x-auto">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext items={rows.map((r: any) => r.id)} strategy={verticalListSortingStrategy}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-20">Priority</TableHead>
                  <TableHead className="w-36">Region</TableHead>
                  <TableHead className="w-40">Factory</TableHead>
                  <TableHead className="w-28">TDP</TableHead>
                  <TableHead className="w-36">Category</TableHead>
                  <TableHead className="w-40">Product</TableHead>
                  <TableHead className="w-40">Production Line</TableHead>
                  <TableHead className="w-32">Quantity</TableHead>
                  <TableHead className="w-32">Last Modified By</TableHead>
                  <TableHead className="w-28 text-center">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row: any, index: number) => (
                  <SortableRow
                    key={row.id}
                    id={row.id}
                    row={row}
                    index={index}
                    isSubmitted={isSubmitted}
                    updateRow={updateRow}
                    removeRow={removeRow}
                    saveRow={saveRow}
                    regions={regions}
                    getFactoryOptions={getFactoryOptions}
                    getCategoryOptions={getCategoryOptions}
                    getProductOptions={getProductOptions}
                    getProductionLineOptions={getProductionLineOptions}
                  />
                ))}
              </TableBody>
            </Table>
          </SortableContext>
        </DndContext>
      </div>
      
      {!isSubmitted && (
        <Button 
          variant="outline" 
          onClick={addRow}
          data-testid="button-add-production-row"
        >
          + Add Row
        </Button>
      )}
    </div>
  );
}

function SortableRow({ id, row, index, isSubmitted, updateRow, removeRow, saveRow, regions, getFactoryOptions, getCategoryOptions, getProductOptions, getProductionLineOptions }: any) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id, disabled: isSubmitted });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <TableRow 
      ref={setNodeRef} 
      style={style}
      data-testid={`row-production-${index}`}
      className={isDragging ? 'bg-muted' : ''}
    >
      <TableCell className="p-1">
        <div className="flex items-center gap-2">
          <button
            {...attributes}
            {...listeners}
            className="cursor-grab active:cursor-grabbing p-1 hover-elevate rounded"
            disabled={isSubmitted}
            data-testid={`drag-handle-${index}`}
          >
            <GripVertical className="h-4 w-4 text-muted-foreground" />
          </button>
          <span className="text-sm font-medium">{row.priority}</span>
        </div>
      </TableCell>
      <TableCell className="p-1">
        <Select
          value={row.regionId}
          onValueChange={(val) => updateRow(index, 'regionId', val)}
          disabled={isSubmitted}
        >
          <SelectTrigger className="h-8" data-testid={`select-region-${index}`}>
            <SelectValue placeholder="Select region" />
          </SelectTrigger>
          <SelectContent>
            {regions.map((r: any) => (
              <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </TableCell>
      <TableCell className="p-1">
        <Select
          value={row.factoryId}
          onValueChange={(val) => updateRow(index, 'factoryId', val)}
          disabled={isSubmitted || !row.regionId}
        >
          <SelectTrigger className="h-8" data-testid={`select-factory-${index}`}>
            <SelectValue placeholder="Select factory" />
          </SelectTrigger>
          <SelectContent>
            {getFactoryOptions(row.regionId).map((l: any) => (
              <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </TableCell>
      <TableCell className="p-1">
        <Select
          value={row.tdp?.toString()}
          onValueChange={(val) => updateRow(index, 'tdp', val)}
          disabled={isSubmitted}
        >
          <SelectTrigger className="h-8" data-testid={`select-tdp-${index}`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="1">TDP1</SelectItem>
            <SelectItem value="2">TDP2</SelectItem>
            <SelectItem value="3">TDP3</SelectItem>
          </SelectContent>
        </Select>
      </TableCell>
      <TableCell className="p-1">
        <Select
          value={row.categoryId}
          onValueChange={(val) => updateRow(index, 'categoryId', val)}
          disabled={isSubmitted || !row.factoryId}
        >
          <SelectTrigger className="h-8" data-testid={`select-category-${index}`}>
            <SelectValue placeholder="Select category" />
          </SelectTrigger>
          <SelectContent>
            {getCategoryOptions(row.factoryId).map((c: any) => (
              <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </TableCell>
      <TableCell className="p-1">
        <Select
          value={row.productId}
          onValueChange={(val) => updateRow(index, 'productId', val)}
          disabled={isSubmitted || !row.categoryId || !row.factoryId}
        >
          <SelectTrigger className="h-8" data-testid={`select-product-${index}`}>
            <SelectValue placeholder="Select product" />
          </SelectTrigger>
          <SelectContent>
            {getProductOptions(row.categoryId, row.factoryId).map((p: any) => (
              <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </TableCell>
      <TableCell className="p-1">
        <Select
          value={row.productionLineId}
          onValueChange={(val) => updateRow(index, 'productionLineId', val)}
          disabled={isSubmitted || !row.factoryId || !row.productId}
        >
          <SelectTrigger className="h-8" data-testid={`select-line-${index}`}>
            <SelectValue placeholder="Select line" />
          </SelectTrigger>
          <SelectContent>
            {getProductionLineOptions(row.factoryId, row.productId).map((pl: any) => (
              <SelectItem key={pl.id} value={pl.id}>{pl.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </TableCell>
      <TableCell className="p-1">
        <Input
          type="number"
          min="0"
          className="h-8 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
          value={row.quantity}
          onChange={(e) => updateRow(index, 'quantity', e.target.value)}
          disabled={isSubmitted}
          data-testid={`input-quantity-${index}`}
        />
      </TableCell>
      <TableCell className="text-sm text-muted-foreground" data-testid={`text-production-modified-${index}`}>
        {row.id && !row.id.startsWith('new-') ? getProductionModifiedBy(row.id) : '-'}
      </TableCell>
      <TableCell className="p-1">
        <div className="flex items-center gap-1">
          <Button
            size="icon"
            variant="default"
            onClick={() => saveRow(row)}
            disabled={isSubmitted || !row.factoryId || !row.productId || !row.productionLineId}
            data-testid={`button-save-production-${index}`}
            className="h-8 w-8"
          >
            <Save className="h-4 w-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => removeRow(index)}
            disabled={isSubmitted}
            data-testid={`button-delete-production-${index}`}
            className="h-8 w-8"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );
}
