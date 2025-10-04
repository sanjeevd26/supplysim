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
import { Plus, Save, Trash2, Factory } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";

interface ProductionFormProps {
  gameId: string;
  teamId: string;
  round: number;
}

interface ProductionPlan {
  productionLineId: string;
  productId: string;
  quantity: string;
  priority: string;
}

interface ProductionLine {
  id: string;
  name: string;
  locationId: string;
  productIds: string[];
  capacity: number;
}

interface Product {
  id: string;
  name: string;
  unitCost: number;
}

interface Location {
  id: string;
  name: string;
  type: string;
}

export default function ProductionForm({ gameId, teamId, round }: ProductionFormProps) {
  const [selectedTdp, setSelectedTdp] = useState<1 | 2 | 3>(1);
  const [plans, setPlans] = useState<Record<1 | 2 | 3, ProductionPlan[]>>({
    1: [],
    2: [],
    3: [],
  });
  const [isHydrated, setIsHydrated] = useState(false);
  const { toast } = useToast();

  const { data: productionLines = [] } = useQuery<ProductionLine[]>({
    queryKey: ['/api/games', gameId, 'production-lines'],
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
    queryKey: ['/api/teams', teamId, 'production', round],
    queryFn: async () => {
      const res = await apiRequest('GET', `/api/teams/${teamId}/production?round=${round}`);
      return await res.json();
    },
    enabled: !!teamId && !!round,
  });

  useEffect(() => {
    setIsHydrated(false);
    setPlans({ 1: [], 2: [], 3: [] });
  }, [teamId, round, gameId]);

  useEffect(() => {
    if (existingPlans.length > 0 && !isHydrated) {
      const hydratedPlans: Record<1 | 2 | 3, ProductionPlan[]> = { 1: [], 2: [], 3: [] };
      
      existingPlans.forEach((plan: any) => {
        if (plan.tdp >= 1 && plan.tdp <= 3) {
          hydratedPlans[plan.tdp as 1 | 2 | 3].push({
            productionLineId: plan.productionLineId,
            productId: plan.productId,
            quantity: plan.quantity.toString(),
            priority: plan.priority.toString(),
          });
        }
      });
      
      setPlans(hydratedPlans);
      setIsHydrated(true);
    }
  }, [existingPlans, isHydrated]);

  const submitProductionMutation = useMutation({
    mutationFn: async (tdp: 1 | 2 | 3) => {
      const tdpPlans = plans[tdp];
      const promises = tdpPlans.map(plan => 
        apiRequest('POST', `/api/games/${gameId}/production`, {
          teamId,
          round,
          tdp,
          productionLineId: plan.productionLineId,
          productId: plan.productId,
          quantity: parseInt(plan.quantity) || 0,
          priority: parseInt(plan.priority) || 5,
        })
      );
      await Promise.all(promises);
    },
    onSuccess: (_, tdp) => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'teams'] });
      toast({ title: `Production plans for TDP ${tdp} saved successfully!` });
    },
    onError: (error: Error) => {
      toast({ title: 'Failed to save production plans', description: error.message, variant: 'destructive' });
    },
  });

  const addPlan = () => {
    setPlans(prev => ({
      ...prev,
      [selectedTdp]: [...prev[selectedTdp], {
        productionLineId: '',
        productId: '',
        quantity: '',
        priority: '5',
      }],
    }));
  };

  const removePlan = (index: number) => {
    setPlans(prev => ({
      ...prev,
      [selectedTdp]: prev[selectedTdp].filter((_, i) => i !== index),
    }));
  };

  const updatePlan = (index: number, field: keyof ProductionPlan, value: string) => {
    setPlans(prev => ({
      ...prev,
      [selectedTdp]: prev[selectedTdp].map((plan, i) => {
        if (i === index) {
          // If changing production line to a different value, clear the product selection
          if (field === 'productionLineId' && value !== plan.productionLineId) {
            return { ...plan, [field]: value, productId: '' };
          }
          return { ...plan, [field]: value };
        }
        return plan;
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

  const getProductionLine = (id: string) => productionLines.find(pl => pl.id === id);
  const getProduct = (id: string) => products.find(p => p.id === id);
  const getLocation = (id: string) => locations.find(l => l.id === id);

  const calculateCapacityUsed = () => {
    const currentPlans = plans[selectedTdp];
    let totalUsed = 0;
    
    currentPlans.forEach(plan => {
      const line = getProductionLine(plan.productionLineId);
      if (line && plan.quantity) {
        const qty = parseInt(plan.quantity) || 0;
        totalUsed += qty;
      }
    });
    
    return totalUsed;
  };

  const getTotalCapacity = () => {
    const currentPlans = plans[selectedTdp];
    const lineIds = new Set(currentPlans.map(p => p.productionLineId).filter(id => id));
    let total = 0;
    lineIds.forEach(id => {
      const line = getProductionLine(id);
      if (line) total += line.capacity;
    });
    return total;
  };

  const currentPlans = plans[selectedTdp];
  const capacityUsed = calculateCapacityUsed();
  const totalCapacity = getTotalCapacity();
  const capacityPercent = totalCapacity > 0 ? (capacityUsed / totalCapacity) * 100 : 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Factory className="h-5 w-5" />
          Production Planning
        </CardTitle>
        <CardDescription>
          Schedule production across your manufacturing lines for each TDP
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs value={selectedTdp.toString()} onValueChange={(v) => setSelectedTdp(parseInt(v) as 1 | 2 | 3)}>
          <TabsList className="grid w-full grid-cols-3" data-testid="tabs-production-tdp">
            <TabsTrigger value="1" data-testid="tab-tdp-1">TDP 1</TabsTrigger>
            <TabsTrigger value="2" data-testid="tab-tdp-2">TDP 2</TabsTrigger>
            <TabsTrigger value="3" data-testid="tab-tdp-3">TDP 3</TabsTrigger>
          </TabsList>

          {[1, 2, 3].map(tdp => (
            <TabsContent key={tdp} value={tdp.toString()} className="space-y-4">
              {currentPlans.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <p>No production plans yet. Click "Add Plan" to start.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {currentPlans.map((plan, index) => {
                    const line = getProductionLine(plan.productionLineId);
                    const product = getProduct(plan.productId);
                    const location = line ? getLocation(line.locationId) : null;
                    const availableProducts = line ? products.filter(p => line.productIds.includes(p.id)) : [];

                    return (
                      <Card key={index} className="bg-muted/30">
                        <CardContent className="pt-6">
                          <div className="grid gap-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div className="space-y-2">
                                <Label htmlFor={`line-${index}`}>Production Line</Label>
                                <Select 
                                  value={plan.productionLineId} 
                                  onValueChange={(v) => updatePlan(index, 'productionLineId', v)}
                                >
                                  <SelectTrigger id={`line-${index}`} data-testid={`select-production-line-${index}`}>
                                    <SelectValue placeholder="Select line" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {productionLines.map(line => {
                                      const loc = getLocation(line.locationId);
                                      return (
                                        <SelectItem key={line.id} value={line.id}>
                                          {loc?.name} - {line.name} (Cap: {line.capacity})
                                        </SelectItem>
                                      );
                                    })}
                                  </SelectContent>
                                </Select>
                              </div>

                              <div className="space-y-2">
                                <Label htmlFor={`product-${index}`}>Product</Label>
                                <Select 
                                  value={plan.productId} 
                                  onValueChange={(v) => updatePlan(index, 'productId', v)}
                                  disabled={!plan.productionLineId}
                                >
                                  <SelectTrigger id={`product-${index}`} data-testid={`select-product-${index}`}>
                                    <SelectValue placeholder="Select product" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {availableProducts.map(product => (
                                      <SelectItem key={product.id} value={product.id}>
                                        {product.name} (${product.unitCost}/unit)
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                              <div className="space-y-2">
                                <Label htmlFor={`quantity-${index}`}>Quantity</Label>
                                <Input
                                  id={`quantity-${index}`}
                                  type="number"
                                  placeholder="0"
                                  value={plan.quantity}
                                  onChange={(e) => updatePlan(index, 'quantity', e.target.value)}
                                  data-testid={`input-quantity-${index}`}
                                />
                                {line && plan.quantity && parseInt(plan.quantity) > line.capacity && (
                                  <p className="text-xs text-destructive">
                                    ⚠️ Exceeds capacity! Will produce 0 units.
                                  </p>
                                )}
                              </div>

                              <div className="space-y-2">
                                <Label htmlFor={`priority-${index}`}>Priority (1-10)</Label>
                                <Input
                                  id={`priority-${index}`}
                                  type="number"
                                  min="1"
                                  max="10"
                                  placeholder="5"
                                  value={plan.priority}
                                  onChange={(e) => updatePlan(index, 'priority', e.target.value)}
                                  data-testid={`input-priority-${index}`}
                                />
                                <p className="text-xs text-muted-foreground">Lower = higher priority</p>
                              </div>

                              <div className="flex items-end">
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

                            {line && (
                              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                <Badge variant="outline">
                                  Capacity: {plan.quantity ? parseInt(plan.quantity) : 0} / {line.capacity}
                                </Badge>
                                {location && (
                                  <Badge variant="secondary">{location.name}</Badge>
                                )}
                              </div>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}

              {totalCapacity > 0 && (
                <Card className="bg-primary/5 border-primary/20">
                  <CardContent className="py-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium">Total Capacity Used</p>
                        <p className="text-2xl font-bold text-primary">
                          {capacityUsed} / {totalCapacity}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-3xl font-bold text-primary">{capacityPercent.toFixed(1)}%</p>
                        <p className="text-xs text-muted-foreground">Utilization</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              <div className="flex flex-wrap gap-2">
                <Button 
                  type="button"
                  variant="outline" 
                  onClick={addPlan}
                  data-testid="button-add-plan"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Add Plan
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
          {plans[selectedTdp].length} plan{plans[selectedTdp].length !== 1 ? 's' : ''} for TDP {selectedTdp}
        </p>
        <Button 
          onClick={() => submitProductionMutation.mutate(selectedTdp)}
          disabled={submitProductionMutation.isPending || plans[selectedTdp].length === 0}
          data-testid="button-save-production"
        >
          <Save className="mr-2 h-4 w-4" />
          {submitProductionMutation.isPending ? 'Saving...' : `Save TDP ${selectedTdp}`}
        </Button>
      </CardFooter>
    </Card>
  );
}
