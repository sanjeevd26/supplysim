import { setTimeout } from 'timers/promises';

const BASE_URL = 'http://localhost:5000';

interface Team {
  id: string;
  name: string;
  password: string;
}

interface Game {
  id: string;
  name: string;
  totalTeams: number;
  humanTeams: number;
  totalRounds: number;
  status: string;
}

async function apiCall(
  method: string,
  path: string,
  cookie?: string,
  body?: any
): Promise<{ data: any; cookie?: string }> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (cookie) {
    headers['Cookie'] = cookie;
  }

  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const setCookie = response.headers.get('set-cookie');
  const data = await response.json();

  if (!response.ok) {
    throw new Error(`API Error: ${JSON.stringify(data)}`);
  }

  return { data, cookie: setCookie || cookie };
}

async function main() {
  console.log('=== E2E Test: 8 Human Teams, 3 Rounds ===\n');

  // Step 1: Login as admin
  console.log('Step 1: Logging in as admin...');
  const loginResult = await apiCall('POST', '/api/login', undefined, {
    username: 'admin',
    password: 'admin123',
  });
  const adminCookie = loginResult.cookie!;
  console.log(`✓ Logged in as admin (user ID: ${loginResult.data.id})\n`);

  // Step 2: Create game with 8 human teams
  console.log('Step 2: Creating game with 8 human teams, 3 rounds...');
  console.log('(This may take 2-3 minutes to generate supply chain and sales history)');
  
  const gamePayload = {
    name: `E2E Test ${Date.now()}`,
    adminEmail: 'd.sanjeev@gmail.com',
    totalTeams: 8,
    humanTeams: 8,
    totalRounds: 3,
    roundDurationMinutes: 120,
    humanTeamConfigs: Array.from({ length: 8 }, (_, i) => ({
      teamName: `Team ${String.fromCharCode(65 + i)}`, // Team A, Team B, etc.
      email: `team${i + 1}@test.com`,
    })),
  };

  const gameResult = await apiCall('POST', '/api/games', adminCookie, gamePayload);
  const game: any = gameResult.data;
  
  // Extract team credentials from response
  const teamCredentials: Team[] = game.teamCredentials || [];
  if (teamCredentials.length === 0) {
    throw new Error('No team credentials returned from game creation');
  }
  
  console.log(`✓ Game created: ${game.name} (ID: ${game.id})`);
  console.log(`✓ Teams created: ${teamCredentials.map((t: any) => t.teamName).join(', ')}\n`);
  
  // Map to Team interface
  const teams: Team[] = teamCredentials.map((tc: any) => ({
    id: '', // Will get from team login
    name: tc.teamName,
    password: tc.password
  }));

  // Get supply chain data
  console.log('Step 3: Fetching supply chain configuration...');
  const productsResult = await apiCall('GET', `/api/games/${game.id}/products`, adminCookie);
  const depots = await apiCall('GET', `/api/games/${game.id}/locations/depots`, adminCookie);
  const products = productsResult.data;
  const depotLocations = depots.data;
  
  console.log(`✓ Products: ${products.length}`);
  console.log(`✓ Depots: ${depotLocations.length}\n`);

  // Round 1
  console.log('=== ROUND 1 ===');
  await playRound(game, teams, 1, products, depotLocations, adminCookie);

  // Round 2
  console.log('\n=== ROUND 2 ===');
  await playRound(game, teams, 2, products, depotLocations, adminCookie);

  // Round 3
  console.log('\n=== ROUND 3 ===');
  await playRound(game, teams, 3, products, depotLocations, adminCookie);

  // Final results
  console.log('\n=== FINAL RESULTS ===');
  const finalResults = await apiCall('GET', `/api/games/${game.id}/results`, adminCookie);
  console.log('Round Results:');
  for (const result of finalResults.data) {
    console.log(
      `  Round ${result.round} - ${teams.find(t => t.id === result.teamId)?.name}: ` +
      `Revenue: $${result.revenue.toFixed(0)}, Service Level: ${result.serviceLevel.toFixed(1)}%, ` +
      `Forecast Accuracy: ${result.forecastAccuracy.toFixed(1)}%`
    );
  }

  console.log('\n✓ E2E Test Complete!\n');
}

