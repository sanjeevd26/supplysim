import { useQuery } from "@tanstack/react-query";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Region, Product, Location } from "@shared/schema";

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

interface StartingInventoryStepProps {
  gameId: string;
  regions: Region[];
  products: Product[];
  locations: Location[];
}

export default function StartingInventoryStep({ 
  gameId, 
  regions, 
  products, 
  locations 
}: StartingInventoryStepProps) {
  
  // Fetch starting inventory
  const { data: startingInventory = [] } = useQuery<StartingInventoryItem[]>({
    queryKey: ['/api/games', gameId, 'starting-inventory'],
    queryFn: () => fetch(`/api/games/${gameId}/starting-inventory`).then(r => r.json()),
  });

  return (
    <div className="space-y-6">
      <div className="bg-muted/50 p-4 rounded-lg">
        <p className="text-sm text-muted-foreground">
          Starting inventory is automatically calculated based on historical sales data and your supply chain configuration. 
          This represents the initial stock levels at each location when the game begins (Round 1, TDP 1).
        </p>
      </div>

      <div className="border rounded-lg p-6">
        <h3 className="text-lg font-semibold mb-4">Inventory by Region</h3>
        <div className="border rounded-md">
          <div className="max-h-[600px] overflow-auto">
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
                    
                    // Calculate total inventory for this region
                    let regionTotal = 0;
                    products.forEach(product => {
                      regionLocations.forEach(location => {
                        const key = `${region.id}-${product.id}-${location.id}`;
                        regionTotal += inventoryMap.get(key) || 0;
                      });
                    });
                    
                    return (
                      <div key={region.id}>
                        <div className="flex items-center justify-between mb-3">
                          <h4 className="font-semibold text-base">{region.name}</h4>
                          <span className="text-sm text-muted-foreground">
                            Total: {regionTotal.toLocaleString()} units
                          </span>
                        </div>
                        <Table className="min-w-max">
                          <TableHeader>
                            <TableRow>
                              <TableHead className="whitespace-nowrap w-48">Product</TableHead>
                              {regionLocations.map(location => (
                                <TableHead key={location.id} className="text-right whitespace-nowrap">
                                  {location.name}
                                  <span className="text-xs text-muted-foreground ml-1">
                                    ({location.type})
                                  </span>
                                </TableHead>
                              ))}
                              <TableHead className="text-right whitespace-nowrap font-semibold">
                                Total
                              </TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {products.map((product) => {
                              let productTotal = 0;
                              return (
                                <TableRow key={product.id}>
                                  <TableCell className="font-medium whitespace-nowrap">{product.name}</TableCell>
                                  {regionLocations.map(location => {
                                    const key = `${region.id}-${product.id}-${location.id}`;
                                    const quantity = inventoryMap.get(key) || 0;
                                    productTotal += quantity;
                                    return (
                                      <TableCell key={location.id} className="text-right whitespace-nowrap">
                                        {quantity > 0 ? quantity.toLocaleString() : '-'}
                                      </TableCell>
                                    );
                                  })}
                                  <TableCell className="text-right whitespace-nowrap font-semibold">
                                    {productTotal > 0 ? productTotal.toLocaleString() : '-'}
                                  </TableCell>
                                </TableRow>
                              );
                            })}
                          </TableBody>
                        </Table>
                      </div>
                    );
                  })}
                </div>
              );
            })() : (
              <div className="text-center text-muted-foreground py-12">
                <p className="text-base font-medium mb-2">No starting inventory calculated yet</p>
                <p className="text-sm">
                  Starting inventory will be calculated automatically once all supply chain components are configured.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Summary Statistics */}
      {startingInventory.length > 0 && (
        <div className="grid grid-cols-3 gap-4">
          <div className="border rounded-lg p-4">
            <p className="text-sm text-muted-foreground mb-1">Total Units</p>
            <p className="text-2xl font-bold">
              {startingInventory.reduce((sum, item) => sum + item.quantity, 0).toLocaleString()}
            </p>
          </div>
          <div className="border rounded-lg p-4">
            <p className="text-sm text-muted-foreground mb-1">Products</p>
            <p className="text-2xl font-bold">
              {new Set(startingInventory.map(item => item.productId)).size}
            </p>
          </div>
          <div className="border rounded-lg p-4">
            <p className="text-sm text-muted-foreground mb-1">Locations</p>
            <p className="text-2xl font-bold">
              {new Set(startingInventory.map(item => item.locationId)).size}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
