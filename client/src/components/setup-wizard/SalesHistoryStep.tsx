import { useState, useMemo } from "react";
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
import { Badge } from "@/components/ui/badge";
import type { SalesHistory, Product, Region } from "@shared/schema";

interface SalesHistoryStepProps {
  gameId: string;
  salesHistory: SalesHistory[];
  products: Product[];
  regions: Region[];
}

export default function SalesHistoryStep({ salesHistory, products, regions }: SalesHistoryStepProps) {
  const [selectedProduct, setSelectedProduct] = useState<string>("all");
  const [selectedRegion, setSelectedRegion] = useState<string>("all");
  const [selectedYear, setSelectedYear] = useState<string>("all");

  // Get unique years
  const years = useMemo(() => {
    const yearSet = new Set(salesHistory.map(h => h.year));
    return Array.from(yearSet).sort((a, b) => b - a);
  }, [salesHistory]);

  // Filter sales history
  const filteredHistory = useMemo(() => {
    return salesHistory.filter(h => {
      if (selectedProduct !== "all" && h.productId !== selectedProduct) return false;
      if (selectedRegion !== "all" && h.regionId !== selectedRegion) return false;
      if (selectedYear !== "all" && h.year.toString() !== selectedYear) return false;
      return true;
    });
  }, [salesHistory, selectedProduct, selectedRegion, selectedYear]);

  // Calculate statistics
  const stats = useMemo(() => {
    const totalUnits = filteredHistory.reduce((sum, h) => sum + h.units, 0);
    const totalRevenue = filteredHistory.reduce((sum, h) => sum + h.revenue, 0);
    const avgUnits = filteredHistory.length > 0 ? totalUnits / filteredHistory.length : 0;
    const avgRevenue = filteredHistory.length > 0 ? totalRevenue / filteredHistory.length : 0;
    
    return { totalUnits, totalRevenue, avgUnits, avgRevenue };
  }, [filteredHistory]);

  const getProductName = (productId: string) => {
    return products.find(p => p.id === productId)?.name || 'Unknown';
  };

  const getRegionName = (regionId: string) => {
    return regions.find(r => r.id === regionId)?.name || 'Unknown';
  };

  const getMonthName = (month: number) => {
    const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return names[month - 1] || month;
  };

  return (
    <div className="space-y-6">
      <div className="bg-muted/50 p-4 rounded-lg">
        <p className="text-sm text-muted-foreground">
          Review 3 years of historical sales data. This information helps teams make informed forecasting decisions. Use filters to analyze specific products, regions, or time periods.
        </p>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="text-sm font-medium mb-2 block">Product</label>
          <Select value={selectedProduct} onValueChange={setSelectedProduct}>
            <SelectTrigger data-testid="filter-product">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Products</SelectItem>
              {products.map(product => (
                <SelectItem key={product.id} value={product.id}>{product.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className="text-sm font-medium mb-2 block">Region</label>
          <Select value={selectedRegion} onValueChange={setSelectedRegion}>
            <SelectTrigger data-testid="filter-region">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Regions</SelectItem>
              {regions.map(region => (
                <SelectItem key={region.id} value={region.id}>{region.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className="text-sm font-medium mb-2 block">Year</label>
          <Select value={selectedYear} onValueChange={setSelectedYear}>
            <SelectTrigger data-testid="filter-year">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Years</SelectItem>
              {years.map(year => (
                <SelectItem key={year} value={year.toString()}>{year}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="border rounded-lg p-4">
          <p className="text-sm text-muted-foreground mb-1">Records</p>
          <p className="text-2xl font-bold">{filteredHistory.length}</p>
        </div>
        <div className="border rounded-lg p-4">
          <p className="text-sm text-muted-foreground mb-1">Total Units</p>
          <p className="text-2xl font-bold">{stats.totalUnits.toLocaleString()}</p>
        </div>
        <div className="border rounded-lg p-4">
          <p className="text-sm text-muted-foreground mb-1">Total Revenue</p>
          <p className="text-2xl font-bold">${(stats.totalRevenue / 1000000).toFixed(1)}M</p>
        </div>
        <div className="border rounded-lg p-4">
          <p className="text-sm text-muted-foreground mb-1">Avg Units/Month</p>
          <p className="text-2xl font-bold">{Math.round(stats.avgUnits).toLocaleString()}</p>
        </div>
      </div>

      {/* Sales History Table */}
      <div className="border rounded-lg">
        <div className="max-h-[500px] overflow-auto">
          <Table>
            <TableHeader className="sticky top-0 bg-background">
              <TableRow>
                <TableHead>Year</TableHead>
                <TableHead>Month</TableHead>
                <TableHead>Product</TableHead>
                <TableHead>Region</TableHead>
                <TableHead>Units</TableHead>
                <TableHead>Revenue</TableHead>
                <TableHead>Avg Price</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredHistory.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                    No sales history data available with current filters
                  </TableCell>
                </TableRow>
              ) : (
                filteredHistory
                  .sort((a, b) => {
                    if (a.year !== b.year) return b.year - a.year;
                    if (a.month !== b.month) return b.month - a.month;
                    return 0;
                  })
                  .slice(0, 100) // Show first 100 records
                  .map((history, idx) => {
                    const avgPrice = history.revenue / history.units;
                    return (
                      <TableRow key={`${history.id}-${idx}`}>
                        <TableCell>{history.year}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{getMonthName(history.month)}</Badge>
                        </TableCell>
                        <TableCell>
                          <span className="font-medium">{getProductName(history.productId)}</span>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm text-muted-foreground">{getRegionName(history.regionId)}</span>
                        </TableCell>
                        <TableCell>{history.units.toLocaleString()}</TableCell>
                        <TableCell>${history.revenue.toLocaleString()}</TableCell>
                        <TableCell className="text-muted-foreground">${avgPrice.toFixed(2)}</TableCell>
                      </TableRow>
                    );
                  })
              )}
            </TableBody>
          </Table>
        </div>
        {filteredHistory.length > 100 && (
          <div className="border-t p-3 text-center text-sm text-muted-foreground">
            Showing first 100 of {filteredHistory.length} records. Use filters to narrow results.
          </div>
        )}
      </div>

      {salesHistory.length === 0 && (
        <div className="text-center py-8 text-muted-foreground">
          No sales history data available. Supply chain seeding may be in progress.
        </div>
      )}
    </div>
  );
}
