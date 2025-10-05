import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Edit, Save, X, Trash2, ArrowRight } from 'lucide-react';
import EditRouteEndpointsDialog from '@/components/EditRouteEndpointsDialog';
import type { Route, Location } from '@shared/schema';

interface RoutesTableProps {
  gameId: string;
  routes: Route[];
  locations: Location[];
}

export default function RoutesTable({ gameId, routes, locations }: RoutesTableProps) {
  const { toast } = useToast();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<Route>>({});
  const [editingEndpoints, setEditingEndpoints] = useState<string | null>(null);

  const getLocationName = (id: string) => {
    return locations.find(l => l.id === id)?.name || 'Unknown';
  };

  const getLocationType = (id: string) => {
    return locations.find(l => l.id === id)?.type || 'unknown';
  };

  const updateRouteMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Route> }) => {
      const res = await apiRequest('PATCH', `/api/routes/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'routes'] });
      toast({ title: 'Route updated successfully' });
      setEditingId(null);
      setEditForm({});
    },
    onError: () => {
      toast({
        title: 'Failed to update route',
        variant: 'destructive',
      });
    },
  });

  const deleteRouteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest('DELETE', `/api/routes/${id}`, {});
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'routes'] });
      toast({ title: 'Route deleted successfully' });
    },
    onError: () => {
      toast({
        title: 'Failed to delete route',
        variant: 'destructive',
      });
    },
  });

  const handleEdit = (route: Route) => {
    setEditingId(route.id);
    setEditForm(route);
  };

  const handleSave = () => {
    if (editingId && editForm) {
      updateRouteMutation.mutate({ id: editingId, data: editForm });
    }
  };

  const handleCancel = () => {
    setEditingId(null);
    setEditForm({});
  };

  const handleDelete = (id: string) => {
    if (confirm('Are you sure you want to delete this route?')) {
      deleteRouteMutation.mutate(id);
    }
  };

  return (
    <>
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>From</TableHead>
              <TableHead className="w-12"></TableHead>
              <TableHead>To</TableHead>
              <TableHead>Lead Time (TDPs)</TableHead>
              <TableHead>30-Pallet Cost</TableHead>
              <TableHead>30-Pallet Efficiency</TableHead>
              <TableHead>60-Pallet Cost</TableHead>
              <TableHead>60-Pallet Efficiency</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {routes.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="text-center text-muted-foreground">
                  No routes configured
                </TableCell>
              </TableRow>
            ) : (
              routes.map((route) => (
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
                        data-testid={`input-leadtime-${route.id}`}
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
                        data-testid={`input-truck30cost-${route.id}`}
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
                        data-testid={`input-truck30eff-${route.id}`}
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
                        data-testid={`input-truck60cost-${route.id}`}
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
                        data-testid={`input-truck60eff-${route.id}`}
                      />
                    ) : (
                      `${(route.truck60Efficiency * 100).toFixed(0)}%`
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      {editingId === route.id ? (
                        <>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={handleSave}
                            disabled={updateRouteMutation.isPending}
                            data-testid={`button-save-${route.id}`}
                          >
                            <Save className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={handleCancel}
                            data-testid={`button-cancel-${route.id}`}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleEdit(route)}
                            data-testid={`button-edit-${route.id}`}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setEditingEndpoints(route.id)}
                            data-testid={`button-edit-endpoints-${route.id}`}
                          >
                            <ArrowRight className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDelete(route.id)}
                            disabled={deleteRouteMutation.isPending}
                            data-testid={`button-delete-${route.id}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {editingEndpoints && (
        <EditRouteEndpointsDialog
          open={!!editingEndpoints}
          onOpenChange={(open) => !open && setEditingEndpoints(null)}
          route={routes.find(r => r.id === editingEndpoints)!}
          locations={locations}
          gameId={gameId}
        />
      )}
    </>
  );
}
