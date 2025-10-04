import { createContext, ReactNode, useContext } from "react";
import {
  useQuery,
  useMutation,
  UseMutationResult,
} from "@tanstack/react-query";
import { User, InsertUser, Team } from "@shared/schema";
import { getQueryFn, apiRequest, queryClient } from "../lib/queryClient";
import { useToast } from "@/hooks/use-toast";

type SessionResponse = {
  type: 'user';
  user: Omit<User, 'password'>;
} | {
  type: 'team';
  team: Omit<Team, 'password'>;
  gameId: string;
};

type AuthContextType = {
  user: Omit<User, 'password'> | null;
  team: Omit<Team, 'password'> | null;
  gameId: string | null;
  isLoading: boolean;
  error: Error | null;
  loginMutation: UseMutationResult<Omit<User, 'password'>, Error, LoginData>;
  logoutMutation: UseMutationResult<void, Error, void>;
  isAdmin: boolean;
  isPlayer: boolean;
  isTeam: boolean;
};

type LoginData = Pick<InsertUser, "username" | "password">;

export const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { toast } = useToast();
  
  const {
    data: session,
    error,
    isLoading,
  } = useQuery<SessionResponse | undefined, Error>({
    queryKey: ["/api/session"],
    queryFn: getQueryFn({ on401: "returnNull" }),
    retry: false,
  });

  const user = session?.type === 'user' ? session.user : null;
  const team = session?.type === 'team' ? session.team : null;
  const gameId = session?.type === 'team' ? session.gameId : null;

  const loginMutation = useMutation({
    mutationFn: async (credentials: LoginData) => {
      const res = await apiRequest("POST", "/api/login", credentials);
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || "Login failed");
      }
      return await res.json();
    },
    onSuccess: (userData: Omit<User, 'password'>) => {
      queryClient.setQueryData(["/api/session"], {
        type: 'user',
        user: userData
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Login failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      // Logout based on session type
      const endpoint = session?.type === 'team' ? '/api/team-logout' : '/api/logout';
      const res = await apiRequest("POST", endpoint);
      if (!res.ok) {
        throw new Error("Logout failed");
      }
    },
    onSuccess: async () => {
      // Clear session data and invalidate to trigger refetch
      queryClient.setQueryData(["/api/session"], null);
      await queryClient.invalidateQueries({ queryKey: ["/api/session"] });
      queryClient.clear();
    },
    onError: (error: Error) => {
      toast({
        title: "Logout failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const isAdmin = user?.role === 'admin';
  const isPlayer = user?.role === 'player';
  const isTeam = session?.type === 'team';

  return (
    <AuthContext.Provider
      value={{
        user,
        team,
        gameId,
        isLoading,
        error,
        loginMutation,
        logoutMutation,
        isAdmin,
        isPlayer,
        isTeam,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
