import { Card } from "@/components/ui/card";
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

  const LocationBox = ({ location, type, products: locationProducts }: { location: Location, type: string, products?: Product[] }) => {
    const bgColor = type === 'factory' 
      ? 'bg-[#8B6914] hover-elevate active-elevate-2' 
      : type === 'hub' 
      ? 'bg-[#8B4513] hover-elevate active-elevate-2'
      : 'bg-[#4A5568] hover-elevate active-elevate-2';
    
    return (
      <div className={`${bgColor} text-white px-3 py-2 rounded shadow-sm min-w-[120px]`}>
        <div className="font-semibold text-sm">{location.name}</div>
        {locationProducts && locationProducts.length > 0 && (
          <div className="text-xs mt-1 opacity-90">
            {locationProducts.map(p => p.name).join(', ')}
          </div>
        )}
      </div>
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

          {/* Arrow */}
          <div className="flex items-center">
            <svg className="w-6 h-6 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </div>

          {/* Hubs */}
          <div className="flex-1 space-y-2 flex flex-col justify-center">
            {hubs.map(hub => (
              <LocationBox key={hub.id} location={hub} type="hub" />
            ))}
          </div>

          {/* Arrow */}
          <div className="flex items-center">
            <svg className="w-6 h-6 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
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
      <div className="flex gap-6 justify-end items-center text-sm">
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