async function playRound(
  game: Game,
  teams: Team[],
  round: number,
  products: any[],
  depots: any[],
  adminCookie: string
) {
  console.log(`\nRound ${round}: Submitting decisions for all 8 teams...`);

  for (const [index, team] of teams.entries()) {
    console.log(`  Team ${index + 1}/${teams.length}: ${team.name}...`);
    
    // Login as team
    const teamLoginResult = await apiCall('POST', '/api/team-login', undefined, {
      gameId: game.id,
      teamName: team.name,
      password: team.password,
    });
    const teamCookie = teamLoginResult.cookie!;
    
    // Update team ID from login response if not set
    if (!team.id && teamLoginResult.data.teamId) {
      team.id = teamLoginResult.data.teamId;
    }

    // Submit forecast decisions
    const forecastDecisions = depots.flatMap((depot: any) =>
      products.map((product: any) => ({
        depot: depot.id,
        product: product.id,
        tdp1: Math.floor(Math.random() * 200) + 100, // Random forecast between 100-300
        tdp2: Math.floor(Math.random() * 200) + 100,
        tdp3: Math.floor(Math.random() * 200) + 100,
      }))
    );

    await apiCall('POST', `/api/games/${game.id}/forecasts`, teamCookie, {
      teamId: team.id,
      round,
      forecasts: forecastDecisions,
    });

    // Submit pricing decisions
    const pricingDecisions = depots.flatMap((depot: any) =>
      products.map((product: any) => ({
        depot: depot.id,
        product: product.id,
        price: Math.floor(Math.random() * 20) + 40, // Random price between $40-60
        promotionBudget: Math.floor(Math.random() * 1000) + 500,
      }))
    );

    await apiCall('POST', `/api/games/${game.id}/pricing`, teamCookie, {
      teamId: team.id,
      round,
      pricingDecisions,
    });

    // Submit production decisions (fetch production lines first)
    const productionLinesResult = await apiCall(
      'GET',
      `/api/games/${game.id}/production-lines`,
      teamCookie
    );
    const productionLines = productionLinesResult.data;

    const productionDecisions = [];
    for (const line of productionLines) {
      for (let tdp = 1; tdp <= 3; tdp++) {
        // Random product from the line's capabilities
        const productId = line.productIds[Math.floor(Math.random() * line.productIds.length)];
        productionDecisions.push({
          productionLine: line.id,
          product: productId,
          tdp,
          quantity: Math.floor(Math.random() * 100) + 50, // Random quantity 50-150
          priority: Math.floor(Math.random() * 10) + 1, // Priority 1-10
        });
      }
    }

    await apiCall('POST', `/api/games/${game.id}/production`, teamCookie, {
      teamId: team.id,
      round,
      productionDecisions,
    });

    // Submit distribution decisions (fetch routes first)
    const routesResult = await apiCall('GET', `/api/games/${game.id}/routes`, teamCookie);
    const routes = routesResult.data;

    const distributionDecisions = [];
    for (const route of routes.slice(0, Math.min(10, routes.length))) {
      // Use first 10 routes
      for (let tdp = 1; tdp <= 3; tdp++) {
        const productId = products[Math.floor(Math.random() * products.length)].id;
        distributionDecisions.push({
          tdp,
          fromLocation: route.fromLocationName,
          fromLocationId: route.fromLocationId,
          toLocation: route.toLocationName,
          toLocationId: route.toLocationId,
          productId,
          quantityRequested: Math.floor(Math.random() * 100) + 50,
          truck30Count: Math.floor(Math.random() * 3),
          truck60Count: Math.floor(Math.random() * 2),
        });
      }
    }

    await apiCall('POST', `/api/games/${game.id}/distribution`, teamCookie, {
      teamId: team.id,
      round,
      distributionDecisions,
    });
  }

  console.log(`✓ All decisions submitted for Round ${round}`);

  // Process the round
  console.log(`\nProcessing Round ${round}...`);
  await apiCall('POST', `/api/games/${game.id}/process-round`, adminCookie, {});
  console.log(`✓ Round ${round} processed`);

  // Fetch and display results
  await setTimeout(1000); // Give DB time to commit
  const resultsResult = await apiCall('GET', `/api/games/${game.id}/results`, adminCookie);
  const roundResults = resultsResult.data.filter((r: any) => r.round === round);

  console.log(`\nRound ${round} Results:`);
  for (const result of roundResults) {
    const team = teams.find(t => t.id === result.teamId);
    console.log(
      `  ${team?.name}: Revenue=$${result.revenue.toFixed(0)}, ` +
      `Service=${result.serviceLevel.toFixed(1)}%, ` +
      `Forecast Accuracy=${result.forecastAccuracy.toFixed(1)}%`
    );
  }
}

main().catch(console.error);
