import { useState } from "react";
import { Card } from "@/components/ui/card";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { Info } from "lucide-react";
import type { Location, Route, Product, ProductionLine, Category, Region } from "@shared/schema";

interface NetworkDiagramProps {
  locations: Location[];
  routes: Route[];
  products: Product[];
  productionLines: ProductionLine[];
  categories: Category[];
  regions: Region[];
}

export default function NetworkDiagram({ locations, routes, products, productionLines, categories, regions }: NetworkDiagramProps) {
  const [selectedLocationId, setSelectedLocationId] = useState<string | null>(null);
  const [hoveredRouteId, setHoveredRouteId] = useState<string | null>(null);

  // Group locations by region
  const regionMap = new Map(regions.map(r => [r.id, r]));
  
  // Determine which region is developed (Novaria) vs emerging (Lalaland)
  const sortedRegions = [...regions].sort((a, b) => {
    if (a.marketType === 'developed' && b.marketType !== 'developed') return -1;
    if (a.marketType !== 'developed' && b.marketType === 'developed') return 1;
    return 0;
  });
  
  const novariaRegion = sortedRegions[0];
  const lalalandRegion = sortedRegions[1];

  // Get category IDs
  const personalCareCategory = categories.find(c => c.name === 'Personal Care');
  const nutritionCategory = categories.find(c => c.name === 'Nutrition');

  // Get products for a factory from production lines
  const getFactoryProducts = (factory: Location) => {
    const factoryPLs = productionLines.filter(pl => pl.factoryId === factory.id);
    const productIds = new Set<string>();
    factoryPLs.forEach(pl => pl.productIds.forEach(pid => productIds.add(pid)));
    return products.filter(p => productIds.has(p.id));
  };

  // Get factories by region and category
  const getFactoriesByRegionAndCategory = (regionId: string, categoryId: string) => {
    return locations
      .filter(l => l.type === 'factory' && l.regionId === regionId)
      .filter(factory => {
        const factoryProducts = getFactoryProducts(factory);
        return factoryProducts.some(p => p.categoryId === categoryId);
      });
  };

  // Get locations by region and type
  const getLocationsByRegionAndType = (regionId: string, type: string) => {
    return locations.filter(l => l.regionId === regionId && l.type === type);
  };

  // Get routes for a specific connection (from -> to)
  const getRoutesForConnection = (fromLocations: Location[], toLocations: Location[]) => {
    const fromIds = new Set(fromLocations.map(l => l.id));
    const toIds = new Set(toLocations.map(l => l.id));
    return routes.filter(r => fromIds.has(r.fromLocationId) && toIds.has(r.toLocationId));
  };

  // Check if a route is highlighted
  const isRouteHighlighted = (route: Route) => {
    if (hoveredRouteId === route.id) return true;
    if (selectedLocationId) {
      return route.fromLocationId === selectedLocationId || route.toLocationId === selectedLocationId;
    }
    return false;
  };

  // Get location name
  const getLocationName = (locationId: string) => {
    return locations.find(l => l.id === locationId)?.name || 'Unknown';
  };

  const LocationBox = ({ location, type, products: locationProducts }: { location: Location, type: string, products?: Product[] }) => {
    const isSelected = selectedLocationId === location.id;
    const hasConnectedRoutes = routes.some(r => r.fromLocationId === location.id || r.toLocationId === location.id);
    
    const bgColor = type === 'factory' 
      ? 'bg-[#8B6914]' 
      : type === 'hub' 
      ? 'bg-[#8B4513]'
      : 'bg-[#4A5568]';
    
    return (
      <div 
        className={`${bgColor} text-white px-3 py-2 rounded shadow-sm min-w-[120px] transition-all cursor-pointer ${
          isSelected ? 'ring-2 ring-primary ring-offset-2' : 'hover-elevate active-elevate-2'
        }`}
        onClick={() => setSelectedLocationId(isSelected ? null : location.id)}
        data-testid={`location-${location.id}`}
      >
        <div className="font-semibold text-sm flex items-center gap-1">
          {location.name}
          {hasConnectedRoutes && <Info className="h-3 w-3 opacity-70" />}
        </div>
        {locationProducts && locationProducts.length > 0 && (
          <div className="text-xs mt-1 opacity-90">
            {locationProducts.map(p => p.name).join(', ')}
          </div>
        )}
      </div>
    );
  };

  const RouteDetailsContent = ({ routes: detailRoutes }: { routes: Route[] }) => (
    <div className="space-y-3">
      <h4 className="font-semibold text-sm">Transportation Routes</h4>
      {detailRoutes.map((route, idx) => (
        <div key={route.id} className={`space-y-2 ${idx > 0 ? 'pt-3 border-t' : ''}`}>
          <div className="text-xs font-medium">
            {getLocationName(route.fromLocationId)} → {getLocationName(route.toLocationId)}
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <span className="text-muted-foreground">Lead Time:</span>
              <span className="ml-1 font-medium">{route.leadTimeTDPs} TDPs</span>
            </div>
            <div>
              <span className="text-muted-foreground">30T Cost:</span>
              <span className="ml-1 font-medium">${route.truck30Cost}</span>
            </div>
            <div>
              <span className="text-muted-foreground">60T Cost:</span>
              <span className="ml-1 font-medium">${route.truck60Cost}</span>
            </div>
            <div>
              <span className="text-muted-foreground">30T Eff:</span>
              <span className="ml-1 font-medium">{(route.truck30Efficiency * 100).toFixed(0)}%</span>
            </div>
            <div>
              <span className="text-muted-foreground">60T Eff:</span>
              <span className="ml-1 font-medium">{(route.truck60Efficiency * 100).toFixed(0)}%</span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );

  const RouteArrow = ({ fromLocations, toLocations }: { fromLocations: Location[], toLocations: Location[] }) => {
    const connectionRoutes = getRoutesForConnection(fromLocations, toLocations);
    
    if (connectionRoutes.length === 0) {
      return (
        <div className="flex items-center">
          <svg className="w-6 h-6 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </div>
      );
    }

    const isHighlighted = connectionRoutes.some(r => isRouteHighlighted(r));

    const arrowElement = (
      <div 
        className={`flex items-center cursor-pointer transition-all ${
          isHighlighted ? 'scale-125' : 'hover:scale-110'
        }`}
        onMouseEnter={() => setHoveredRouteId(connectionRoutes[0]?.id || null)}
        onMouseLeave={() => setHoveredRouteId(null)}
        data-testid={`route-arrow-${fromLocations[0]?.id}-${toLocations[0]?.id}`}
      >
        <svg 
          className={`w-6 h-6 ${isHighlighted ? 'text-primary' : 'text-foreground'}`} 
          fill="none" 
          stroke="currentColor" 
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={isHighlighted ? 3 : 2} d="M9 5l7 7-7 7" />
        </svg>
        {connectionRoutes.length > 1 && (
          <Badge variant="secondary" className="ml-1 h-4 px-1 text-xs">
            {connectionRoutes.length}
          </Badge>
        )}
      </div>
    );

    return (
      <HoverCard openDelay={200} closeDelay={100}>
        <Popover>
          <HoverCardTrigger asChild>
            <PopoverTrigger asChild>
              {arrowElement}
            </PopoverTrigger>
          </HoverCardTrigger>
          <HoverCardContent className="w-80" data-testid={`route-hover-${connectionRoutes[0]?.id}`}>
            <RouteDetailsContent routes={connectionRoutes} />
          </HoverCardContent>
          <PopoverContent className="w-80" data-testid={`route-details-${connectionRoutes[0]?.id}`}>
            <RouteDetailsContent routes={connectionRoutes} />
          </PopoverContent>
        </Popover>
      </HoverCard>
    );
  };

  const NetworkCell = ({ regionId, categoryId, categoryName }: { regionId: string, categoryId: string, categoryName: string }) => {
    const factories = getFactoriesByRegionAndCategory(regionId, categoryId);
    const hubs = getLocationsByRegionAndType(regionId, 'hub');
    const depots = getLocationsByRegionAndType(regionId, 'depot');

    return (
      <div className="border-2 border-border p-4 bg-background">
        <div className="flex gap-4">
          {/* Factories */}
          <div className="flex-1 space-y-2">
            {factories.map(factory => {
              const factoryProducts = getFactoryProducts(factory);
              return (
                <div key={factory.id}>
                  <div className="text-xs text-muted-foreground mb-1">
                    {factoryProducts.map(p => p.name).join(', ')}
                  </div>
                  <LocationBox location={factory} type="factory" />
                </div>
              );
            })}
          </div>

          {/* Factory -> Hub Arrow */}
          <div className="flex items-center">
            <RouteArrow fromLocations={factories} toLocations={hubs} />
          </div>

          {/* Hubs */}
          <div className="flex-1 space-y-2 flex flex-col justify-center">
            {hubs.map(hub => (
              <LocationBox key={hub.id} location={hub} type="hub" />
            ))}
          </div>

          {/* Hub -> Depot Arrow */}
          <div className="flex items-center">
            <RouteArrow fromLocations={hubs} toLocations={depots} />
          </div>

          {/* Depots */}
          <div className="flex-1 space-y-2 flex flex-col justify-center">
            {depots.map(depot => (
              <LocationBox key={depot.id} location={depot} type="depot" />
            ))}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex gap-6 justify-between items-center text-sm">
        <div className="text-muted-foreground text-xs">
          {selectedLocationId ? (
            <span>
              Showing routes connected to <span className="font-semibold">{getLocationName(selectedLocationId)}</span>
              {' '}• Click location again to clear
            </span>
          ) : (
            'Click on locations to highlight connected routes • Hover over arrows for route details'
          )}
        </div>
        <div className="flex gap-6 items-center">
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 bg-[#8B6914] border border-[#6B5010] rounded"></div>
            <span className="font-medium">Factory</span>
            <span className="text-xs text-muted-foreground ml-1">Production Only</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 bg-[#8B4513] border border-[#6B3010] rounded"></div>
            <span className="font-medium">Hub</span>
            <span className="text-xs text-muted-foreground ml-1">Inventory Only</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 bg-[#4A5568] border border-[#3A4558] rounded"></div>
            <span className="font-medium">Depot</span>
            <span className="text-xs text-muted-foreground ml-1">Inventory & Sales</span>
          </div>
        </div>
      </div>

      <div className="border-2 border-border rounded-lg p-6 bg-card">
        <h2 className="text-3xl font-bold text-center mb-6">Distribution Network</h2>
        
        <div className="grid grid-cols-[auto_1fr_1fr] gap-4">
          {/* Header Row */}
          <div></div>
          <div className="border-2 border-border bg-accent p-3">
            <h3 className="text-xl font-bold text-center">{novariaRegion?.name.toUpperCase() || 'NOVARIA'}</h3>
          </div>
          <div className="border-2 border-border bg-accent p-3">
            <h3 className="text-xl font-bold text-center">{lalalandRegion?.name.toUpperCase() || 'LALALAND'}</h3>
          </div>

          {/* Personal Care Row */}
          {personalCareCategory && (
            <>
              <div className="flex items-center justify-center">
                <div className="bg-primary text-primary-foreground px-2 py-6 rounded font-bold whitespace-nowrap" style={{ writingMode: 'vertical-rl', textOrientation: 'mixed' }}>
                  PERSONAL CARE
                </div>
              </div>
              <NetworkCell regionId={novariaRegion.id} categoryId={personalCareCategory.id} categoryName="Personal Care" />
              <NetworkCell regionId={lalalandRegion.id} categoryId={personalCareCategory.id} categoryName="Personal Care" />
            </>
          )}

          {/* Nutrition Row */}
          {nutritionCategory && (
            <>
              <div className="flex items-center justify-center">
                <div className="bg-secondary text-secondary-foreground px-2 py-6 rounded font-bold whitespace-nowrap" style={{ writingMode: 'vertical-rl', textOrientation: 'mixed' }}>
                  NUTRITION
                </div>
              </div>
              <NetworkCell regionId={novariaRegion.id} categoryId={nutritionCategory.id} categoryName="Nutrition" />
              <NetworkCell regionId={lalalandRegion.id} categoryId={nutritionCategory.id} categoryName="Nutrition" />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
