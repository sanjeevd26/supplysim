import { useState } from 'react';
import { useParams } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Plus, Network as NetworkIcon, Table as TableIcon } from 'lucide-react';
import MatrixNetworkDiagram from '@/components/MatrixNetworkDiagram';
import RoutesTable from '@/components/RoutesTable';
import AddRouteDialog from '@/components/AddRouteDialog';
import AddLocationDialog from '@/components/AddLocationDialog';
import type { Location, Route, Product, ProductionLine, Category, Region } from '@shared/schema';

export default function Network() {
  const { gameId } = useParams<{ gameId: string }>();
  const [showAddRoute, setShowAddRoute] = useState(false);
  const [showAddLocation, setShowAddLocation] = useState(false);

  const { data: game } = useQuery({
    queryKey: ['/api/games', gameId],
  });

  const { data: locations = [] } = useQuery<Location[]>({
    queryKey: ['/api/games', gameId, 'locations'],
    enabled: !!gameId,
  });

  const { data: routes = [] } = useQuery<Route[]>({
    queryKey: ['/api/games', gameId, 'routes'],
    enabled: !!gameId,
  });

  const { data: products = [] } = useQuery<Product[]>({
    queryKey: ['/api/games', gameId, 'products'],
    enabled: !!gameId,
  });

  const { data: productionLines = [] } = useQuery<ProductionLine[]>({
    queryKey: ['/api/games', gameId, 'production-lines'],
    enabled: !!gameId,
  });

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ['/api/games', gameId, 'categories'],
    enabled: !!gameId,
  });

  const { data: regions = [] } = useQuery<Region[]>({
    queryKey: ['/api/games', gameId, 'regions'],
    enabled: !!gameId,
  });

  if (!gameId || !game) {
    return <div>Loading...</div>;
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Network Management</h1>
          <p className="text-muted-foreground mt-1">
            Manage your supply chain network - locations and routes
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            onClick={() => setShowAddLocation(true)}
            data-testid="button-add-location"
          >
            <Plus className="h-4 w-4 mr-2" />
            Add Location
          </Button>
          <Button
            onClick={() => setShowAddRoute(true)}
            data-testid="button-add-route"
          >
            <Plus className="h-4 w-4 mr-2" />
            Add Route
          </Button>
        </div>
      </div>

      {/* Network Diagram */}
      <Card>
        <CardHeader>
          <CardTitle>Distribution Network</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <MatrixNetworkDiagram
            locations={locations}
            routes={routes}
            products={products}
            productionLines={productionLines}
            categories={categories}
            regions={regions}
          />
        </CardContent>
      </Card>

      {/* Routes Table */}
      <Card>
        <CardHeader>
          <CardTitle>Routes Management</CardTitle>
        </CardHeader>
        <CardContent>
          <RoutesTable
            gameId={gameId}
            routes={routes}
            locations={locations}
            regions={regions}
            categories={categories}
          />
        </CardContent>
      </Card>

      <AddRouteDialog
        open={showAddRoute}
        onOpenChange={setShowAddRoute}
        gameId={gameId}
        locations={locations}
      />

      <AddLocationDialog
        open={showAddLocation}
        onOpenChange={setShowAddLocation}
        gameId={gameId}
        regions={regions}
        existingLocations={locations}
      />
    </div>
  );
}
