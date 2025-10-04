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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Pencil, Save, X, ArrowUpDown, ArrowUp, ArrowDown, Plus, Trash2 } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useTableSort } from "@/hooks/use-table-sort";
import type { Category, Product } from "@shared/schema";

interface ProductsStepProps {
  gameId: string;
  categories: Category[];
  products: Product[];
}

export default function ProductsStep({ gameId, categories, products }: ProductsStepProps) {
  const { toast } = useToast();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<Product>>({});
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [deleteProductId, setDeleteProductId] = useState<string | null>(null);
  const [newProduct, setNewProduct] = useState({
    name: '',
    categoryId: '',
    basePrice: 0,
    unitCost: 0,
    palletSize: 0,
  });
  const [filters, setFilters] = useState({
    name: '',
    category: '',
    basePrice: '',
    unitCost: '',
    palletSize: ''
  });

  const getCategoryName = (categoryId: string) => {
    return categories.find(c => c.id === categoryId)?.name || 'Unknown';
  };

  // Apply filters before sorting
  const filteredProducts = products.filter(product => {
    if (filters.name && !product.name.toLowerCase().includes(filters.name.toLowerCase())) return false;
    if (filters.category) {
      const categoryName = getCategoryName(product.categoryId).toLowerCase();
      if (!categoryName.includes(filters.category.toLowerCase())) return false;
    }
    if (filters.basePrice && !product.basePrice.toString().includes(filters.basePrice)) return false;
    if (filters.unitCost && !product.unitCost.toString().includes(filters.unitCost)) return false;
    if (filters.palletSize && !product.palletSize.toString().includes(filters.palletSize)) return false;
    return true;
  });
  
  const { sortedData, handleSort, getSortIcon } = useTableSort(filteredProducts);

  const createProductMutation = useMutation({
    mutationFn: async (data: typeof newProduct) => {
      return apiRequest('POST', `/api/games/${gameId}/products`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'products'] });
      setIsAddDialogOpen(false);
      setNewProduct({
        name: '',
        categoryId: '',
        basePrice: 0,
        unitCost: 0,
        palletSize: 0,
      });
      toast({
        title: "Product created",
        description: "New product added successfully",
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

  const updateProductMutation = useMutation({
    mutationFn: async (data: { id: string; updates: Partial<Product> }) => {
      return apiRequest('PATCH', `/api/products/${data.id}`, data.updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'products'] });
      setEditingId(null);
      setEditForm({});
      toast({
        title: "Product updated",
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

  const deleteProductMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest('DELETE', `/api/products/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'products'] });
      setDeleteProductId(null);
      toast({
        title: "Product deleted",
        description: "Product removed successfully",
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

  const handleEdit = (product: Product) => {
    setEditingId(product.id);
    setEditForm(product);
  };

  const handleSave = (id: string) => {
    updateProductMutation.mutate({ id, updates: editForm });
  };

  const handleCancel = () => {
    setEditingId(null);
    setEditForm({});
  };

  const handleAddProduct = () => {
    if (!newProduct.name || !newProduct.categoryId || newProduct.basePrice <= 0 || newProduct.unitCost <= 0 || newProduct.palletSize <= 0) {
      toast({
        title: "Validation error",
        description: "Please fill in all fields with valid values",
        variant: "destructive",
      });
      return;
    }
    createProductMutation.mutate(newProduct);
  };

  const handleDeleteProduct = (id: string) => {
    deleteProductMutation.mutate(id);
  };

  const SortIcon = ({ column }: { column: keyof Product }) => {
    const sortIcon = getSortIcon(column);
    if (!sortIcon) return <ArrowUpDown className="h-4 w-4 ml-1 opacity-30" />;
    return sortIcon === 'asc' ? (
      <ArrowUp className="h-4 w-4 ml-1" />
    ) : (
      <ArrowDown className="h-4 w-4 ml-1" />
    );
  };

  const SortableHeader = ({ column, children }: { column: keyof Product; children: React.ReactNode }) => (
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
          Review and customize your product portfolio. Products are grouped into categories and have specific pricing and cost structures.
        </p>
      </div>

      {/* Categories Summary */}
      <div>
        <h3 className="text-lg font-semibold mb-3">Product Categories</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {categories.map(category => (
            <div key={category.id} className="border rounded-lg p-4">
              <h4 className="font-medium">{category.name}</h4>
              <p className="text-sm text-muted-foreground">{category.description}</p>
              <p className="text-xs text-muted-foreground mt-2">
                {products.filter(p => p.categoryId === category.id).length} products
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Products Table */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-semibold">Products</h3>
          <Button
            onClick={() => setIsAddDialogOpen(true)}
            size="sm"
            data-testid="button-add-product"
          >
            <Plus className="h-4 w-4 mr-2" />
            Add Product
          </Button>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <SortableHeader column="name">Product Name</SortableHeader>
              <TableHead>Category</TableHead>
              <SortableHeader column="basePrice">Base Price ($)</SortableHeader>
              <SortableHeader column="unitCost">Unit Production Cost ($)</SortableHeader>
              <SortableHeader column="palletSize">Pallet Size</SortableHeader>
              <TableHead className="w-[120px]">Actions</TableHead>
            </TableRow>
            <TableRow>
              <TableHead>
                <Input
                  placeholder="Filter..."
                  value={filters.name}
                  onChange={(e) => setFilters({...filters, name: e.target.value})}
                  className="h-8"
                  data-testid="filter-product-name"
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
                  value={filters.basePrice}
                  onChange={(e) => setFilters({...filters, basePrice: e.target.value})}
                  className="h-8"
                  data-testid="filter-basePrice"
                />
              </TableHead>
              <TableHead>
                <Input
                  placeholder="Filter..."
                  value={filters.unitCost}
                  onChange={(e) => setFilters({...filters, unitCost: e.target.value})}
                  className="h-8"
                  data-testid="filter-unitCost"
                />
              </TableHead>
              <TableHead>
                <Input
                  placeholder="Filter..."
                  value={filters.palletSize}
                  onChange={(e) => setFilters({...filters, palletSize: e.target.value})}
                  className="h-8"
                  data-testid="filter-palletSize"
                />
              </TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedData.map((product) => (
                <TableRow key={product.id}>
                  <TableCell>
                    {editingId === product.id ? (
                      <Input
                        value={editForm.name || ''}
                        onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                        className="h-8"
                      />
                    ) : (
                      <span className="font-medium">{product.name}</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <span className="text-sm text-muted-foreground">{getCategoryName(product.categoryId)}</span>
                  </TableCell>
                  <TableCell>
                    {editingId === product.id ? (
                      <Input
                        type="number"
                        step="0.01"
                        value={editForm.basePrice || 0}
                        onChange={(e) => setEditForm({ ...editForm, basePrice: parseFloat(e.target.value) })}
                        className="h-8"
                      />
                    ) : (
                      `$${product.basePrice.toFixed(2)}`
                    )}
                  </TableCell>
                  <TableCell>
                    {editingId === product.id ? (
                      <Input
                        type="number"
                        step="0.01"
                        value={editForm.unitCost || 0}
                        onChange={(e) => setEditForm({ ...editForm, unitCost: parseFloat(e.target.value) })}
                        className="h-8"
                      />
                    ) : (
                      `$${product.unitCost.toFixed(2)}`
                    )}
                  </TableCell>
                  <TableCell>
                    {editingId === product.id ? (
                      <Input
                        type="number"
                        value={editForm.palletSize || 0}
                        onChange={(e) => setEditForm({ ...editForm, palletSize: parseInt(e.target.value) })}
                        className="h-8"
                      />
                    ) : (
                      `${product.palletSize} units`
                    )}
                  </TableCell>
                  <TableCell>
                    {editingId === product.id ? (
                      <div className="flex gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => handleSave(product.id)}
                          disabled={updateProductMutation.isPending}
                          data-testid={`button-save-product-${product.id}`}
                        >
                          <Save className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={handleCancel}
                          data-testid={`button-cancel-product-${product.id}`}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ) : (
                      <div className="flex gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => handleEdit(product)}
                          data-testid={`button-edit-product-${product.id}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => setDeleteProductId(product.id)}
                          data-testid={`button-delete-product-${product.id}`}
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

        {products.length === 0 && (
          <div className="text-center py-8 text-muted-foreground">
            No products configured yet. Supply chain seeding may be in progress.
          </div>
        )}
      </div>

      {/* Add Product Dialog */}
      <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add New Product</DialogTitle>
            <DialogDescription>
              Create a new product for this game
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="new-product-name">Product Name</Label>
              <Input
                id="new-product-name"
                value={newProduct.name}
                onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })}
                placeholder="e.g., VitaFuel"
                data-testid="input-new-product-name"
              />
            </div>
            <div>
              <Label htmlFor="new-product-category">Category</Label>
              <Select
                value={newProduct.categoryId}
                onValueChange={(value) => setNewProduct({ ...newProduct, categoryId: value })}
              >
                <SelectTrigger id="new-product-category" data-testid="select-new-product-category">
                  <SelectValue placeholder="Select a category" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((category) => (
                    <SelectItem key={category.id} value={category.id}>
                      {category.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="new-product-basePrice">Base Price ($)</Label>
              <Input
                id="new-product-basePrice"
                type="number"
                step="0.01"
                min="0"
                value={newProduct.basePrice}
                onChange={(e) => setNewProduct({ ...newProduct, basePrice: parseFloat(e.target.value) || 0 })}
                data-testid="input-new-product-basePrice"
              />
            </div>
            <div>
              <Label htmlFor="new-product-unitCost">Unit Production Cost ($)</Label>
              <Input
                id="new-product-unitCost"
                type="number"
                step="0.01"
                min="0"
                value={newProduct.unitCost}
                onChange={(e) => setNewProduct({ ...newProduct, unitCost: parseFloat(e.target.value) || 0 })}
                data-testid="input-new-product-unitCost"
              />
            </div>
            <div>
              <Label htmlFor="new-product-palletSize">Pallet Size (units)</Label>
              <Input
                id="new-product-palletSize"
                type="number"
                min="1"
                value={newProduct.palletSize}
                onChange={(e) => setNewProduct({ ...newProduct, palletSize: parseInt(e.target.value) || 0 })}
                data-testid="input-new-product-palletSize"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsAddDialogOpen(false)}
              data-testid="button-cancel-add-product"
            >
              Cancel
            </Button>
            <Button
              onClick={handleAddProduct}
              disabled={createProductMutation.isPending}
              data-testid="button-submit-add-product"
            >
              {createProductMutation.isPending ? 'Creating...' : 'Create Product'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteProductId !== null} onOpenChange={() => setDeleteProductId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Product</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this product? This action cannot be undone and may affect production lines and other game configurations.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete-product">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteProductId && handleDeleteProduct(deleteProductId)}
              disabled={deleteProductMutation.isPending}
              data-testid="button-confirm-delete-product"
            >
              {deleteProductMutation.isPending ? 'Deleting...' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
