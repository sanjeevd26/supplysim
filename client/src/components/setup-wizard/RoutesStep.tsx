import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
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
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Trash2, Pencil, Save, X, ArrowRight, ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useTableSort } from "@/hooks/use-table-sort";
import { insertRouteSchema, type Route, type Location } from "@shared/schema";

const routeFormSchema = insertRouteSchema.omit({ gameId: true }).extend({
  fromLocationId: z.string().min(1, "From location is required"),
  toLocationId: z.string().min(1, "To location is required"),
  leadTimeTDPs: z.number().min(1, "Lead time must be at least 1 TDP").max(10, "Lead time must be at most 10 TDPs"),
  truck30Cost: z.number().min(0, "Cost must be non-negative"),
  truck60Cost: z.number().min(0, "Cost must be non-negative"),
  truck30Efficiency: z.number().min(0).max(1, "Efficiency must be between 0 and 1"),
  truck60Efficiency: z.number().min(0).max(1, "Efficiency must be between 0 and 1"),
});

type RouteFormValues = z.infer<typeof routeFormSchema>;

interface RoutesStepProps {
  gameId: string;
  routes: Route[];
  locations: Location[];
}

export default function RoutesStep({ gameId, routes, locations }: RoutesStepProps) {
  const { toast } = useToast();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<Route>>({});
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [selectedRoute, setSelectedRoute] = useState<Route | null>(null);
  
  const { sortedData, handleSort, getSortIcon } = useTableSort(routes);

  const form = useForm<RouteFormValues>({
    resolver: zodResolver(routeFormSchema),
    defaultValues: {
      fromLocationId: "",
      toLocationId: "",
      leadTimeTDPs: 1,
      truck30Cost: 500,
      truck60Cost: 800,
      truck30Efficiency: 0.95,
      truck60Efficiency: 0.90,
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: RouteFormValues) => {
      return apiRequest('POST', `/api/games/${gameId}/routes`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'routes'] });
      setIsCreateDialogOpen(false);
      form.reset();
      toast({
        title: "Route Created",
        description: "Transportation route has been created successfully",
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message || "Failed to create route",
      });
    },
  });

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

  const deleteMutation = useMutation({
    mutationFn: async (routeId: string) => {
      return apiRequest('DELETE', `/api/routes/${routeId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'routes'] });
      setIsDeleteDialogOpen(false);
      setSelectedRoute(null);
      toast({
        title: "Route Deleted",
        description: "Transportation route has been deleted successfully",
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message || "Failed to delete route",
      });
    },
  });

  const handleCreate = () => {
    form.reset({
      fromLocationId: "",
      toLocationId: "",
      leadTimeTDPs: 1,
      truck30Cost: 500,
      truck60Cost: 800,
      truck30Efficiency: 0.95,
      truck60Efficiency: 0.90,
    });
    setIsCreateDialogOpen(true);
  };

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

  const handleDelete = (route: Route) => {
    setSelectedRoute(route);
    setIsDeleteDialogOpen(true);
  };

  const onSubmit = (data: RouteFormValues) => {
    createMutation.mutate(data);
  };

  const getLocationName = (locationId: string) => {
    return locations.find(l => l.id === locationId)?.name || 'Unknown';
  };

  const getLocationType = (locationId: string) => {
    return locations.find(l => l.id === locationId)?.type || '';
  };

  const SortIcon = ({ column }: { column: keyof Route }) => {
    const sortIcon = getSortIcon(column);
    if (!sortIcon) return <ArrowUpDown className="h-4 w-4 ml-1 opacity-30" />;
    return sortIcon === 'asc' ? (
      <ArrowUp className="h-4 w-4 ml-1" />
    ) : (
      <ArrowDown className="h-4 w-4 ml-1" />
    );
  };

  const SortableHeader = ({ column, children }: { column: keyof Route; children: React.ReactNode }) => (
    <TableHead>
      <button
        onClick={() => handleSort(column)}
        className="flex items-center hover:text-foreground transition-colors"
        data-testid={`sort-${String(column)}`}
      >
        {children}
        <SortIcon column={column} />
      </button>
    </TableHead>
  );

  // Group locations by type for easier selection
  const factories = locations.filter(l => l.type === 'factory');
  const hubs = locations.filter(l => l.type === 'hub');
  const depots = locations.filter(l => l.type === 'depot');

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start gap-4">
        <div className="bg-muted/50 p-4 rounded-lg flex-1">
          <p className="text-sm text-muted-foreground">
            Review and customize transportation routes connecting factories, hubs, and depots. Each route has specific costs and efficiency ratings for different truck sizes.
          </p>
        </div>
        <Button onClick={handleCreate} data-testid="button-add-route">
          <Plus className="mr-2 h-4 w-4" />
          Add Route
        </Button>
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
            <SortableHeader column="fromLocationId">From</SortableHeader>
            <TableHead></TableHead>
            <SortableHeader column="toLocationId">To</SortableHeader>
            <SortableHeader column="leadTimeTDPs">Lead Time (TDPs)</SortableHeader>
            <SortableHeader column="truck30Cost">30P Cost</SortableHeader>
            <SortableHeader column="truck30Efficiency">30P Efficiency</SortableHeader>
            <SortableHeader column="truck60Cost">60P Cost</SortableHeader>
            <SortableHeader column="truck60Efficiency">60P Efficiency</SortableHeader>
            <TableHead className="w-[100px]">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sortedData.map((route) => (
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
                  <div className="flex gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => handleEdit(route)}
                      data-testid={`button-edit-route-${route.id}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => handleDelete(route)}
                      data-testid={`button-delete-route-${route.id}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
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

      {/* Create Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Create New Route</DialogTitle>
            <DialogDescription>
              Add a new transportation route between locations
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="fromLocationId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>From Location</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-from-location">
                            <SelectValue placeholder="Select origin" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">Factories</div>
                          {factories.map(loc => (
                            <SelectItem key={loc.id} value={loc.id}>{loc.name}</SelectItem>
                          ))}
                          <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground mt-2">Hubs</div>
                          {hubs.map(loc => (
                            <SelectItem key={loc.id} value={loc.id}>{loc.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="toLocationId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>To Location</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-to-location">
                            <SelectValue placeholder="Select destination" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">Hubs</div>
                          {hubs.map(loc => (
                            <SelectItem key={loc.id} value={loc.id}>{loc.name}</SelectItem>
                          ))}
                          <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground mt-2">Depots</div>
                          {depots.map(loc => (
                            <SelectItem key={loc.id} value={loc.id}>{loc.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="leadTimeTDPs"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Lead Time (TDPs)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min={1}
                        max={10}
                        {...field}
                        onChange={(e) => field.onChange(parseInt(e.target.value))}
                        data-testid="input-lead-time"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="truck30Cost"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>30-Ton Truck Cost ($)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min={0}
                          step={10}
                          {...field}
                          onChange={(e) => field.onChange(parseFloat(e.target.value))}
                          data-testid="input-truck30-cost"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="truck60Cost"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>60-Ton Truck Cost ($)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min={0}
                          step={10}
                          {...field}
                          onChange={(e) => field.onChange(parseFloat(e.target.value))}
                          data-testid="input-truck60-cost"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="truck30Efficiency"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>30-Ton Truck Efficiency (0-1)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min={0}
                          max={1}
                          step={0.01}
                          {...field}
                          onChange={(e) => field.onChange(parseFloat(e.target.value))}
                          data-testid="input-truck30-efficiency"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="truck60Efficiency"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>60-Ton Truck Efficiency (0-1)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min={0}
                          max={1}
                          step={0.01}
                          {...field}
                          onChange={(e) => field.onChange(parseFloat(e.target.value))}
                          data-testid="input-truck60-efficiency"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsCreateDialogOpen(false)}
                  data-testid="button-cancel-create-route"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={createMutation.isPending}
                  data-testid="button-save-create-route"
                >
                  {createMutation.isPending ? 'Creating...' : 'Create Route'}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Route</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this route from{' '}
              <span className="font-semibold">{selectedRoute && getLocationName(selectedRoute.fromLocationId)}</span>
              {' '}to{' '}
              <span className="font-semibold">{selectedRoute && getLocationName(selectedRoute.toLocationId)}</span>?
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsDeleteDialogOpen(false);
                setSelectedRoute(null);
              }}
              data-testid="button-cancel-delete-route"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => selectedRoute && deleteMutation.mutate(selectedRoute.id)}
              disabled={deleteMutation.isPending}
              data-testid="button-confirm-delete-route"
            >
              {deleteMutation.isPending ? 'Deleting...' : 'Delete'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
