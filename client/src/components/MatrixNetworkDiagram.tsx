import { useMemo } from 'react';
import type { Location, Route, Product, ProductionLine, Category, Region } from '@shared/schema';

interface MatrixNetworkDiagramProps {
  locations: Location[];
  routes: Route[];
  products: Product[];
  productionLines: ProductionLine[];
  categories: Category[];
  regions: Region[];
}

const COLORS = {
  factory: 'bg-[#8B6914] text-white',
  hub: 'bg-[#A0522D] text-white',
  depot: 'bg-[#475569] text-white',
};

// Truncate name to 10 characters
const truncateName = (name: string) => {
  return name.length > 10 ? name.substring(0, 10) : name;
};

export default function MatrixNetworkDiagram({
  locations,
  routes,
  categories,
  regions,
}: MatrixNetworkDiagramProps) {
  
  // Organize data by region and category
  const networkData = useMemo(() => {
    const data: Record<string, Record<string, {
      factories: Location[];
      hubs: Location[];
      depots: Location[];
      routes: Route[];
    }>> = {};
    
    categories.forEach(category => {
      regions.forEach(region => {
        // Find factories for this region-category (only factories have productsCategory)
        const factories = locations.filter(loc => 
          loc.regionId === region.id && 
          loc.type === 'factory' &&
          loc.productsCategory === category.name
        );
        
        // Get all routes for this category in this region
        const categoryRoutes = routes.filter(route => {
          const fromLoc = locations.find(l => l.id === route.fromLocationId);
          const toLoc = locations.find(l => l.id === route.toLocationId);
          return route.categoryId === category.id && 
                 fromLoc?.regionId === region.id &&
                 toLoc?.regionId === region.id;
        });
        
        // Find all location IDs involved in these routes
        const routeLocationIds = new Set<string>();
        categoryRoutes.forEach(route => {
          routeLocationIds.add(route.fromLocationId);
          routeLocationIds.add(route.toLocationId);
        });
        
        // Get hubs and depots that are part of the network (involved in routes)
        const hubs = locations.filter(l => 
          l.type === 'hub' && 
          l.regionId === region.id &&
          routeLocationIds.has(l.id)
        );
        
        const depots = locations.filter(l => 
          l.type === 'depot' && 
          l.regionId === region.id &&
          routeLocationIds.has(l.id)
        );
        
        if (!data[region.id]) data[region.id] = {};
        data[region.id][category.name] = {
          factories,
          hubs,
          depots,
          routes: categoryRoutes,
        };
      });
    });
    
    return data;
  }, [locations, routes, categories, regions]);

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
              {truncateName(region.name).toUpperCase()}
            </div>
          ))}
        </div>

        {/* Category Rows */}
        {categories.map(category => (
          <div key={category.id} className="grid gap-4" style={{ gridTemplateColumns: `80px repeat(${regions.length}, 1fr)` }}>
            {/* Category Label */}
            <div className="flex items-center justify-center">
              <div className="transform -rotate-180 text-lg font-bold text-center bg-primary text-primary-foreground px-3 py-8 rounded-md" style={{ writingMode: 'vertical-rl' }}>
                {truncateName(category.name).toUpperCase()}
              </div>
            </div>

            {/* Network Cells for each Region */}
            {regions.map(region => {
              const cellData = networkData[region.id]?.[category.name] || {
                factories: [],
                hubs: [],
                depots: [],
                routes: [],
              };
              
              const hasLocations = cellData.factories.length > 0 || 
                                   cellData.hubs.length > 0 || 
                                   cellData.depots.length > 0;

              return (
                <div key={`${region.id}-${category.id}`} className="border-2 border-border rounded-lg p-4 min-h-[250px] bg-card relative">
                  {!hasLocations ? (
                    <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
                      No routes configured
                    </div>
                  ) : (
                    <div className="relative w-full h-full">
                      {/* SVG layer for connection lines */}
                      <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ zIndex: 0 }}>
                        {cellData.routes.map((route, idx) => {
                          const fromLoc = locations.find(l => l.id === route.fromLocationId);
                          const toLoc = locations.find(l => l.id === route.toLocationId);
                          
                          if (!fromLoc || !toLoc) return null;
                          
                          // Calculate positions based on location type and index
                          const fromCol = fromLoc.type === 'factory' ? 0 : fromLoc.type === 'hub' ? 1 : 2;
                          const toCol = toLoc.type === 'factory' ? 0 : toLoc.type === 'hub' ? 1 : 2;
                          
                          const fromIndex = fromLoc.type === 'factory' 
                            ? cellData.factories.findIndex(f => f.id === fromLoc.id)
                            : fromLoc.type === 'hub'
                            ? cellData.hubs.findIndex(h => h.id === fromLoc.id)
                            : cellData.depots.findIndex(d => d.id === fromLoc.id);
                            
                          const toIndex = toLoc.type === 'factory'
                            ? cellData.factories.findIndex(f => f.id === toLoc.id)
                            : toLoc.type === 'hub'
                            ? cellData.hubs.findIndex(h => h.id === toLoc.id)
                            : cellData.depots.findIndex(d => d.id === toLoc.id);
                          
                          // Calculate approximate positions (these are rough estimates)
                          const colWidth = 120;
                          const colSpacing = 40;
                          const rowHeight = 45;
                          const startY = 25;
                          
                          const x1 = (fromCol * (colWidth + colSpacing)) + colWidth;
                          const y1 = startY + (fromIndex * rowHeight) + 15;
                          const x2 = (toCol * (colWidth + colSpacing));
                          const y2 = startY + (toIndex * rowHeight) + 15;
                          
                          // Create a path with arrow
                          const midX = (x1 + x2) / 2;
                          const pathD = `M ${x1} ${y1} Q ${midX} ${y1}, ${midX} ${(y1 + y2) / 2} T ${x2} ${y2}`;
                          
                          return (
                            <g key={`${route.id}-${idx}`}>
                              <path
                                d={pathD}
                                stroke="hsl(var(--primary))"
                                strokeWidth="2"
                                fill="none"
                                opacity="0.6"
                              />
                              <circle
                                cx={x2}
                                cy={y2}
                                r="4"
                                fill="hsl(var(--primary))"
                              />
                            </g>
                          );
                        })}
                      </svg>
                      
                      {/* Location badges in columns */}
                      <div className="relative flex gap-10 justify-start items-start" style={{ zIndex: 1 }}>
                        {/* Factories Column */}
                        {cellData.factories.length > 0 && (
                          <div className="flex-shrink-0 space-y-3">
                            {cellData.factories.map(factory => (
                              <div key={factory.id} className={`${COLORS.factory} rounded-md px-3 py-2 text-center text-xs font-medium min-w-[110px]`}>
                                {truncateName(factory.name)}
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Hubs Column */}
                        {cellData.hubs.length > 0 && (
                          <div className="flex-shrink-0 space-y-3">
                            {cellData.hubs.map(hub => (
                              <div key={hub.id} className={`${COLORS.hub} rounded-md px-3 py-2 text-center text-xs font-medium min-w-[110px]`}>
                                {truncateName(hub.name)}
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Depots Column */}
                        {cellData.depots.length > 0 && (
                          <div className="flex-shrink-0 space-y-3">
                            {cellData.depots.map(depot => (
                              <div key={depot.id} className={`${COLORS.depot} rounded-md px-3 py-2 text-center text-xs font-medium min-w-[110px]`}>
                                {truncateName(depot.name)}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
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
