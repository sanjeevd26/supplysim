import { useMemo } from 'react';
import type { Location, Route, Product, ProductionLine, Category, Region } from '@shared/schema';
import { ArrowRight } from 'lucide-react';

interface MatrixNetworkDiagramProps {
  locations: Location[];
  routes: Route[];
  products: Product[];
  productionLines: ProductionLine[];
  categories: Category[];
  regions: Region[];
}

const COLORS = {
  factory: 'bg-[#8B6914] text-white', // brown/gold
  hub: 'bg-[#A0522D] text-white', // saddle brown/orange-brown
  depot: 'bg-[#475569] text-white', // slate
};

export default function MatrixNetworkDiagram({
  locations,
  routes,
  products,
  productionLines,
  categories,
  regions,
}: MatrixNetworkDiagramProps) {
  
  // Organize locations by region and category
  const networkData = useMemo(() => {
    const data: Record<string, Record<string, Location[]>> = {};
    
    categories.forEach(category => {
      regions.forEach(region => {
        // Find all factories in this region-category
        const factories = locations.filter(loc => 
          loc.regionId === region.id && 
          loc.type === 'factory' && 
          loc.productsCategory === category.name
        );
        
        // Find all locations reachable from these factories (BFS traversal)
        const reachableLocationIds = new Set<string>();
        const queue = [...factories.map(f => f.id)];
        
        while (queue.length > 0) {
          const currentId = queue.shift()!;
          if (reachableLocationIds.has(currentId)) continue;
          
          reachableLocationIds.add(currentId);
          
          // Find all locations this one connects to via category-specific routes
          const connectedRoutes = routes.filter(r => 
            r.fromLocationId === currentId && 
            r.categoryId === category.id
          );
          connectedRoutes.forEach(route => {
            const toLoc = locations.find(l => l.id === route.toLocationId);
            // Only include locations in the same region
            if (toLoc && toLoc.regionId === region.id && !reachableLocationIds.has(toLoc.id)) {
              queue.push(toLoc.id);
            }
          });
        }
        
        // Get all reachable locations
        const categoryLocations = locations.filter(loc => 
          reachableLocationIds.has(loc.id)
        );
        
        if (!data[region.id]) data[region.id] = {};
        data[region.id][category.name] = categoryLocations;
      });
    });
    
    return data;
  }, [locations, routes, categories, regions]);

  // Get product names for a factory
  const getFactoryProducts = (factoryId: string) => {
    const lines = productionLines.filter(pl => pl.factoryId === factoryId);
    const productIds = new Set<string>();
    lines.forEach(line => {
      line.productIds.forEach(id => productIds.add(id));
    });
    
    return Array.from(productIds)
      .map(id => products.find(p => p.id === id)?.name)
      .filter(Boolean)
      .join(', ');
  };

  // Get routes for a specific region-category network
  const getNetworkRoutes = (regionId: string, categoryName: string) => {
    const networkLocs = networkData[regionId]?.[categoryName] || [];
    const locIds = new Set(networkLocs.map(l => l.id));
    const category = categories.find(c => c.name === categoryName);
    
    return routes.filter(route => 
      locIds.has(route.fromLocationId) && 
      locIds.has(route.toLocationId) &&
      route.categoryId === category?.id
    );
  };

  return (
    <div className="w-full h-full bg-background p-6">
      {/* Title and Legend */}
      <div className="flex justify-between items-start mb-6">
        <h2 className="text-2xl font-bold">Distribution Network</h2>
        <div className="flex gap-4 items-center">
          <div className="flex items-center gap-2">
            <div className={`w-20 h-8 rounded-md ${COLORS.factory} flex items-center justify-center text-xs font-medium`}>
              Factory
            </div>
            <span className="text-sm text-muted-foreground">Production Only</span>
          </div>
          <div className="flex items-center gap-2">
            <div className={`w-16 h-8 rounded-md ${COLORS.hub} flex items-center justify-center text-xs font-medium`}>
              Hub
            </div>
            <span className="text-sm text-muted-foreground">Inventory Only</span>
          </div>
          <div className="flex items-center gap-2">
            <div className={`w-16 h-8 rounded-md ${COLORS.depot} flex items-center justify-center text-xs font-medium`}>
              Depot
            </div>
            <span className="text-sm text-muted-foreground">Inventory & Sales</span>
          </div>
        </div>
      </div>

      {/* Matrix Grid */}
      <div className="grid grid-cols-1 gap-4">
        {/* Header Row - Regions */}
        <div className="grid gap-4" style={{ gridTemplateColumns: `80px repeat(${regions.length}, 1fr)` }}>
          <div></div>
          {regions.map(region => (
            <div key={region.id} className="text-center font-bold text-lg border-b-2 border-primary pb-2">
              {region.name.toUpperCase()}
            </div>
          ))}
        </div>

        {/* Category Rows */}
        {categories.map(category => (
          <div key={category.id} className="grid gap-4" style={{ gridTemplateColumns: `80px repeat(${regions.length}, 1fr)` }}>
            {/* Category Label */}
            <div className="flex items-center justify-center">
              <div className="transform -rotate-180 text-lg font-bold text-center bg-primary text-primary-foreground px-3 py-8 rounded-md" style={{ writingMode: 'vertical-rl' }}>
                {category.name.toUpperCase()}
              </div>
            </div>

            {/* Network Cells for each Region */}
            {regions.map(region => {
              const networkLocs = networkData[region.id]?.[category.name] || [];
              const networkRoutes = getNetworkRoutes(region.id, category.name);
              
              const factories = networkLocs.filter(l => l.type === 'factory');
              const hubs = networkLocs.filter(l => l.type === 'hub');
              const depots = networkLocs.filter(l => l.type === 'depot');

              return (
                <div key={`${region.id}-${category.id}`} className="border-2 border-border rounded-lg p-4 min-h-[300px] bg-card">
                  <div className="flex gap-2 h-full items-center">
                    {/* Factories Column */}
                    {factories.length > 0 && (
                      <div className="flex-shrink-0 space-y-3">
                        {factories.map(factory => (
                          <div key={factory.id} className="space-y-1">
                            <div className="text-xs text-muted-foreground text-center px-1">
                              {getFactoryProducts(factory.id)}
                            </div>
                            <div className={`${COLORS.factory} rounded-md px-3 py-2 text-center text-sm font-medium min-w-[100px]`}>
                              {factory.name}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Arrow from Factories to Hubs */}
                    {factories.length > 0 && hubs.length > 0 && (
                      <div className="flex items-center">
                        <ArrowRight className="h-5 w-5 text-primary" />
                      </div>
                    )}

                    {/* Hubs Column */}
                    {hubs.length > 0 && (
                      <div className="flex-shrink-0 space-y-3">
                        {hubs.map(hub => (
                          <div key={hub.id} className={`${COLORS.hub} rounded-md px-3 py-2 text-center text-sm font-medium min-w-[90px]`}>
                            {hub.name}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Arrow from Factories/Hubs to Depots */}
                    {((factories.length > 0 && depots.length > 0) || (hubs.length > 0 && depots.length > 0)) && (
                      <div className="flex items-center">
                        <ArrowRight className="h-5 w-5 text-primary" />
                      </div>
                    )}

                    {/* Depots Column */}
                    {depots.length > 0 && (
                      <div className="flex-shrink-0 space-y-3">
                        {depots.map(depot => (
                          <div key={depot.id} className={`${COLORS.depot} rounded-md px-3 py-2 text-center text-sm font-medium min-w-[90px]`}>
                            {depot.name}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Show message if no locations */}
                    {networkLocs.length === 0 && (
                      <div className="flex items-center justify-center w-full text-muted-foreground text-sm">
                        No network configured
                      </div>
                    )}
                  </div>

                  {/* Individual Routes */}
                  {networkRoutes.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-border space-y-1">
                      <div className="text-xs font-medium text-muted-foreground mb-2">
                        Routes ({networkRoutes.length}):
                      </div>
                      {networkRoutes.map((route) => {
                        const fromLoc = locations.find(l => l.id === route.fromLocationId);
                        const toLoc = locations.find(l => l.id === route.toLocationId);
                        return (
                          <div key={route.id} className="flex items-center gap-1 text-xs text-muted-foreground">
                            <span className="font-medium">{fromLoc?.name}</span>
                            <ArrowRight className="h-3 w-3" />
                            <span className="font-medium">{toLoc?.name}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
