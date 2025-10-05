import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Save, Trash2, Truck, AlertTriangle } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";

interface DistributionFormProps {
  gameId: string;
  teamId: string;
  round: number;
}

interface DistributionPlan {
  routeId: string;
  productId: string;
  quantityRequested: string;
  truck30Count: string;
  truck60Count: string;
}

interface Route {
  id: string;
  fromLocationId: string;
  toLocationId: string;
  fromLocation: string;
  toLocation: string;
  regularCost: number;
  transitTime: number;
}

interface Product {
  id: string;
  name: string;
  unitCost: number;
  palletSize: number;
}

interface Location {
  id: string;
  name: string;
  type: string;
}

export default function DistributionForm({ gameId, teamId, round }: DistributionFormProps) {
  const [selectedTdp, setSelectedTdp] = useState<1 | 2 | 3>(1);
  const [plans, setPlans] = useState<Record<1 | 2 | 3, DistributionPlan[]>>({
    1: [],
    2: [],
    3: [],
  });
  const [isHydrated, setIsHydrated] = useState(false);
  const { toast } = useToast();

  const { data: routes = [] } = useQuery<Route[]>({
    queryKey: ['/api/games', gameId, 'routes'],
    enabled: !!gameId,
  });

  const { data: products = [] } = useQuery<Product[]>({
    queryKey: ['/api/games', gameId, 'products'],
    enabled: !!gameId,
  });

  const { data: locations = [] } = useQuery<Location[]>({
    queryKey: ['/api/games', gameId, 'locations'],
    enabled: !!gameId,
  });

  const { data: existingPlans = [] } = useQuery<any[]>({
    queryKey: ['/api/teams', teamId, 'distribution', round],
    queryFn: async () => {
      const res = await apiRequest('GET', `/api/teams/${teamId}/distribution?round=${round}`);
      return await res.json();
    },
    enabled: !!teamId && !!round,
  });

  useEffect(() => {
    setIsHydrated(false);
    setPlans({ 1: [], 2: [], 3: [] });
  }, [teamId, round, gameId]);

  useEffect(() => {
    if (existingPlans.length > 0 && routes.length > 0 && !isHydrated) {
      const hydratedPlans: Record<1 | 2 | 3, DistributionPlan[]> = { 1: [], 2: [], 3: [] };
      
      existingPlans.forEach((plan: any) => {
        if (plan.tdp >= 1 && plan.tdp <= 3) {
          const matchingRoute = routes.find(r => 
            r.fromLocationId === plan.fromLocationId && 
            r.toLocationId === plan.toLocationId
          );
          
          if (matchingRoute) {
            hydratedPlans[plan.tdp as 1 | 2 | 3].push({
              routeId: matchingRoute.id,
              productId: plan.productId,
              quantityRequested: plan.quantityRequested.toString(),
              truck30Count: plan.truck30Count.toString(),
              truck60Count: plan.truck60Count.toString(),
            });
          }
        }
      });
      
      setPlans(hydratedPlans);
      setIsHydrated(true);
    }
  }, [existingPlans, routes, isHydrated]);

  const submitDistributionMutation = useMutation({
    mutationFn: async (tdp: 1 | 2 | 3) => {
      const tdpPlans = plans[tdp];
      const promises = tdpPlans.map(plan => {
        const route = routes.find(r => r.id === plan.routeId);
        if (!route) throw new Error('Route not found');
        
        return apiRequest('POST', `/api/games/${gameId}/distribution`, {
          teamId,
          round,
          tdp,
          fromLocation: route.fromLocation,
          toLocation: route.toLocation,
          fromLocationId: route.fromLocationId,
          toLocationId: route.toLocationId,
          productId: plan.productId,
          quantityRequested: parseInt(plan.quantityRequested) || 0,
          truck30Count: parseInt(plan.truck30Count) || 0,
          truck60Count: parseInt(plan.truck60Count) || 0,
        });
      });
      await Promise.all(promises);
    },
    onSuccess: (_, tdp) => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'teams'] });
      toast({ title: `Distribution plans for TDP ${tdp} saved successfully!` });
    },
    onError: (error: Error) => {
      toast({ title: 'Failed to save distribution plans', description: error.message, variant: 'destructive' });
    },
  });

  const addPlan = () => {
    setPlans(prev => ({
      ...prev,
      [selectedTdp]: [...prev[selectedTdp], {
        routeId: '',
        productId: '',
        quantityRequested: '',
        truck30Count: '0',
        truck60Count: '0',
      }],
    }));
  };

  const removePlan = (index: number) => {
    setPlans(prev => ({
      ...prev,
      [selectedTdp]: prev[selectedTdp].filter((_, i) => i !== index),
    }));
  };

  const updatePlan = (index: number, field: keyof DistributionPlan, value: string) => {
    setPlans(prev => ({
      ...prev,
      [selectedTdp]: prev[selectedTdp].map((plan, i) => {
        if (i !== index) return plan;
        
        const updated = { ...plan, [field]: value };
        
        if (field === 'quantityRequested' && value) {
          const qty = parseInt(value) || 0;
          // Get the product to access its pallet size
          const product = products.find(p => p.id === plan.productId);
          if (product) {
            // Convert units to pallets using the product's pallet size
            const palletsNeeded = Math.ceil(qty / product.palletSize);
            // Allocate trucks based on pallets needed (prefer 30-pallet trucks for simplicity)
            updated.truck30Count = Math.ceil(palletsNeeded / 30).toString();
            updated.truck60Count = '0';
          }
        }
        
        return updated;
      }),
    }));
  };

  const copyToAllTdps = () => {
    const currentPlans = plans[selectedTdp];
    const deepClone = currentPlans.map(plan => ({ ...plan }));
    setPlans({
      1: deepClone.map(p => ({ ...p })),
      2: deepClone.map(p => ({ ...p })),
      3: deepClone.map(p => ({ ...p })),
    });
    toast({ title: 'Plans copied to all TDPs!' });
  };

  const getRoute = (id: string) => routes.find(r => r.id === id);
  const getProduct = (id: string) => products.find(p => p.id === id);

  const calculateTotalCost = (plan: DistributionPlan) => {
    const route = getRoute(plan.routeId);
    if (!route) return 0;
    
    const truck30Cost = (parseInt(plan.truck30Count) || 0) * route.regularCost;
    const truck60Cost = (parseInt(plan.truck60Count) || 0) * route.regularCost * 1.5;
    return truck30Cost + truck60Cost;
  };

  const getTotalPallets = (plan: DistributionPlan) => {
    const truck30 = parseInt(plan.truck30Count) || 0;
    const truck60 = parseInt(plan.truck60Count) || 0;
    return truck30 * 30 + truck60 * 60;
  };

  const currentPlans = plans[selectedTdp];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Truck className="h-5 w-5" />
          Distribution Planning
        </CardTitle>
        <CardDescription>
          Plan shipments across your supply chain network for each TDP
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs value={selectedTdp.toString()} onValueChange={(v) => setSelectedTdp(parseInt(v) as 1 | 2 | 3)}>
          <TabsList className="grid w-full grid-cols-3" data-testid="tabs-distribution-tdp">
            <TabsTrigger value="1" data-testid="tab-tdp-1">TDP 1</TabsTrigger>
            <TabsTrigger value="2" data-testid="tab-tdp-2">TDP 2</TabsTrigger>
            <TabsTrigger value="3" data-testid="tab-tdp-3">TDP 3</TabsTrigger>
          </TabsList>

          {[1, 2, 3].map(tdp => (
            <TabsContent key={tdp} value={tdp.toString()} className="space-y-4">
              {currentPlans.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <p>No distribution plans yet. Click "Add Shipment" to start.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {currentPlans.map((plan, index) => {
                    const route = getRoute(plan.routeId);
                    const product = getProduct(plan.productId);
                    const totalPallets = getTotalPallets(plan);
                    const requestedQty = parseInt(plan.quantityRequested) || 0;
                    const estimatedCost = calculateTotalCost(plan);

                    return (
                      <Card key={index} className="bg-muted/30">
                        <CardContent className="pt-6">
                          <div className="grid gap-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div className="space-y-2">
                                <Label htmlFor={`route-${index}`}>Route</Label>
                                <Select 
                                  value={plan.routeId} 
                                  onValueChange={(v) => updatePlan(index, 'routeId', v)}
                                >
                                  <SelectTrigger id={`route-${index}`} data-testid={`select-route-${index}`}>
                                    <SelectValue placeholder="Select route" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {routes.map(route => (
                                      <SelectItem key={route.id} value={route.id}>
                                        {route.fromLocation} → {route.toLocation} (${route.regularCost})
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>

                              <div className="space-y-2">
                                <Label htmlFor={`product-${index}`}>Product</Label>
                                <Select 
                                  value={plan.productId} 
                                  onValueChange={(v) => updatePlan(index, 'productId', v)}
                                >
                                  <SelectTrigger id={`product-${index}`} data-testid={`select-product-${index}`}>
                                    <SelectValue placeholder="Select product" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {products.map(product => (
                                      <SelectItem key={product.id} value={product.id}>
                                        {product.name}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                              <div className="space-y-2">
                                <Label htmlFor={`quantity-${index}`}>Quantity (Pallets)</Label>
                                <Input
                                  id={`quantity-${index}`}
                                  type="number"
                                  placeholder="0"
                                  value={plan.quantityRequested}
                                  onChange={(e) => updatePlan(index, 'quantityRequested', e.target.value)}
                                  data-testid={`input-quantity-${index}`}
                                />
                              </div>

                              <div className="space-y-2">
                                <Label htmlFor={`truck30-${index}`}>30-Pallet Trucks</Label>
                                <Input
                                  id={`truck30-${index}`}
                                  type="number"
                                  placeholder="0"
                                  value={plan.truck30Count}
                                  onChange={(e) => updatePlan(index, 'truck30Count', e.target.value)}
                                  data-testid={`input-truck30-${index}`}
                                />
                              </div>

                              <div className="space-y-2">
                                <Label htmlFor={`truck60-${index}`}>60-Pallet Trucks</Label>
                                <Input
                                  id={`truck60-${index}`}
                                  type="number"
                                  placeholder="0"
                                  value={plan.truck60Count}
                                  onChange={(e) => updatePlan(index, 'truck60Count', e.target.value)}
                                  data-testid={`input-truck60-${index}`}
                                />
                              </div>
                            </div>

                            {route && (
                              <div className="space-y-2">
                                <div className="flex flex-wrap items-center gap-2 text-sm">
                                  <Badge variant="outline">
                                    Capacity: {totalPallets} pallets
                                  </Badge>
                                  <Badge variant="outline">
                                    Cost: ${estimatedCost.toFixed(2)}
                                  </Badge>
                                  <Badge variant="secondary">
                                    Arrives TDP {tdp + 1}
                                  </Badge>
                                </div>
                                {requestedQty > totalPallets && (
                                  <div className="flex items-center gap-2 text-sm text-destructive">
                                    <AlertTriangle className="h-4 w-4" />
                                    <span>Insufficient truck capacity! Add more trucks or reduce quantity.</span>
                                  </div>
                                )}
                              </div>
                            )}

                            <div className="flex justify-end">
                              <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                onClick={() => removePlan(index)}
                                data-testid={`button-remove-plan-${index}`}
                              >
                                <Trash2 className="h-4 w-4 mr-1" />
                                Remove
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <Button 
                  type="button"
                  variant="outline" 
                  onClick={addPlan}
                  data-testid="button-add-shipment"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Add Shipment
                </Button>

                {selectedTdp === 1 && currentPlans.length > 0 && (
                  <Button 
                    type="button"
                    variant="secondary"
                    onClick={copyToAllTdps}
                    data-testid="button-copy-all-tdps"
                  >
                    Copy to All TDPs
                  </Button>
                )}
              </div>
            </TabsContent>
          ))}
        </Tabs>
      </CardContent>
      <CardFooter className="flex justify-between">
        <p className="text-sm text-muted-foreground">
          {plans[selectedTdp].length} shipment{plans[selectedTdp].length !== 1 ? 's' : ''} for TDP {selectedTdp}
        </p>
        <Button 
          onClick={() => submitDistributionMutation.mutate(selectedTdp)}
          disabled={submitDistributionMutation.isPending || plans[selectedTdp].length === 0}
          data-testid="button-save-distribution"
        >
          <Save className="mr-2 h-4 w-4" />
          {submitDistributionMutation.isPending ? 'Saving...' : `Save TDP ${selectedTdp}`}
        </Button>
      </CardFooter>
    </Card>
  );
}
