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
import { Checkbox } from "@/components/ui/checkbox";
import { Pencil, Save, X, ArrowUpDown, ArrowUp, ArrowDown, Plus, Trash2 } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useTableSort } from "@/hooks/use-table-sort";
import type { ProductionLine, Location, Product, Category, Region } from "@shared/schema";

interface ProductionLinesStepProps {
  gameId: string;
  productionLines: ProductionLine[];
  locations: Location[];
  products: Product[];
  categories: Category[];
  regions: Region[];
}

export default function ProductionLinesStep({ gameId, productionLines, locations, products, categories, regions }: ProductionLinesStepProps) {
  const { toast } = useToast();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<ProductionLine>>({});
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isEditProductsDialogOpen, setIsEditProductsDialogOpen] = useState(false);
  const [newLine, setNewLine] = useState({
    name: '',
    factoryId: '',
    capacityPerTDP: 0,
    productIds: [] as string[],
  });
  const [filters, setFilters] = useState({
    factory: '',
    name: '',
    capacity: '',
    region: '',
    products: '',
    category: ''
  });

  const getLocationName = (locationId: string) => {
    return locations.find(l => l.id === locationId)?.name || 'Unknown';
  };

  const getRegionName = (locationId: string) => {
    const location = locations.find(l => l.id === locationId);
    if (!location) return 'Unknown';
    const region = regions.find(r => r.id === location.regionId);
    return region?.name || 'Unknown';
  };

  const getProductNames = (productIds: string[]) => {
    return productIds.map(id => products.find(p => p.id === id)?.name || 'Unknown').join(', ');
  };

  const getCategoryForProduct = (productId: string) => {
    const product = products.find(p => p.id === productId);
    return product ? categories.find(c => c.id === product.categoryId) : undefined;
  };

  const getCategoryNames = (productIds: string[]) => {
    const categorySet = new Set<string>();
    productIds.forEach(pid => {
      const category = getCategoryForProduct(pid);
      if (category) categorySet.add(category.name);
    });
    return Array.from(categorySet).join(', ') || 'N/A';
  };

  const validateCategoryExclusivity = (factoryId: string, proposedProductIds: string[], excludeLineId?: string): { valid: boolean; message?: string } => {
    const proposedCategories = new Set(
      proposedProductIds.map(pid => getCategoryForProduct(pid)?.name).filter(Boolean)
    );
    
    const existingLinesAtFactory = productionLines.filter(l => l.factoryId === factoryId && l.id !== excludeLineId);
    const existingCategories = new Set<string>();
    
    for (const line of existingLinesAtFactory) {
      for (const pid of line.productIds) {
        const categoryName = getCategoryForProduct(pid)?.name;
        if (categoryName) {
          existingCategories.add(categoryName);
        }
      }
    }
    
    const allCategories = new Set([...Array.from(existingCategories), ...Array.from(proposedCategories)]);
    const hasNutrition = allCategories.has('Nutrition');
    const hasPersonalCare = allCategories.has('Personal Care');
    
    if (hasNutrition && hasPersonalCare) {
      return {
        valid: false,
        message: 'Factories cannot produce both Nutrition and Personal Care products. This factory already produces products from one category.',
      };
    }
    
    return { valid: true };
  };

  // Apply filters before sorting
  const filteredProductionLines = productionLines.filter(line => {
    if (filters.factory) {
      const factoryName = getLocationName(line.factoryId).toLowerCase();
      if (!factoryName.includes(filters.factory.toLowerCase())) return false;
    }
    if (filters.name && !line.name.toLowerCase().includes(filters.name.toLowerCase())) return false;
    if (filters.capacity && !line.capacityPerTDP.toString().includes(filters.capacity)) return false;
    if (filters.region) {
      const regionName = getRegionName(line.factoryId).toLowerCase();
      if (!regionName.includes(filters.region.toLowerCase())) return false;
    }
    if (filters.products) {
      const productNames = getProductNames(line.productIds).toLowerCase();
      if (!productNames.includes(filters.products.toLowerCase())) return false;
    }
    if (filters.category) {
      const categoryNames = getCategoryNames(line.productIds).toLowerCase();
      if (!categoryNames.includes(filters.category.toLowerCase())) return false;
    }
    return true;
  });
  
  const { sortedData, handleSort, getSortIcon } = useTableSort(filteredProductionLines);

  const createMutation = useMutation({
    mutationFn: async (data: typeof newLine) => {
      return apiRequest('POST', `/api/games/${gameId}/production-lines`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'production-lines'] });
      setIsAddDialogOpen(false);
      setNewLine({ name: '', factoryId: '', capacityPerTDP: 0, productIds: [] });
      toast({
        title: "Production line created",
        description: "New production line added successfully",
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

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest('DELETE', `/api/production-lines/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'production-lines'] });
      toast({
        title: "Production line deleted",
        description: "Production line removed successfully",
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
    const currentLine = productionLines.find(l => l.id === id);
    if (!currentLine) return;
    
    const updatedFactoryId = editForm.factoryId || currentLine.factoryId;
    const updatedProductIds = editForm.productIds || currentLine.productIds;
    
    if (updatedProductIds.length === 0) {
      toast({
        title: "Validation error",
        description: "Production line must have at least one product assigned",
        variant: "destructive",
      });
      return;
    }
    
    const validation = validateCategoryExclusivity(updatedFactoryId, updatedProductIds, id);
    if (!validation.valid) {
      toast({
        title: "Category conflict",
        description: validation.message,
        variant: "destructive",
      });
      return;
    }
    
    updateMutation.mutate({ id, updates: editForm });
  };

  const handleCancel = () => {
    setEditingId(null);
    setEditForm({});
  };

  const handleCreate = () => {
    if (!newLine.name || !newLine.factoryId || newLine.productIds.length === 0) {
      toast({
        title: "Validation error",
        description: "Please fill in all required fields and select at least one product",
        variant: "destructive",
      });
      return;
    }
    
    const validation = validateCategoryExclusivity(newLine.factoryId, newLine.productIds);
    if (!validation.valid) {
      toast({
        title: "Category conflict",
        description: validation.message,
        variant: "destructive",
      });
      return;
    }
    
    createMutation.mutate(newLine);
  };

  const handleDelete = (id: string) => {
    if (confirm('Are you sure you want to delete this production line? This action cannot be undone.')) {
      deleteMutation.mutate(id);
    }
  };

  const toggleProductSelection = (productId: string) => {
    setNewLine(prev => ({
      ...prev,
      productIds: prev.productIds.includes(productId)
        ? prev.productIds.filter(id => id !== productId)
        : [...prev.productIds, productId]
    }));
  };

  const toggleEditProductSelection = (productId: string) => {
    setEditForm(prev => ({
      ...prev,
      productIds: (prev.productIds || []).includes(productId)
        ? (prev.productIds || []).filter(id => id !== productId)
        : [...(prev.productIds || []), productId]
    }));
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
      <div className="flex items-center justify-between">
        <div className="bg-muted/50 p-4 rounded-lg flex-1">
          <p className="text-sm text-muted-foreground">
            Review and customize production lines at each factory. Each line has specific production capacity and can manufacture certain products. <strong>Note: Factories can only produce Nutrition OR Personal Care products, not both.</strong>
          </p>
        </div>
        <Button
          onClick={() => setIsAddDialogOpen(true)}
          className="ml-4"
          data-testid="button-add-production-line"
        >
          <Plus className="h-4 w-4 mr-2" />
          Add Line
        </Button>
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
            <TableHead>Region</TableHead>
            <SortableHeader column="name">Line Name</SortableHeader>
            <SortableHeader column="capacityPerTDP">Capacity/TDP (units)</SortableHeader>
            <TableHead>Category</TableHead>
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
                value={filters.region}
                onChange={(e) => setFilters({...filters, region: e.target.value})}
                className="h-8"
                data-testid="filter-region"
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
                value={filters.category}
                onChange={(e) => setFilters({...filters, category: e.target.value})}
                className="h-8"
                data-testid="filter-category"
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
                <Badge variant="outline">{getRegionName(line.factoryId)}</Badge>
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
                <Badge variant="secondary">{getCategoryNames(line.productIds)}</Badge>
              </TableCell>
              <TableCell>
                {editingId === line.id ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsEditProductsDialogOpen(true)}
                    data-testid={`button-edit-products-${line.id}`}
                  >
                    Edit Products ({editForm.productIds?.length ?? line.productIds.length})
                  </Button>
                ) : (
                  <span className="text-sm text-muted-foreground">{getProductNames(line.productIds)}</span>
                )}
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
                  <div className="flex gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => handleEdit(line)}
                      data-testid={`button-edit-line-${line.id}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => handleDelete(line.id)}
                      disabled={deleteMutation.isPending}
                      data-testid={`button-delete-line-${line.id}`}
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

      {productionLines.length === 0 && (
        <div className="text-center py-8 text-muted-foreground">
          No production lines configured yet. Supply chain seeding may be in progress.
        </div>
      )}

      {/* Add Production Line Dialog */}
      <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Add New Production Line</DialogTitle>
            <DialogDescription>
              Create a new production line at a factory. Remember: factories can only produce Nutrition OR Personal Care products, not both.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="line-name">Line Name *</Label>
              <Input
                id="line-name"
                value={newLine.name}
                onChange={(e) => setNewLine({ ...newLine, name: e.target.value })}
                placeholder="e.g., Line A"
                data-testid="input-line-name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="line-factory">Factory *</Label>
              <Select
                value={newLine.factoryId}
                onValueChange={(value) => setNewLine({ ...newLine, factoryId: value })}
              >
                <SelectTrigger id="line-factory" data-testid="select-line-factory">
                  <SelectValue placeholder="Select a factory" />
                </SelectTrigger>
                <SelectContent>
                  {factories.map((factory) => (
                    <SelectItem key={factory.id} value={factory.id}>
                      {factory.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="line-capacity">Capacity per TDP (units)</Label>
              <Input
                id="line-capacity"
                type="number"
                value={newLine.capacityPerTDP}
                onChange={(e) => setNewLine({ ...newLine, capacityPerTDP: parseInt(e.target.value) || 0 })}
                data-testid="input-line-capacity"
              />
            </div>
            <div className="space-y-2">
              <Label>Products * (Select at least one)</Label>
              <div className="border rounded-lg p-4 max-h-64 overflow-y-auto space-y-3">
                {categories.map((category) => {
                  const categoryProducts = products.filter(p => p.categoryId === category.id);
                  return (
                    <div key={category.id} className="space-y-2">
                      <div className="font-semibold text-sm">{category.name}</div>
                      {categoryProducts.map((product) => (
                        <div key={product.id} className="flex items-center gap-2 pl-4">
                          <Checkbox
                            id={`product-${product.id}`}
                            checked={newLine.productIds.includes(product.id)}
                            onCheckedChange={() => toggleProductSelection(product.id)}
                            data-testid={`checkbox-product-${product.id}`}
                          />
                          <label htmlFor={`product-${product.id}`} className="text-sm cursor-pointer">
                            {product.name}
                          </label>
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsAddDialogOpen(false)}
              data-testid="button-cancel-add-line"
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreate}
              disabled={createMutation.isPending}
              data-testid="button-confirm-add-line"
            >
              {createMutation.isPending ? "Creating..." : "Create Line"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Products Dialog */}
      <Dialog open={isEditProductsDialogOpen} onOpenChange={setIsEditProductsDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Products</DialogTitle>
            <DialogDescription>
              Select products that this production line can manufacture. Remember: factories can only produce Nutrition OR Personal Care products, not both.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Products * (Select at least one)</Label>
              <div className="border rounded-lg p-4 max-h-64 overflow-y-auto space-y-3">
                {categories.map((category) => {
                  const categoryProducts = products.filter(p => p.categoryId === category.id);
                  return (
                    <div key={category.id} className="space-y-2">
                      <div className="font-semibold text-sm">{category.name}</div>
                      {categoryProducts.map((product) => (
                        <div key={product.id} className="flex items-center gap-2 pl-4">
                          <Checkbox
                            id={`edit-product-${product.id}`}
                            checked={(editForm.productIds || []).includes(product.id)}
                            onCheckedChange={() => toggleEditProductSelection(product.id)}
                            data-testid={`checkbox-edit-product-${product.id}`}
                          />
                          <label htmlFor={`edit-product-${product.id}`} className="text-sm cursor-pointer">
                            {product.name}
                          </label>
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsEditProductsDialogOpen(false)}
              data-testid="button-cancel-edit-products"
            >
              Cancel
            </Button>
            <Button
              onClick={() => setIsEditProductsDialogOpen(false)}
              data-testid="button-confirm-edit-products"
            >
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
