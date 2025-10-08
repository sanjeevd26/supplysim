import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

interface LeaderboardEntry {
  rank: number;
  teamName: string;
  score: number;
  revenue: number;
  serviceLevel: number;
  change: number;
}

interface LeaderboardTableProps {
  entries: LeaderboardEntry[];
}

export default function LeaderboardTable({ entries }: LeaderboardTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-16">Rank</TableHead>
          <TableHead>Team</TableHead>
          <TableHead className="text-right">Z-Score</TableHead>
          <TableHead className="text-right">Revenue</TableHead>
          <TableHead className="text-right">Service Level</TableHead>
          <TableHead className="text-right">Change</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {entries.map((entry) => (
          <TableRow key={entry.rank} data-testid={`row-leaderboard-${entry.rank}`}>
            <TableCell>
              <Badge variant={entry.rank <= 3 ? "default" : "secondary"}>
                #{entry.rank}
              </Badge>
            </TableCell>
            <TableCell className="font-medium" data-testid={`text-team-${entry.rank}`}>{entry.teamName}</TableCell>
            <TableCell className="text-right font-semibold" data-testid={`text-score-${entry.rank}`}>{entry.score}</TableCell>
            <TableCell className="text-right">${entry.revenue}M</TableCell>
            <TableCell className="text-right">{entry.serviceLevel}%</TableCell>
            <TableCell className="text-right">
              <div className={`flex items-center justify-end gap-1 ${entry.change > 0 ? 'text-chart-2' : entry.change < 0 ? 'text-destructive' : 'text-muted-foreground'}`}>
                {entry.change > 0 && <TrendingUp className="h-4 w-4" />}
                {entry.change < 0 && <TrendingDown className="h-4 w-4" />}
                {entry.change === 0 && <Minus className="h-4 w-4" />}
                {entry.change !== 0 && Math.abs(entry.change)}
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
