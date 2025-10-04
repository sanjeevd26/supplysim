import { useParams, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, CheckCircle2, AlertCircle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export default function DecisionCenter() {
  const { gameId } = useParams<{ gameId: string }>();
  const [, navigate] = useLocation();
  const [activeTab, setActiveTab] = useState("forecast");

  const { data: game, isLoading: gameLoading } = useQuery({
    queryKey: ["/api/games", gameId],
  });

  const { data: session } = useQuery({
    queryKey: ["/api/session"],
  });

  const { data: teams = [] } = useQuery<any[]>({
    queryKey: ["/api/games", gameId, "teams"],
  });

  const { data: participants = [] } = useQuery<any[]>({
    queryKey: ["/api/games", gameId, "participants"],
  });

  const myParticipant = participants.find(
    (p: any) => p.userId === session?.user?.id
  );

  const myTeam = teams.find((t: any) => t.id === myParticipant?.teamId);

  if (gameLoading) {
    return (
      <div className="min-h-screen bg-background">
        <header className="border-b">
          <div className="container mx-auto px-4 py-3">
            <Skeleton className="h-8 w-48" />
          </div>
        </header>
        <main className="container mx-auto px-4 py-6">
          <Skeleton className="h-96 w-full" />
        </main>
      </div>
    );
  }

  if (!game || !myTeam) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <AlertCircle className="h-5 w-5" />
              Access Denied
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground mb-4">
              You don't have access to this game or you're not assigned to a team.
            </p>
            <Button onClick={() => navigate("/lobby")} data-testid="button-back-lobby">
              Back to Lobby
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button 
                variant="ghost" 
                size="icon"
                onClick={() => navigate(`/game/${gameId}`)}
                data-testid="button-back-game"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <div>
                <h1 className="font-bold text-lg">Decision Center</h1>
                <p className="text-xs text-muted-foreground">
                  {game.name} - Round {game.currentRound} of {game.totalRounds}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right text-sm">
                <p className="font-medium">{myTeam.teamName}</p>
                <p className="text-xs text-muted-foreground">Team Score: {myTeam.cumulativeScore?.toFixed(2) || '0.00'}</p>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 max-w-7xl">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="grid w-full grid-cols-5" data-testid="tabs-decision-center">
            <TabsTrigger value="forecast" data-testid="tab-forecast">
              Forecast Plan
            </TabsTrigger>
            <TabsTrigger value="marketing" data-testid="tab-marketing">
              Marketing Plan
            </TabsTrigger>
            <TabsTrigger value="distribution" data-testid="tab-distribution">
              Distribution Plan
            </TabsTrigger>
            <TabsTrigger value="trucking" data-testid="tab-trucking">
              Trucking Plan
            </TabsTrigger>
            <TabsTrigger value="production" data-testid="tab-production">
              Production Plan
            </TabsTrigger>
          </TabsList>

          <TabsContent value="forecast" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Forecast Planning</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-4">
                  Submit forecast for the next 3 months (9 TDPs). Accurate forecasts improve inventory planning and reduce costs.
                </p>
                <div className="p-8 text-center text-muted-foreground">
                  Forecast form will be implemented here
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="marketing" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Marketing & Pricing</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-4">
                  Set price and promotion spend for the next month. Balance competitiveness with profitability.
                </p>
                <div className="p-8 text-center text-muted-foreground">
                  Marketing form will be implemented here
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="distribution" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Distribution Planning</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-4">
                  Plan product movement from factories to distribution centers. Optimize routes and quantities.
                </p>
                <div className="p-8 text-center text-muted-foreground">
                  Distribution form will be implemented here
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="trucking" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Trucking Capacity Planning</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-4">
                  Reserve trucking capacity for product movement. Choose between 30-pallet and 60-pallet trucks.
                </p>
                <div className="p-8 text-center text-muted-foreground">
                  Trucking form will be implemented here
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="production" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Production Planning</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-4">
                  Schedule manufacturing across production facilities. Set quantities and priorities for each product line.
                </p>
                <div className="p-8 text-center text-muted-foreground">
                  Production form will be implemented here
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <div className="mt-6 flex items-center justify-between p-4 border rounded-lg bg-muted/50">
          <div className="flex items-center gap-2 text-sm">
            <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
            <span className="text-muted-foreground">
              Review all decisions before submitting for Round {game.currentRound}
            </span>
          </div>
          <Button 
            size="lg"
            data-testid="button-submit-round"
            onClick={() => {
              // TODO: Implement submission logic
              console.log("Submit round decisions");
            }}
          >
            Submit Round Decisions
          </Button>
        </div>
      </main>
    </div>
  );
}
