import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Pencil, Save, X, ArrowRight } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Route, Location } from "@shared/schema";

interface RoutesStepProps {
  gameId: string;
  routes: Route[];
  locations: Location[];
}

export default function RoutesStep({ gameId, routes, locations }: RoutesStepProps) {
  const { toast } = useToast();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<Route>>({});

  const updateMutation = useMutation({
    mutationFn: async (data: { id: string; updates: Partial<Route> }) => {
      return apiRequest('PATCH', `/api/routes/${data.id}`, data.updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'routes'] });
      setEditingId(null);
      setEditForm({});
      toast({
        title: "Route updated",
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

  const handleEdit = (route: Route) => {
    setEditingId(route.id);
    setEditForm(route);
  };

  const handleSave = (id: string) => {
    updateMutation.mutate({ id, updates: editForm });
  };

  const handleCancel = () => {
    setEditingId(null);
    setEditForm({});
  };

  const getLocationName = (locationId: string) => {
    return locations.find(l => l.id === locationId)?.name || 'Unknown';
  };

  const getLocationType = (locationId: string) => {
    return locations.find(l => l.id === locationId)?.type || '';
  };

  return (
    <div className="space-y-6">
      <div className="bg-muted/50 p-4 rounded-lg">
        <p className="text-sm text-muted-foreground">
          Review and customize transportation routes connecting factories, hubs, and depots. Each route has specific costs and efficiency ratings for different truck sizes.
        </p>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="border rounded-lg p-4">
          <p className="text-sm text-muted-foreground mb-1">Total Routes</p>
          <p className="text-2xl font-bold">{routes.length}</p>
        </div>
        <div className="border rounded-lg p-4">
          <p className="text-sm text-muted-foreground mb-1">Avg 30P Truck Cost</p>
          <p className="text-2xl font-bold">
            ${routes.length > 0 
              ? Math.round(routes.reduce((sum, r) => sum + r.truck30Cost, 0) / routes.length)
              : 0}
          </p>
        </div>
        <div className="border rounded-lg p-4">
          <p className="text-sm text-muted-foreground mb-1">Avg 60P Truck Cost</p>
          <p className="text-2xl font-bold">
            ${routes.length > 0 
              ? Math.round(routes.reduce((sum, r) => sum + r.truck60Cost, 0) / routes.length)
              : 0}
          </p>
        </div>
      </div>

      {/* Routes Table */}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>From</TableHead>
            <TableHead></TableHead>
            <TableHead>To</TableHead>
            <TableHead>Lead Time (TDPs)</TableHead>
            <TableHead>30P Cost</TableHead>
            <TableHead>30P Efficiency</TableHead>
            <TableHead>60P Cost</TableHead>
            <TableHead>60P Efficiency</TableHead>
            <TableHead className="w-[100px]">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {routes.map((route) => (
            <TableRow key={route.id}>
              <TableCell>
                <div>
                  <span className="font-medium">{getLocationName(route.fromLocationId)}</span>
                  <Badge variant="outline" className="ml-2 capitalize text-xs">
                    {getLocationType(route.fromLocationId)}
                  </Badge>
                </div>
              </TableCell>
              <TableCell>
                <ArrowRight className="h-4 w-4 text-muted-foreground" />
              </TableCell>
              <TableCell>
                <div>
                  <span className="font-medium">{getLocationName(route.toLocationId)}</span>
                  <Badge variant="outline" className="ml-2 capitalize text-xs">
                    {getLocationType(route.toLocationId)}
                  </Badge>
                </div>
              </TableCell>
              <TableCell>
                {editingId === route.id ? (
                  <Input
                    type="number"
                    value={editForm.leadTimeTDPs || 0}
                    onChange={(e) => setEditForm({ ...editForm, leadTimeTDPs: parseInt(e.target.value) })}
                    className="h-8 w-20"
                  />
                ) : (
                  route.leadTimeTDPs
                )}
              </TableCell>
              <TableCell>
                {editingId === route.id ? (
                  <Input
                    type="number"
                    step="10"
                    value={editForm.truck30Cost || 0}
                    onChange={(e) => setEditForm({ ...editForm, truck30Cost: parseFloat(e.target.value) })}
                    className="h-8"
                  />
                ) : (
                  `$${route.truck30Cost}`
                )}
              </TableCell>
              <TableCell>
                {editingId === route.id ? (
                  <Input
                    type="number"
                    step="0.01"
                    value={editForm.truck30Efficiency || 0}
                    onChange={(e) => setEditForm({ ...editForm, truck30Efficiency: parseFloat(e.target.value) })}
                    className="h-8 w-20"
                  />
                ) : (
                  `${(route.truck30Efficiency * 100).toFixed(0)}%`
                )}
              </TableCell>
              <TableCell>
                {editingId === route.id ? (
                  <Input
                    type="number"
                    step="10"
                    value={editForm.truck60Cost || 0}
                    onChange={(e) => setEditForm({ ...editForm, truck60Cost: parseFloat(e.target.value) })}
                    className="h-8"
                  />
                ) : (
                  `$${route.truck60Cost}`
                )}
              </TableCell>
              <TableCell>
                {editingId === route.id ? (
                  <Input
                    type="number"
                    step="0.01"
                    value={editForm.truck60Efficiency || 0}
                    onChange={(e) => setEditForm({ ...editForm, truck60Efficiency: parseFloat(e.target.value) })}
                    className="h-8 w-20"
                  />
                ) : (
                  `${(route.truck60Efficiency * 100).toFixed(0)}%`
                )}
              </TableCell>
              <TableCell>
                {editingId === route.id ? (
                  <div className="flex gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => handleSave(route.id)}
                      disabled={updateMutation.isPending}
                      data-testid={`button-save-route-${route.id}`}
                    >
                      <Save className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={handleCancel}
                      data-testid={`button-cancel-route-${route.id}`}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ) : (
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => handleEdit(route)}
                    data-testid={`button-edit-route-${route.id}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {routes.length === 0 && (
        <div className="text-center py-8 text-muted-foreground">
          No routes configured yet. Supply chain seeding may be in progress.
        </div>
      )}
    </div>
  );
}
