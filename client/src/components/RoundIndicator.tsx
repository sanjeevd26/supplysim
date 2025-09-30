import { Card, CardContent } from "@/components/ui/card";
import { Clock, Calendar } from "lucide-react";

interface RoundIndicatorProps {
  currentRound: number;
  totalRounds: number;
  timeRemaining?: string;
}

export default function RoundIndicator({ currentRound, totalRounds, timeRemaining }: RoundIndicatorProps) {
  const progress = (currentRound / totalRounds) * 100;

  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Calendar className="h-5 w-5 text-primary" />
            <div>
              <div className="text-sm text-muted-foreground">Round</div>
              <div className="text-lg font-bold" data-testid="text-current-round">
                {currentRound} / {totalRounds}
              </div>
            </div>
          </div>
          {timeRemaining && (
            <div className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-chart-3" />
              <div>
                <div className="text-sm text-muted-foreground">Time Left</div>
                <div className="text-lg font-bold" data-testid="text-time-remaining">{timeRemaining}</div>
              </div>
            </div>
          )}
        </div>
        <div className="mt-3 w-full bg-muted rounded-full h-2">
          <div 
            className="bg-primary rounded-full h-2 transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </CardContent>
    </Card>
  );
}
