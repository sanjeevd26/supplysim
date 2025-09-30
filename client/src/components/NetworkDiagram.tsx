import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Factory, Warehouse, Store, ArrowRight } from "lucide-react";
import type { Location, Route, Product } from "@shared/schema";

interface NetworkDiagramProps {
  locations: Location[];
  routes: Route[];
  products: Product[];
}

export default function NetworkDiagram({ locations, routes, products }: NetworkDiagramProps) {
  // Group locations by region and type
  const locationsByRegion = locations.reduce((acc, loc) => {
    if (!acc[loc.regionId]) {
      acc[loc.regionId] = { factories: [], hubs: [], depots: [], regionName: '' };
    }
    acc[loc.regionId].regionName = loc.regionId; // Will be replaced with actual name
    if (loc.type === 'factory') acc[loc.regionId].factories.push(loc);
    else if (loc.type === 'hub') acc[loc.regionId].hubs.push(loc);
    else if (loc.type === 'depot') acc[loc.regionId].depots.push(loc);
    return acc;
  }, {} as Record<string, { factories: Location[], hubs: Location[], depots: Location[], regionName: string }>);

  const regions = Array.from(new Set(locations.map(l => l.regionId)));
  
  const getLocationIcon = (type: string) => {
    if (type === 'factory') return <Factory className="h-4 w-4" />;
    if (type === 'hub') return <Warehouse className="h-4 w-4" />;
    return <Store className="h-4 w-4" />;
  };

  const getLocationColor = (type: string) => {
    if (type === 'factory') return 'bg-yellow-700 dark:bg-yellow-800 text-white border-yellow-600 dark:border-yellow-700';
    if (type === 'hub') return 'bg-orange-700 dark:bg-orange-800 text-white border-orange-600 dark:border-orange-700';
    return 'bg-blue-700 dark:bg-blue-800 text-white border-blue-600 dark:border-blue-700';
  };

  // Get products for a factory by looking at location name patterns
  const getFactoryProducts = (factory: Location) => {
    const personalCareProducts = products.filter(p => ['Avion', 'Harmonia', 'Renara'].includes(p.name));
    const nutritionProducts = products.filter(p => ['SuperFuel', 'Nutron', 'VitaMax'].includes(p.name));
    
    if (['Riverton', 'Navanya'].includes(factory.name)) {
      return personalCareProducts.filter(p => ['Avion', 'Harmonia'].includes(p.name));
    } else if (['Virelia', 'Pimpor'].includes(factory.name)) {
      return personalCareProducts.filter(p => ['Avion', 'Renara'].includes(p.name));
    } else {
      return nutritionProducts;
    }
  };

  // Get routes from a location
  const getRoutesFrom = (locationId: string) => {
    return routes.filter(r => r.fromLocationId === locationId);
  };

  const RegionColumn = ({ regionId, title }: { regionId: string, title: string }) => {
    const locs = locationsByRegion[regionId];
    if (!locs) return null;

    const { factories, hubs, depots } = locs;

    return (
      <div className="flex-1 border-2 rounded-lg p-4">
        <h3 className="text-xl font-bold text-center mb-4 pb-2 border-b-2">{title}</h3>
        
        <div className="grid grid-cols-3 gap-4">
          {/* Factories Column */}
          <div className="space-y-3">
            {factories.map(factory => {
              const factoryProducts = getFactoryProducts(factory);
              const category = factoryProducts.length > 0 && factoryProducts[0].name
                ? ['Avion', 'Harmonia', 'Renara'].includes(factoryProducts[0].name)
                  ? 'PERSONAL CARE'
                  : 'NUTRITION'
                : '';
              const outboundRoutes = getRoutesFrom(factory.id);
              
              return (
                <div key={factory.id} className="space-y-2">
                  {category && (
                    <div className="mb-2 px-2 py-1 bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-100 text-xs font-semibold transform -rotate-90 origin-left w-32 h-6">
                      {category}
                    </div>
                  )}
                  <Card className={`p-3 ${getLocationColor('factory')}`}>
                    <div className="flex items-center gap-2 mb-2">
                      {getLocationIcon('factory')}
                      <span className="font-bold text-sm">{factory.name}</span>
                    </div>
                    <div className="text-xs space-y-1">
                      {factoryProducts.map(p => (
                        <div key={p.id} className="opacity-90">{p.name}</div>
                      ))}
                    </div>
                  </Card>
                  {outboundRoutes.length > 0 && (
                    <div className="pl-4 space-y-1">
                      {outboundRoutes.map(route => {
                        const toLocation = locations.find(l => l.id === route.toLocationId);
                        return (
                          <div key={route.id} className="flex items-center gap-1 text-xs text-muted-foreground">
                            <ArrowRight className="h-3 w-3" />
                            <span>{toLocation?.name || 'Unknown'}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Hubs Column */}
          <div className="space-y-3 flex flex-col justify-center">
            {hubs.map(hub => {
              const outboundRoutes = getRoutesFrom(hub.id);
              return (
                <div key={hub.id} className="space-y-2">
                  <Card className={`p-3 ${getLocationColor('hub')}`}>
                    <div className="flex items-center gap-2">
                      {getLocationIcon('hub')}
                      <span className="font-bold text-sm">{hub.name}</span>
                    </div>
                  </Card>
                  {outboundRoutes.length > 0 && (
                    <div className="pl-4 space-y-1">
                      {outboundRoutes.map(route => {
                        const toLocation = locations.find(l => l.id === route.toLocationId);
                        return (
                          <div key={route.id} className="flex items-center gap-1 text-xs text-muted-foreground">
                            <ArrowRight className="h-3 w-3" />
                            <span>{toLocation?.name || 'Unknown'}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Depots Column */}
          <div className="space-y-3 flex flex-col justify-center">
            {depots.map(depot => (
              <Card key={depot.id} className={`p-3 ${getLocationColor('depot')}`}>
                <div className="flex items-center gap-2">
                  {getLocationIcon('depot')}
                  <span className="font-bold text-sm">{depot.name}</span>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex gap-4 justify-center">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 bg-yellow-700 border border-yellow-600 rounded"></div>
          <span className="text-sm font-medium">Factory - Production Only</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 bg-orange-700 border border-orange-600 rounded"></div>
          <span className="text-sm font-medium">Hub - Inventory Only</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 bg-blue-700 border border-blue-600 rounded"></div>
          <span className="text-sm font-medium">Depot - Inventory & Sales</span>
        </div>
      </div>

      <div className="border-2 rounded-lg p-4 bg-card">
        <h2 className="text-2xl font-bold text-center mb-6">Distribution Network</h2>
        
        <div className="flex gap-4">
          {regions.map((regionId, idx) => {
            const regionName = locations.find(l => l.regionId === regionId)?.regionId;
            const title = idx === 0 ? 'NOVARIA' : 'LALALAND';
            return <RegionColumn key={regionId} regionId={regionId} title={title} />;
          })}
        </div>
      </div>

      {/* Routes Summary */}
      <Card className="p-4">
        <h3 className="font-semibold mb-3">Transportation Routes</h3>
        <div className="text-sm text-muted-foreground space-y-1">
          <div>Total Routes: <span className="font-medium text-foreground">{routes.length}</span></div>
          <div className="mt-2 text-xs">
            Routes connect factories → hubs → depots within each region, with lead times of 1-2 TDPs and varying truck capacities (30 or 60 pallets).
          </div>
        </div>
      </Card>
    </div>
  );
}
