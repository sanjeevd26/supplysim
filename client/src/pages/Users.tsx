import { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { User, InsertUser, insertUserSchema, Game, Team } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2, LogOut, UserPlus, Pencil, Trash2 } from "lucide-react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocation } from "wouter";
import { NotificationCenter } from "@/components/NotificationCenter";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type UserWithParticipation = Omit<User, 'password'> & { 
  gameName?: string; 
  teamName?: string;
};

type CreateUserFormData = Pick<InsertUser, "username" | "email" | "role"> & { 
  password?: string;
  gameId?: string;
  teamId?: string;
};

const createUserSchema = (isEditing: boolean) => insertUserSchema.pick({
  username: true,
  email: true,
  password: true,
  role: true,
}).extend({
  password: insertUserSchema.shape.password.optional(),
  gameId: isEditing ? z.string().optional() : z.string().min(1, "Game assignment is required"),
  teamId: isEditing ? z.string().optional() : z.string().min(1, "Team assignment is required"),
});

export default function Users() {
  const [, setLocation] = useLocation();
  const { user, logoutMutation } = useAuth();
  const { toast } = useToast();
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingUser, setEditingUser] = useState<UserWithParticipation | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState<UserWithParticipation | null>(null);
  const [selectedUsers, setSelectedUsers] = useState<Set<string>>(new Set());
  const [selectedGameForUser, setSelectedGameForUser] = useState<string>("");

  const formSchema = useMemo(() => createUserSchema(!!editingUser), [editingUser]);

  const { data: users = [], isLoading } = useQuery<UserWithParticipation[]>({
    queryKey: ["/api/users"],
  });

  const { data: games = [] } = useQuery<Game[]>({
    queryKey: ["/api/games"],
  });

  const { data: teamsForGame = [] } = useQuery<Team[]>({
    queryKey: [`/api/games/${selectedGameForUser}/teams`],
    enabled: !!selectedGameForUser,
  });

  const createUserMutation = useMutation({
    mutationFn: async (userData: CreateUserFormData) => {
      const res = await apiRequest("POST", "/api/users", userData);
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.message || "Failed to create user");
      }
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({
        title: "Success",
        description: "User created successfully",
      });
      setShowCreateForm(false);
      reset();
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const updateUserMutation = useMutation({
    mutationFn: async ({ id, ...userData }: CreateUserFormData & { id: string }) => {
      const res = await apiRequest("PATCH", `/api/users/${id}`, userData);
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.message || "Failed to update user");
      }
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({
        title: "Success",
        description: "User updated successfully",
      });
      setEditingUser(null);
      setShowCreateForm(false);
      reset();
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const deleteUserMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("DELETE", `/api/users/${id}`);
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.message || "Failed to delete user");
      }
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({
        title: "Success",
        description: "User deleted successfully",
      });
      setDeleteDialogOpen(false);
      setUserToDelete(null);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
      setDeleteDialogOpen(false);
      setUserToDelete(null);
    },
  });

  const bulkDeleteUsersMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      const res = await apiRequest("POST", "/api/users/bulk-delete", { ids });
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.message || "Failed to delete users");
      }
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      setSelectedUsers(new Set());
      toast({
        title: "Success",
        description: "Users deleted successfully",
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

  const {
    register,
    handleSubmit,
    control,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CreateUserFormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      username: "",
      email: "",
      password: "",
      role: "player",
      gameId: "",
      teamId: "",
    },
  });

  const watchGameId = watch("gameId");

  // Sync selected game and reset team when game changes (only in create mode)
  useEffect(() => {
    if (!editingUser) {
      setSelectedGameForUser(watchGameId || "");
      if (watchGameId) {
        setValue("teamId", ""); // Reset team when game changes
      }
    }
  }, [watchGameId, setValue, editingUser]);

  const onSubmit = async (data: CreateUserFormData) => {
    if (editingUser) {
      // Remove password if it's empty (keeping current password)
      // Also remove gameId/teamId as they can't be changed when editing
      const updates = { ...data };
      if (!updates.password) {
        delete (updates as any).password;
      }
      delete (updates as any).gameId;
      delete (updates as any).teamId;
      await updateUserMutation.mutateAsync({ ...updates, id: editingUser.id });
    } else {
      await createUserMutation.mutateAsync(data);
    }
  };

  const handleEdit = (u: UserWithParticipation) => {
    setEditingUser(u);
    reset({
      username: u.username,
      email: u.email || "",
      password: "", // Don't pre-fill password
      role: u.role as "player" | "admin",
      gameId: "placeholder", // Placeholder for edit mode (won't be changed)
      teamId: "placeholder", // Placeholder for edit mode (won't be changed)
    });
    setShowCreateForm(true);
  };

  const handleCancelEdit = () => {
    setEditingUser(null);
    setShowCreateForm(false);
    setSelectedGameForUser("");
    reset({
      username: "",
      email: "",
      password: "",
      role: "player",
      gameId: "",
      teamId: "",
    });
  };

  const handleDeleteClick = (u: UserWithParticipation) => {
    setUserToDelete(u);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (userToDelete) {
      await deleteUserMutation.mutateAsync(userToDelete.id);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedUsers.size === 0) return;
    
    if (confirm(`Are you sure you want to delete ${selectedUsers.size} user(s)? This action cannot be undone.`)) {
      bulkDeleteUsersMutation.mutate(Array.from(selectedUsers));
    }
  };

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      const selectableUsers = users.filter(u => u.id !== user?.id).map(u => u.id);
      setSelectedUsers(new Set(selectableUsers));
    } else {
      setSelectedUsers(new Set());
    }
  };

  const handleSelectUser = (userId: string, checked: boolean) => {
    const newSelected = new Set(selectedUsers);
    if (checked) {
      newSelected.add(userId);
    } else {
      newSelected.delete(userId);
    }
    setSelectedUsers(newSelected);
  };

  const handleLogout = async () => {
    await logoutMutation.mutateAsync();
    setLocation("/login");
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">User Management</h1>
            <p className="text-sm text-muted-foreground">Logged in as {user?.username} ({user?.email})</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setLocation("/lobby")} data-testid="button-back-to-lobby">
              Back to Lobby
            </Button>
            <NotificationCenter />
            <Button variant="outline" onClick={handleLogout} data-testid="button-logout">
              <LogOut className="mr-2 h-4 w-4" />
              Logout
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="mb-6">
          <Button
            onClick={() => {
              if (showCreateForm && !editingUser) {
                setShowCreateForm(false);
              } else {
                handleCancelEdit();
                setShowCreateForm(!showCreateForm);
              }
            }}
            data-testid="button-toggle-create-user"
          >
            <UserPlus className="mr-2 h-4 w-4" />
            {showCreateForm ? "Cancel" : "Create New User"}
          </Button>
        </div>

        {showCreateForm && (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>{editingUser ? "Edit User" : "Create New User"}</CardTitle>
              <CardDescription>
                {editingUser ? "Update user information" : "Add a new user to the system"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="username">Username</Label>
                    <Input
                      id="username"
                      placeholder="johndoe"
                      data-testid="input-new-username"
                      {...register("username")}
                      disabled={createUserMutation.isPending || updateUserMutation.isPending}
                    />
                    {errors.username && (
                      <p className="text-sm text-destructive">{errors.username.message}</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      placeholder="john@example.com"
                      data-testid="input-new-email"
                      {...register("email")}
                      disabled={createUserMutation.isPending || updateUserMutation.isPending}
                    />
                    {errors.email && (
                      <p className="text-sm text-destructive">{errors.email.message}</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="password">
                      Password {editingUser && <span className="text-muted-foreground">(leave blank to keep current)</span>}
                    </Label>
                    <Input
                      id="password"
                      type="password"
                      placeholder={editingUser ? "Leave blank to keep current" : "Minimum 6 characters"}
                      data-testid="input-new-password"
                      {...register("password")}
                      disabled={createUserMutation.isPending || updateUserMutation.isPending}
                    />
                    {errors.password && (
                      <p className="text-sm text-destructive">{errors.password.message}</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="role">Role</Label>
                    <Controller
                      name="role"
                      control={control}
                      render={({ field }) => (
                        <Select
                          value={field.value}
                          onValueChange={field.onChange}
                          disabled={createUserMutation.isPending || updateUserMutation.isPending}
                        >
                          <SelectTrigger data-testid="select-new-role">
                            <SelectValue placeholder="Select role" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="player">Player</SelectItem>
                            <SelectItem value="admin">Admin</SelectItem>
                          </SelectContent>
                        </Select>
                      )}
                    />
                    {errors.role && (
                      <p className="text-sm text-destructive">{errors.role.message}</p>
                    )}
                  </div>
                  {!editingUser && (
                    <>
                      <div className="space-y-2">
                        <Label htmlFor="game">Game Assignment</Label>
                        <Controller
                          name="gameId"
                          control={control}
                          render={({ field }) => (
                            <Select
                              value={field.value}
                              onValueChange={field.onChange}
                              disabled={createUserMutation.isPending || updateUserMutation.isPending}
                            >
                              <SelectTrigger data-testid="select-user-game">
                                <SelectValue placeholder="Select game" />
                              </SelectTrigger>
                              <SelectContent>
                                {games.map((game) => (
                                  <SelectItem key={game.id} value={game.id}>
                                    {game.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}
                        />
                        {errors.gameId && (
                          <p className="text-sm text-destructive">{errors.gameId.message}</p>
                        )}
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="team">Team Assignment</Label>
                        <Controller
                          name="teamId"
                          control={control}
                          render={({ field }) => (
                            <Select
                              value={field.value}
                              onValueChange={field.onChange}
                              disabled={createUserMutation.isPending || updateUserMutation.isPending || !watchGameId}
                            >
                              <SelectTrigger data-testid="select-user-team">
                                <SelectValue placeholder={watchGameId ? "Select team" : "Select a game first"} />
                              </SelectTrigger>
                              <SelectContent>
                                {teamsForGame.map((team) => (
                                  <SelectItem key={team.id} value={team.id}>
                                    {team.teamName}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}
                        />
                        {errors.teamId && (
                          <p className="text-sm text-destructive">{errors.teamId.message}</p>
                        )}
                      </div>
                    </>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button 
                    type="submit" 
                    disabled={createUserMutation.isPending || updateUserMutation.isPending} 
                    data-testid="button-submit-new-user"
                  >
                    {(createUserMutation.isPending || updateUserMutation.isPending) ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        {editingUser ? "Updating..." : "Creating..."}
                      </>
                    ) : (
                      editingUser ? "Update User" : "Create User"
                    )}
                  </Button>
                  {editingUser && (
                    <Button 
                      type="button" 
                      variant="outline" 
                      onClick={handleCancelEdit}
                      data-testid="button-cancel-edit"
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>All Users</CardTitle>
                <CardDescription>Manage user accounts and permissions</CardDescription>
              </div>
              {selectedUsers.size > 0 && (
                <Button 
                  variant="destructive"
                  size="sm"
                  onClick={handleBulkDelete}
                  disabled={bulkDeleteUsersMutation.isPending}
                  data-testid="button-bulk-delete-users"
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete Selected ({selectedUsers.size})
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-8 w-8 animate-spin text-border" />
              </div>
            ) : users.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">No users found</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-3 px-4 font-medium w-12">
                        <Checkbox 
                          id="select-all-users"
                          checked={selectedUsers.size === users.filter(u => u.id !== user?.id).length && users.length > 0}
                          onCheckedChange={handleSelectAll}
                          data-testid="checkbox-select-all-users"
                        />
                      </th>
                      <th className="text-left py-3 px-4 font-medium">Username</th>
                      <th className="text-left py-3 px-4 font-medium">Email</th>
                      <th className="text-left py-3 px-4 font-medium">Role</th>
                      <th className="text-left py-3 px-4 font-medium">Game</th>
                      <th className="text-left py-3 px-4 font-medium">Team</th>
                      <th className="text-left py-3 px-4 font-medium">Created</th>
                      <th className="text-left py-3 px-4 font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.id} className="border-b hover-elevate" data-testid={`row-user-${u.id}`}>
                        <td className="py-3 px-4">
                          <Checkbox 
                            checked={selectedUsers.has(u.id)}
                            onCheckedChange={(checked) => handleSelectUser(u.id, checked as boolean)}
                            disabled={u.id === user?.id}
                            data-testid={`checkbox-user-${u.id}`}
                          />
                        </td>
                        <td className="py-3 px-4">{u.username}</td>
                        <td className="py-3 px-4">{u.email || '-'}</td>
                        <td className="py-3 px-4">
                          <span
                            className={
                              u.role === "admin"
                                ? "inline-flex items-center rounded-md bg-primary/10 px-2 py-1 text-xs font-medium text-primary"
                                : "inline-flex items-center rounded-md bg-secondary/10 px-2 py-1 text-xs font-medium text-secondary-foreground"
                            }
                            data-testid={`badge-role-${u.id}`}
                          >
                            {u.role}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-sm" data-testid={`text-game-${u.id}`}>
                          {u.gameName || '-'}
                        </td>
                        <td className="py-3 px-4 text-sm" data-testid={`text-team-${u.id}`}>
                          {u.teamName || '-'}
                        </td>
                        <td className="py-3 px-4 text-sm text-muted-foreground">
                          {new Date(u.createdAt).toLocaleDateString()}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex gap-2">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleEdit(u)}
                              data-testid={`button-edit-${u.id}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDeleteClick(u)}
                              disabled={u.id === user?.id}
                              data-testid={`button-delete-${u.id}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </main>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the user "{userToDelete?.username}". This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              data-testid="button-confirm-delete"
              className="bg-destructive text-destructive-foreground hover-elevate"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
