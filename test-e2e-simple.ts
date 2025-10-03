import { execSync } from 'child_process';

const BASE_URL = 'http://localhost:5000';
const GAME_ID = 'db3a8d53-a615-4085-8d7f-d24898f2700f'; // From previous test run

function curl(method: string, path: string, data?: any): any {
  const cmd = data
    ? `curl -X ${method} "${BASE_URL}${path}" -H "Content-Type: application/json" -b /tmp/cookies.txt -c /tmp/cookies.txt -d '${JSON.stringify(data).replace(/'/g, "'\\''")}' -s`
    : `curl -X ${method} "${BASE_URL}${path}" -b /tmp/cookies.txt -c /tmp/cookies.txt -s`;
  
  const result = execSync(cmd, { encoding: 'utf-8' });
  return JSON.parse(result);
}

async function main() {
  console.log('=== E2E Test: Round Progression with 8 Teams ===\n');

  // Login as admin
  console.log('Logging in as admin...');
  const user = curl('POST', '/api/login', { username: 'admin', password: 'admin123' });
  console.log(`✓ Logged in as ${user.username}\n`);

  // Get game data
  console.log(`Using existing game: ${GAME_ID}`);
  const game = curl('GET', `/api/games/${GAME_ID}`);
  console.log(`Game: ${game.name}, Status: ${game.status}, Round: ${game.currentRound}/${game.totalRounds}\n`);

  // Get team credentials (hardcoded from previous game creation)
  const teams = [
    { name: 'Team A', password: curl('GET', `/api/teams/${GAME_ID}`)[0]?.password || 'unknown' },
    { name: 'Team B', password: 'unknown' },
    { name: 'Team C', password: 'unknown' },
    { name: 'Team D', password: 'unknown' },
    { name: 'Team E', password: 'unknown' },
    { name: 'Team F', password: 'unknown' },
    { name: 'Team G', password: 'unknown' },
    { name: 'Team H', password: 'unknown' },
  ];

  // Get supply chain data
  const products = curl('GET', `/api/games/${GAME_ID}/products`);
  const depots = curl('GET', `/api/games/${GAME_ID}/locations/depots`);
  const routes = curl('GET', `/api/games/${GAME_ID}/routes`);
  const productionLines = curl('GET', `/api/games/${GAME_ID}/production-lines`);

  console.log(`Supply Chain: ${products.length} products, ${depots.length} depots, ${routes.length} routes, ${productionLines.length} production lines\n`);

  // For each round
  for (let round = 1; round <= 3; round++) {
    console.log(`\n=== ROUND ${round} ===`);

    // Get team list
    const teamsList = curl('GET', `/api/games/${GAME_ID}/teams`);
    
    // Submit decisions for each team
    for (const team of teamsList) {
      console.log(`  Submitting decisions for ${team.name}...`);

      // Team login
      execSync(
        `curl -X POST "${BASE_URL}/api/team-login" -H "Content-Type: application/json" -c /tmp/team_${team.id}.txt -d '{"gameId":"${GAME_ID}","teamName":"${team.name}","password":"${team.password}"}' -s > /dev/null`,
        { encoding: 'utf-8' }
      );

      // Forecasts
      const forecasts = depots.flatMap((depot: any) =>
        products.map((product: any) => ({
          depot: depot.id,
          product: product.id,
          tdp1: Math.floor(Math.random() * 200) + 100,
          tdp2: Math.floor(Math.random() * 200) + 100,
          tdp3: Math.floor(Math.random() * 200) + 100,
        }))
      );
      execSync(
        `curl -X POST "${BASE_URL}/api/games/${GAME_ID}/forecasts" -H "Content-Type: application/json" -b /tmp/team_${team.id}.txt -d '{"teamId":"${team.id}","round":${round},"forecasts":${JSON.stringify(forecasts)}}' -s > /dev/null`,
        { encoding: 'utf-8' }
      );

      // Pricing
      const pricing = depots.flatMap((depot: any) =>
        products.map((product: any) => ({
          depot: depot.id,
          product: product.id,
          price: Math.floor(Math.random() * 20) + 40,
          promotionBudget: Math.floor(Math.random() * 1000) + 500,
        }))
      );
      execSync(
        `curl -X POST "${BASE_URL}/api/games/${GAME_ID}/pricing" -H "Content-Type: application/json" -b /tmp/team_${team.id}.txt -d '{"teamId":"${team.id}","round":${round},"pricingDecisions":${JSON.stringify(pricing)}}' -s > /dev/null`,
        { encoding: 'utf-8' }
      );

      // Production
      const production = [];
      for (const line of productionLines.slice(0, 10)) {
        for (let tdp = 1; tdp <= 3; tdp++) {
          const productId = line.productIds[Math.floor(Math.random() * line.productIds.length)];
          production.push({
            productionLine: line.id,
            product: productId,
            tdp,
            quantity: Math.floor(Math.random() * 100) + 50,
            priority: Math.floor(Math.random() * 10) + 1,
          });
        }
      }
      execSync(
        `curl -X POST "${BASE_URL}/api/games/${GAME_ID}/production" -H "Content-Type: application/json" -b /tmp/team_${team.id}.txt -d '{"teamId":"${team.id}","round":${round},"productionDecisions":${JSON.stringify(production)}}' -s > /dev/null`,
        { encoding: 'utf-8' }
      );

      // Distribution
      const distribution = [];
      for (const route of routes.slice(0, 10)) {
        for (let tdp = 1; tdp <= 3; tdp++) {
          const productId = products[Math.floor(Math.random() * products.length)].id;
          distribution.push({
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
      execSync(
        `curl -X POST "${BASE_URL}/api/games/${GAME_ID}/distribution" -H "Content-Type: application/json" -b /tmp/team_${team.id}.txt -d '{"teamId":"${team.id}","round":${round},"distributionDecisions":${JSON.stringify(distribution)}}' -s > /dev/null`,
        { encoding: 'utf-8' }
      );
    }

    console.log(`  ✓ All ${teamsList.length} teams submitted decisions`);

    // Process round
    console.log(`\n  Processing Round ${round}...`);
    curl('POST', `/api/games/${GAME_ID}/process-round`, {});
    console.log(`  ✓ Round ${round} processed`);

    // Get results
    const results = curl('GET', `/api/games/${GAME_ID}/results`);
    const roundResults = results.filter((r: any) => r.round === round);

    console.log(`\n  Round ${round} Results:`);
    for (const result of roundResults) {
      const team = teamsList.find((t: any) => t.id === result.teamId);
      console.log(
        `    ${team.name}: Revenue=$${result.revenue.toFixed(0)}, ` +
          `Service=${result.serviceLevel.toFixed(1)}%, ` +
          `Forecast=${result.forecastAccuracy.toFixed(1)}%`
      );
    }
  }

  console.log('\n=== FINAL RESULTS ===');
  const finalResults = curl('GET', `/api/games/${GAME_ID}/results`);
  
  console.log('\nAll Round Results:');
  const teamsList = curl('GET', `/api/games/${GAME_ID}/teams`);
  for (const result of finalResults) {
    const team = teamsList.find((t: any) => t.id === result.teamId);
    console.log(
      `  Round ${result.round} - ${team.name}: ` +
        `Revenue=$${result.revenue.toFixed(0)}, ` +
        `Service=${result.serviceLevel.toFixed(1)}%, ` +
        `Forecast=${result.forecastAccuracy.toFixed(1)}%`
    );
  }

  console.log('\n✓ E2E Test Complete!\n');
}

main().catch(console.error);
