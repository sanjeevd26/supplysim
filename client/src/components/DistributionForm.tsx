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
import { Truck } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface DistributionFormProps {
  gameId: string;
  teamId: string;
  round: number;
}

export default function DistributionForm({ gameId, teamId, round }: DistributionFormProps) {
  const [from, setFrom] = useState('Factory');
  const [to, setTo] = useState('Depot A');
  const [truck30, setTruck30] = useState('');
  const [truck60, setTruck60] = useState('');
  const { toast } = useToast();

  const submitDistributionMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', `/api/games/${gameId}/distribution`, {
        teamId,
        round,
        fromLocation: from,
        toLocation: to,
        truck30Count: parseInt(truck30) || 0,
        truck60Count: parseInt(truck60) || 0,
      });
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'teams'] });
      toast({ title: 'Distribution submitted successfully!' });
      setTruck30('');
      setTruck60('');
    },
    onError: (error: Error) => {
      toast({ title: 'Failed to submit distribution', description: error.message, variant: 'destructive' });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitDistributionMutation.mutate();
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
                  <SelectItem value="Factory">Factory</SelectItem>
                  <SelectItem value="Depot A">Depot A</SelectItem>
                  <SelectItem value="Depot B">Depot B</SelectItem>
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
                  <SelectItem value="Depot A">Depot A</SelectItem>
                  <SelectItem value="Depot B">Depot B</SelectItem>
                  <SelectItem value="North">North</SelectItem>
                  <SelectItem value="South">South</SelectItem>
                  <SelectItem value="East">East</SelectItem>
                  <SelectItem value="West">West</SelectItem>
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
        <Button 
          type="submit" 
          onClick={handleSubmit} 
          disabled={submitDistributionMutation.isPending}
          data-testid="button-submit-distribution"
        >
          <Truck className="mr-2 h-4 w-4" />
          {submitDistributionMutation.isPending ? 'Submitting...' : 'Book Trucks'}
        </Button>
      </CardFooter>
    </Card>
  );
}
