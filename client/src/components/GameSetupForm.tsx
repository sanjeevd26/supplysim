import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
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
import { Plus, Trash2, Play } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface HumanTeam {
  id: string;
  teamName: string;
  email: string;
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

  const createGameMutation = useMutation({
    mutationFn: async () => {
      const humanTeamConfigs = humanTeams.map(team => ({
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
      });
      
      return await res.json();
    },
    onSuccess: (game: any) => {
      queryClient.invalidateQueries({ queryKey: ['/api/games'] });
      toast({ 
        title: 'Game created successfully!',
        description: 'Configure your supply chain before starting the game.'
      });
      setLocation(`/game-setup?gameId=${game.id}`);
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validation
    if (!gameName.trim()) {
      toast({ title: 'Game name is required', variant: 'destructive' });
      return;
    }
    if (!adminEmail.trim()) {
      toast({ title: 'Admin email is required', variant: 'destructive' });
      return;
    }
    if (humanTeams.some(team => !team.teamName.trim() || !team.email.trim())) {
      toast({ title: 'All human teams must have a name and email', variant: 'destructive' });
      return;
    }
    if (humanTeams.length > totalTeams) {
      toast({ title: 'Number of human teams cannot exceed total teams', variant: 'destructive' });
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
          {/* Basic Game Settings */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Game Settings</h3>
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
                <Label htmlFor="adminEmail">Admin Email</Label>
                <Input
                  id="adminEmail"
                  type="email"
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  placeholder="your@email.com"
                  data-testid="input-admin-email"
                  required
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
                    <Label htmlFor={`team-email-${team.id}`}>Email</Label>
                    <Input
                      id={`team-email-${team.id}`}
                      type="email"
                      value={team.email}
                      onChange={(e) => updateHumanTeam(team.id, 'email', e.target.value)}
                      placeholder="team@email.com"
                      data-testid={`input-team-email-${index}`}
                      required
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
    </Card>
  );
}
