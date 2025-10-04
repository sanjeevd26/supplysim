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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Pencil, Save, X, Factory, Warehouse, Store, ArrowUpDown, ArrowUp, ArrowDown, Plus, Trash2 } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useTableSort } from "@/hooks/use-table-sort";
import type { Location, Region } from "@shared/schema";

interface LocationsStepProps {
  gameId: string;
  locations: Location[];
  regions: Region[];
}

export default function LocationsStep({ gameId, locations, regions }: LocationsStepProps) {
  const { toast } = useToast();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<Location>>({});
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [newLocation, setNewLocation] = useState({
    name: '',
    type: 'factory' as 'factory' | 'hub' | 'depot',
    regionId: '',
    storageCostPerPalletPerTDP: 0,
  });
  const [filters, setFilters] = useState({
    name: '',
    type: '',
    region: '',
    storageCost: ''
  });

  const getRegionName = (regionId: string) => {
    return regions.find(r => r.id === regionId)?.name || 'Unknown';
  };

  // Apply filters before sorting
  const filteredLocations = locations.filter(location => {
    if (filters.name && !location.name.toLowerCase().includes(filters.name.toLowerCase())) return false;
    if (filters.type && !location.type.toLowerCase().includes(filters.type.toLowerCase())) return false;
    if (filters.region) {
      const regionName = getRegionName(location.regionId).toLowerCase();
      if (!regionName.includes(filters.region.toLowerCase())) return false;
    }
    if (filters.storageCost && !location.storageCostPerPalletPerTDP.toString().includes(filters.storageCost)) return false;
    return true;
  });
  
  const { sortedData, handleSort, getSortIcon } = useTableSort(filteredLocations);

  const createMutation = useMutation({
    mutationFn: async (data: typeof newLocation) => {
      return apiRequest('POST', `/api/games/${gameId}/locations`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'locations'] });
      setIsAddDialogOpen(false);
      setNewLocation({ name: '', type: 'factory', regionId: '', storageCostPerPalletPerTDP: 0 });
      toast({
        title: "Location created",
        description: "New location added successfully",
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

  const updateMutation = useMutation({
    mutationFn: async (data: { id: string; updates: Partial<Location> }) => {
      return apiRequest('PATCH', `/api/locations/${data.id}`, data.updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'locations'] });
      setEditingId(null);
      setEditForm({});
      toast({
        title: "Location updated",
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
    mutationFn: async (id: string) => {
      return apiRequest('DELETE', `/api/locations/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'locations'] });
      toast({
        title: "Location deleted",
        description: "Location removed successfully",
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

  const handleEdit = (location: Location) => {
    setEditingId(location.id);
    setEditForm(location);
  };

  const handleSave = (id: string) => {
    updateMutation.mutate({ id, updates: editForm });
  };

  const handleCancel = () => {
    setEditingId(null);
    setEditForm({});
  };

  const handleCreate = () => {
    if (!newLocation.name || !newLocation.regionId) {
      toast({
        title: "Validation error",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }
    createMutation.mutate(newLocation);
  };

  const handleDelete = (id: string) => {
    if (confirm('Are you sure you want to delete this location? This action cannot be undone.')) {
      deleteMutation.mutate(id);
    }
  };

  const getLocationIcon = (type: string) => {
    switch (type) {
      case 'factory': return <Factory className="h-4 w-4" />;
      case 'hub': return <Warehouse className="h-4 w-4" />;
      case 'depot': return <Store className="h-4 w-4" />;
      default: return null;
    }
  };

  const getLocationsByType = (type: string) => {
    return locations.filter(l => l.type === type);
  };

  const SortIcon = ({ column }: { column: keyof Location }) => {
    const sortIcon = getSortIcon(column);
    if (!sortIcon) return <ArrowUpDown className="h-4 w-4 ml-1 opacity-30" />;
    return sortIcon === 'asc' ? (
      <ArrowUp className="h-4 w-4 ml-1" />
    ) : (
      <ArrowDown className="h-4 w-4 ml-1" />
    );
  };

  const SortableHeader = ({ column, children }: { column: keyof Location; children: React.ReactNode }) => (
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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="bg-muted/50 p-4 rounded-lg flex-1">
          <p className="text-sm text-muted-foreground">
            Review and customize your supply chain network locations: factories (production), hubs (distribution centers), and depots (final storage).
          </p>
        </div>
        <Button
          onClick={() => setIsAddDialogOpen(true)}
          className="ml-4"
          data-testid="button-add-location"
        >
          <Plus className="h-4 w-4 mr-2" />
          Add Location
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="border rounded-lg p-4">
          <div className="flex items-center gap-2 mb-2">
            <Factory className="h-5 w-5 text-primary" />
            <h4 className="font-semibold">Factories</h4>
          </div>
          <p className="text-2xl font-bold">{getLocationsByType('factory').length}</p>
          <p className="text-xs text-muted-foreground">Production facilities</p>
        </div>
        <div className="border rounded-lg p-4">
          <div className="flex items-center gap-2 mb-2">
            <Warehouse className="h-5 w-5 text-primary" />
            <h4 className="font-semibold">Hubs</h4>
          </div>
          <p className="text-2xl font-bold">{getLocationsByType('hub').length}</p>
          <p className="text-xs text-muted-foreground">Distribution centers</p>
        </div>
        <div className="border rounded-lg p-4">
          <div className="flex items-center gap-2 mb-2">
            <Store className="h-5 w-5 text-primary" />
            <h4 className="font-semibold">Depots</h4>
          </div>
          <p className="text-2xl font-bold">{getLocationsByType('depot').length}</p>
          <p className="text-xs text-muted-foreground">Final storage locations</p>
        </div>
      </div>

      {/* Locations Table */}
      <Table>
        <TableHeader>
          <TableRow>
            <SortableHeader column="name">Name</SortableHeader>
            <SortableHeader column="type">Type</SortableHeader>
            <SortableHeader column="regionId">Region</SortableHeader>
            <SortableHeader column="storageCostPerPalletPerTDP">Storage Cost ($/pallet/TDP)</SortableHeader>
            <TableHead className="w-[100px]">Actions</TableHead>
          </TableRow>
          <TableRow>
            <TableHead>
              <Input
                placeholder="Filter..."
                value={filters.name}
                onChange={(e) => setFilters({...filters, name: e.target.value})}
                className="h-8"
                data-testid="filter-location-name"
              />
            </TableHead>
            <TableHead>
              <Input
                placeholder="Filter..."
                value={filters.type}
                onChange={(e) => setFilters({...filters, type: e.target.value})}
                className="h-8"
                data-testid="filter-type"
              />
            </TableHead>
            <TableHead>
              <Input
                placeholder="Filter..."
                value={filters.region}
                onChange={(e) => setFilters({...filters, region: e.target.value})}
                className="h-8"
                data-testid="filter-region"
              />
            </TableHead>
            <TableHead>
              <Input
                placeholder="Filter..."
                value={filters.storageCost}
                onChange={(e) => setFilters({...filters, storageCost: e.target.value})}
                className="h-8"
                data-testid="filter-storageCost"
              />
            </TableHead>
            <TableHead></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sortedData.map((location) => (
            <TableRow key={location.id}>
              <TableCell>
                {editingId === location.id ? (
                  <Input
                    value={editForm.name || ''}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    className="h-8"
                  />
                ) : (
                  <div className="flex items-center gap-2">
                    {getLocationIcon(location.type)}
                    <span className="font-medium">{location.name}</span>
                  </div>
                )}
              </TableCell>
              <TableCell>
                <Badge variant="outline" className="capitalize">
                  {location.type}
                </Badge>
              </TableCell>
              <TableCell>
                <span className="text-sm text-muted-foreground">{getRegionName(location.regionId)}</span>
              </TableCell>
              <TableCell>
                {editingId === location.id ? (
                  <Input
                    type="number"
                    step="0.1"
                    value={editForm.storageCostPerPalletPerTDP || 0}
                    onChange={(e) => setEditForm({ ...editForm, storageCostPerPalletPerTDP: parseFloat(e.target.value) })}
                    className="h-8"
                  />
                ) : (
                  `$${location.storageCostPerPalletPerTDP.toFixed(2)}`
                )}
              </TableCell>
              <TableCell>
                {editingId === location.id ? (
                  <div className="flex gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => handleSave(location.id)}
                      disabled={updateMutation.isPending}
                      data-testid={`button-save-location-${location.id}`}
                    >
                      <Save className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={handleCancel}
                      data-testid={`button-cancel-location-${location.id}`}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ) : (
                  <div className="flex gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => handleEdit(location)}
                      data-testid={`button-edit-location-${location.id}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => handleDelete(location.id)}
                      disabled={deleteMutation.isPending}
                      data-testid={`button-delete-location-${location.id}`}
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

      {locations.length === 0 && (
        <div className="text-center py-8 text-muted-foreground">
          No locations configured yet. Supply chain seeding may be in progress.
        </div>
      )}

      {/* Add Location Dialog */}
      <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add New Location</DialogTitle>
            <DialogDescription>
              Create a new location in your supply chain network.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="location-name">Name *</Label>
              <Input
                id="location-name"
                value={newLocation.name}
                onChange={(e) => setNewLocation({ ...newLocation, name: e.target.value })}
                placeholder="e.g., Phoenix Factory"
                data-testid="input-location-name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="location-type">Type *</Label>
              <Select
                value={newLocation.type}
                onValueChange={(value: 'factory' | 'hub' | 'depot') => setNewLocation({ ...newLocation, type: value })}
              >
                <SelectTrigger id="location-type" data-testid="select-location-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="factory">Factory</SelectItem>
                  <SelectItem value="hub">Hub</SelectItem>
                  <SelectItem value="depot">Depot</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="location-region">Region *</Label>
              <Select
                value={newLocation.regionId}
                onValueChange={(value) => setNewLocation({ ...newLocation, regionId: value })}
              >
                <SelectTrigger id="location-region" data-testid="select-location-region">
                  <SelectValue placeholder="Select a region" />
                </SelectTrigger>
                <SelectContent>
                  {regions.map((region) => (
                    <SelectItem key={region.id} value={region.id}>
                      {region.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="location-storage-cost">Storage Cost ($/pallet/TDP)</Label>
              <Input
                id="location-storage-cost"
                type="number"
                step="0.1"
                value={newLocation.storageCostPerPalletPerTDP}
                onChange={(e) => setNewLocation({ ...newLocation, storageCostPerPalletPerTDP: parseFloat(e.target.value) || 0 })}
                data-testid="input-location-storage-cost"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsAddDialogOpen(false)}
              data-testid="button-cancel-add-location"
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreate}
              disabled={createMutation.isPending}
              data-testid="button-confirm-add-location"
            >
              {createMutation.isPending ? "Creating..." : "Create Location"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
