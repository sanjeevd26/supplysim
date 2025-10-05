import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import type { Location, Category } from '@shared/schema';

const routeFormSchema = z.object({
  fromLocationId: z.string().min(1, 'Please select a source location'),
  toLocationId: z.string().min(1, 'Please select a destination location'),
  categoryId: z.string().min(1, 'Please select a category'),
  leadTimeTDPs: z.number().min(1, 'Lead time must be at least 1 TDP'),
  truck30Cost: z.number().min(0, 'Cost must be positive'),
  truck30Efficiency: z.number().min(0).max(1, 'Efficiency must be between 0 and 1'),
  truck60Cost: z.number().min(0, 'Cost must be positive'),
  truck60Efficiency: z.number().min(0).max(1, 'Efficiency must be between 0 and 1'),
});

type RouteFormValues = z.infer<typeof routeFormSchema>;

interface AddRouteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  gameId: string;
  locations: Location[];
  categories: Category[];
}

export default function AddRouteDialog({
  open,
  onOpenChange,
  gameId,
  locations,
  categories,
}: AddRouteDialogProps) {
  const { toast } = useToast();

  const form = useForm<RouteFormValues>({
    resolver: zodResolver(routeFormSchema),
    defaultValues: {
      fromLocationId: '',
      toLocationId: '',
      categoryId: '',
      leadTimeTDPs: 1,
      truck30Cost: 100,
      truck30Efficiency: 0.95,
      truck60Cost: 180,
      truck60Efficiency: 0.90,
    },
  });

  const createRouteMutation = useMutation({
    mutationFn: async (data: RouteFormValues) => {
      const res = await apiRequest('POST', `/api/games/${gameId}/routes`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'routes'] });
      toast({ title: 'Route created successfully' });
      form.reset();
      onOpenChange(false);
    },
    onError: (error: any) => {
      toast({
        title: 'Failed to create route',
        description: error.message || 'Please try again',
        variant: 'destructive',
      });
    },
  });

  const onSubmit = (data: RouteFormValues) => {
    if (data.fromLocationId === data.toLocationId) {
      toast({
        title: 'Invalid route',
        description: 'Source and destination must be different',
        variant: 'destructive',
      });
      return;
    }
    createRouteMutation.mutate(data);
  };

  const fromLocationId = form.watch('fromLocationId');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Add New Route</DialogTitle>
          <DialogDescription>
            Create a new transportation route between locations
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="fromLocationId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>From Location</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger data-testid="select-from-location">
                        <SelectValue placeholder="Select source location" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {locations.map((location) => (
                        <SelectItem key={location.id} value={location.id}>
                          <div className="flex items-center gap-2">
                            <span>{location.name}</span>
                            <Badge variant="outline" className="capitalize text-xs">
                              {location.type}
                            </Badge>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="toLocationId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>To Location</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger data-testid="select-to-location">
                        <SelectValue placeholder="Select destination location" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {locations
                        .filter((loc) => loc.id !== fromLocationId)
                        .map((location) => (
                          <SelectItem key={location.id} value={location.id}>
                            <div className="flex items-center gap-2">
                              <span>{location.name}</span>
                              <Badge variant="outline" className="capitalize text-xs">
                                {location.type}
                              </Badge>
                            </div>
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="categoryId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Category</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger data-testid="select-category">
                        <SelectValue placeholder="Select category" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {categories.map((category) => (
                        <SelectItem key={category.id} value={category.id}>
                          {category.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="leadTimeTDPs"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Lead Time (TDPs)</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      {...field}
                      onChange={(e) => field.onChange(parseInt(e.target.value))}
                      data-testid="input-leadtime"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="truck30Cost"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>30-Pallet Truck Cost ($)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step="10"
                        {...field}
                        onChange={(e) => field.onChange(parseFloat(e.target.value))}
                        data-testid="input-truck30-cost"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="truck30Efficiency"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>30-Pallet Efficiency (0-1)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step="0.01"
                        {...field}
                        onChange={(e) => field.onChange(parseFloat(e.target.value))}
                        data-testid="input-truck30-efficiency"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="truck60Cost"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>60-Pallet Truck Cost ($)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step="10"
                        {...field}
                        onChange={(e) => field.onChange(parseFloat(e.target.value))}
                        data-testid="input-truck60-cost"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="truck60Efficiency"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>60-Pallet Efficiency (0-1)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step="0.01"
                        {...field}
                        onChange={(e) => field.onChange(parseFloat(e.target.value))}
                        data-testid="input-truck60-efficiency"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="flex justify-end gap-2 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                data-testid="button-cancel-route"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createRouteMutation.isPending}
                data-testid="button-create-route"
              >
                Create Route
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
