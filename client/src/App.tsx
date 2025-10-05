import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/hooks/use-auth";
import { ProtectedRoute } from "@/lib/protected-route";
import Login from "@/pages/Login";
import Lobby from "@/pages/Lobby";
import Game from "@/pages/Game";
import ObserverGameView from "@/pages/ObserverGameView";
import GameSetupWizard from "@/pages/GameSetupWizard";
import RoundResults from "@/pages/RoundResults";
import TeamComparison from "@/pages/TeamComparison";
import Analytics from "@/pages/Analytics";
import Briefing from "@/pages/Briefing";
import DecisionCenter from "@/pages/DecisionCenter";
import Network from "@/pages/Network";
import NotFound from "@/pages/not-found";
import Users from "@/pages/Users";
import ChangePassword from "@/pages/ChangePassword";
import AdminSubmissions from "@/pages/AdminSubmissions";
import AdminResultsReview from "@/pages/AdminResultsReview";

function Router() {
  return (
    <Switch>
      <Route path="/login" component={Login} />
      <ProtectedRoute path="/" component={Lobby} />
      <ProtectedRoute path="/lobby" component={Lobby} />
      <ProtectedRoute path="/game/:gameId" component={Game} />
      <ProtectedRoute path="/game/:gameId/decisions" component={DecisionCenter} />
      <ProtectedRoute path="/game/:gameId/submissions" component={AdminSubmissions} requireAdmin={true} />
      <ProtectedRoute path="/game/:gameId/results-review" component={AdminResultsReview} requireAdmin={true} />
      <ProtectedRoute path="/game/:gameId/network" component={Network} requireAdmin={true} />
      <ProtectedRoute path="/game/:gameId/observe" component={ObserverGameView} requireAdmin={true} />
      <ProtectedRoute path="/game/:gameId/results/:round" component={RoundResults} />
      <ProtectedRoute path="/game/:gameId/comparison" component={TeamComparison} />
      <ProtectedRoute path="/game/:gameId/analytics" component={Analytics} />
      <ProtectedRoute path="/game/:gameId/briefing" component={Briefing} />
      <ProtectedRoute path="/game-setup" component={GameSetupWizard} requireAdmin={true} />
      <ProtectedRoute path="/users" component={Users} requireAdmin={true} />
      <ProtectedRoute path="/change-password" component={ChangePassword} />
      <Route component={NotFound} />
    </Switch>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
