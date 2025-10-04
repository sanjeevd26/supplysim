import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, Users, User } from "lucide-react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Game } from "@shared/schema";

const loginSchema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

const teamLoginSchema = z.object({
  gameId: z.string().min(1, "Game is required"),
  teamName: z.string().min(1, "Team name is required"),
  password: z.string().min(1, "Password is required"),
});

type LoginFormData = z.infer<typeof loginSchema>;
type TeamLoginFormData = z.infer<typeof teamLoginSchema>;

export default function Login() {
  const [, setLocation] = useLocation();
  const { user, team, loginMutation } = useAuth();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<"user" | "team">("user");

  // User login form
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: "",
      password: "",
    },
  });

  // Team login form
  const {
    register: registerTeam,
    handleSubmit: handleTeamSubmit,
    formState: { errors: teamErrors },
  } = useForm<TeamLoginFormData>({
    resolver: zodResolver(teamLoginSchema),
    defaultValues: {
      gameId: "",
      teamName: "",
      password: "",
    },
  });

  // Fetch available games for team login
  const { data: games = [] } = useQuery<Game[]>({
    queryKey: ['/api/games'],
    enabled: activeTab === "team", // Only fetch when team tab is active
  });

  // Team login mutation
  const teamLoginMutation = useMutation({
    mutationFn: async (data: TeamLoginFormData) => {
      const res = await apiRequest("POST", "/api/team-login", data);
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || "Team login failed");
      }
      return await res.json();
    },
    onSuccess: (data) => {
      // Update session cache with team data
      queryClient.setQueryData(["/api/session"], {
        type: 'team',
        team: data.team,
        gameId: data.team.gameId
      });
      
      toast({
        title: "Login successful",
        description: `Welcome, ${data.team.teamName}!`,
      });
      // Redirect to game
      setLocation(`/game/${data.team.gameId}`);
    },
    onError: (error: Error) => {
      toast({
        title: "Login failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  useEffect(() => {
    if (user) {
      setLocation("/");
    } else if (team) {
      // Teams are redirected to their game
      setLocation(`/game/${team.gameId}`);
    }
  }, [user, team, setLocation]);

  const onSubmit = async (data: LoginFormData) => {
    await loginMutation.mutateAsync(data);
  };

  const onTeamSubmit = async (data: TeamLoginFormData) => {
    await teamLoginMutation.mutateAsync(data);
  };

  // Redirect if already logged in
  if (user || team) {
    return null;
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-primary/5 via-background to-secondary/5">
      <div className="w-full max-w-md">
        <Card>
          <CardHeader className="space-y-1">
            <CardTitle className="text-2xl font-bold text-center">SupplySim AI</CardTitle>
            <CardDescription className="text-center">
              Sign in to access the supply chain simulation
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "user" | "team")} className="w-full">
              <TabsList className="grid w-full grid-cols-2 mb-4">
                <TabsTrigger value="user" data-testid="tab-user-login">
                  <User className="mr-2 h-4 w-4" />
                  Admin Login
                </TabsTrigger>
                <TabsTrigger value="team" data-testid="tab-team-login">
                  <Users className="mr-2 h-4 w-4" />
                  Team Login
                </TabsTrigger>
              </TabsList>

              <TabsContent value="user" className="mt-0">
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="username">Username</Label>
                    <Input
                      id="username"
                      type="text"
                      placeholder="Enter your username"
                      data-testid="input-username"
                      {...register("username")}
                      disabled={loginMutation.isPending}
                    />
                    {errors.username && (
                      <p className="text-sm text-destructive">{errors.username.message}</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="password">Password</Label>
                    <Input
                      id="password"
                      type="password"
                      placeholder="Enter your password"
                      data-testid="input-password"
                      {...register("password")}
                      disabled={loginMutation.isPending}
                    />
                    {errors.password && (
                      <p className="text-sm text-destructive">{errors.password.message}</p>
                    )}
                  </div>
                  <Button
                    type="submit"
                    className="w-full"
                    disabled={loginMutation.isPending}
                    data-testid="button-login"
                  >
                    {loginMutation.isPending ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Signing in...
                      </>
                    ) : (
                      "Sign In"
                    )}
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="team" className="mt-0">
                <form onSubmit={handleTeamSubmit(onTeamSubmit)} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="gameId">Select Game</Label>
                    <select
                      id="gameId"
                      className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                      data-testid="select-game"
                      {...registerTeam("gameId")}
                      disabled={teamLoginMutation.isPending}
                    >
                      <option value="">Choose a game...</option>
                      {games.map((game) => (
                        <option key={game.id} value={game.id}>
                          {game.name} ({game.status})
                        </option>
                      ))}
                    </select>
                    {teamErrors.gameId && (
                      <p className="text-sm text-destructive">{teamErrors.gameId.message}</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="teamName">Team Name</Label>
                    <Input
                      id="teamName"
                      type="text"
                      placeholder="e.g., Team 1"
                      data-testid="input-team-name"
                      {...registerTeam("teamName")}
                      disabled={teamLoginMutation.isPending}
                    />
                    {teamErrors.teamName && (
                      <p className="text-sm text-destructive">{teamErrors.teamName.message}</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="teamPassword">Password</Label>
                    <Input
                      id="teamPassword"
                      type="password"
                      placeholder="Enter your team password"
                      data-testid="input-team-password"
                      {...registerTeam("password")}
                      disabled={teamLoginMutation.isPending}
                    />
                    {teamErrors.password && (
                      <p className="text-sm text-destructive">{teamErrors.password.message}</p>
                    )}
                  </div>
                  <Button
                    type="submit"
                    className="w-full"
                    disabled={teamLoginMutation.isPending}
                    data-testid="button-team-login"
                  >
                    {teamLoginMutation.isPending ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Signing in...
                      </>
                    ) : (
                      "Join Game"
                    )}
                  </Button>
                </form>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
