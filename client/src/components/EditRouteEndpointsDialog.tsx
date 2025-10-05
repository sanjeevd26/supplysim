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
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import type { Route, Location } from '@shared/schema';

const endpointFormSchema = z.object({
  fromLocationId: z.string().min(1, 'Please select a source location'),
  toLocationId: z.string().min(1, 'Please select a destination location'),
});

type EndpointFormValues = z.infer<typeof endpointFormSchema>;

interface EditRouteEndpointsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  route: Route;
  locations: Location[];
  gameId: string;
}

export default function EditRouteEndpointsDialog({
  open,
  onOpenChange,
  route,
  locations,
  gameId,
}: EditRouteEndpointsDialogProps) {
  const { toast } = useToast();

  const form = useForm<EndpointFormValues>({
    resolver: zodResolver(endpointFormSchema),
    defaultValues: {
      fromLocationId: route.fromLocationId,
      toLocationId: route.toLocationId,
    },
  });

  const updateRouteMutation = useMutation({
    mutationFn: async (data: EndpointFormValues) => {
      const res = await apiRequest('PATCH', `/api/routes/${route.id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'routes'] });
      toast({ title: 'Route endpoints updated successfully' });
      onOpenChange(false);
    },
    onError: (error: any) => {
      toast({
        title: 'Failed to update route endpoints',
        description: error.message || 'Please try again',
        variant: 'destructive',
      });
    },
  });

  const onSubmit = (data: EndpointFormValues) => {
    if (data.fromLocationId === data.toLocationId) {
      toast({
        title: 'Invalid route',
        description: 'Source and destination must be different',
        variant: 'destructive',
      });
      return;
    }
    updateRouteMutation.mutate(data);
  };

  const fromLocationId = form.watch('fromLocationId');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Edit Route Endpoints</DialogTitle>
          <DialogDescription>
            Change the source and destination locations for this route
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
                      <SelectTrigger data-testid="select-edit-from-location">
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
                      <SelectTrigger data-testid="select-edit-to-location">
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

            <div className="flex justify-end gap-2 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                data-testid="button-cancel-edit-endpoints"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={updateRouteMutation.isPending}
                data-testid="button-save-endpoints"
              >
                Save Changes
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
