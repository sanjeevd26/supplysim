import { HelpCircle } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

interface HelpTooltipProps {
  content: string;
  testId?: string;
}

export function HelpTooltip({ content, testId }: HelpTooltipProps) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          className="inline-flex items-center justify-center text-muted-foreground hover-elevate active-elevate-2 rounded-md p-1"
          data-testid={testId || "button-help-tooltip"}
        >
          <HelpCircle className="h-4 w-4" />
          <span className="sr-only">Help</span>
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-80" data-testid="popover-help-content">
        <p className="text-sm text-foreground">{content}</p>
      </PopoverContent>
    </Popover>
  );
}
