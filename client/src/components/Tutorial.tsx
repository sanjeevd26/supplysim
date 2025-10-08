import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { X } from "lucide-react";

interface TutorialStep {
  title: string;
  content: string;
  targetElement?: string;
}

const tutorialSteps: TutorialStep[] = [
  {
    title: "Welcome to SupplySim AI!",
    content: "This interactive tutorial will guide you through the key features of the game. You'll learn how to make strategic decisions, view performance metrics, and compete with other teams.",
  },
  {
    title: "Game Overview",
    content: "SupplySim AI is a strategic supply chain simulation game. Your goal is to maximize your team's performance by making optimal decisions across forecasting, pricing, production, and distribution. Each round, you'll compete against other teams based on key performance indicators (KPIs).",
  },
  {
    title: "Understanding KPIs",
    content: "Your Team Ranking Score measures overall performance across key supply chain metrics including Gross Margin, Service Level, Forecast Accuracy, Revenue, Days on Hand, and Market Share. Monitor these metrics to understand your performance and identify areas for improvement.",
  },
  {
    title: "Making Decisions: Forecast",
    content: "Click 'Submit Forecast' to predict future demand for your products. Accurate forecasts help optimize inventory levels and production planning. Your forecast accuracy directly impacts your team score.",
  },
  {
    title: "Making Decisions: Pricing",
    content: "Use 'Set Pricing' to determine product prices for each region. Strategic pricing affects your revenue, market share, and gross margin. Balance competitiveness with profitability.",
  },
  {
    title: "Making Decisions: Production",
    content: "Click 'Plan Production' to schedule manufacturing across your production facilities. Consider capacity constraints, demand forecasts, and cost efficiency when planning production.",
  },
  {
    title: "Making Decisions: Distribution",
    content: "Use 'Plan Distribution' to optimize product movement from factories to distribution centers and customer regions. Efficient distribution reduces costs and improves service levels.",
  },
  {
    title: "Viewing Results",
    content: "After each round is processed, click 'View Last Round Results' to see detailed performance analysis. Compare your decisions with outcomes and learn from the data to improve future rounds.",
  },
  {
    title: "Analytics & Comparison",
    content: "Use the 'Analytics' button to view historical trends and the 'Compare Teams' button to see how you stack up against competitors. These insights help refine your strategy.",
  },
  {
    title: "You're Ready!",
    content: "You now know the basics of SupplySim AI. Remember: success comes from balancing all aspects of the supply chain. Good luck, and may the best strategist win!",
  },
];

interface TutorialProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function Tutorial({ open, onOpenChange }: TutorialProps) {
  const [currentStep, setCurrentStep] = useState(0);

  const handleNext = () => {
    if (currentStep < tutorialSteps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      completeTutorial();
    }
  };

  const handlePrevious = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleSkip = () => {
    completeTutorial();
  };

  const completeTutorial = () => {
    localStorage.setItem("tutorial_completed", "true");
    onOpenChange(false);
    setCurrentStep(0);
  };

  const progress = ((currentStep + 1) / tutorialSteps.length) * 100;
  const step = tutorialSteps[currentStep];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl" data-testid="dialog-tutorial">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle>{step.title}</DialogTitle>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleSkip}
              data-testid="button-skip-tutorial"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </DialogHeader>
        
        <div className="space-y-4">
          <Progress value={progress} className="w-full" data-testid="progress-tutorial" />
          
          <p className="text-sm text-muted-foreground">
            Step {currentStep + 1} of {tutorialSteps.length}
          </p>
          
          <div className="py-4">
            <p className="text-base text-foreground leading-relaxed">{step.content}</p>
          </div>
        </div>

        <DialogFooter className="flex justify-between sm:justify-between">
          <Button
            variant="outline"
            onClick={handlePrevious}
            disabled={currentStep === 0}
            data-testid="button-previous-tutorial"
          >
            Previous
          </Button>
          
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={handleSkip}
              data-testid="button-skip-tutorial-footer"
            >
              Skip Tutorial
            </Button>
            <Button
              onClick={handleNext}
              data-testid="button-next-tutorial"
            >
              {currentStep === tutorialSteps.length - 1 ? "Finish" : "Next"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function useTutorial() {
  const [showTutorial, setShowTutorial] = useState(false);

  useEffect(() => {
    const hasCompletedTutorial = localStorage.getItem("tutorial_completed");
    if (!hasCompletedTutorial) {
      const timer = setTimeout(() => {
        setShowTutorial(true);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, []);

  const startTutorial = () => {
    setShowTutorial(true);
  };

  return { showTutorial, setShowTutorial, startTutorial };
}
