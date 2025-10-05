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
    <div className="w-full bg-background">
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
              const networkRoutes = getNetworkRoutes(region.id, category.name);

              return (
                <div key={`${region.id}-${category.id}`} className="border-2 border-border rounded-lg p-4 min-h-[200px] bg-card">
                  {/* Show message if no routes */}
                  {networkRoutes.length === 0 ? (
                    <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
                      No routes configured
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {/* Individual Routes with Arrows */}
                      {networkRoutes.map((route) => {
                        const fromLoc = locations.find(l => l.id === route.fromLocationId);
                        const toLoc = locations.find(l => l.id === route.toLocationId);
                        const fromColor = fromLoc?.type === 'factory' ? COLORS.factory : fromLoc?.type === 'hub' ? COLORS.hub : COLORS.depot;
                        const toColor = toLoc?.type === 'factory' ? COLORS.factory : toLoc?.type === 'hub' ? COLORS.hub : COLORS.depot;
                        
                        return (
                          <div key={route.id} className="flex items-center gap-2">
                            <div className={`${fromColor} rounded-md px-3 py-1.5 text-center text-xs font-medium min-w-[100px]`}>
                              {fromLoc?.name}
                            </div>
                            <ArrowRight className="h-4 w-4 text-primary flex-shrink-0" />
                            <div className={`${toColor} rounded-md px-3 py-1.5 text-center text-xs font-medium min-w-[100px]`}>
                              {toLoc?.name}
                            </div>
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
