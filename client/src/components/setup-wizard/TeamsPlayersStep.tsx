import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Plus, Trash2, Edit, Users as UsersIcon, Loader2 } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Team, User, AIPersonality, AIDifficulty } from "@shared/schema";
import { AI_PERSONALITY_DESCRIPTIONS } from "@shared/schema";

interface Participant {
  id: string;
  gameId: string;
  teamId: string;
  userId: string | null;
  playerName: string;
  ready: boolean;
}

interface TeamsPlayersStepProps {
  gameId: string;
}

export default function TeamsPlayersStep({ gameId }: TeamsPlayersStepProps) {
  const { toast } = useToast();
  const [showAddPlayerDialog, setShowAddPlayerDialog] = useState(false);
  const [showAddTeamDialog, setShowAddTeamDialog] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editingTeam, setEditingTeam] = useState<Team | null>(null);
  const [editTeamData, setEditTeamData] = useState<{
    teamName: string;
    isAI: boolean;
    aiPersonality: AIPersonality | null;
    aiDifficulty: AIDifficulty | null;
  } | null>(null);
  const [teamFilter, setTeamFilter] = useState('');
  const [playerFilter, setPlayerFilter] = useState('');
  const [playerMode, setPlayerMode] = useState<'new' | 'existing'>('new');
  const [newPlayer, setNewPlayer] = useState({
    username: "",
    password: "",
    email: "",
    teamId: "",
  });
  const [existingPlayer, setExistingPlayer] = useState({
    userId: "",
    teamId: "",
  });
  const [newTeam, setNewTeam] = useState({
    teamName: "",
    isAI: false,
    aiPersonality: 'adaptive_balancer' as AIPersonality,
    aiDifficulty: 'medium' as AIDifficulty,
  });

  // Fetch teams for this game
  const { data: teams = [] } = useQuery<Team[]>({
    queryKey: ['/api/games', gameId, 'teams'],
    queryFn: () => fetch(`/api/games/${gameId}/teams`).then(r => r.json()),
  });

  // Fetch participants for this game
  const { data: participants = [] } = useQuery<Participant[]>({
    queryKey: ['/api/games', gameId, 'participants'],
    queryFn: () => fetch(`/api/games/${gameId}/participants`).then(r => r.json()),
  });

  // Fetch all users
  const { data: allUsers = [] } = useQuery<User[]>({
    queryKey: ['/api/users'],
  });

  // Get users for this game (users with participants)
  const gameUserIds = new Set(participants.filter(p => p.userId).map(p => p.userId));
  const gameUsers = allUsers.filter(u => gameUserIds.has(u.id));
  
  // Get available users (not already in this game)
  const availableUsers = allUsers.filter(u => !gameUserIds.has(u.id));

  // Create team mutation
  const createTeamMutation = useMutation({
    mutationFn: async (teamData: typeof newTeam) => {
      const requestData: any = {
        teamName: teamData.teamName,
        isAI: teamData.isAI,
      };
      
      if (teamData.isAI) {
        requestData.aiPersonality = teamData.aiPersonality;
        requestData.aiDifficulty = teamData.aiDifficulty;
      }
      
      const res = await apiRequest("POST", `/api/games/${gameId}/teams`, requestData);
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Failed to create team");
      }
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'teams'] });
      toast({
        title: "Team created",
        description: "New team added successfully",
      });
      setShowAddTeamDialog(false);
      setNewTeam({ 
        teamName: "", 
        isAI: false,
        aiPersonality: 'adaptive_balancer' as AIPersonality,
        aiDifficulty: 'medium' as AIDifficulty,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Update team mutation
  const updateTeamMutation = useMutation({
    mutationFn: async ({ id, teamName, isAI, aiPersonality, aiDifficulty }: { 
      id: string; 
      teamName?: string; 
      isAI?: boolean;
      aiPersonality?: AIPersonality | null;
      aiDifficulty?: AIDifficulty | null;
    }) => {
      const updateData: any = {};
      if (teamName !== undefined) updateData.teamName = teamName;
      if (isAI !== undefined) updateData.isAI = isAI;
      if (aiPersonality !== undefined) updateData.aiPersonality = aiPersonality;
      if (aiDifficulty !== undefined) updateData.aiDifficulty = aiDifficulty;
      
      const res = await apiRequest("PATCH", `/api/teams/${id}`, updateData);
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Failed to update team");
      }
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'teams'] });
      toast({
        title: "Team updated",
        description: "Team updated successfully",
      });
      setEditingTeam(null);
      setEditTeamData(null);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Delete team mutation
  const deleteTeamMutation = useMutation({
    mutationFn: async (teamId: string) => {
      const res = await apiRequest("DELETE", `/api/teams/${teamId}`);
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Failed to delete team");
      }
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'teams'] });
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'participants'] });
      toast({
        title: "Team deleted",
        description: "Team and associated players removed successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Create user mutation
  const createUserMutation = useMutation({
    mutationFn: async (userData: typeof newPlayer) => {
      const res = await apiRequest("POST", "/api/users", {
        username: userData.username,
        password: userData.password,
        email: userData.email || undefined,
        role: "player",
        gameId,
        teamId: userData.teamId,
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Failed to create user");
      }
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/users'] });
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'participants'] });
      toast({
        title: "Player added",
        description: "Player account created successfully",
      });
      setShowAddPlayerDialog(false);
      setPlayerMode('new');
      setNewPlayer({ username: "", password: "", email: "", teamId: "" });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Add existing user to game mutation
  const addExistingUserMutation = useMutation({
    mutationFn: async (data: { userId: string; teamId: string }) => {
      const user = allUsers.find(u => u.id === data.userId);
      if (!user) throw new Error("User not found");
      
      const res = await apiRequest("POST", `/api/games/${gameId}/participants`, {
        userId: data.userId,
        teamId: data.teamId,
        playerName: user.username,
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Failed to add player to game");
      }
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'participants'] });
      toast({
        title: "Player added",
        description: "Existing player added to game successfully",
      });
      setShowAddPlayerDialog(false);
      setPlayerMode('new');
      setExistingPlayer({ userId: "", teamId: "" });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Update user mutation
  const updateUserMutation = useMutation({
    mutationFn: async ({ id, password }: { id: string; password: string }) => {
      const res = await apiRequest("PATCH", `/api/users/${id}`, {
        password: password || undefined,
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Failed to update user");
      }
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/users'] });
      toast({
        title: "Password updated",
        description: "Player password updated successfully",
      });
      setEditingUser(null);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Delete user mutation
  const deleteUserMutation = useMutation({
    mutationFn: async (userId: string) => {
      const res = await apiRequest("DELETE", `/api/users/${userId}`);
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Failed to delete user");
      }
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/users'] });
      queryClient.invalidateQueries({ queryKey: ['/api/games', gameId, 'participants'] });
      toast({
        title: "Player removed",
        description: "Player account deleted successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleAddPlayer = () => {
    if (playerMode === 'new') {
      if (!newPlayer.username || !newPlayer.password || !newPlayer.teamId) {
        toast({
          title: "Validation error",
          description: "Username, password, and team are required",
          variant: "destructive",
        });
        return;
      }
      createUserMutation.mutate(newPlayer);
    } else {
      if (!existingPlayer.userId || !existingPlayer.teamId) {
        toast({
          title: "Validation error",
          description: "Please select a player and team",
          variant: "destructive",
        });
        return;
      }
      addExistingUserMutation.mutate(existingPlayer);
    }
  };

  const handleDeletePlayer = (user: User) => {
    if (confirm(`Are you sure you want to delete player "${user.username}"?`)) {
      deleteUserMutation.mutate(user.id);
    }
  };

  const handleResetPassword = (user: User, newPassword: string) => {
    if (!newPassword || newPassword.length < 6) {
      toast({
        title: "Validation error",
        description: "Password must be at least 6 characters",
        variant: "destructive",
      });
      return;
    }
    updateUserMutation.mutate({ id: user.id, password: newPassword });
  };

  const handleAddTeam = () => {
    if (!newTeam.teamName.trim()) {
      toast({
        title: "Validation error",
        description: "Team name is required",
        variant: "destructive",
      });
      return;
    }
    createTeamMutation.mutate(newTeam);
  };

  const handleUpdateTeam = (
    team: Team, 
    newName: string, 
    newIsAI?: boolean,
    newAiPersonality?: AIPersonality | null,
    newAiDifficulty?: AIDifficulty | null
  ) => {
    if (!newName.trim()) {
      toast({
        title: "Validation error",
        description: "Team name is required",
        variant: "destructive",
      });
      return;
    }
    
    const isAIValue = newIsAI !== undefined ? newIsAI : team.isAI;
    
    if (isAIValue && (!newAiPersonality || !newAiDifficulty)) {
      toast({
        title: "Validation error",
        description: "AI teams must have personality and difficulty configured",
        variant: "destructive",
      });
      return;
    }
    
    updateTeamMutation.mutate({ 
      id: team.id, 
      teamName: newName,
      isAI: isAIValue,
      aiPersonality: isAIValue ? newAiPersonality : null,
      aiDifficulty: isAIValue ? newAiDifficulty : null,
    });
  };

  const handleDeleteTeam = (team: Team) => {
    const teamPlayers = participants.filter(p => p.teamId === team.id);
    const confirmMessage = teamPlayers.length > 0
      ? `Are you sure you want to delete team "${team.teamName}"? This will also delete ${teamPlayers.length} player(s).`
      : `Are you sure you want to delete team "${team.teamName}"?`;
    
    if (confirm(confirmMessage)) {
      deleteTeamMutation.mutate(team.id);
    }
  };

  // Apply filters
  const filteredTeams = teams.filter(team => {
    if (teamFilter && !team.teamName.toLowerCase().includes(teamFilter.toLowerCase())) return false;
    
    // Check if any players in this team match the player filter
    if (playerFilter) {
      const teamParticipants = participants.filter(p => p.teamId === team.id);
      const teamUsers = gameUsers.filter(u => teamParticipants.some(p => p.userId === u.id));
      const hasMatchingPlayer = teamUsers.some(u => 
        u.username.toLowerCase().includes(playerFilter.toLowerCase()) ||
        (u.email && u.email.toLowerCase().includes(playerFilter.toLowerCase()))
      );
      if (!hasMatchingPlayer) return false;
    }
    
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-medium">Teams & Players</h3>
          <p className="text-sm text-muted-foreground">
            Manage teams and player accounts for this game
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => setShowAddTeamDialog(true)} data-testid="button-add-team">
            <Plus className="mr-2 h-4 w-4" />
            Add Team
          </Button>
          <Button onClick={() => setShowAddPlayerDialog(true)} data-testid="button-add-player">
            <Plus className="mr-2 h-4 w-4" />
            Add Player
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="team-filter">Filter by Team</Label>
          <Input
            id="team-filter"
            placeholder="Search teams..."
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value)}
            className="mt-1"
            data-testid="filter-team"
          />
        </div>
        <div>
          <Label htmlFor="player-filter">Filter by Player</Label>
          <Input
            id="player-filter"
            placeholder="Search players..."
            value={playerFilter}
            onChange={(e) => setPlayerFilter(e.target.value)}
            className="mt-1"
            data-testid="filter-player"
          />
        </div>
      </div>

      {/* Teams and their players */}
      <div className="grid gap-4">
        {filteredTeams.map((team) => {
          const teamParticipants = participants.filter(p => p.teamId === team.id);
          const teamUsers = gameUsers.filter(u => 
            teamParticipants.some(p => p.userId === u.id)
          );

          return (
            <Card key={team.id}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <UsersIcon className="h-5 w-5 text-primary" />
                    <div>
                      <CardTitle className="text-base">
                        {team.teamName} {team.isAI && <span className="text-sm text-muted-foreground">(AI)</span>}
                      </CardTitle>
                      <CardDescription>
                        {teamUsers.length} {teamUsers.length === 1 ? 'player' : 'players'}
                      </CardDescription>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setEditingTeam(team);
                        setEditTeamData({
                          teamName: team.teamName,
                          isAI: team.isAI,
                          aiPersonality: (team.aiPersonality as AIPersonality) || null,
                          aiDifficulty: (team.aiDifficulty as AIDifficulty) || null,
                        });
                      }}
                      data-testid={`button-edit-team-${team.id}`}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDeleteTeam(team)}
                      data-testid={`button-delete-team-${team.id}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {teamUsers.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No players assigned to this team yet</p>
                ) : (
                  <div className="space-y-2">
                    {teamUsers.map((user) => (
                      <div
                        key={user.id}
                        className="flex items-center justify-between p-3 rounded-md border bg-card"
                        data-testid={`player-item-${user.id}`}
                      >
                        <div>
                          <p className="font-medium">{user.username}</p>
                          {user.email && (
                            <p className="text-sm text-muted-foreground">{user.email}</p>
                          )}
                        </div>
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setEditingUser(user)}
                            data-testid={`button-edit-${user.id}`}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleDeletePlayer(user)}
                            data-testid={`button-delete-${user.id}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Add Player Dialog */}
      <Dialog open={showAddPlayerDialog} onOpenChange={(open) => {
        setShowAddPlayerDialog(open);
        if (!open) {
          setPlayerMode('new');
          setNewPlayer({ username: "", password: "", email: "", teamId: "" });
          setExistingPlayer({ userId: "", teamId: "" });
        }
      }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Player</DialogTitle>
            <DialogDescription>
              Create a new player account or add an existing player to a team
            </DialogDescription>
          </DialogHeader>
          
          <Tabs value={playerMode} onValueChange={(value) => setPlayerMode(value as 'new' | 'existing')}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="new" data-testid="tab-new-player">Create New</TabsTrigger>
              <TabsTrigger value="existing" data-testid="tab-existing-player">Add Existing</TabsTrigger>
            </TabsList>
            
            <TabsContent value="new" className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="new-username">Username</Label>
                <Input
                  id="new-username"
                  value={newPlayer.username}
                  onChange={(e) => setNewPlayer({ ...newPlayer, username: e.target.value })}
                  placeholder="player1"
                  data-testid="input-new-username"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="new-password">Password</Label>
                <Input
                  id="new-password"
                  type="password"
                  value={newPlayer.password}
                  onChange={(e) => setNewPlayer({ ...newPlayer, password: e.target.value })}
                  placeholder="Minimum 6 characters"
                  data-testid="input-new-password"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="new-email">Email (optional)</Label>
                <Input
                  id="new-email"
                  type="email"
                  value={newPlayer.email}
                  onChange={(e) => setNewPlayer({ ...newPlayer, email: e.target.value })}
                  placeholder="player@example.com"
                  data-testid="input-new-email"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="new-team">Team</Label>
                <Select value={newPlayer.teamId} onValueChange={(value) => setNewPlayer({ ...newPlayer, teamId: value })}>
                  <SelectTrigger data-testid="select-new-team">
                    <SelectValue placeholder="Select a team" />
                  </SelectTrigger>
                  <SelectContent>
                    {teams.filter(t => !t.isAI).map((team) => (
                      <SelectItem key={team.id} value={team.id}>
                        {team.teamName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </TabsContent>
            
            <TabsContent value="existing" className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="existing-user">Select Player</Label>
                <Select value={existingPlayer.userId} onValueChange={(value) => setExistingPlayer({ ...existingPlayer, userId: value })}>
                  <SelectTrigger data-testid="select-existing-user">
                    <SelectValue placeholder="Select a player" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableUsers.length === 0 ? (
                      <SelectItem value="none" disabled>No available players</SelectItem>
                    ) : (
                      availableUsers.map((user) => (
                        <SelectItem key={user.id} value={user.id}>
                          {user.username} {user.email && `(${user.email})`}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
                <p className="text-sm text-muted-foreground">
                  Players not already assigned to this game
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="existing-team">Team</Label>
                <Select value={existingPlayer.teamId} onValueChange={(value) => setExistingPlayer({ ...existingPlayer, teamId: value })}>
                  <SelectTrigger data-testid="select-existing-team">
                    <SelectValue placeholder="Select a team" />
                  </SelectTrigger>
                  <SelectContent>
                    {teams.filter(t => !t.isAI).map((team) => (
                      <SelectItem key={team.id} value={team.id}>
                        {team.teamName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </TabsContent>
          </Tabs>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddPlayerDialog(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleAddPlayer} 
              disabled={createUserMutation.isPending || addExistingUserMutation.isPending}
              data-testid="button-confirm-add-player"
            >
              {(createUserMutation.isPending || addExistingUserMutation.isPending) ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Adding...
                </>
              ) : (
                "Add Player"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit/Reset Password Dialog */}
      {editingUser && (
        <Dialog open={!!editingUser} onOpenChange={() => setEditingUser(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Reset Password for {editingUser.username}</DialogTitle>
              <DialogDescription>
                Enter a new password for this player
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="reset-password">New Password</Label>
                <Input
                  id="reset-password"
                  type="password"
                  placeholder="Minimum 6 characters"
                  data-testid="input-reset-password"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      handleResetPassword(editingUser, (e.target as HTMLInputElement).value);
                    }
                  }}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setEditingUser(null)}>
                Cancel
              </Button>
              <Button 
                onClick={(e) => {
                  const input = (e.currentTarget.parentElement?.parentElement?.querySelector('#reset-password') as HTMLInputElement);
                  handleResetPassword(editingUser, input.value);
                }}
                disabled={updateUserMutation.isPending}
                data-testid="button-confirm-reset-password"
              >
                {updateUserMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Resetting...
                  </>
                ) : (
                  "Reset Password"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Add Team Dialog */}
      <Dialog open={showAddTeamDialog} onOpenChange={setShowAddTeamDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add New Team</DialogTitle>
            <DialogDescription>
              Create a new team for this game
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-team-name">Team Name</Label>
              <Input
                id="new-team-name"
                value={newTeam.teamName}
                onChange={(e) => setNewTeam({ ...newTeam, teamName: e.target.value })}
                placeholder="Team Alpha"
                data-testid="input-new-team-name"
              />
            </div>
            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="new-team-ai"
                checked={newTeam.isAI}
                onChange={(e) => setNewTeam({ ...newTeam, isAI: e.target.checked })}
                className="h-4 w-4 rounded border-gray-300"
                data-testid="checkbox-new-team-ai"
              />
              <Label htmlFor="new-team-ai" className="text-sm font-normal">
                AI Team (computer-controlled)
              </Label>
            </div>
            
            {newTeam.isAI && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="new-team-ai-personality">AI Personality</Label>
                  <Select
                    value={newTeam.aiPersonality}
                    onValueChange={(value) => setNewTeam({ ...newTeam, aiPersonality: value as AIPersonality })}
                  >
                    <SelectTrigger id="new-team-ai-personality" data-testid="select-new-team-ai-personality">
                      <SelectValue placeholder="Select personality" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="cautious_analyst">The Cautious Analyst</SelectItem>
                      <SelectItem value="bold_dominator">The Bold Dominator</SelectItem>
                      <SelectItem value="adaptive_balancer">The Adaptive Balancer</SelectItem>
                      <SelectItem value="creative_maverick">The Creative Maverick</SelectItem>
                    </SelectContent>
                  </Select>
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-foreground">
                      {AI_PERSONALITY_DESCRIPTIONS[newTeam.aiPersonality]?.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {AI_PERSONALITY_DESCRIPTIONS[newTeam.aiPersonality]?.description}
                    </p>
                    <p className="text-xs text-muted-foreground/70">
                      {AI_PERSONALITY_DESCRIPTIONS[newTeam.aiPersonality]?.traits}
                    </p>
                  </div>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="new-team-ai-difficulty">AI Difficulty</Label>
                  <Select
                    value={newTeam.aiDifficulty}
                    onValueChange={(value) => setNewTeam({ ...newTeam, aiDifficulty: value as AIDifficulty })}
                  >
                    <SelectTrigger id="new-team-ai-difficulty" data-testid="select-new-team-ai-difficulty">
                      <SelectValue placeholder="Select difficulty" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="easy">Easy</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="hard">Hard</SelectItem>
                      <SelectItem value="expert">Expert</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddTeamDialog(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleAddTeam} 
              disabled={createTeamMutation.isPending}
              data-testid="button-confirm-add-team"
            >
              {createTeamMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Adding...
                </>
              ) : (
                "Add Team"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Team Dialog */}
      {editingTeam && editTeamData && (
        <Dialog open={!!editingTeam} onOpenChange={() => {
          setEditingTeam(null);
          setEditTeamData(null);
        }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Team: {editingTeam.teamName}</DialogTitle>
              <DialogDescription>
                Update team settings
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="edit-team-name">Team Name</Label>
                <Input
                  id="edit-team-name"
                  value={editTeamData.teamName}
                  onChange={(e) => setEditTeamData({ ...editTeamData, teamName: e.target.value })}
                  placeholder="Team Alpha"
                  data-testid="input-edit-team-name"
                />
              </div>
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="edit-team-ai"
                  checked={editTeamData.isAI}
                  onChange={(e) => {
                    const isAI = e.target.checked;
                    setEditTeamData({ 
                      ...editTeamData, 
                      isAI,
                      aiPersonality: isAI && !editTeamData.aiPersonality ? 'balanced' : editTeamData.aiPersonality,
                      aiDifficulty: isAI && !editTeamData.aiDifficulty ? 'medium' : editTeamData.aiDifficulty,
                    });
                  }}
                  className="h-4 w-4 rounded border-gray-300"
                  data-testid="checkbox-edit-team-ai"
                />
                <Label htmlFor="edit-team-ai" className="text-sm font-normal">
                  AI Team (computer-controlled)
                </Label>
              </div>
              
              {editTeamData.isAI && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="edit-team-ai-personality">AI Personality</Label>
                    <Select
                      value={editTeamData.aiPersonality || undefined}
                      onValueChange={(value) => setEditTeamData({ ...editTeamData, aiPersonality: value as AIPersonality })}
                    >
                      <SelectTrigger id="edit-team-ai-personality" data-testid="select-edit-team-ai-personality">
                        <SelectValue placeholder="Select personality" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="cautious_analyst">The Cautious Analyst</SelectItem>
                        <SelectItem value="bold_dominator">The Bold Dominator</SelectItem>
                        <SelectItem value="adaptive_balancer">The Adaptive Balancer</SelectItem>
                        <SelectItem value="creative_maverick">The Creative Maverick</SelectItem>
                      </SelectContent>
                    </Select>
                    {editTeamData.aiPersonality && AI_PERSONALITY_DESCRIPTIONS[editTeamData.aiPersonality] && (
                      <div className="space-y-1">
                        <p className="text-xs font-medium text-foreground">
                          {AI_PERSONALITY_DESCRIPTIONS[editTeamData.aiPersonality]?.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {AI_PERSONALITY_DESCRIPTIONS[editTeamData.aiPersonality]?.description}
                        </p>
                        <p className="text-xs text-muted-foreground/70">
                          {AI_PERSONALITY_DESCRIPTIONS[editTeamData.aiPersonality]?.traits}
                        </p>
                      </div>
                    )}
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="edit-team-ai-difficulty">AI Difficulty</Label>
                    <Select
                      value={editTeamData.aiDifficulty || undefined}
                      onValueChange={(value) => setEditTeamData({ ...editTeamData, aiDifficulty: value as AIDifficulty })}
                    >
                      <SelectTrigger id="edit-team-ai-difficulty" data-testid="select-edit-team-ai-difficulty">
                        <SelectValue placeholder="Select difficulty" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="easy">Easy</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="hard">Hard</SelectItem>
                        <SelectItem value="expert">Expert</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => {
                setEditingTeam(null);
                setEditTeamData(null);
              }}>
                Cancel
              </Button>
              <Button 
                onClick={() => {
                  handleUpdateTeam(
                    editingTeam, 
                    editTeamData.teamName, 
                    editTeamData.isAI,
                    editTeamData.isAI ? editTeamData.aiPersonality : undefined,
                    editTeamData.isAI ? editTeamData.aiDifficulty : undefined
                  );
                }}
                disabled={updateTeamMutation.isPending}
                data-testid="button-confirm-edit-team"
              >
                {updateTeamMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Updating...
                  </>
                ) : (
                  "Update Team"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
