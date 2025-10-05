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

              // Calculate layout positions
              const nodeHeight = 40;
              const nodeWidth = 110;
              const columnGap = 60;
              const rowGap = 10;
              
              // Position map: location ID -> {x, y, width, height}
              const positions = new Map<string, {x: number, y: number, width: number, height: number}>();
              
              // Position factories
              let xOffset = 0;
              cellData.factories.forEach((loc, idx) => {
                positions.set(loc.id, {
                  x: xOffset,
                  y: idx * (nodeHeight + rowGap),
                  width: nodeWidth,
                  height: nodeHeight,
                });
              });
              
              // Position hubs
              xOffset = nodeWidth + columnGap;
              cellData.hubs.forEach((loc, idx) => {
                positions.set(loc.id, {
                  x: xOffset,
                  y: idx * (nodeHeight + rowGap),
                  width: nodeWidth,
                  height: nodeHeight,
                });
              });
              
              // Position depots
              xOffset = (nodeWidth + columnGap) * 2;
              cellData.depots.forEach((loc, idx) => {
                positions.set(loc.id, {
                  x: xOffset,
                  y: idx * (nodeHeight + rowGap),
                  width: nodeWidth,
                  height: nodeHeight,
                });
              });
              
              // Calculate total height
              const maxNodes = Math.max(cellData.factories.length, cellData.hubs.length, cellData.depots.length);
              const totalHeight = maxNodes * (nodeHeight + rowGap) + 20;

              return (
                <div key={`${region.id}-${category.id}`} className="border-2 border-border rounded-lg p-6 bg-card relative" style={{ minHeight: `${totalHeight}px` }}>
                  {!hasLocations ? (
                    <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
                      No routes configured
                    </div>
                  ) : (
                    <div className="relative w-full h-full">
                      {/* SVG layer for connection lines */}
                      <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ zIndex: 0 }}>
                        <defs>
                          <marker
                            id={`arrowhead-${region.id}-${category.id}`}
                            markerWidth="10"
                            markerHeight="10"
                            refX="9"
                            refY="3"
                            orient="auto"
                            markerUnits="strokeWidth"
                          >
                            <path d="M0,0 L0,6 L9,3 z" fill="hsl(var(--primary))" />
                          </marker>
                        </defs>
                        {cellData.routes.map((route) => {
                          const fromPos = positions.get(route.fromLocationId);
                          const toPos = positions.get(route.toLocationId);
                          
                          if (!fromPos || !toPos) return null;
                          
                          // Start from right edge of source, end at left edge of target
                          const x1 = fromPos.x + fromPos.width;
                          const y1 = fromPos.y + (fromPos.height / 2);
                          const x2 = toPos.x;
                          const y2 = toPos.y + (toPos.height / 2);
                          
                          // Create curved path
                          const midX = (x1 + x2) / 2;
                          const pathD = `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;
                          
                          return (
                            <g key={route.id}>
                              <path
                                d={pathD}
                                stroke="hsl(var(--primary))"
                                strokeWidth="2"
                                fill="none"
                                opacity="0.7"
                                markerEnd={`url(#arrowhead-${region.id}-${category.id})`}
                              />
                            </g>
                          );
                        })}
                      </svg>
                      
                      {/* Location badges positioned absolutely */}
                      <div className="relative" style={{ zIndex: 1 }}>
                        {/* Factories */}
                        {cellData.factories.map(factory => {
                          const pos = positions.get(factory.id)!;
                          return (
                            <div
                              key={factory.id}
                              className={`${COLORS.factory} rounded-md px-3 py-2 text-center text-xs font-medium absolute`}
                              style={{
                                left: `${pos.x}px`,
                                top: `${pos.y}px`,
                                width: `${pos.width}px`,
                                height: `${pos.height}px`,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              {truncateName(factory.name)}
                            </div>
                          );
                        })}

                        {/* Hubs */}
                        {cellData.hubs.map(hub => {
                          const pos = positions.get(hub.id)!;
                          return (
                            <div
                              key={hub.id}
                              className={`${COLORS.hub} rounded-md px-3 py-2 text-center text-xs font-medium absolute`}
                              style={{
                                left: `${pos.x}px`,
                                top: `${pos.y}px`,
                                width: `${pos.width}px`,
                                height: `${pos.height}px`,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              {truncateName(hub.name)}
                            </div>
                          );
                        })}

                        {/* Depots */}
                        {cellData.depots.map(depot => {
                          const pos = positions.get(depot.id)!;
                          return (
                            <div
                              key={depot.id}
                              className={`${COLORS.depot} rounded-md px-3 py-2 text-center text-xs font-medium absolute`}
                              style={{
                                left: `${pos.x}px`,
                                top: `${pos.y}px`,
                                width: `${pos.width}px`,
                                height: `${pos.height}px`,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              {truncateName(depot.name)}
                            </div>
                          );
                        })}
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
