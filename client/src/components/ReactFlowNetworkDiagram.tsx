import { useCallback, useState, useEffect, useMemo } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  Node,
  Edge,
  Connection,
  useNodesState,
  useEdgesState,
  addEdge,
  NodeTypes,
  EdgeTypes,
  Panel,
  Handle,
  Position,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Trash2, Save, Eye, Edit, Factory, Warehouse, Store } from 'lucide-react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import type { Location, Route, Product, ProductionLine, Category, Region, LocationDiagramState } from '@shared/schema';

interface ReactFlowNetworkDiagramProps {
  gameId: string;
  locations: Location[];
  routes: Route[];
  products: Product[];
  productionLines: ProductionLine[];
  categories: Category[];
  regions: Region[];
  editable?: boolean;
}

// Custom node component for locations
function LocationNode({ data }: { data: any }) {
  const Icon = data.type === 'factory' ? Factory : data.type === 'hub' ? Warehouse : Store;
  const bgColor = data.type === 'factory'
    ? 'bg-amber-700'
    : data.type === 'hub'
    ? 'bg-orange-700'
    : 'bg-gray-600';

  return (
    <div className={`${bgColor} text-white px-3 py-2 rounded-md border border-white/20 min-w-[120px] relative shadow-sm`}>
      {/* Target handle (left side) - for incoming connections */}
      {data.type !== 'factory' && (
        <Handle
          type="target"
          position={Position.Left}
          id="input"
          style={{ background: '#fff', width: '8px', height: '8px', border: '2px solid #334155' }}
        />
      )}
      
      <div className="flex items-center gap-1.5 mb-0.5">
        <Icon className="h-3.5 w-3.5" />
        <div className="font-medium text-xs">{data.label}</div>
      </div>
      {data.products && data.products.length > 0 && (
        <div className="text-[10px] opacity-80 mt-0.5 line-clamp-1">
          {data.products.join(', ')}
        </div>
      )}
      <div className="text-[9px] opacity-70 mt-0.5">
        {data.region}
      </div>
      
      {/* Source handle (right side) - for outgoing connections */}
      {data.type !== 'customer' && (
        <Handle
          type="source"
          position={Position.Right}
          id="output"
          style={{ background: '#fff', width: '8px', height: '8px', border: '2px solid #334155' }}
        />
      )}
    </div>
  );
}

const nodeTypes: NodeTypes = {
  location: LocationNode,
};

