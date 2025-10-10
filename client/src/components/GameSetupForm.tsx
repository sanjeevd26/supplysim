import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Play, Save } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface GameTemplate {
  id: string;
  name: string;
  description?: string;
  configuration: {
    gameName: string;
    adminEmail?: string;
    totalTeams: number;
    totalRounds: number;
    roundDurationMinutes: number;
    factoryFixedCostDeveloped?: number;
    factoryFixedCostEmerging?: number;
    depotFixedCostDeveloped?: number;
    depotFixedCostEmerging?: number;
    hubFixedCostDeveloped?: number;
    hubFixedCostEmerging?: number;
  };
}

export default function GameSetupForm() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [gameName, setGameName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [totalTeams, setTotalTeams] = useState(4);
  const [totalRounds, setTotalRounds] = useState("12");
  const [roundDuration, setRoundDuration] = useState("1440");
  
  // Fixed cost configuration (per round overhead)
  const [factoryFixedCostDeveloped, setFactoryFixedCostDeveloped] = useState(50000);
  const [factoryFixedCostEmerging, setFactoryFixedCostEmerging] = useState(30000);
  const [depotFixedCostDeveloped, setDepotFixedCostDeveloped] = useState(15000);
  const [depotFixedCostEmerging, setDepotFixedCostEmerging] = useState(10000);
  const [hubFixedCostDeveloped, setHubFixedCostDeveloped] = useState(8000);
  const [hubFixedCostEmerging, setHubFixedCostEmerging] = useState(5000);
  
  const [selectedTemplate, setSelectedTemplate] = useState<string>("");
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [templateName, setTemplateName] = useState("");
  const [templateDescription, setTemplateDescription] = useState("");

  const { data: templates = [] } = useQuery<GameTemplate[]>({
    queryKey: ['/api/templates'],
  });

  const saveTemplateMutation = useMutation({
    mutationFn: async () => {
      const configuration = {
        gameName,
        adminEmail,
        totalTeams,
        totalRounds: parseInt(totalRounds),
        roundDurationMinutes: parseInt(roundDuration),
        factoryFixedCostDeveloped,
        factoryFixedCostEmerging,
        depotFixedCostDeveloped,
        depotFixedCostEmerging,
        hubFixedCostDeveloped,
        hubFixedCostEmerging,
      };

      const res = await apiRequest('POST', '/api/templates', {
        name: templateName,
        description: templateDescription,
        configuration,
      });
      
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/templates'] });
      toast({ 
        title: 'Template saved successfully!',
        description: 'You can now use this template for future games.'
      });
      setSaveDialogOpen(false);
      setTemplateName("");
      setTemplateDescription("");
    },
    onError: (error: Error) => {
      toast({ 
        title: 'Failed to save template', 
        description: error.message, 
        variant: 'destructive' 
      });
    },
  });

  const createGameMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', '/api/games', {
        name: gameName,
        adminEmail,
        totalTeams,
        humanTeams: 0,
        totalRounds: parseInt(totalRounds),
        roundDurationMinutes: parseInt(roundDuration),
        factoryFixedCostDeveloped,
        factoryFixedCostEmerging,
        depotFixedCostDeveloped,
        depotFixedCostEmerging,
        hubFixedCostDeveloped,
        hubFixedCostEmerging,
        humanTeamConfigs: [],
        players: []
      });
      
      return await res.json();
    },
    onSuccess: (response: any) => {
      queryClient.invalidateQueries({ queryKey: ['/api/games'] });
      toast({ 
        title: 'Game created successfully!',
        description: 'Configure your game in the setup wizard.'
      });
      setLocation(`/game-setup?gameId=${response.id}`);
    },
    onError: (error: Error) => {
      toast({ 
        title: 'Failed to create game', 
        description: error.message, 
        variant: 'destructive' 
      });
    },
  });

  const loadTemplate = (templateId: string) => {
    const template = templates.find((t: any) => t.id === templateId);
    if (!template) return;

    const config = template.configuration;
    setGameName(config.gameName || "");
    setAdminEmail(config.adminEmail || "");
    setTotalTeams(config.totalTeams || 4);
    setTotalRounds(String(config.totalRounds || 12));
    setRoundDuration(String(config.roundDurationMinutes || 1440));
    
    // Load fixed costs or use defaults (use ?? to preserve zero values)
    setFactoryFixedCostDeveloped(config.factoryFixedCostDeveloped ?? 50000);
    setFactoryFixedCostEmerging(config.factoryFixedCostEmerging ?? 30000);
    setDepotFixedCostDeveloped(config.depotFixedCostDeveloped ?? 15000);
    setDepotFixedCostEmerging(config.depotFixedCostEmerging ?? 10000);
    setHubFixedCostDeveloped(config.hubFixedCostDeveloped ?? 8000);
    setHubFixedCostEmerging(config.hubFixedCostEmerging ?? 5000);

    toast({
      title: 'Template loaded',
      description: `Configuration from "${template.name}" has been applied.`
    });
  };

  const handleSaveTemplate = () => {
    if (!templateName.trim()) {
      toast({ title: 'Template name is required', variant: 'destructive' });
      return;
    }
    saveTemplateMutation.mutate();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!gameName.trim()) {
      toast({ title: 'Game name is required', variant: 'destructive' });
      return;
    }

    createGameMutation.mutate();
  };

  const roundDurationOptions = [
    { value: "120", label: "2 hours" },
    { value: "360", label: "6 hours" },
    { value: "720", label: "12 hours" },
    { value: "1440", label: "1 day" },
    { value: "2880", label: "2 days" },
    { value: "4320", label: "3 days" },
    { value: "10080", label: "7 days" },
  ];

  const totalRoundsOptions = [
    { value: "3", label: "3 rounds" },
    { value: "6", label: "6 rounds" },
    { value: "9", label: "9 rounds" },
    { value: "12", label: "12 rounds" },
  ];

  return (
    <Card className="w-full max-w-4xl mx-auto">
      <CardHeader>
        <CardTitle>Create New Game</CardTitle>
        <CardDescription>
          Set up a new supply chain simulation game. Teams and players will be configured in the next step.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Template Selector */}
          {templates.length > 0 && (
            <div className="space-y-2 p-4 bg-muted rounded-lg">
              <Label htmlFor="template-select">Load from Template</Label>
              <Select 
                value={selectedTemplate} 
                onValueChange={(value) => {
                  setSelectedTemplate(value);
                  if (value) loadTemplate(value);
                }}
              >
                <SelectTrigger id="template-select" data-testid="select-template">
                  <SelectValue placeholder="Choose a template..." />
                </SelectTrigger>
                <SelectContent>
                  {templates.map((template: any) => (
                    <SelectItem key={template.id} value={template.id}>
                      {template.name}
                      {template.description && (
                        <span className="text-xs text-muted-foreground ml-2">
                          - {template.description}
                        </span>
                      )}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {selectedTemplate && (
                <p className="text-sm text-muted-foreground">
                  Template configuration loaded. You can modify the settings below.
                </p>
              )}
            </div>
          )}

          {/* Basic Game Settings */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold">Game Settings</h3>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSaveDialogOpen(true)}
                data-testid="button-save-template"
              >
                <Save className="mr-2 h-4 w-4" />
                Save as Template
              </Button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="gameName">Game Name</Label>
                <Input
                  id="gameName"
                  value={gameName}
                  onChange={(e) => setGameName(e.target.value)}
                  placeholder="Enter game name"
                  data-testid="input-game-name"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="adminEmail">Admin Email (optional)</Label>
                <Input
                  id="adminEmail"
                  type="email"
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  placeholder="your@email.com"
                  data-testid="input-admin-email"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="totalTeams">Total Teams (4-8)</Label>
                <Input
                  id="totalTeams"
                  type="number"
                  min="4"
                  max="8"
                  value={totalTeams}
                  onChange={(e) => setTotalTeams(parseInt(e.target.value) || 4)}
                  data-testid="input-total-teams"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="totalRounds">Number of Rounds</Label>
                <Select value={totalRounds} onValueChange={setTotalRounds}>
                  <SelectTrigger id="totalRounds" data-testid="select-total-rounds">
                    <SelectValue placeholder="Select rounds" />
                  </SelectTrigger>
                  <SelectContent>
                    {totalRoundsOptions.map(option => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="roundDuration">Round Duration</Label>
                <Select value={roundDuration} onValueChange={setRoundDuration}>
                  <SelectTrigger id="roundDuration" data-testid="select-round-duration">
                    <SelectValue placeholder="Select duration" />
                  </SelectTrigger>
                  <SelectContent>
                    {roundDurationOptions.map(option => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              {/* Fixed Costs Configuration */}
              <div className="md:col-span-2 space-y-4 pt-4 border-t">
                <div>
                  <h3 className="text-sm font-semibold mb-2">Fixed Costs Configuration (Per Round)</h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    Set overhead costs charged per round for each facility type. Teams pay these costs only for facilities they use.
                  </p>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-3">
                    <h4 className="text-sm font-medium">Factories</h4>
                    <div className="space-y-2">
                      <Label htmlFor="factoryDev" className="text-xs">Developed Region</Label>
                      <Input
                        id="factoryDev"
                        type="number"
                        min="0"
                        step="1000"
                        value={factoryFixedCostDeveloped}
                        onChange={(e) => setFactoryFixedCostDeveloped(parseFloat(e.target.value) || 0)}
                        data-testid="input-factory-fixed-cost-developed"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="factoryEmg" className="text-xs">Emerging Region</Label>
                      <Input
                        id="factoryEmg"
                        type="number"
                        min="0"
                        step="1000"
                        value={factoryFixedCostEmerging}
                        onChange={(e) => setFactoryFixedCostEmerging(parseFloat(e.target.value) || 0)}
                        data-testid="input-factory-fixed-cost-emerging"
                      />
                    </div>
                  </div>
                  
                  <div className="space-y-3">
                    <h4 className="text-sm font-medium">Depots</h4>
                    <div className="space-y-2">
                      <Label htmlFor="depotDev" className="text-xs">Developed Region</Label>
                      <Input
                        id="depotDev"
                        type="number"
                        min="0"
                        step="1000"
                        value={depotFixedCostDeveloped}
                        onChange={(e) => setDepotFixedCostDeveloped(parseFloat(e.target.value) || 0)}
                        data-testid="input-depot-fixed-cost-developed"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="depotEmg" className="text-xs">Emerging Region</Label>
                      <Input
                        id="depotEmg"
                        type="number"
                        min="0"
                        step="1000"
                        value={depotFixedCostEmerging}
                        onChange={(e) => setDepotFixedCostEmerging(parseFloat(e.target.value) || 0)}
                        data-testid="input-depot-fixed-cost-emerging"
                      />
                    </div>
                  </div>
                  
                  <div className="space-y-3">
                    <h4 className="text-sm font-medium">Hubs</h4>
                    <div className="space-y-2">
                      <Label htmlFor="hubDev" className="text-xs">Developed Region</Label>
                      <Input
                        id="hubDev"
                        type="number"
                        min="0"
                        step="1000"
                        value={hubFixedCostDeveloped}
                        onChange={(e) => setHubFixedCostDeveloped(parseFloat(e.target.value) || 0)}
                        data-testid="input-hub-fixed-cost-developed"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="hubEmg" className="text-xs">Emerging Region</Label>
                      <Input
                        id="hubEmg"
                        type="number"
                        min="0"
                        step="1000"
                        value={hubFixedCostEmerging}
                        onChange={(e) => setHubFixedCostEmerging(parseFloat(e.target.value) || 0)}
                        data-testid="input-hub-fixed-cost-emerging"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </form>
      </CardContent>
      <CardFooter>
        <Button
          type="submit"
          onClick={handleSubmit}
          disabled={createGameMutation.isPending}
          className="w-full"
          data-testid="button-create-game"
        >
          <Play className="mr-2 h-4 w-4" />
          {createGameMutation.isPending ? 'Creating Game...' : 'Create Game'}
        </Button>
      </CardFooter>

      {/* Save Template Dialog */}
      <Dialog open={saveDialogOpen} onOpenChange={setSaveDialogOpen}>
        <DialogContent data-testid="dialog-save-template">
          <DialogHeader>
            <DialogTitle>Save as Template</DialogTitle>
            <DialogDescription>
              Save the current game configuration as a template for future use.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="template-name">Template Name</Label>
              <Input
                id="template-name"
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                placeholder="e.g., Standard 8-Team Game"
                data-testid="input-template-name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="template-description">Description (optional)</Label>
              <Input
                id="template-description"
                value={templateDescription}
                onChange={(e) => setTemplateDescription(e.target.value)}
                placeholder="Brief description of this template"
                data-testid="input-template-description"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setSaveDialogOpen(false)}
              data-testid="button-cancel-template"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSaveTemplate}
              disabled={saveTemplateMutation.isPending}
              data-testid="button-confirm-save-template"
            >
              {saveTemplateMutation.isPending ? 'Saving...' : 'Save Template'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
