import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Eye, EyeOff, Lock, Unlock } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

interface RoundPublicationManagerProps {
  gameId: string;
  currentRound: number;
}

export default function RoundPublicationManager({ gameId, currentRound }: RoundPublicationManagerProps) {
  const { toast } = useToast();

  // Get publication status for all rounds
  const { data: publicationStatus, isLoading } = useQuery({
    queryKey: ["/api/games", gameId, "publication-status"],
    queryFn: async () => {
      const res = await fetch(`/api/games/${gameId}/publication-status`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to fetch publication status");
      return res.json();
    },
    enabled: !!gameId,
  });

  // Check which rounds have results  
  const { data: roundsWithResults = [] } = useQuery({
    queryKey: ["/api/games", gameId, "rounds-with-results"],
    queryFn: async () => {
      // Check each round up to current round for results
      const rounds = [];
      for (let round = 1; round <= currentRound; round++) {
        try {
          const res = await fetch(`/api/games/${gameId}/results?round=${round}`, {
            credentials: "include",
          });
          if (res.ok) {
            const results = await res.json();
            if (results.length > 0) {
              rounds.push(round);
            }
          } else if (res.status === 403) {
            // Results exist but not published - still count this round
            rounds.push(round);
          }
        } catch {
          // Ignore errors for individual rounds
        }
      }
      return rounds;
    },
    enabled: !!gameId && currentRound >= 1,
  });

  const publishMutation = useMutation({
    mutationFn: async ({ round, publish }: { round: number; publish: boolean }) => {
      const res = await apiRequest("POST", `/api/games/${gameId}/rounds/${round}/publish`, {
        publish,
      });
      return res.json();
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/games", gameId, "publication-status"] });
      queryClient.invalidateQueries({ queryKey: ["/api/games", gameId, "results"] });
      queryClient.invalidateQueries({ queryKey: ["/api/games", gameId, "analytics"] });
      toast({
        title: variables.publish ? "Results Published" : "Results Unpublished",
        description: `Round ${variables.round} results are now ${variables.publish ? "visible to" : "hidden from"} players.`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update publication status",
        variant: "destructive",
      });
    },
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Round Publication Control</CardTitle>
        </CardHeader>
        <CardContent>
          <Skeleton className="h-32 w-full" />
        </CardContent>
      </Card>
    );
  }

  const publishedRounds = publicationStatus?.publishedRounds || [];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Lock className="h-5 w-5" />
          Round Publication Control
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {roundsWithResults.length === 0 ? (
            <p className="text-sm text-muted-foreground">No processed results available yet.</p>
          ) : (
            roundsWithResults.map((round) => {
              const isPublished = publishedRounds.includes(round);
              return (
                <div
                  key={round}
                  className="flex items-center justify-between p-3 border rounded-lg"
                  data-testid={`publication-control-round-${round}`}
                >
                  <div className="flex items-center gap-3">
                    <span className="font-medium">Round {round}</span>
                    <Badge variant={isPublished ? "default" : "secondary"}>
                      {isPublished ? (
                        <>
                          <Eye className="h-3 w-3 mr-1" />
                          Published
                        </>
                      ) : (
                        <>
                          <EyeOff className="h-3 w-3 mr-1" />
                          Hidden
                        </>
                      )}
                    </Badge>
                  </div>
                  <Button
                    size="sm"
                    variant={isPublished ? "outline" : "default"}
                    onClick={() => publishMutation.mutate({ round, publish: !isPublished })}
                    disabled={publishMutation.isPending}
                    data-testid={`button-publish-round-${round}`}
                  >
                    {isPublished ? (
                      <>
                        <Lock className="h-4 w-4 mr-1" />
                        Unpublish
                      </>
                    ) : (
                      <>
                        <Unlock className="h-4 w-4 mr-1" />
                        Publish
                      </>
                    )}
                  </Button>
                </div>
              );
            })
          )}
        </div>
        {roundsWithResults.length > 0 && (
          <div className="mt-4 p-3 bg-primary/10 rounded-lg">
            <p className="text-xs text-muted-foreground">
              <strong>Note:</strong> Published results are visible to players in analytics and comparison views. 
              Unpublished results are only visible to admins.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}