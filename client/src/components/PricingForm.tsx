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
import { DollarSign, TrendingUp } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

const products = ['Product X', 'Product Y'];
const regions = ['North', 'South', 'East', 'West'];

interface PricingFormProps {
  gameId: string;
  teamId: string;
  round: number;
}

export default function PricingForm({ gameId, teamId, round }: PricingFormProps) {
  const [selectedRegion, setSelectedRegion] = useState<string>('North');
  const [selectedProduct, setSelectedProduct] = useState<string>('Product X');
  const [price, setPrice] = useState('');
  const [promotion, setPromotion] = useState('');
  const { toast } = useToast();

  const submitPricingMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', `/api/games/${gameId}/pricing`, {
        teamId,
        round,
        region: selectedRegion,
        product: selectedProduct,
        price: parseFloat(price) || 0,
        promotionBudget: parseFloat(promotion) || 0,
      });
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'teams'] });
      toast({ title: 'Pricing submitted successfully!' });
      setPrice('');
      setPromotion('');
    },
    onError: (error: Error) => {
      toast({ title: 'Failed to submit pricing', description: error.message, variant: 'destructive' });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitPricingMutation.mutate();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Pricing & Promotions</CardTitle>
        <CardDescription>Set product prices and promotional spending for this month</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="price-region">Region</Label>
              <Select value={selectedRegion} onValueChange={setSelectedRegion}>
                <SelectTrigger id="price-region" data-testid="select-price-region">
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
              <Label htmlFor="price-product">Product</Label>
              <Select value={selectedProduct} onValueChange={setSelectedProduct}>
                <SelectTrigger id="price-product" data-testid="select-price-product">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {products.map(product => (
                    <SelectItem key={product} value={product}>{product}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="price">Price per Unit ($)</Label>
              <div className="relative">
                <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input 
                  id="price" 
                  type="number" 
                  placeholder="0.00"
                  className="pl-9"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  data-testid="input-price"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="promotion">Promotion Budget ($)</Label>
              <div className="relative">
                <TrendingUp className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input 
                  id="promotion" 
                  type="number" 
                  placeholder="0"
                  className="pl-9"
                  value={promotion}
                  onChange={(e) => setPromotion(e.target.value)}
                  data-testid="input-promotion"
                />
              </div>
              <p className="text-xs text-muted-foreground">Max 10% of previous month revenue</p>
            </div>
          </div>
        </form>
      </CardContent>
      <CardFooter>
        <Button 
          type="submit" 
          onClick={handleSubmit} 
          disabled={submitPricingMutation.isPending}
          data-testid="button-submit-pricing"
        >
          <DollarSign className="mr-2 h-4 w-4" />
          {submitPricingMutation.isPending ? 'Submitting...' : 'Update Pricing'}
        </Button>
      </CardFooter>
    </Card>
  );
}
