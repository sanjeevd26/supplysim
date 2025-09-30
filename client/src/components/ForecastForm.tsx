import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Save } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

const products = ['Product X', 'Product Y'];
const regions = ['North', 'South', 'East', 'West'];
const depots = ['Depot A', 'Depot B'];

interface ForecastFormProps {
  gameId: string;
  teamId: string;
  round: number;
}

export default function ForecastForm({ gameId, teamId, round }: ForecastFormProps) {
  const [selectedRegion, setSelectedRegion] = useState<string>('North');
  const [selectedProduct, setSelectedProduct] = useState<string>('Product X');
  const [selectedDepot, setSelectedDepot] = useState<string>('Depot A');
  const [tdpValues, setTdpValues] = useState({ tdp1: '', tdp2: '', tdp3: '' });
  const { toast } = useToast();

  const submitForecastMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', `/api/games/${gameId}/forecasts`, {
        teamId,
        round,
        region: selectedRegion,
        depot: selectedDepot,
        product: selectedProduct,
        tdp1: parseInt(tdpValues.tdp1) || 0,
        tdp2: parseInt(tdpValues.tdp2) || 0,
        tdp3: parseInt(tdpValues.tdp3) || 0,
      });
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'teams'] });
      toast({ title: 'Forecast submitted successfully!' });
      setTdpValues({ tdp1: '', tdp2: '', tdp3: '' });
    },
    onError: (error: Error) => {
      toast({ title: 'Failed to submit forecast', description: error.message, variant: 'destructive' });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitForecastMutation.mutate();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Demand Forecast</CardTitle>
        <CardDescription>Submit your forecast for the next 3 TDPs (Ten Day Periods)</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="region">Region</Label>
              <Select value={selectedRegion} onValueChange={setSelectedRegion}>
                <SelectTrigger id="region" data-testid="select-region">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {regions.map(region => (
                    <SelectItem key={region} value={region}>{region}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="product">Product</Label>
              <Select value={selectedProduct} onValueChange={setSelectedProduct}>
                <SelectTrigger id="product" data-testid="select-product">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {products.map(product => (
                    <SelectItem key={product} value={product}>{product}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="depot">Depot</Label>
              <Select value={selectedDepot} onValueChange={setSelectedDepot}>
                <SelectTrigger id="depot" data-testid="select-depot">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {depots.map(depot => (
                    <SelectItem key={depot} value={depot}>{depot}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="tdp1">TDP 1 Quantity</Label>
              <Input 
                id="tdp1" 
                type="number" 
                placeholder="0"
                value={tdpValues.tdp1}
                onChange={(e) => setTdpValues({...tdpValues, tdp1: e.target.value})}
                data-testid="input-tdp1"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tdp2">TDP 2 Quantity</Label>
              <Input 
                id="tdp2" 
                type="number" 
                placeholder="0"
                value={tdpValues.tdp2}
                onChange={(e) => setTdpValues({...tdpValues, tdp2: e.target.value})}
                data-testid="input-tdp2"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tdp3">TDP 3 Quantity</Label>
              <Input 
                id="tdp3" 
                type="number" 
                placeholder="0"
                value={tdpValues.tdp3}
                onChange={(e) => setTdpValues({...tdpValues, tdp3: e.target.value})}
                data-testid="input-tdp3"
              />
            </div>
          </div>
        </form>
      </CardContent>
      <CardFooter>
        <Button 
          type="submit" 
          onClick={handleSubmit} 
          disabled={submitForecastMutation.isPending}
          data-testid="button-submit-forecast"
        >
          <Save className="mr-2 h-4 w-4" />
          {submitForecastMutation.isPending ? 'Submitting...' : 'Save Forecast'}
        </Button>
      </CardFooter>
    </Card>
  );
}
