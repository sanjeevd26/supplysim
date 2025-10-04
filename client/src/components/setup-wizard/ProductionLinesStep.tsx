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
import { Pencil, Save, X, ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useTableSort } from "@/hooks/use-table-sort";
import type { ProductionLine, Location, Product } from "@shared/schema";

interface ProductionLinesStepProps {
  gameId: string;
  productionLines: ProductionLine[];
  locations: Location[];
  products: Product[];
}

export default function ProductionLinesStep({ gameId, productionLines, locations, products }: ProductionLinesStepProps) {
  const { toast } = useToast();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<ProductionLine>>({});
  const [filters, setFilters] = useState({
    factory: '',
    name: '',
    capacity: '',
    products: ''
  });

  const getLocationName = (locationId: string) => {
    return locations.find(l => l.id === locationId)?.name || 'Unknown';
  };

  const getProductNames = (productIds: string[]) => {
    return productIds.map(id => products.find(p => p.id === id)?.name || 'Unknown').join(', ');
  };

  // Apply filters before sorting
  const filteredProductionLines = productionLines.filter(line => {
    if (filters.factory) {
      const factoryName = getLocationName(line.factoryId).toLowerCase();
      if (!factoryName.includes(filters.factory.toLowerCase())) return false;
    }
    if (filters.name && !line.name.toLowerCase().includes(filters.name.toLowerCase())) return false;
    if (filters.capacity && !line.capacityPerTDP.toString().includes(filters.capacity)) return false;
    if (filters.products) {
      const productNames = getProductNames(line.productIds).toLowerCase();
      if (!productNames.includes(filters.products.toLowerCase())) return false;
    }
    return true;
  });
  
  const { sortedData, handleSort, getSortIcon } = useTableSort(filteredProductionLines);

  const updateMutation = useMutation({
    mutationFn: async (data: { id: string; updates: Partial<ProductionLine> }) => {
      return apiRequest('PATCH', `/api/production-lines/${data.id}`, data.updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'production-lines'] });
      setEditingId(null);
      setEditForm({});
      toast({
        title: "Production line updated",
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

  const handleEdit = (line: ProductionLine) => {
    setEditingId(line.id);
    setEditForm(line);
  };

  const handleSave = (id: string) => {
    updateMutation.mutate({ id, updates: editForm });
  };

  const handleCancel = () => {
    setEditingId(null);
    setEditForm({});
  };

  const factories = locations.filter(l => l.type === 'factory');

  const SortIcon = ({ column }: { column: keyof ProductionLine }) => {
    const sortIcon = getSortIcon(column);
    if (!sortIcon) return <ArrowUpDown className="h-4 w-4 ml-1 opacity-30" />;
    return sortIcon === 'asc' ? (
      <ArrowUp className="h-4 w-4 ml-1" />
    ) : (
      <ArrowDown className="h-4 w-4 ml-1" />
    );
  };

  const SortableHeader = ({ column, children }: { column: keyof ProductionLine; children: React.ReactNode }) => (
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
      <div className="bg-muted/50 p-4 rounded-lg">
        <p className="text-sm text-muted-foreground">
          Review and customize production lines at each factory. Each line has specific production capacity and can manufacture certain products.
        </p>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="border rounded-lg p-4">
          <p className="text-sm text-muted-foreground mb-1">Total Lines</p>
          <p className="text-2xl font-bold">{productionLines.length}</p>
        </div>
        <div className="border rounded-lg p-4">
          <p className="text-sm text-muted-foreground mb-1">Factories</p>
          <p className="text-2xl font-bold">{factories.length}</p>
        </div>
        <div className="border rounded-lg p-4">
          <p className="text-sm text-muted-foreground mb-1">Avg Capacity/TDP</p>
          <p className="text-2xl font-bold">
            {productionLines.length > 0 
              ? Math.round(productionLines.reduce((sum, l) => sum + l.capacityPerTDP, 0) / productionLines.length).toLocaleString()
              : 0}
          </p>
        </div>
      </div>

      {/* Production Lines Table */}
      <Table>
        <TableHeader>
          <TableRow>
            <SortableHeader column="factoryId">Factory</SortableHeader>
            <SortableHeader column="name">Line Name</SortableHeader>
            <SortableHeader column="capacityPerTDP">Capacity/TDP (units)</SortableHeader>
            <TableHead>Products</TableHead>
            <TableHead className="w-[100px]">Actions</TableHead>
          </TableRow>
          <TableRow>
            <TableHead>
              <Input
                placeholder="Filter..."
                value={filters.factory}
                onChange={(e) => setFilters({...filters, factory: e.target.value})}
                className="h-8"
                data-testid="filter-factory"
              />
            </TableHead>
            <TableHead>
              <Input
                placeholder="Filter..."
                value={filters.name}
                onChange={(e) => setFilters({...filters, name: e.target.value})}
                className="h-8"
                data-testid="filter-line-name"
              />
            </TableHead>
            <TableHead>
              <Input
                placeholder="Filter..."
                value={filters.capacity}
                onChange={(e) => setFilters({...filters, capacity: e.target.value})}
                className="h-8"
                data-testid="filter-capacity"
              />
            </TableHead>
            <TableHead>
              <Input
                placeholder="Filter..."
                value={filters.products}
                onChange={(e) => setFilters({...filters, products: e.target.value})}
                className="h-8"
                data-testid="filter-products"
              />
            </TableHead>
            <TableHead></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sortedData.map((line) => (
            <TableRow key={line.id}>
              <TableCell>
                <span className="text-sm font-medium">{getLocationName(line.factoryId)}</span>
              </TableCell>
              <TableCell>
                {editingId === line.id ? (
                  <Input
                    value={editForm.name || ''}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    className="h-8"
                  />
                ) : (
                  <Badge variant="outline">{line.name}</Badge>
                )}
              </TableCell>
              <TableCell>
                {editingId === line.id ? (
                  <Input
                    type="number"
                    value={editForm.capacityPerTDP || 0}
                    onChange={(e) => setEditForm({ ...editForm, capacityPerTDP: parseInt(e.target.value) })}
                    className="h-8"
                  />
                ) : (
                  line.capacityPerTDP.toLocaleString()
                )}
              </TableCell>
              <TableCell>
                <span className="text-sm text-muted-foreground">{getProductNames(line.productIds)}</span>
              </TableCell>
              <TableCell>
                {editingId === line.id ? (
                  <div className="flex gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => handleSave(line.id)}
                      disabled={updateMutation.isPending}
                      data-testid={`button-save-line-${line.id}`}
                    >
                      <Save className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={handleCancel}
                      data-testid={`button-cancel-line-${line.id}`}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ) : (
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => handleEdit(line)}
                    data-testid={`button-edit-line-${line.id}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {productionLines.length === 0 && (
        <div className="text-center py-8 text-muted-foreground">
          No production lines configured yet. Supply chain seeding may be in progress.
        </div>
      )}
    </div>
  );
}
