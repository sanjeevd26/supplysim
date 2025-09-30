import { Button } from "@/components/ui/button";
import { Play, BookOpen } from "lucide-react";
import heroImage from "@assets/generated_images/Supply_chain_network_hero_8026c730.png";

export default function LandingHero() {
  return (
    <div className="relative h-[80vh] flex items-center justify-center overflow-hidden">
      <div 
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: `url(${heroImage})` }}
      >
        <div className="absolute inset-0 bg-gradient-to-r from-black/70 to-black/50" />
      </div>
      
      <div className="relative z-10 max-w-4xl mx-auto px-4 text-center">
        <h1 className="text-5xl md:text-6xl font-bold text-white mb-6">
          Master the Supply Chain Challenge
        </h1>
        <p className="text-xl md:text-2xl text-white/90 mb-8 max-w-3xl mx-auto">
          Compete in real-time against teams and AI. Make strategic decisions in pricing, forecasting, and distribution to dominate the market.
        </p>
        <div className="flex flex-wrap gap-4 justify-center">
          <Button 
            size="lg" 
            className="bg-primary text-primary-foreground hover-elevate active-elevate-2"
            data-testid="button-start-playing"
            onClick={() => console.log('Start Playing clicked')}
          >
            <Play className="mr-2 h-5 w-5" />
            Start Playing
          </Button>
          <Button 
            size="lg" 
            variant="outline" 
            className="bg-background/10 backdrop-blur-sm border-white/30 text-white hover:bg-background/20"
            data-testid="button-watch-demo"
            onClick={() => console.log('Watch Demo clicked')}
          >
            <BookOpen className="mr-2 h-5 w-5" />
            Watch Demo
          </Button>
        </div>
      </div>
    </div>
  );
}
