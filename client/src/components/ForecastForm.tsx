import { useState } from "react";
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

const products = ['Avion', 'Harmonia', 'Renara', 'SuperFuel', 'Nutron', 'VitaMax'];
const regions = ['Novaria', 'LalaLand'];
const depots = {
  Novaria: ['Oasis City', 'Riverton', 'Virelia', 'Evercrest', 'Windmere', 'Brookhaven', 'Emberdale'],
  LalaLand: ['Navanya', 'Duniyabad', 'Nizamgarh', 'Pimpor', 'Itahalli', 'Aliyur', 'Vidyapur', 'Indranagar']
};

export default function ForecastForm() {
  const [selectedRegion, setSelectedRegion] = useState<string>('Novaria');
  const [selectedProduct, setSelectedProduct] = useState<string>('Avion');
  const [selectedDepot, setSelectedDepot] = useState<string>('Oasis City');
  const [tdpValues, setTdpValues] = useState({ tdp1: '', tdp2: '', tdp3: '' });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    console.log('Forecast submitted:', { selectedRegion, selectedProduct, selectedDepot, tdpValues });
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
                  {depots[selectedRegion as keyof typeof depots].map(depot => (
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
        <Button type="submit" onClick={handleSubmit} data-testid="button-submit-forecast">
          <Save className="mr-2 h-4 w-4" />
          Save Forecast
        </Button>
      </CardFooter>
    </Card>
  );
}
