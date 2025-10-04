import { useLocation } from "wouter";
import { UserCog, LogOut, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { NotificationCenter } from "@/components/NotificationCenter";

export default function Landing() {
  const [, setLocation] = useLocation();
  const { user, isAdmin, logoutMutation } = useAuth();

  const handleLogout = async () => {
    await logoutMutation.mutateAsync();
    setLocation("/login");
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between">
          <div className="text-xl font-bold text-primary">SupplySim AI</div>
          <div className="flex items-center gap-2">
            {user && (
              <span className="text-sm text-muted-foreground mr-2">{user.username}</span>
            )}
            {isAdmin && (
              <Button 
                variant="outline"
                size="sm"
                onClick={() => setLocation('/users')} 
                data-testid="button-nav-users"
              >
                <UserCog className="mr-2 h-4 w-4" />
                Users
              </Button>
            )}
            <Button 
              variant="outline"
              size="sm"
              onClick={() => setLocation('/change-password')} 
              data-testid="button-nav-change-password"
            >
              <KeyRound className="mr-2 h-4 w-4" />
              Change Password
            </Button>
            <Button 
              onClick={() => setLocation('/lobby')} 
              data-testid="button-nav-lobby"
            >
              Enter Lobby
            </Button>
            <NotificationCenter />
            <Button 
              variant="ghost"
              size="icon"
              onClick={handleLogout} 
              data-testid="button-logout"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4">
        <div className="text-center max-w-2xl">
          <h1 className="text-5xl font-bold mb-4">SupplySim AI</h1>
          <p className="text-xl text-muted-foreground mb-8">
            Real-time multiplayer supply chain management simulation
          </p>
          <Button 
            size="lg" 
            onClick={() => setLocation('/lobby')}
            data-testid="button-cta-start"
          >
            Get Started
          </Button>
        </div>
      </main>

    </div>
  );
}
