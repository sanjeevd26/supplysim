import { useState, useMemo } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Pencil, Save, X } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Game, Region, Product, Location, Category, LocationInventory } from "@shared/schema";

interface GameParametersStepProps {
  game: Game;
}

interface StartingInventoryItem {
  locationId: string;
  locationName: string;
  locationType: string;
  regionId: string;
  regionName: string;
  productId: string;
  productName: string;
  quantity: number;
}

export default function GameParametersStep({ game }: GameParametersStepProps) {
  const { toast } = useToast();
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    name: game.name,
    totalRounds: game.totalRounds,
    roundDurationMinutes: game.roundDurationMinutes,
  });

  // Fetch regions, products, categories, and locations for inventory display
  const { data: regions = [] } = useQuery<Region[]>({
    queryKey: ['/api/games', game.id, 'regions'],
    queryFn: () => fetch(`/api/games/${game.id}/regions`).then(r => r.json()),
  });

  const { data: products = [] } = useQuery<Product[]>({
    queryKey: ['/api/games', game.id, 'products'],
    queryFn: () => fetch(`/api/games/${game.id}/products`).then(r => r.json()),
  });

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ['/api/games', game.id, 'categories'],
    queryFn: () => fetch(`/api/games/${game.id}/categories`).then(r => r.json()),
  });

  const { data: locations = [] } = useQuery<Location[]>({
    queryKey: ['/api/games', game.id, 'locations'],
    queryFn: () => fetch(`/api/games/${game.id}/locations`).then(r => r.json()),
  });

  // Fetch actual saved starting inventory from database
  const { data: locationInventoryData = [] } = useQuery<LocationInventory[]>({
    queryKey: [`/api/games/${game.id}/location-inventory`],
  });
  
  // Filter for initial inventory only (round 1, TDP 1) and transform to display format with names
  const startingInventory = useMemo(() => {
    if (!locationInventoryData || locationInventoryData.length === 0 || 
        !locations || locations.length === 0 ||
        !products || products.length === 0 ||
        !regions || regions.length === 0) {
      return [];
    }
    
    return locationInventoryData
      .filter(inv => inv.round === 1 && inv.tdp === 1)
      .map(inv => {
        const location = locations.find(l => l.id === inv.locationId);
        const product = products.find(p => p.id === inv.productId);
        const region = regions.find(r => r.id === location?.regionId);
        
        return {
          locationId: inv.locationId,
          locationName: location?.name || '',
          locationType: location?.type || '',
          regionId: location?.regionId || '',
          regionName: region?.name || '',
          productId: inv.productId,
          productName: product?.name || '',
          quantity: inv.quantity
        };
      });
  }, [locationInventoryData, locations, products, regions]);

  const updateMutation = useMutation({
    mutationFn: async (updates: Partial<Game>) => {
      return apiRequest('PATCH', `/api/games/${game.id}`, updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', game.id] });
      queryClient.invalidateQueries({ queryKey: ['/api/games'] });
      setIsEditing(false);
      toast({
        title: "Game parameters updated",
        description: "Changes saved successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleEdit = () => {
    setIsEditing(true);
    setEditForm({
      name: game.name,
      totalRounds: game.totalRounds,
      roundDurationMinutes: game.roundDurationMinutes,
    });
  };

  const handleSave = () => {
    updateMutation.mutate(editForm);
  };

  const handleCancel = () => {
    setIsEditing(false);
    setEditForm({
      name: game.name,
      totalRounds: game.totalRounds,
      roundDurationMinutes: game.roundDurationMinutes,
    });
  };

  const formatDuration = (minutes: number) => {
    if (minutes >= 1440) {
      return `${Math.round(minutes / 1440)} days`;
    } else if (minutes >= 60) {
      return `${Math.round(minutes / 60)} hours`;
    }
    return `${minutes} minutes`;
  };

  return (
    <div className="space-y-6">
      <div className="bg-muted/50 p-4 rounded-lg">
        <p className="text-sm text-muted-foreground">
          Configure the basic parameters for your supply chain simulation game.
        </p>
      </div>

      <div className="border rounded-lg p-6">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-semibold">Game Parameters</h3>
          {!isEditing && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleEdit}
              data-testid="button-edit-parameters"
            >
              <Pencil className="h-4 w-4 mr-2" />
              Edit
            </Button>
          )}
        </div>

        <div className="space-y-4">
          {/* Game Name */}
          <div>
            <Label htmlFor="gameName">Game Name</Label>
            {isEditing ? (
              <Input
                id="gameName"
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                className="mt-1.5"
                data-testid="input-game-name"
              />
            ) : (
              <p className="mt-1.5 text-lg font-medium">{game.name}</p>
            )}
          </div>

          {/* Total Rounds */}
          <div>
            <Label htmlFor="totalRounds">Number of Rounds</Label>
            {isEditing ? (
              <Input
                id="totalRounds"
                type="number"
                min="1"
                max="36"
                value={editForm.totalRounds}
                onChange={(e) => setEditForm({ ...editForm, totalRounds: parseInt(e.target.value) || 1 })}
                className="mt-1.5"
                data-testid="input-total-rounds"
              />
            ) : (
              <p className="mt-1.5 text-lg font-medium">{game.totalRounds} rounds</p>
            )}
            <p className="text-xs text-muted-foreground mt-1">
              Each round represents 1 month of business activity (3 TDPs)
            </p>
          </div>

          {/* Round Duration */}
          <div>
            <Label htmlFor="roundDuration">Round Duration (minutes)</Label>
            {isEditing ? (
              <div>
                <Input
                  id="roundDuration"
                  type="number"
                  min="5"
                  value={editForm.roundDurationMinutes}
                  onChange={(e) => setEditForm({ ...editForm, roundDurationMinutes: parseInt(e.target.value) || 5 })}
                  className="mt-1.5"
                  data-testid="input-round-duration"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  {formatDuration(editForm.roundDurationMinutes)} per round
                </p>
              </div>
            ) : (
              <p className="mt-1.5 text-lg font-medium">{formatDuration(game.roundDurationMinutes)}</p>
            )}
            <p className="text-xs text-muted-foreground mt-1">
              Time allocated for teams to make decisions each round
            </p>
          </div>

          {/* Static Game Info */}
          <div className="pt-4 border-t">
            <h4 className="font-medium mb-3">Additional Information</h4>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Admin Email:</span>
                <span className="font-medium">{game.adminEmail}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Teams:</span>
                <span className="font-medium">{game.humanTeams} human / {game.totalTeams - game.humanTeams} AI ({game.totalTeams} total)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Current Round:</span>
                <span className="font-medium">{game.currentRound}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Status:</span>
                <span className="font-medium capitalize">{game.status}</span>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          {isEditing && (
            <div className="flex gap-2 pt-4">
              <Button
                onClick={handleSave}
                disabled={updateMutation.isPending}
                data-testid="button-save-parameters"
              >
                <Save className="h-4 w-4 mr-2" />
                Save Changes
              </Button>
              <Button
                variant="outline"
                onClick={handleCancel}
                data-testid="button-cancel-parameters"
              >
                <X className="h-4 w-4 mr-2" />
                Cancel
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Reference Data Section */}
      <div className="border rounded-lg p-6">
        <h3 className="text-lg font-semibold mb-6">Reference Data</h3>
        
        <div className="space-y-6">
          {/* Transportation Cost */}
          <div>
            <h4 className="font-semibold mb-3">Transportation Cost (Per Truck)</h4>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Region</TableHead>
                  <TableHead className="text-right">30P Cost</TableHead>
                  <TableHead className="text-right">60P Cost</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {regions.map(region => (
                  <TableRow key={region.id}>
                    <TableCell>{region.name}</TableCell>
                    <TableCell className="text-right">
                      {region.marketType === 'developed' ? '$1,000' : '$800'}
                    </TableCell>
                    <TableCell className="text-right">
                      {region.marketType === 'developed' ? '$1,900' : '$1,520'}
                    </TableCell>
                  </TableRow>
                ))}
                {regions.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center text-muted-foreground">
                      No region data available
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          {/* Storage Cost */}
          <div>
            <h4 className="font-semibold mb-3">Storage Cost/Pallet/TDP</h4>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Location</TableHead>
                  <TableHead className="text-right">Storage Cost</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell>Factory</TableCell>
                  <TableCell className="text-right">$4</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell>Hub</TableCell>
                  <TableCell className="text-right">$1</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell>Depot</TableCell>
                  <TableCell className="text-right">$2</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>

          {/* Units per Pallet */}
          <div>
            <h4 className="font-semibold mb-3">Number of Units in a Pallet</h4>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Category</TableHead>
                  <TableHead>Product</TableHead>
                  <TableHead className="text-right">Units in Pallet</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.map(product => {
                  const category = categories.find(c => c.id === product.categoryId);
                  return (
                    <TableRow key={product.id}>
                      <TableCell>{category?.name || 'N/A'}</TableCell>
                      <TableCell>{product.name}</TableCell>
                      <TableCell className="text-right">{product.palletSize}</TableCell>
                    </TableRow>
                  );
                })}
                {products.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center text-muted-foreground">
                      No product data available
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          {/* Starting Inventory */}
          <div>
            <h4 className="font-semibold mb-3">Starting Inventory</h4>
            <div className="border rounded-md">
              <div className="max-h-96 overflow-auto">
                {startingInventory.length > 0 && regions.length > 0 && products.length > 0 && locations.length > 0 ? (() => {
                  const inventoryMap = new Map<string, number>();
                  startingInventory.forEach(item => {
                    const key = `${item.regionId}-${item.productId}-${item.locationId}`;
                    inventoryMap.set(key, item.quantity);
                  });
                  
                  return (
                    <div className="space-y-8 p-4">
                      {regions.map(region => {
                        const regionLocations = locations.filter(l => l.regionId === region.id);
                        if (regionLocations.length === 0) return null;
                        
                        return (
                          <div key={region.id}>
                            <Table className="min-w-max">
                              <TableHeader>
                                <TableRow>
                                  <TableHead className="whitespace-nowrap">Region</TableHead>
                                  <TableHead className="whitespace-nowrap">Product</TableHead>
                                  {regionLocations.map(location => (
                                    <TableHead key={location.id} className="text-right whitespace-nowrap">
                                      {location.name}
                                    </TableHead>
                                  ))}
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {products.map((product) => (
                                  <TableRow key={product.id}>
                                    <TableCell className="font-medium whitespace-nowrap">{region.name}</TableCell>
                                    <TableCell className="whitespace-nowrap">{product.name}</TableCell>
                                    {regionLocations.map(location => {
                                      const key = `${region.id}-${product.id}-${location.id}`;
                                      const quantity = inventoryMap.get(key) || 0;
                                      return (
                                        <TableCell key={location.id} className="text-right whitespace-nowrap">
                                          {quantity.toLocaleString()}
                                        </TableCell>
                                      );
                                    })}
                                  </TableRow>
                                ))}
                              </TableBody>
                            </Table>
                          </div>
                        );
                      })}
                    </div>
                  );
                })() : (
                  <div className="text-center text-muted-foreground py-8">
                    No starting inventory data available yet
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
