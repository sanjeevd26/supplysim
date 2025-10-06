import { useState } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, BarChart3, Building2, Download, TrendingUp, Users } from "lucide-react";
import { MarketView } from "@/components/MarketView";
import { CompanyView } from "@/components/CompanyView";
import { CompetitorReport } from "@/components/CompetitorReport";
import { NotificationCenter } from "@/components/NotificationCenter";
import { useToast } from "@/hooks/use-toast";
import type { Game, Team, User } from "@shared/schema";

export default function RoundResults() {
  const params = useParams();
  const [, navigate] = useLocation();
  const gameId = params.gameId;
  const round = params.round ? parseInt(params.round) : 1;
  const [isExportingCSV, setIsExportingCSV] = useState(false);
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const { toast } = useToast();

  const { data: user } = useQuery<User>({
    queryKey: ['/api/user'],
  });

  const { data: game } = useQuery<Game>({
    queryKey: [`/api/games/${gameId}`],
    enabled: !!gameId,
  });

  const { data: teams } = useQuery<Team[]>({
    queryKey: [`/api/games/${gameId}/teams`],
    enabled: !!gameId,
  });

  const { data: participants = [] } = useQuery<any[]>({
    queryKey: [`/api/games/${gameId}/participants`],
    queryFn: async () => {
      const res = await fetch(`/api/games/${gameId}/participants`, {
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to fetch participants');
      return res.json();
    },
    enabled: !!gameId,
  });

  const { data: analytics, isLoading } = useQuery({
    queryKey: [`/api/games/${gameId}/analytics`, round],
    queryFn: async () => {
      const res = await fetch(`/api/games/${gameId}/analytics?round=${round}`);
      if (!res.ok) throw new Error('Failed to fetch analytics');
      return res.json();
    },
    enabled: !!gameId && round > 0,
  });

  const myParticipant = participants.find(p => p.userId === user?.id);
  const myTeamId = myParticipant?.teamId;
  const myTeam = teams?.find(t => t.id === myTeamId);
  const myTeamResult = analytics?.teamResults?.find((r: any) => r.teamId === myTeamId);

  const handleExportCSV = async () => {
    setIsExportingCSV(true);
    try {
      const response = await fetch(`/api/games/${gameId}/export/csv?round=${round}`, {
        credentials: 'include',
      });
      
      if (!response.ok) {
        throw new Error('Failed to export CSV');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `round-${round}-results.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast({
        title: 'Export successful',
        description: 'CSV file has been downloaded',
      });
    } catch (error) {
      toast({
        title: 'Export failed',
        description: 'Failed to download CSV file',
        variant: 'destructive',
      });
    } finally {
      setIsExportingCSV(false);
    }
  };

  const handleExportExcel = async () => {
    setIsExportingExcel(true);
    try {
      const response = await fetch(`/api/games/${gameId}/export/excel?round=${round}`, {
        credentials: 'include',
      });
      
      if (!response.ok) {
        throw new Error('Failed to export Excel');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `round-${round}-results.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast({
        title: 'Export successful',
        description: 'Excel file has been downloaded',
      });
    } catch (error) {
      toast({
        title: 'Export failed',
        description: 'Failed to download Excel file',
        variant: 'destructive',
      });
    } finally {
      setIsExportingExcel(false);
    }
  };

  if (!gameId) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-muted-foreground">Game ID not found</p>
      </div>
    );
  }

  if (isLoading || !analytics) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-muted-foreground">Loading analytics...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button 
              variant="ghost" 
              size="icon"
              onClick={() => window.location.href = `/game/${gameId}`}
              data-testid="button-back-game"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <h1 className="font-bold text-lg">{game?.name} - Round {round} Results</h1>
              <p className="text-xs text-muted-foreground">
                Analytics Dashboard
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(`/game/${gameId}/analytics`)}
              data-testid="button-analytics"
            >
              <TrendingUp className="h-4 w-4 mr-2" />
              Analytics
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(`/game/${gameId}/comparison`)}
              data-testid="button-compare-teams"
            >
              <BarChart3 className="h-4 w-4 mr-2" />
              Compare Teams
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCSV}
              disabled={isExportingCSV}
              data-testid="button-export-csv"
            >
              <Download className="h-4 w-4 mr-2" />
              {isExportingCSV ? 'Exporting...' : 'Export CSV'}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportExcel}
              disabled={isExportingExcel}
              data-testid="button-export-excel"
            >
              <Download className="h-4 w-4 mr-2" />
              {isExportingExcel ? 'Exporting...' : 'Export Excel'}
            </Button>
            <NotificationCenter />
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 max-w-7xl">
        <Tabs defaultValue="market" className="w-full">
          <TabsList className="grid w-full max-w-2xl grid-cols-3">
            <TabsTrigger value="market" className="flex items-center gap-2" data-testid="tab-market-view">
              <BarChart3 className="h-4 w-4" />
              Market View
            </TabsTrigger>
            <TabsTrigger value="company" className="flex items-center gap-2" data-testid="tab-company-view">
              <Building2 className="h-4 w-4" />
              My Company
            </TabsTrigger>
            <TabsTrigger value="competitor" className="flex items-center gap-2" data-testid="tab-competitor-view">
              <Users className="h-4 w-4" />
              Competitor Analysis
            </TabsTrigger>
          </TabsList>

          <TabsContent value="market" className="mt-6">
            <MarketView 
              round={analytics.round}
              marketData={analytics.marketData}
              teamResults={analytics.teamResults}
            />
          </TabsContent>

          <TabsContent value="company" className="mt-6">
            {myTeamResult ? (
              <CompanyView 
                round={analytics.round}
                teamResult={myTeamResult}
                marketData={analytics.marketData}
              />
            ) : (
              <div className="text-center py-12">
                <p className="text-muted-foreground">No team data available</p>
              </div>
            )}
          </TabsContent>

          <TabsContent value="competitor" className="mt-6">
            <CompetitorReport 
              gameId={gameId}
              round={round}
            />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
