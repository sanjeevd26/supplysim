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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Trash2, Play, Save, Users } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface HumanTeam {
  id: string;
  teamName: string;
  email: string;
}

interface Player {
  id: string;
  username: string;
  password: string;
  email: string;
  teamId: string;
}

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
    humanTeams: number;
    humanTeamConfigs: Array<{
      teamName: string;
      email?: string;
    }>;
  };
}

export default function GameSetupForm() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [gameName, setGameName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [totalTeams, setTotalTeams] = useState(4);
  const [totalRounds, setTotalRounds] = useState("12");
  const [roundDuration, setRoundDuration] = useState("1440"); // in minutes, default 1 day
  const [humanTeams, setHumanTeams] = useState<HumanTeam[]>([
    { id: crypto.randomUUID(), teamName: "", email: "" }
  ]);
  
  const [selectedTemplate, setSelectedTemplate] = useState<string>("");
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [templateName, setTemplateName] = useState("");
  const [templateDescription, setTemplateDescription] = useState("");
  const [credentialsDialogOpen, setCredentialsDialogOpen] = useState(false);
  const [teamCredentials, setTeamCredentials] = useState<Array<{teamName: string; password: string}>>([]);
  const [createdGameId, setCreatedGameId] = useState<string>("");
  
  // Player management state
  const [activeTab, setActiveTab] = useState("config");
  const [players, setPlayers] = useState<Player[]>([]);
  const [playerCredentials, setPlayerCredentials] = useState<Array<{username: string; password: string; teamName: string}>>([]);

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
        humanTeams: humanTeams.length,
        humanTeamConfigs: humanTeams.map(team => ({
          teamName: team.teamName,
          email: team.email,
        })),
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
      const humanTeamConfigs = humanTeams.map(team => ({
        tempId: team.id, // Include temp ID for mapping
        teamName: team.teamName,
        email: team.email,
      }));

      const res = await apiRequest('POST', '/api/games', {
        name: gameName,
        adminEmail,
        totalTeams,
        humanTeams: humanTeams.length,
        totalRounds: parseInt(totalRounds),
        roundDurationMinutes: parseInt(roundDuration),
        humanTeamConfigs,
        players: players.map(p => ({
          username: p.username,
          password: p.password,
          email: p.email || undefined,
          tempTeamId: p.teamId // Send temp team ID for mapping
        }))
      });
      
      return await res.json();
    },
    onSuccess: (response: any) => {
      queryClient.invalidateQueries({ queryKey: ['/api/games'] });
      
      // If player credentials were returned, show them to the admin
      if (response.playerCredentials && response.playerCredentials.length > 0) {
        setPlayerCredentials(response.playerCredentials);
        setCreatedGameId(response.id);
        setCredentialsDialogOpen(true);
      } else if (response.teamCredentials && response.teamCredentials.length > 0) {
        // Fallback to team credentials if no players
        setTeamCredentials(response.teamCredentials);
        setCreatedGameId(response.id);
        setCredentialsDialogOpen(true);
      } else {
        // No credentials, redirect immediately
        toast({ 
          title: 'Game created successfully!',
          description: 'Configure your supply chain before starting the game.'
        });
        setLocation(`/game-setup?gameId=${response.id}`);
      }
    },
    onError: (error: Error) => {
      toast({ 
        title: 'Failed to create game', 
        description: error.message, 
        variant: 'destructive' 
      });
    },
  });

  const addHumanTeam = () => {
    if (humanTeams.length < totalTeams) {
      setHumanTeams([...humanTeams, { id: crypto.randomUUID(), teamName: "", email: "" }]);
    }
  };

  const removeHumanTeam = (id: string) => {
    if (humanTeams.length > 1) {
      setHumanTeams(humanTeams.filter(team => team.id !== id));
    }
  };

  const updateHumanTeam = (id: string, field: 'teamName' | 'email', value: string) => {
    setHumanTeams(humanTeams.map(team => 
      team.id === id ? { ...team, [field]: value } : team
    ));
  };

  // Player management functions
  const addPlayer = () => {
    setPlayers([...players, { 
      id: crypto.randomUUID(), 
      username: "", 
      password: "",
      email: "",
      teamId: humanTeams[0]?.id || ""
    }]);
  };

  const removePlayer = (id: string) => {
    setPlayers(players.filter(player => player.id !== id));
  };

  const updatePlayer = (id: string, field: keyof Player, value: string) => {
    setPlayers(players.map(player => 
      player.id === id ? { ...player, [field]: value } : player
    ));
  };

  const loadTemplate = (templateId: string) => {
    const template = templates.find((t: any) => t.id === templateId);
    if (!template) return;

    const config = template.configuration;
    setGameName(config.gameName || "");
    setAdminEmail(config.adminEmail || "");
    setTotalTeams(config.totalTeams || 4);
    setTotalRounds(String(config.totalRounds || 12));
    setRoundDuration(String(config.roundDurationMinutes || 1440));
    
    if (config.humanTeamConfigs && config.humanTeamConfigs.length > 0) {
      setHumanTeams(config.humanTeamConfigs.map((team: any) => ({
        id: crypto.randomUUID(),
        teamName: team.teamName,
        email: team.email || "",
      })));
    }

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
    
    // Validation
    if (!gameName.trim()) {
      toast({ title: 'Game name is required', variant: 'destructive' });
      return;
    }
    if (humanTeams.some(team => !team.teamName.trim())) {
      toast({ title: 'All human teams must have a name', variant: 'destructive' });
      return;
    }
    if (humanTeams.length > totalTeams) {
      toast({ title: 'Number of human teams cannot exceed total teams', variant: 'destructive' });
      return;
    }
    
    // Validate player accounts if any exist
    if (players.length > 0) {
      const invalidPlayer = players.find(p => !p.username.trim() || !p.password.trim() || !p.teamId);
      if (invalidPlayer) {
        toast({ 
          title: 'Invalid player data', 
          description: 'All players must have a username, password, and team assignment',
          variant: 'destructive' 
        });
        return;
      }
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

  const aiTeamsCount = totalTeams - humanTeams.length;

  return (
    <Card className="w-full max-w-4xl mx-auto">
      <CardHeader>
        <CardTitle>Create New Game</CardTitle>
        <CardDescription>
          Set up a new supply chain simulation game with custom settings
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

          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="config" data-testid="tab-config">
                Game Configuration
              </TabsTrigger>
              <TabsTrigger value="players" data-testid="tab-players">
                <Users className="mr-2 h-4 w-4" />
                Players
              </TabsTrigger>
            </TabsList>

            <TabsContent value="config" className="space-y-6 mt-6">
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
            </div>
          </div>

          {/* Human Teams Configuration */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold">Human Teams</h3>
              <Button
                type="button"
                size="sm"
                onClick={addHumanTeam}
                disabled={humanTeams.length >= totalTeams}
                data-testid="button-add-human-team"
              >
                <Plus className="mr-2 h-4 w-4" />
                Add Team
              </Button>
            </div>
            <div className="space-y-3">
              {humanTeams.map((team, index) => (
                <div key={team.id} className="flex gap-3 items-end">
                  <div className="flex-1 space-y-2">
                    <Label htmlFor={`team-name-${team.id}`}>Team {index + 1} Name</Label>
                    <Input
                      id={`team-name-${team.id}`}
                      value={team.teamName}
                      onChange={(e) => updateHumanTeam(team.id, 'teamName', e.target.value)}
                      placeholder="Team name"
                      data-testid={`input-team-name-${index}`}
                      required
                    />
                  </div>
                  <div className="flex-1 space-y-2">
                    <Label htmlFor={`team-email-${team.id}`}>Email (optional)</Label>
                    <Input
                      id={`team-email-${team.id}`}
                      type="email"
                      value={team.email}
                      onChange={(e) => updateHumanTeam(team.id, 'email', e.target.value)}
                      placeholder="team@email.com"
                      data-testid={`input-team-email-${index}`}
                    />
                  </div>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    onClick={() => removeHumanTeam(team.id)}
                    disabled={humanTeams.length === 1}
                    data-testid={`button-remove-team-${index}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          </div>

          {/* AI Teams Summary */}
          {aiTeamsCount > 0 && (
            <div className="bg-muted p-4 rounded-lg">
              <p className="text-sm text-muted-foreground">
                {aiTeamsCount} AI team{aiTeamsCount !== 1 ? 's' : ''} will be created automatically
              </p>
            </div>
          )}
            </TabsContent>

            <TabsContent value="players" className="space-y-6 mt-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-semibold">Player Accounts</h3>
                    <p className="text-sm text-muted-foreground mt-1">
                      Create individual player accounts and assign them to teams
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={addPlayer}
                    disabled={humanTeams.length === 0}
                    data-testid="button-add-player"
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    Add Player
                  </Button>
                </div>

                {humanTeams.length === 0 ? (
                  <div className="bg-muted p-6 rounded-lg text-center">
                    <p className="text-sm text-muted-foreground">
                      Please create at least one human team in the Game Configuration tab before adding players.
                    </p>
                  </div>
                ) : players.length === 0 ? (
                  <div className="bg-muted p-6 rounded-lg text-center">
                    <p className="text-sm text-muted-foreground">
                      No players added yet. Click "Add Player" to create player accounts.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {players.map((player, index) => (
                      <div key={player.id} className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end p-3 bg-muted/50 rounded-lg">
                        <div className="space-y-2">
                          <Label htmlFor={`player-username-${player.id}`}>Username</Label>
                          <Input
                            id={`player-username-${player.id}`}
                            value={player.username}
                            onChange={(e) => updatePlayer(player.id, 'username', e.target.value)}
                            placeholder="player123"
                            data-testid={`input-player-username-${index}`}
                            required
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor={`player-password-${player.id}`}>Password</Label>
                          <Input
                            id={`player-password-${player.id}`}
                            type="text"
                            value={player.password}
                            onChange={(e) => updatePlayer(player.id, 'password', e.target.value)}
                            placeholder="password123"
                            data-testid={`input-player-password-${index}`}
                            required
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor={`player-team-${player.id}`}>Team Assignment</Label>
                          <Select 
                            value={player.teamId} 
                            onValueChange={(value) => updatePlayer(player.id, 'teamId', value)}
                          >
                            <SelectTrigger id={`player-team-${player.id}`} data-testid={`select-player-team-${index}`}>
                              <SelectValue placeholder="Select team" />
                            </SelectTrigger>
                            <SelectContent>
                              {humanTeams.map((team) => (
                                <SelectItem key={team.id} value={team.id}>
                                  {team.teamName || `Team ${humanTeams.indexOf(team) + 1}`}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <Button
                          type="button"
                          size="icon"
                          variant="outline"
                          onClick={() => removePlayer(player.id)}
                          data-testid={`button-remove-player-${index}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </TabsContent>
          </Tabs>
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

      {/* Player/Team Credentials Dialog */}
      <Dialog open={credentialsDialogOpen} onOpenChange={setCredentialsDialogOpen}>
        <DialogContent className="max-w-2xl" data-testid="dialog-credentials">
          <DialogHeader>
            <DialogTitle>
              {playerCredentials.length > 0 ? 'Player Login Credentials' : 'Team Login Credentials'}
            </DialogTitle>
            <DialogDescription>
              {playerCredentials.length > 0 
                ? 'Share these credentials with your players so they can login and play the game.'
                : 'Share these credentials with your teams so they can login and play the game. Players should use the "Team Login" tab on the login page.'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="rounded-lg border p-4 bg-muted">
              <p className="text-sm font-medium mb-3">Copy and share these credentials:</p>
              <div className="space-y-3">
                {playerCredentials.length > 0 ? (
                  playerCredentials.map((cred, index) => (
                    <div key={index} className="bg-background p-3 rounded border">
                      <div className="grid grid-cols-3 gap-2 text-sm">
                        <div>
                          <span className="font-medium">Username:</span> {cred.username}
                        </div>
                        <div>
                          <span className="font-medium">Password:</span> <code className="bg-muted px-2 py-1 rounded">{cred.password}</code>
                        </div>
                        <div>
                          <span className="font-medium">Team:</span> {cred.teamName}
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  teamCredentials.map((cred, index) => (
                    <div key={index} className="bg-background p-3 rounded border">
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        <div>
                          <span className="font-medium">Team:</span> {cred.teamName}
                        </div>
                        <div>
                          <span className="font-medium">Password:</span> <code className="bg-muted px-2 py-1 rounded">{cred.password}</code>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
            <div className="text-sm text-muted-foreground">
              <p>⚠️ <strong>Important:</strong> These passwords are only shown once. Make sure to save them or share them with your {playerCredentials.length > 0 ? 'players' : 'teams'} now.</p>
            </div>
          </div>
          <DialogFooter>
            <Button
              onClick={() => {
                setCredentialsDialogOpen(false);
                toast({ 
                  title: 'Game created successfully!',
                  description: 'Configure your supply chain before starting the game.'
                });
                setLocation(`/game-setup?gameId=${createdGameId}`);
              }}
              data-testid="button-continue-to-setup"
            >
              Continue to Game Setup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
