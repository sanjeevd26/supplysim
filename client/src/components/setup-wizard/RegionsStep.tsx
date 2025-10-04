import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Pencil, Save, X, ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useTableSort } from "@/hooks/use-table-sort";
import type { Region } from "@shared/schema";

interface RegionsStepProps {
  gameId: string;
  regions: Region[];
}

export default function RegionsStep({ gameId, regions }: RegionsStepProps) {
  const { toast } = useToast();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<Region>>({});
  const [filters, setFilters] = useState({
    name: '',
    capital: '',
    area: '',
    population: '',
    gdp: '',
    perCapitaIncome: '',
    unemploymentRate: '',
    marketType: ''
  });

  // Apply filters before sorting
  const filteredRegions = regions.filter(region => {
    if (filters.name && !region.name.toLowerCase().includes(filters.name.toLowerCase())) return false;
    if (filters.capital && !region.capital.toLowerCase().includes(filters.capital.toLowerCase())) return false;
    if (filters.area && !region.area.toString().includes(filters.area)) return false;
    if (filters.population && !region.population.toString().includes(filters.population)) return false;
    if (filters.gdp && !region.gdp.toString().includes(filters.gdp)) return false;
    if (filters.perCapitaIncome && !region.perCapitaIncome.toString().includes(filters.perCapitaIncome)) return false;
    if (filters.unemploymentRate && !region.unemploymentRate.toString().includes(filters.unemploymentRate)) return false;
    if (filters.marketType && !region.marketType.toLowerCase().includes(filters.marketType.toLowerCase())) return false;
    return true;
  });
  
  const { sortedData, handleSort, getSortIcon } = useTableSort(filteredRegions);

  const updateMutation = useMutation({
    mutationFn: async (data: { id: string; updates: Partial<Region> }) => {
      return apiRequest('PATCH', `/api/regions/${data.id}`, data.updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'regions'] });
      setEditingId(null);
      setEditForm({});
      toast({
        title: "Region updated",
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

  const handleEdit = (region: Region) => {
    setEditingId(region.id);
    setEditForm(region);
  };

  const handleSave = (id: string) => {
    updateMutation.mutate({ id, updates: editForm });
  };

  const handleCancel = () => {
    setEditingId(null);
    setEditForm({});
  };

  const SortIcon = ({ column }: { column: keyof Region }) => {
    const sortIcon = getSortIcon(column);
    if (!sortIcon) return <ArrowUpDown className="h-4 w-4 ml-1 opacity-30" />;
    return sortIcon === 'asc' ? (
      <ArrowUp className="h-4 w-4 ml-1" />
    ) : (
      <ArrowDown className="h-4 w-4 ml-1" />
    );
  };

  const SortableHeader = ({ column, children }: { column: keyof Region; children: React.ReactNode }) => (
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
    <div className="space-y-4">
      <div className="bg-muted/50 p-4 rounded-lg">
        <p className="text-sm text-muted-foreground">
          Review and customize the geographic regions for your simulation. Each region has unique economic characteristics that affect gameplay.
        </p>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <SortableHeader column="name">Name</SortableHeader>
            <SortableHeader column="capital">Capital</SortableHeader>
            <SortableHeader column="area">Area (km²)</SortableHeader>
            <SortableHeader column="population">Population</SortableHeader>
            <SortableHeader column="gdp">GDP (B)</SortableHeader>
            <SortableHeader column="perCapitaIncome">Per Capita Income</SortableHeader>
            <SortableHeader column="unemploymentRate">Unemployment %</SortableHeader>
            <SortableHeader column="marketType">Market Type</SortableHeader>
            <TableHead className="w-[100px]">Actions</TableHead>
          </TableRow>
          <TableRow>
            <TableHead>
              <Input
                placeholder="Filter..."
                value={filters.name}
                onChange={(e) => setFilters({...filters, name: e.target.value})}
                className="h-8"
                data-testid="filter-name"
              />
            </TableHead>
            <TableHead>
              <Input
                placeholder="Filter..."
                value={filters.capital}
                onChange={(e) => setFilters({...filters, capital: e.target.value})}
                className="h-8"
                data-testid="filter-capital"
              />
            </TableHead>
            <TableHead>
              <Input
                placeholder="Filter..."
                value={filters.area}
                onChange={(e) => setFilters({...filters, area: e.target.value})}
                className="h-8"
                data-testid="filter-area"
              />
            </TableHead>
            <TableHead>
              <Input
                placeholder="Filter..."
                value={filters.population}
                onChange={(e) => setFilters({...filters, population: e.target.value})}
                className="h-8"
                data-testid="filter-population"
              />
            </TableHead>
            <TableHead>
              <Input
                placeholder="Filter..."
                value={filters.gdp}
                onChange={(e) => setFilters({...filters, gdp: e.target.value})}
                className="h-8"
                data-testid="filter-gdp"
              />
            </TableHead>
            <TableHead>
              <Input
                placeholder="Filter..."
                value={filters.perCapitaIncome}
                onChange={(e) => setFilters({...filters, perCapitaIncome: e.target.value})}
                className="h-8"
                data-testid="filter-perCapitaIncome"
              />
            </TableHead>
            <TableHead>
              <Input
                placeholder="Filter..."
                value={filters.unemploymentRate}
                onChange={(e) => setFilters({...filters, unemploymentRate: e.target.value})}
                className="h-8"
                data-testid="filter-unemploymentRate"
              />
            </TableHead>
            <TableHead>
              <Input
                placeholder="Filter..."
                value={filters.marketType}
                onChange={(e) => setFilters({...filters, marketType: e.target.value})}
                className="h-8"
                data-testid="filter-marketType"
              />
            </TableHead>
            <TableHead></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sortedData.map((region) => (
            <TableRow key={region.id}>
              <TableCell>
                {editingId === region.id ? (
                  <Input
                    value={editForm.name || ''}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    className="h-8"
                  />
                ) : (
                  <span className="font-medium">{region.name}</span>
                )}
              </TableCell>
              <TableCell>
                {editingId === region.id ? (
                  <Input
                    value={editForm.capital || ''}
                    onChange={(e) => setEditForm({ ...editForm, capital: e.target.value })}
                    className="h-8"
                  />
                ) : (
                  region.capital
                )}
              </TableCell>
              <TableCell>
                {editingId === region.id ? (
                  <Input
                    type="number"
                    value={editForm.area || 0}
                    onChange={(e) => setEditForm({ ...editForm, area: parseInt(e.target.value) })}
                    className="h-8"
                  />
                ) : (
                  region.area.toLocaleString()
                )}
              </TableCell>
              <TableCell>
                {editingId === region.id ? (
                  <Input
                    type="number"
                    value={editForm.population || 0}
                    onChange={(e) => setEditForm({ ...editForm, population: parseInt(e.target.value) })}
                    className="h-8"
                  />
                ) : (
                  region.population.toLocaleString()
                )}
              </TableCell>
              <TableCell>
                {editingId === region.id ? (
                  <Input
                    type="number"
                    step="0.1"
                    value={editForm.gdp || 0}
                    onChange={(e) => setEditForm({ ...editForm, gdp: parseFloat(e.target.value) })}
                    className="h-8"
                  />
                ) : (
                  `$${region.gdp.toFixed(1)}B`
                )}
              </TableCell>
              <TableCell>
                {editingId === region.id ? (
                  <Input
                    type="number"
                    step="0.01"
                    value={editForm.perCapitaIncome || 0}
                    onChange={(e) => setEditForm({ ...editForm, perCapitaIncome: parseFloat(e.target.value) })}
                    className="h-8"
                  />
                ) : (
                  `$${region.perCapitaIncome.toLocaleString()}`
                )}
              </TableCell>
              <TableCell>
                {editingId === region.id ? (
                  <Input
                    type="number"
                    step="0.1"
                    value={editForm.unemploymentRate || 0}
                    onChange={(e) => setEditForm({ ...editForm, unemploymentRate: parseFloat(e.target.value) })}
                    className="h-8"
                  />
                ) : (
                  `${region.unemploymentRate}%`
                )}
              </TableCell>
              <TableCell>
                {editingId === region.id ? (
                  <Select
                    value={editForm.marketType}
                    onValueChange={(value) => setEditForm({ ...editForm, marketType: value })}
                  >
                    <SelectTrigger className="h-8">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="developed">Developed</SelectItem>
                      <SelectItem value="emerging">Emerging</SelectItem>
                    </SelectContent>
                  </Select>
                ) : (
                  <span className="capitalize">{region.marketType}</span>
                )}
              </TableCell>
              <TableCell>
                {editingId === region.id ? (
                  <div className="flex gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => handleSave(region.id)}
                      disabled={updateMutation.isPending}
                      data-testid={`button-save-region-${region.id}`}
                    >
                      <Save className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={handleCancel}
                      data-testid={`button-cancel-region-${region.id}`}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ) : (
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => handleEdit(region)}
                    data-testid={`button-edit-region-${region.id}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {regions.length === 0 && (
        <div className="text-center py-8 text-muted-foreground">
          No regions configured yet. Supply chain seeding may be in progress.
        </div>
      )}
    </div>
  );
}
