import { Card, CardContent } from "@/components/ui/card";
import { LucideIcon, TrendingUp, TrendingDown } from "lucide-react";

interface KPICardProps {
  icon: LucideIcon;
  label: string;
  value: string | number;
  trend?: number;
  format?: 'currency' | 'percentage' | 'number';
}

export default function KPICard({ icon: Icon, label, value, trend, format = 'number' }: KPICardProps) {
  const formatValue = () => {
    if (format === 'currency') return `$${value}M`;
    if (format === 'percentage') return `${value}%`;
    return value;
  };

  return (
    <Card data-testid={`card-kpi-${label.toLowerCase().replace(/\s+/g, '-')}`}>
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-2">
          <div className="w-10 h-10 rounded-md bg-primary/10 flex items-center justify-center">
            <Icon className="h-5 w-5 text-primary" />
          </div>
          {trend !== undefined && (
            <div className={`flex items-center gap-1 text-sm font-medium ${trend >= 0 ? 'text-chart-2' : 'text-destructive'}`}>
              {trend >= 0 ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
              {Math.abs(trend)}%
            </div>
          )}
        </div>
        <div className="text-2xl font-bold" data-testid={`text-kpi-value-${label.toLowerCase().replace(/\s+/g, '-')}`}>
          {formatValue()}
        </div>
        <div className="text-sm text-muted-foreground">{label}</div>
      </CardContent>
    </Card>
  );
}