export default function ReactFlowNetworkDiagram({
  gameId,
  locations,
  routes,
  products,
  productionLines,
  categories,
  regions,
  editable = false,
}: ReactFlowNetworkDiagramProps) {
  const { toast } = useToast();
  const [editMode, setEditMode] = useState(editable);

  // Load diagram state
  const { data: diagramStates = [] } = useQuery<LocationDiagramState[]>({
    queryKey: ['/api/games', gameId, 'diagram-state'],
  });

  // Get factory products
  const getFactoryProducts = useCallback((factory: Location) => {
    const factoryPLs = productionLines.filter(pl => pl.factoryId === factory.id);
    const productIds = new Set<string>();
    factoryPLs.forEach(pl => pl.productIds.forEach(pid => productIds.add(pid)));
    return products.filter(p => productIds.has(p.id));
  }, [productionLines, products]);

  // Initialize nodes from locations
  const initialNodes: Node[] = useMemo(() => {
    return locations.map((location, index) => {
      const region = regions.find(r => r.id === location.regionId);
      const factoryProducts = location.type === 'factory' ? getFactoryProducts(location) : [];
      
      // Get saved position or calculate default
      const savedState = diagramStates.find(s => s.locationId === location.id);
      const position = savedState
        ? { x: savedState.positionX, y: savedState.positionY }
        : {
            x: (index % 4) * 250 + 100,
            y: Math.floor(index / 4) * 150 + 100,
          };

      return {
        id: location.id,
        type: 'location',
        position,
        data: {
          label: location.name,
          type: location.type,
          region: region?.name || 'Unknown',
          products: factoryProducts.map(p => p.name),
          locationData: location,
        },
      };
    });
  }, [locations, regions, diagramStates, getFactoryProducts]);

  // Initialize edges from routes
  const initialEdges: Edge[] = useMemo(() => {
    return routes.map((route) => ({
      id: route.id,
      source: route.fromLocationId,
      target: route.toLocationId,
      sourceHandle: 'output',
      targetHandle: 'input',
      type: 'smoothstep',
      animated: editMode,
      label: `${route.leadTimeTDPs} TDP`,
      style: { stroke: editMode ? '#3b82f6' : '#64748b', strokeWidth: 2 },
      labelStyle: { fill: editMode ? '#3b82f6' : '#64748b', fontSize: 10, fontWeight: 500 },
      labelBgStyle: { fill: 'white', fillOpacity: 0.8 },
      data: { routeData: route },
    }));
  }, [routes, editMode]);

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  // Update nodes and edges when data changes
  useEffect(() => {
    setNodes(initialNodes);
  }, [initialNodes, setNodes]);

  useEffect(() => {
    setEdges(initialEdges);
  }, [initialEdges, setEdges]);

  // Save diagram state mutation
  const saveDiagramStateMutation = useMutation({
    mutationFn: async (states: { locationId: string; positionX: number; positionY: number }[]) => {
      const res = await apiRequest('POST', `/api/games/${gameId}/diagram-state/batch`, { states });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'diagram-state'] });
      toast({ title: 'Diagram layout saved' });
    },
  });

  // Save positions
  const handleSavePositions = useCallback(() => {
    const states = nodes.map(node => ({
      locationId: node.id,
      positionX: node.position.x,
      positionY: node.position.y,
    }));
    saveDiagramStateMutation.mutate(states);
  }, [nodes, saveDiagramStateMutation]);

  // Validate connection - ensure valid location type connections
  const isValidConnection = useCallback((connection: Connection) => {
    const sourceNode = nodes.find(n => n.id === connection.source);
    const targetNode = nodes.find(n => n.id === connection.target);

    if (!sourceNode || !targetNode) return false;

    const sourceType = sourceNode.data.type;
    const targetType = targetNode.data.type;

    // Validation rules:
    // factory -> depot or hub
    // hub -> depot or customer
    // depot -> customer
    if (sourceType === 'factory' && (targetType === 'depot' || targetType === 'hub')) return true;
    if (sourceType === 'hub' && (targetType === 'depot' || targetType === 'customer')) return true;
    if (sourceType === 'depot' && targetType === 'customer') return true;

    return false;
  }, [nodes]);

  // Create route mutation
  const createRouteMutation = useMutation({
    mutationFn: async (routeData: { fromLocationId: string; toLocationId: string }) => {
      const res = await apiRequest('POST', `/api/games/${gameId}/routes`, {
        ...routeData,
        leadTimeTDPs: 1,
        truck30Cost: 100,
        truck60Cost: 180,
        truck30Efficiency: 0.95,
        truck60Efficiency: 0.90,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'routes'] });
      toast({ title: 'Route created' });
    },
  });

  // Delete route mutation
  const deleteRouteMutation = useMutation({
    mutationFn: async (routeId: string) => {
      const res = await apiRequest('DELETE', `/api/routes/${routeId}`, {});
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'routes'] });
      toast({ title: 'Route deleted' });
    },
  });

  // Handle connection creation
  const onConnect = useCallback((params: Connection) => {
    if (!editMode) return;

    if (!isValidConnection(params)) {
      toast({
        title: 'Invalid connection',
        description: 'Please check connection rules: factory→depot/hub, hub→depot/customer, depot→customer',
        variant: 'destructive',
      });
      return;
    }

    // Check if route already exists
    const existingRoute = routes.find(
      r => r.fromLocationId === params.source && r.toLocationId === params.target
    );

    if (existingRoute) {
      toast({
        title: 'Route already exists',
        variant: 'destructive',
      });
      return;
    }

    createRouteMutation.mutate({
      fromLocationId: params.source!,
      toLocationId: params.target!,
    });
  }, [editMode, isValidConnection, routes, createRouteMutation, toast]);

  // Handle edge deletion
  const onEdgeClick = useCallback((event: React.MouseEvent, edge: Edge) => {
    if (!editMode) return;
    
    event.preventDefault();
    if (confirm('Delete this route?')) {
      deleteRouteMutation.mutate(edge.id);
    }
  }, [editMode, deleteRouteMutation]);

  return (
    <div className="w-full h-full">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={editMode ? onNodesChange : undefined}
        onEdgesChange={editMode ? onEdgesChange : undefined}
        onConnect={onConnect}
        onEdgeClick={onEdgeClick}
        nodeTypes={nodeTypes}
        fitView
        nodesDraggable={editMode}
        nodesConnectable={editMode}
        elementsSelectable={editMode}
        className="bg-muted/30"
      >
        <Background color="#94a3b8" gap={16} />
        <Controls showInteractive={false} />
        <MiniMap 
          nodeColor={(node) => {
            const type = node.data.type;
            return type === 'factory' ? '#b45309' : type === 'hub' ? '#c2410c' : '#4b5563';
          }}
          maskColor="rgb(240, 240, 240, 0.6)"
        />
        
        <Panel position="top-right" className="bg-card border rounded-md p-2 shadow-sm space-y-2">
          {editable && (
            <Button
              size="sm"
              variant={editMode ? 'default' : 'outline'}
              onClick={() => setEditMode(!editMode)}
              data-testid="button-toggle-edit-mode"
            >
              {editMode ? <Eye className="h-3.5 w-3.5 mr-1.5" /> : <Edit className="h-3.5 w-3.5 mr-1.5" />}
              {editMode ? 'View' : 'Edit'}
            </Button>
          )}
          {editMode && (
            <Button
              size="sm"
              onClick={handleSavePositions}
              disabled={saveDiagramStateMutation.isPending}
              data-testid="button-save-layout"
            >
              <Save className="h-3.5 w-3.5 mr-1.5" />
              Save
            </Button>
          )}
          <div className="text-[10px] text-muted-foreground pt-2 border-t space-y-0.5">
            <div className="flex items-center gap-1">
              <Factory className="h-3 w-3" /> Factory
            </div>
            <div className="flex items-center gap-1">
              <Warehouse className="h-3 w-3" /> Hub
            </div>
            <div className="flex items-center gap-1">
              <Store className="h-3 w-3" /> Depot
            </div>
          </div>
        </Panel>
      </ReactFlow>
    </div>
  );
}
