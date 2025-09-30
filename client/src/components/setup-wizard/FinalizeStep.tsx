import { CheckCircle } from "lucide-react";
import type { Game, Region, Product, Location, ProductionLine, Route, SalesHistory } from "@shared/schema";

interface FinalizeStepProps {
  game: Game;
  regions: Region[];
  products: Product[];
  locations: Location[];
  productionLines: ProductionLine[];
  routes: Route[];
  salesHistory: SalesHistory[];
}

export default function FinalizeStep({
  game,
  regions,
  products,
  locations,
  productionLines,
  routes,
  salesHistory,
}: FinalizeStepProps) {
  const factories = locations.filter(l => l.type === 'factory');
  const hubs = locations.filter(l => l.type === 'hub');
  const depots = locations.filter(l => l.type === 'depot');

  const configurationComplete = 
    regions.length >= 2 &&
    products.length >= 6 &&
    locations.length >= 15 &&
    productionLines.length >= 15 &&
    routes.length >= 16 &&
    salesHistory.length >= 432;

  return (
    <div className="space-y-6">
      <div className="bg-muted/50 p-4 rounded-lg">
        <p className="text-sm text-muted-foreground">
          Review your complete supply chain configuration before finalizing. Once finalized, the game will be ready to start and configuration changes will no longer be allowed.
        </p>
      </div>

      {/* Configuration Summary */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold">Configuration Summary</h3>
        
        {/* Game Details */}
        <div className="border rounded-lg p-4">
          <h4 className="font-medium mb-3">Game Details</h4>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <span className="text-muted-foreground">Game Name:</span>
              <span className="ml-2 font-medium">{game.name}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Admin:</span>
              <span className="ml-2 font-medium">{game.adminEmail}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Teams:</span>
              <span className="ml-2 font-medium">{game.humanTeams} human / {game.totalTeams - game.humanTeams} AI ({game.totalTeams} total)</span>
            </div>
            <div>
              <span className="text-muted-foreground">Rounds:</span>
              <span className="ml-2 font-medium">{game.totalRounds}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Round Duration:</span>
              <span className="ml-2 font-medium">
                {game.roundDurationMinutes >= 1440 
                  ? `${Math.round(game.roundDurationMinutes / 1440)} days`
                  : `${Math.round(game.roundDurationMinutes / 60)} hours`}
              </span>
            </div>
          </div>
        </div>

        {/* Supply Chain Configuration */}
        <div className="border rounded-lg p-4">
          <h4 className="font-medium mb-3">Supply Chain Configuration</h4>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm">
                <span className="text-muted-foreground">Regions:</span>
                <span className="ml-2">{regions.map(r => r.name).join(', ')}</span>
              </span>
              <CheckCircle className={`h-5 w-5 ${regions.length >= 2 ? 'text-green-600' : 'text-muted-foreground'}`} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm">
                <span className="text-muted-foreground">Products:</span>
                <span className="ml-2">{products.length} products across {new Set(products.map(p => p.categoryId)).size} categories</span>
              </span>
              <CheckCircle className={`h-5 w-5 ${products.length >= 6 ? 'text-green-600' : 'text-muted-foreground'}`} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm">
                <span className="text-muted-foreground">Locations:</span>
                <span className="ml-2">{factories.length} factories, {hubs.length} hubs, {depots.length} depots</span>
              </span>
              <CheckCircle className={`h-5 w-5 ${locations.length >= 15 ? 'text-green-600' : 'text-muted-foreground'}`} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm">
                <span className="text-muted-foreground">Production Lines:</span>
                <span className="ml-2">{productionLines.length} lines</span>
              </span>
              <CheckCircle className={`h-5 w-5 ${productionLines.length >= 15 ? 'text-green-600' : 'text-muted-foreground'}`} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm">
                <span className="text-muted-foreground">Routes:</span>
                <span className="ml-2">{routes.length} transportation routes</span>
              </span>
              <CheckCircle className={`h-5 w-5 ${routes.length >= 16 ? 'text-green-600' : 'text-muted-foreground'}`} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm">
                <span className="text-muted-foreground">Sales History:</span>
                <span className="ml-2">{salesHistory.length} monthly records (3 years)</span>
              </span>
              <CheckCircle className={`h-5 w-5 ${salesHistory.length >= 432 ? 'text-green-600' : 'text-muted-foreground'}`} />
            </div>
          </div>
        </div>

        {/* Status Message */}
        {configurationComplete ? (
          <div className="border-2 border-green-200 bg-green-50 dark:border-green-900 dark:bg-green-950 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <CheckCircle className="h-6 w-6 text-green-600 flex-shrink-0 mt-0.5" />
              <div>
                <h4 className="font-semibold text-green-900 dark:text-green-100 mb-1">Configuration Complete</h4>
                <p className="text-sm text-green-800 dark:text-green-200">
                  All supply chain components are properly configured. Click "Finalize Game" to complete setup and make the game ready to start.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="border-2 border-yellow-200 bg-yellow-50 dark:border-yellow-900 dark:bg-yellow-950 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <div className="h-6 w-6 rounded-full border-2 border-yellow-600 flex items-center justify-center flex-shrink-0 mt-0.5">
                <span className="text-yellow-600 text-sm font-bold">!</span>
              </div>
              <div>
                <h4 className="font-semibold text-yellow-900 dark:text-yellow-100 mb-1">Configuration Incomplete</h4>
                <p className="text-sm text-yellow-800 dark:text-yellow-200">
                  Some supply chain components are missing or incomplete. Please review previous steps to ensure all data is properly seeded.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Next Steps */}
      <div className="border rounded-lg p-4 bg-muted/30">
        <h4 className="font-medium mb-2">After Finalization</h4>
        <ul className="text-sm text-muted-foreground space-y-1 ml-4 list-disc">
          <li>The game configuration will be locked</li>
          <li>Teams can join and prepare for the game</li>
          <li>The admin can start the first round when ready</li>
          <li>Players will make decisions based on the configured supply chain</li>
        </ul>
      </div>
    </div>
  );
}
