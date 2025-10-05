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
import { Copy } from 'lucide-react';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import type { Location, Region } from '@shared/schema';

const locationFormSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  type: z.enum(['factory', 'hub', 'depot'], { required_error: 'Please select a type' }),
  regionId: z.string().min(1, 'Please select a region'),
  productsCategory: z.enum(['Personal Care', 'Nutrition']).optional(),
  storageCostPerPalletPerTDP: z.number().min(0, 'Cost must be positive'),
});

type LocationFormValues = z.infer<typeof locationFormSchema>;

interface AddLocationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  gameId: string;
  regions: Region[];
  existingLocations: Location[];
}

export default function AddLocationDialog({
  open,
  onOpenChange,
  gameId,
  regions,
  existingLocations,
}: AddLocationDialogProps) {
  const { toast } = useToast();
  const [duplicateFrom, setDuplicateFrom] = useState<string>('');

  const form = useForm<LocationFormValues>({
    resolver: zodResolver(locationFormSchema),
    defaultValues: {
      name: '',
      type: undefined,
      regionId: '',
      productsCategory: undefined,
      storageCostPerPalletPerTDP: 2.5,
    },
  });

  const createLocationMutation = useMutation({
    mutationFn: async (data: LocationFormValues) => {
      const res = await apiRequest('POST', `/api/games/${gameId}/locations`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'locations'] });
      toast({ title: 'Location created successfully' });
      form.reset();
      setDuplicateFrom('');
      onOpenChange(false);
    },
    onError: (error: any) => {
      toast({
        title: 'Failed to create location',
        description: error.message || 'Please try again',
        variant: 'destructive',
      });
    },
  });

  const onSubmit = (data: LocationFormValues) => {
    createLocationMutation.mutate(data);
  };

  const handleDuplicate = (locationId: string) => {
    const location = existingLocations.find(l => l.id === locationId);
    if (location) {
      setDuplicateFrom(locationId);
      form.reset({
        name: `${location.name} (Copy)`,
        type: location.type as 'factory' | 'hub' | 'depot',
        regionId: location.regionId,
        productsCategory: location.productsCategory as 'Personal Care' | 'Nutrition' | undefined,
        storageCostPerPalletPerTDP: location.storageCostPerPalletPerTDP,
      });
    }
  };

  const locationType = form.watch('type');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Add New Location</DialogTitle>
          <DialogDescription>
            Create a new location or duplicate an existing one
          </DialogDescription>
        </DialogHeader>

        <div className="mb-4">
          <label className="text-sm font-medium mb-2 block">Duplicate From (Optional)</label>
          <Select value={duplicateFrom} onValueChange={handleDuplicate}>
            <SelectTrigger data-testid="select-duplicate-location">
              <SelectValue placeholder="Select a location to duplicate" />
            </SelectTrigger>
            <SelectContent>
              {existingLocations.map((location) => (
                <SelectItem key={location.id} value={location.id}>
                  <div className="flex items-center gap-2">
                    <Copy className="h-3 w-3" />
                    <span>{location.name}</span>
                    <Badge variant="outline" className="capitalize text-xs">
                      {location.type}
                    </Badge>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Location Name</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder="e.g., Central Hub"
                      data-testid="input-location-name"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Type</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-location-type">
                          <SelectValue placeholder="Select type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="factory">Factory</SelectItem>
                        <SelectItem value="hub">Hub</SelectItem>
                        <SelectItem value="depot">Depot</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="regionId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Region</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-location-region">
                          <SelectValue placeholder="Select region" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {regions.map((region) => (
                          <SelectItem key={region.id} value={region.id}>
                            {region.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {locationType === 'factory' && (
              <FormField
                control={form.control}
                name="productsCategory"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Products Category</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-products-category">
                          <SelectValue placeholder="Select category" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="Personal Care">Personal Care</SelectItem>
                        <SelectItem value="Nutrition">Nutrition</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <FormField
              control={form.control}
              name="storageCostPerPalletPerTDP"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Storage Cost per Pallet per TDP ($)</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="0.1"
                      {...field}
                      onChange={(e) => field.onChange(parseFloat(e.target.value))}
                      data-testid="input-storage-cost"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-2 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  onOpenChange(false);
                  form.reset();
                  setDuplicateFrom('');
                }}
                data-testid="button-cancel-location"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createLocationMutation.isPending}
                data-testid="button-create-location"
              >
                Create Location
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
