import { useAuth } from "@/hooks/use-auth";
import { Loader2 } from "lucide-react";
import { Redirect, Route } from "wouter";

export function ProtectedRoute({
  path,
  component: Component,
  requireAdmin = false,
}: {
  path: string;
  component: () => React.JSX.Element | null;
  requireAdmin?: boolean;
}) {
  const { user, team, isLoading, isAdmin } = useAuth();

  if (isLoading) {
    return (
      <Route path={path}>
        <div className="flex items-center justify-center min-h-screen">
          <Loader2 className="h-8 w-8 animate-spin text-border" />
        </div>
      </Route>
    );
  }

  // Admin-only routes require user authentication (teams cannot access)
  if (requireAdmin) {
    // If no user session, redirect to login
    if (!user) {
      return (
        <Route path={path}>
          <Redirect to="/login" />
        </Route>
      );
    }
    // If user exists but is not admin, show access denied
    if (!isAdmin) {
      return (
        <Route path={path}>
          <div className="flex items-center justify-center min-h-screen">
            <div className="text-center">
              <h1 className="text-2xl font-bold mb-2">Access Denied</h1>
              <p className="text-muted-foreground">You do not have permission to access this page.</p>
            </div>
          </div>
        </Route>
      );
    }
  } else {
    // Non-admin routes allow either user or team authentication
    const isAuthenticated = !!(user || team);
    if (!isAuthenticated) {
      return (
        <Route path={path}>
          <Redirect to="/login" />
        </Route>
      );
    }
  }

  return <Route path={path} component={Component} />;
}
