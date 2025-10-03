#!/usr/bin/env node
/**
 * Comprehensive E2E Test: 8 Human Teams, 3 Rounds
 * Uses Node.js for reliable JSON parsing
 */

const BASE_URL = "http://localhost:5000";

// Simple fetch wrapper
async function request(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });
  
  if (!response.ok && options.expectError) {
    return { ok: false, status: response.status };
  }
  
  const setCookie = response.headers.get('set-cookie');
  const cookie = setCookie ? setCookie.split(';')[0] : null;
  
  const data = await response.json();
  return { ok: response.ok, data, cookie };
}

async function main() {
  console.log("=".repeat(50));
  console.log("E2E TEST: 8 Teams, 3 Rounds (Node.js)");
  console.log("=".repeat(50));
  
  // Step 1: Admin login
  console.log("\n[Step 1] Admin login...");
  const adminLogin = await request(`${BASE_URL}/api/login`, {
    method: 'POST',
    body: JSON.stringify({ username: "admin", password: "admin123" })
  });
  const adminCookie = adminLogin.cookie;
  console.log("✅ Admin logged in");
  
  // Step 2: Create game
  console.log("\n[Step 2] Creating game...");
  const gameData = {
    name: "E2E Test - Node.js",
    adminEmail: "d.sanjeev@gmail.com",
    totalTeams: 8,
    humanTeams: 8,
    totalRounds: 3,
    roundDurationMinutes: 120,
    humanTeamConfigs: Array.from({length: 8}, (_, i) => ({
      teamName: `Team ${i + 1}`,
      email: `team${i + 1}@test.com`
    }))
  };
  
  const gameResponse = await request(`${BASE_URL}/api/games`, {
    method: 'POST',
    headers: { Cookie: adminCookie },
    body: JSON.stringify(gameData)
  });
  
  const gameId = gameResponse.data.id;
  console.log(`✅ Game created: ${gameId.substring(0, 12)}...`);
  
  // Step 3: Extract team info and login
  console.log("\n[Step 3] Team logins...");
  const teamsResponse = await request(`${BASE_URL}/api/games/${gameId}/teams`, {
    headers: { Cookie: adminCookie }
  });
  
  const teamPasswords = {};
  (gameResponse.data.teams || []).forEach(t => {
    teamPasswords[t.teamName] = t.password;
  });
  
  const teamSessions = [];
  for (const team of teamsResponse.data) {
    const loginResponse = await request(`${BASE_URL}/api/team-login`, {
      method: 'POST',
      body: JSON.stringify({
        gameId,
        teamName: team.teamName,
        password: teamPasswords[team.teamName]
      })
    });
    
    teamSessions.push({
      id: team.id,
      name: team.teamName,
      cookie: loginResponse.cookie
    });
    console.log(`  ✅ ${team.teamName}`);
  }
  
  // Step 4: Get supply chain data
  console.log("\n[Step 4] Loading supply chain...");
  const [productsResp, locationsResp, prodLinesResp] = await Promise.all([
    request(`${BASE_URL}/api/games/${gameId}/products`, {
      headers: { Cookie: teamSessions[0].cookie }
    }),
    request(`${BASE_URL}/api/games/${gameId}/locations`, {
      headers: { Cookie: teamSessions[0].cookie }
    }),
    request(`${BASE_URL}/api/games/${gameId}/production-lines`, {
      headers: { Cookie: teamSessions[0].cookie }
    })
  ]);
  
  // Handle potential errors or non-array responses
  if (!Array.isArray(productsResp.data)) {
    throw new Error(`Products response is not an array: ${JSON.stringify(productsResp.data)}`);
  }
  if (!Array.isArray(locationsResp.data)) {
    throw new Error(`Locations response is not an array: ${JSON.stringify(locationsResp.data)}`);
  }
  if (!Array.isArray(prodLinesResp.data)) {
    throw new Error(`Production lines response is not an array: ${JSON.stringify(prodLinesResp.data)}`);
  }
  
  const product = productsResp.data[0];
  const factory = locationsResp.data.find(loc => loc.type === "factory");
  const hub = locationsResp.data.find(loc => loc.type === "hub");
  const depot = locationsResp.data.find(loc => loc.type === "depot");
  const prodLine = prodLinesResp.data[0];
  
  if (!product || !factory || !hub || !depot || !prodLine) {
    throw new Error("Missing required supply chain elements");
  }
  
  console.log(`  Product: ${product.name} (${product.id.substring(0, 8)}...)`);
  console.log(`  Factory: ${factory.name} (${factory.id.substring(0, 8)}...)`);
  console.log(`  Hub: ${hub.name} (${hub.id.substring(0, 8)}...)`);
  console.log(`  Depot: ${depot.name} (${depot.id.substring(0, 8)}...)`);
  
  // Step 5: Start game
  console.log("\n[Step 5] Starting game...");
  await request(`${BASE_URL}/api/games/${gameId}/start`, {
    method: 'POST',
    headers: { Cookie: adminCookie }
  });
  console.log("✅ Game started");
  
  // Function to submit all decisions for a team
  async function submitDecisions(team, roundNum) {
    const cookie = team.cookie;
    const teamId = team.id;
    
    // Forecasts
    await request(`${BASE_URL}/api/games/${gameId}/forecasts`, {
      method: 'POST',
      headers: { Cookie: cookie },
      body: JSON.stringify({
        region: "North",
        depot: depot.name,
        product: product.name,
        tdp1: 1000,
        tdp2: 1100,
        tdp3: 1200
      })
    });
    
    // Pricing
    await request(`${BASE_URL}/api/games/${gameId}/pricing`, {
      method: 'POST',
      headers: { Cookie: cookie },
      body: JSON.stringify({
        region: "North",
        product: product.name,
        price: 45,
        promotionBudget: 5000
      })
    });
    
    // Production (3 TDPs) and Distribution (3 TDPs) in parallel
    const productionPromises = [1, 2, 3].map(tdp =>
      request(`${BASE_URL}/api/games/${gameId}/production`, {
        method: 'POST',
        headers: { Cookie: cookie },
        body: JSON.stringify({
          teamId,
          productionLineId: prodLine.id,
          productId: product.id,
          tdp,
          quantity: 10000,
          priority: 1
        })
      })
    );
    
    const distributionPromises = [1, 2, 3].flatMap(tdp => [
      // Factory -> Hub
      request(`${BASE_URL}/api/games/${gameId}/distribution`, {
        method: 'POST',
        headers: { Cookie: cookie },
        body: JSON.stringify({
          teamId,
          tdp,
          fromLocation: factory.name,
          toLocation: hub.name,
          fromLocationId: factory.id,
          toLocationId: hub.id,
          productId: product.id,
          quantityRequested: 5000,
          truck30Count: 10,
          truck60Count: 5
        })
      }),
      // Hub -> Depot
      request(`${BASE_URL}/api/games/${gameId}/distribution`, {
        method: 'POST',
        headers: { Cookie: cookie },
        body: JSON.stringify({
          teamId,
          tdp,
          fromLocation: hub.name,
          toLocation: depot.name,
          fromLocationId: hub.id,
          toLocationId: depot.id,
          productId: product.id,
          quantityRequested: 4000,
          truck30Count: 8,
          truck60Count: 4
        })
      })
    ]);
    
    await Promise.all([...productionPromises, ...distributionPromises]);
  }
  
  // Run 3 rounds
  for (let roundNum = 1; roundNum <= 3; roundNum++) {
    console.log(`\n${"=".repeat(50)}`);
    console.log(`ROUND ${roundNum}`);
    console.log(`${"=".repeat(50)}`);
    
    console.log(`\n[Round ${roundNum}] Submitting decisions...`);
    for (let i = 0; i < teamSessions.length; i++) {
      process.stdout.write(`  Team ${i + 1}...`);
      await submitDecisions(teamSessions[i], roundNum);
      console.log(" ✅");
    }
    
    console.log(`\n[Round ${roundNum}] Processing...`);
    await request(`${BASE_URL}/api/games/${gameId}/advance-round`, {
      method: 'POST',
      headers: { Cookie: adminCookie }
    });
    console.log(`✅ Round ${roundNum} complete`);
  }
  
  // Verification
  console.log(`\n${"=".repeat(50)}`);
  console.log("VERIFICATION");
  console.log("=".repeat(50));
  console.log(`\nGame ID: ${gameId}`);
  console.log("\nTo verify, run these SQL queries:");
  console.log(`  SELECT COUNT(*) FROM production_decisions WHERE game_id = '${gameId}';`);
  console.log(`  SELECT COUNT(*) FROM distribution WHERE game_id = '${gameId}';`);
  console.log(`  SELECT COUNT(*) FROM round_results WHERE game_id = '${gameId}';`);
  console.log();
}

main().catch(err => {
  console.error(`\n❌ Error: ${err.message}`);
  process.exit(1);
});
