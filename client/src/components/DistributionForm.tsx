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
import { Truck } from "lucide-react";

export default function DistributionForm() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [truck30, setTruck30] = useState('');
  const [truck60, setTruck60] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    console.log('Distribution submitted:', { from, to, truck30, truck60 });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Distribution Planning</CardTitle>
        <CardDescription>Book trucks for stock transfers between locations</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="from">From Location</Label>
              <Select value={from} onValueChange={setFrom}>
                <SelectTrigger id="from" data-testid="select-from">
                  <SelectValue placeholder="Select location" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="factory-evercrest">Factory - Evercrest</SelectItem>
                  <SelectItem value="factory-emberdale">Factory - Emberdale</SelectItem>
                  <SelectItem value="hub-oasis">Hub - Oasis City</SelectItem>
                  <SelectItem value="hub-windmere">Hub - Windmere</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="to">To Location</Label>
              <Select value={to} onValueChange={setTo}>
                <SelectTrigger id="to" data-testid="select-to">
                  <SelectValue placeholder="Select location" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="depot-riverton">Depot - Riverton</SelectItem>
                  <SelectItem value="depot-virelia">Depot - Virelia</SelectItem>
                  <SelectItem value="depot-brookhaven">Depot - Brookhaven</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="truck30">30 Pallet Trucks</Label>
              <Input 
                id="truck30" 
                type="number" 
                placeholder="0"
                value={truck30}
                onChange={(e) => setTruck30(e.target.value)}
                data-testid="input-truck30"
              />
              <p className="text-xs text-muted-foreground">Higher efficiency, lower capacity</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="truck60">60 Pallet Trucks</Label>
              <Input 
                id="truck60" 
                type="number" 
                placeholder="0"
                value={truck60}
                onChange={(e) => setTruck60(e.target.value)}
                data-testid="input-truck60"
              />
              <p className="text-xs text-muted-foreground">Lower cost per pallet, higher capacity</p>
            </div>
          </div>
        </form>
      </CardContent>
      <CardFooter>
        <Button type="submit" onClick={handleSubmit} data-testid="button-submit-distribution">
          <Truck className="mr-2 h-4 w-4" />
          Book Trucks
        </Button>
      </CardFooter>
    </Card>
  );
}
