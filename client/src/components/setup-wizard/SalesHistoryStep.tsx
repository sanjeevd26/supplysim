import { useState, useMemo, useRef } from "react";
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Download, Upload, ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useTableSort } from "@/hooks/use-table-sort";
import Papa from "papaparse";
import * as XLSX from "xlsx";
import type { SalesHistory, Product, Location, Region, Category } from "@shared/schema";

interface SalesHistoryStepProps {
  gameId: string;
  salesHistory: SalesHistory[];
  products: Product[];
  locations: Location[];
  regions: Region[];
  categories: Category[];
}

export default function SalesHistoryStep({ gameId, salesHistory, products, locations, regions, categories }: SalesHistoryStepProps) {
  const [selectedProduct, setSelectedProduct] = useState<string>("all");
  const [selectedDepot, setSelectedDepot] = useState<string>("all");
  const [selectedYear, setSelectedYear] = useState<string>("all");
  const [columnFilters, setColumnFilters] = useState({
    year: '',
    month: '',
    tdp: '',
    product: '',
    depot: '',
    region: '',
    category: '',
    units: ''
  });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const depots = useMemo(() => locations.filter(l => l.type === 'depot'), [locations]);

  // Get unique years
  const years = useMemo(() => {
    const yearSet = new Set(salesHistory.map(h => h.year));
    return Array.from(yearSet).sort((a, b) => b - a);
  }, [salesHistory]);

  const getProductName = (productId: string) => {
    return products.find(p => p.id === productId)?.name || 'Unknown';
  };

  const getDepotName = (depotId: string) => {
    return locations.find(l => l.id === depotId)?.name || 'Unknown';
  };

  const getRegionName = (depotId: string) => {
    const depot = locations.find(l => l.id === depotId);
    if (!depot) return 'Unknown';
    return regions.find(r => r.id === depot.regionId)?.name || 'Unknown';
  };

  const getCategoryName = (productId: string) => {
    const product = products.find(p => p.id === productId);
    if (!product) return 'Unknown';
    return categories.find(c => c.id === product.categoryId)?.name || 'Unknown';
  };

  const calculateTDP = (month: number, tdp: number) => {
    return (month - 1) * 3 + tdp;
  };

  // Filter sales history (dropdown filters + column filters)
  const filteredHistory = useMemo(() => {
    return salesHistory.filter(h => {
      // Dropdown filters
      if (selectedProduct !== "all" && h.productId !== selectedProduct) return false;
      if (selectedDepot !== "all" && h.depotId !== selectedDepot) return false;
      if (selectedYear !== "all" && h.year.toString() !== selectedYear) return false;
      
      // Column filters
      if (columnFilters.year && !h.year.toString().includes(columnFilters.year)) return false;
      if (columnFilters.month && !h.month.toString().includes(columnFilters.month)) return false;
      if (columnFilters.tdp) {
        const tdpValue = calculateTDP(h.month, h.tdp).toString();
        if (!tdpValue.includes(columnFilters.tdp)) return false;
      }
      if (columnFilters.product) {
        const productName = getProductName(h.productId).toLowerCase();
        if (!productName.includes(columnFilters.product.toLowerCase())) return false;
      }
      if (columnFilters.depot) {
        const depotName = getDepotName(h.depotId).toLowerCase();
        if (!depotName.includes(columnFilters.depot.toLowerCase())) return false;
      }
      if (columnFilters.region) {
        const regionName = getRegionName(h.depotId).toLowerCase();
        if (!regionName.includes(columnFilters.region.toLowerCase())) return false;
      }
      if (columnFilters.category) {
        const categoryName = getCategoryName(h.productId).toLowerCase();
        if (!categoryName.includes(columnFilters.category.toLowerCase())) return false;
      }
      if (columnFilters.units && !h.units.toString().includes(columnFilters.units)) return false;
      
      return true;
    });
  }, [salesHistory, selectedProduct, selectedDepot, selectedYear, columnFilters]);

  // Calculate statistics
  const stats = useMemo(() => {
    const totalUnits = filteredHistory.reduce((sum, h) => sum + h.units, 0);
    const avgUnits = filteredHistory.length > 0 ? totalUnits / filteredHistory.length : 0;
    
    return { totalUnits, avgUnits };
  }, [filteredHistory]);

  const { sortedData, handleSort, getSortIcon } = useTableSort(filteredHistory);

  const SortIcon = ({ column }: { column: keyof SalesHistory }) => {
    const sortIcon = getSortIcon(column);
    if (!sortIcon) return <ArrowUpDown className="h-4 w-4 ml-1 opacity-30" />;
    return sortIcon === 'asc' ? (
      <ArrowUp className="h-4 w-4 ml-1" />
    ) : (
      <ArrowDown className="h-4 w-4 ml-1" />
    );
  };

  const SortableHeader = ({ column, children }: { column: keyof SalesHistory; children: React.ReactNode }) => (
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

  // Prepare data for export
  const exportData = useMemo(() => {
    return filteredHistory.map(h => ({
      Year: h.year,
      Month: h.month,
      TDP: calculateTDP(h.month, h.tdp),
      Product: getProductName(h.productId),
      Category: getCategoryName(h.productId),
      Depot: getDepotName(h.depotId),
      Region: getRegionName(h.depotId),
      Units: h.units
    }));
  }, [filteredHistory]);

  // Download as CSV
  const handleDownloadCSV = () => {
    const csv = Papa.unparse(exportData);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sales_history_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    
    toast({
      title: "Download Complete",
      description: `Exported ${exportData.length} records to CSV`,
    });
  };

  // Download as Excel
  const handleDownloadExcel = () => {
    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Sales History");
    
    // Set column widths
    const maxWidth = exportData.reduce((w: any, r: any) => {
      Object.keys(r).forEach(key => {
        const value = String(r[key]);
        if (!w[key] || value.length > w[key]) {
          w[key] = value.length;
        }
      });
      return w;
    }, {});
    
    worksheet['!cols'] = Object.keys(exportData[0] || {}).map(key => ({
      wch: Math.min(Math.max(maxWidth[key] || 10, key.length), 30)
    }));
    
    XLSX.writeFile(workbook, `sales_history_${new Date().toISOString().split('T')[0]}.xlsx`);
    
    toast({
      title: "Download Complete",
      description: `Exported ${exportData.length} records to Excel`,
    });
  };

  // Validate and transform uploaded data
  const validateUploadedData = (data: any[]) => {
    const validated = [];
    const errors = [];
    
    for (let i = 0; i < data.length; i++) {
      const row = data[i];
      
      // Skip empty rows
      if (!row || Object.keys(row).length === 0) continue;
      
      // Validate required fields
      if (!row.Product || !row.Depot || !row.Year || !row.Month || !row.Units) {
        errors.push(`Row ${i + 1}: Missing required fields (Product, Depot, Year, Month, or Units)`);
        continue;
      }
      
      // Look up product ID from Product name and Category name (if provided)
      const product = products.find(p => 
        p.name.toLowerCase() === String(row.Product).toLowerCase().trim()
      );
      
      if (!product) {
        errors.push(`Row ${i + 1}: Product "${row.Product}" not found`);
        continue;
      }
      
      // If Category is provided, verify it matches
      if (row.Category) {
        const categoryName = getCategoryName(product.id);
        if (categoryName.toLowerCase() !== String(row.Category).toLowerCase().trim()) {
          errors.push(`Row ${i + 1}: Category "${row.Category}" does not match product "${row.Product}"`);
          continue;
        }
      }
      
      // Look up depot ID from Depot name and Region name (if provided)
      const depot = locations.find(l => 
        l.name.toLowerCase() === String(row.Depot).toLowerCase().trim()
      );
      
      if (!depot) {
        errors.push(`Row ${i + 1}: Depot "${row.Depot}" not found`);
        continue;
      }
      
      // If Region is provided, verify it matches
      if (row.Region) {
        const regionName = getRegionName(depot.id);
        if (regionName.toLowerCase() !== String(row.Region).toLowerCase().trim()) {
          errors.push(`Row ${i + 1}: Region "${row.Region}" does not match depot "${row.Depot}"`);
          continue;
        }
      }
      
      // Parse and validate numeric fields
      const year = Number(row.Year);
      const month = Number(row.Month);
      const tdp = Number(row.TDP);
      const units = Number(row.Units);
      
      if (isNaN(year) || isNaN(month) || isNaN(tdp) || isNaN(units)) {
        errors.push(`Row ${i + 1}: Invalid numeric values`);
        continue;
      }
      
      // Validate ranges
      if (month < 1 || month > 12) {
        errors.push(`Row ${i + 1}: Month must be between 1 and 12`);
        continue;
      }
      
      // Calculate tdp (1-3) from TDP (1-36) if needed
      let tdpValue;
      if (tdp >= 1 && tdp <= 36) {
        // TDP is in 1-36 format, convert to 1-3
        tdpValue = ((tdp - 1) % 3) + 1;
      } else if (tdp >= 1 && tdp <= 3) {
        // TDP is already in 1-3 format
        tdpValue = tdp;
      } else {
        errors.push(`Row ${i + 1}: TDP must be between 1 and 36`);
        continue;
      }
      
      if (units < 0) {
        errors.push(`Row ${i + 1}: Units must be non-negative`);
        continue;
      }
      
      // Calculate revenue based on average price from existing history
      // Find average price for this product-depot combination
      const historicalSales = salesHistory.filter(h => 
        h.productId === product.id && h.depotId === depot.id
      );
      
      let avgPrice = 100; // Default price if no history
      if (historicalSales.length > 0) {
        const totalRevenue = historicalSales.reduce((sum, h) => sum + h.revenue, 0);
        const totalUnits = historicalSales.reduce((sum, h) => sum + h.units, 0);
        avgPrice = totalRevenue / totalUnits;
      }
      
      validated.push({
        productId: product.id,
        depotId: depot.id,
        year,
        month,
        tdp: tdpValue,
        units: Math.round(units),
        revenue: Math.round(units * avgPrice)
      });
    }
    
    return { validated, errors };
  };

  // Upload mutation with sequential processing for better error handling
  const uploadMutation = useMutation({
    mutationFn: async (data: any[]) => {
      const { validated, errors: validationErrors } = validateUploadedData(data);
      
      // Combine all errors (validation + upload)
      const allErrors = [...validationErrors];
      
      if (validated.length === 0) {
        throw new Error(`No valid records found in uploaded file.\n${validationErrors.slice(0, 5).join('\n')}${validationErrors.length > 5 ? `\n... and ${validationErrors.length - 5} more errors` : ''}`);
      }
      
      // Upload valid records sequentially to track partial success
      const results = [];
      
      for (let i = 0; i < validated.length; i++) {
        try {
          const result = await apiRequest('POST', `/api/games/${gameId}/sales-history`, validated[i]);
          results.push(result);
        } catch (err: unknown) {
          const errorMessage = err instanceof Error ? err.message : 'Unknown error';
          allErrors.push(`Upload failed for valid record ${i + 1}: ${errorMessage}`);
          // Continue with remaining records instead of aborting
        }
      }
      
      return { 
        successCount: results.length,
        totalCount: data.length,
        validatedCount: validated.length,
        errors: allErrors
      };
    },
    onSuccess: ({ successCount, totalCount, validatedCount, errors }) => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'sales-history'] });
      
      if (errors.length > 0) {
        const failedCount = totalCount - successCount;
        toast({
          title: "Partial Upload",
          description: `${successCount} of ${totalCount} records imported successfully. ${failedCount} failed (${errors.length} validation/upload errors).`,
          variant: errors.length > successCount ? "destructive" : "default",
        });
      } else {
        toast({
          title: "Upload Complete",
          description: `Successfully imported all ${successCount} records`,
        });
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Upload Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Handle file upload
  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const fileExtension = file.name.split('.').pop()?.toLowerCase();

    if (fileExtension === 'csv') {
      Papa.parse(file, {
        header: true,
        dynamicTyping: true,
        complete: (results) => {
          uploadMutation.mutate(results.data as any[]);
        },
        error: (error) => {
          toast({
            title: "Parse Error",
            description: error.message,
            variant: "destructive",
          });
        }
      });
    } else if (fileExtension === 'xlsx' || fileExtension === 'xls') {
      const reader = new FileReader();
      reader.onload = (e) => {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const jsonData = XLSX.utils.sheet_to_json(worksheet);
        uploadMutation.mutate(jsonData as any[]);
      };
      reader.onerror = () => {
        toast({
          title: "Read Error",
          description: "Failed to read Excel file",
          variant: "destructive",
        });
      };
      reader.readAsArrayBuffer(file);
    } else {
      toast({
        title: "Invalid File Type",
        description: "Please upload a CSV or Excel file",
        variant: "destructive",
      });
    }

    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-muted/50 p-4 rounded-lg">
        <p className="text-sm text-muted-foreground">
          Review 3 years of historical sales data at TDP-Depot-Product level. Each year has 36 Ten-Day Periods (TDPs 1-36), with 3 TDPs per month. This granular information helps teams make informed forecasting decisions.
        </p>
      </div>

      {/* Download and Upload Buttons */}
      <div className="flex flex-wrap gap-3">
        <Button
          onClick={handleDownloadCSV}
          variant="outline"
          disabled={exportData.length === 0}
          data-testid="button-download-csv"
        >
          <Download className="h-4 w-4 mr-2" />
          Download CSV
        </Button>
        <Button
          onClick={handleDownloadExcel}
          variant="outline"
          disabled={exportData.length === 0}
          data-testid="button-download-excel"
        >
          <Download className="h-4 w-4 mr-2" />
          Download Excel
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.xlsx,.xls"
          onChange={handleFileUpload}
          className="hidden"
          data-testid="input-file-upload"
        />
        <Button
          onClick={() => fileInputRef.current?.click()}
          variant="outline"
          disabled={uploadMutation.isPending}
          data-testid="button-upload"
        >
          <Upload className="h-4 w-4 mr-2" />
          {uploadMutation.isPending ? 'Uploading...' : 'Upload CSV/Excel'}
        </Button>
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
          <label className="text-sm font-medium mb-2 block">Depot</label>
          <Select value={selectedDepot} onValueChange={setSelectedDepot}>
            <SelectTrigger data-testid="filter-depot">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Depots</SelectItem>
              {depots.map(depot => (
                <SelectItem key={depot.id} value={depot.id}>{depot.name}</SelectItem>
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
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="border rounded-lg p-4">
          <p className="text-sm text-muted-foreground mb-1">Records</p>
          <p className="text-2xl font-bold">{filteredHistory.length}</p>
        </div>
        <div className="border rounded-lg p-4">
          <p className="text-sm text-muted-foreground mb-1">Total Units</p>
          <p className="text-2xl font-bold">{stats.totalUnits.toLocaleString()}</p>
        </div>
        <div className="border rounded-lg p-4">
          <p className="text-sm text-muted-foreground mb-1">Avg Units/TDP</p>
          <p className="text-2xl font-bold">{Math.round(stats.avgUnits).toLocaleString()}</p>
        </div>
      </div>

      {/* Sales History Table */}
      <div className="border rounded-lg">
        <div className="max-h-[500px] overflow-auto">
          <Table>
            <TableHeader className="sticky top-0 bg-background">
              <TableRow>
                <SortableHeader column="year">Year</SortableHeader>
                <SortableHeader column="month">Month</SortableHeader>
                <SortableHeader column="tdp">TDP</SortableHeader>
                <SortableHeader column="productId">Product</SortableHeader>
                <TableHead>Category</TableHead>
                <SortableHeader column="depotId">Depot</SortableHeader>
                <TableHead>Region</TableHead>
                <SortableHeader column="units">Units</SortableHeader>
              </TableRow>
              <TableRow className="sticky top-[40px] bg-background">
                <TableHead>
                  <Input
                    placeholder="Filter..."
                    value={columnFilters.year}
                    onChange={(e) => setColumnFilters({...columnFilters, year: e.target.value})}
                    className="h-8"
                    data-testid="filter-history-year"
                  />
                </TableHead>
                <TableHead>
                  <Input
                    placeholder="Filter..."
                    value={columnFilters.month}
                    onChange={(e) => setColumnFilters({...columnFilters, month: e.target.value})}
                    className="h-8"
                    data-testid="filter-month"
                  />
                </TableHead>
                <TableHead>
                  <Input
                    placeholder="Filter..."
                    value={columnFilters.tdp}
                    onChange={(e) => setColumnFilters({...columnFilters, tdp: e.target.value})}
                    className="h-8"
                    data-testid="filter-tdp"
                  />
                </TableHead>
                <TableHead>
                  <Input
                    placeholder="Filter..."
                    value={columnFilters.product}
                    onChange={(e) => setColumnFilters({...columnFilters, product: e.target.value})}
                    className="h-8"
                    data-testid="filter-history-product"
                  />
                </TableHead>
                <TableHead>
                  <Input
                    placeholder="Filter..."
                    value={columnFilters.category}
                    onChange={(e) => setColumnFilters({...columnFilters, category: e.target.value})}
                    className="h-8"
                    data-testid="filter-category"
                  />
                </TableHead>
                <TableHead>
                  <Input
                    placeholder="Filter..."
                    value={columnFilters.depot}
                    onChange={(e) => setColumnFilters({...columnFilters, depot: e.target.value})}
                    className="h-8"
                    data-testid="filter-history-depot"
                  />
                </TableHead>
                <TableHead>
                  <Input
                    placeholder="Filter..."
                    value={columnFilters.region}
                    onChange={(e) => setColumnFilters({...columnFilters, region: e.target.value})}
                    className="h-8"
                    data-testid="filter-region"
                  />
                </TableHead>
                <TableHead>
                  <Input
                    placeholder="Filter..."
                    value={columnFilters.units}
                    onChange={(e) => setColumnFilters({...columnFilters, units: e.target.value})}
                    className="h-8"
                    data-testid="filter-units"
                  />
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedData.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                    No sales history data available with current filters
                  </TableCell>
                </TableRow>
              ) : (
                sortedData
                  .slice(0, 100) // Show first 100 records
                  .map((history, idx) => {
                    return (
                      <TableRow key={`${history.id}-${idx}`}>
                        <TableCell>{history.year}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{history.month}</Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary">{calculateTDP(history.month, history.tdp)}</Badge>
                        </TableCell>
                        <TableCell>
                          <span className="font-medium">{getProductName(history.productId)}</span>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm text-muted-foreground">{getCategoryName(history.productId)}</span>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm text-muted-foreground">{getDepotName(history.depotId)}</span>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm text-muted-foreground">{getRegionName(history.depotId)}</span>
                        </TableCell>
                        <TableCell>{history.units.toLocaleString()}</TableCell>
                      </TableRow>
                    );
                  })
              )}
            </TableBody>
          </Table>
        </div>
        {sortedData.length > 100 && (
          <div className="border-t p-3 text-center text-sm text-muted-foreground">
            Showing first 100 of {sortedData.length} records. Use filters to narrow results.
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
