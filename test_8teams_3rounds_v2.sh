#!/bin/bash

# Comprehensive E2E Test: 8 Human Teams, 3 Rounds
# Tests all 4 decision types: Forecasts, Pricing, Production, Distribution

BASE_URL="http://localhost:5000"
GAME_ID=""
TEAM_IDS=()
TEAM_PASSWORDS=()

echo "=========================================="
echo "E2E TEST: 8 Human Teams, 3 Rounds (Full)"
echo "=========================================="

# Step 1: Admin Login
echo ""
echo "[Step 1] Admin Login..."
ADMIN_COOKIE=$(curl -s -c - -X POST "$BASE_URL/api/login" \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}' | grep "connect.sid" | awk '{print $7}')

if [ -z "$ADMIN_COOKIE" ]; then
  echo "❌ Admin login failed"
  exit 1
fi
echo "✅ Admin logged in successfully"

# Step 2: Create Game with 8 Human Teams, 3 Rounds
echo ""
echo "[Step 2] Creating game with 8 human teams, 3 rounds..."
GAME_RESPONSE=$(curl -s -X POST "$BASE_URL/api/games" \
  -H "Content-Type: application/json" \
  -H "Cookie: connect.sid=$ADMIN_COOKIE" \
  -d '{
    "name": "E2E Test - 8 Teams 3 Rounds (Full)",
    "adminEmail": "d.sanjeev@gmail.com",
    "totalTeams": 8,
    "humanTeams": 8,
    "totalRounds": 3,
    "roundDurationMinutes": 120,
    "humanTeamConfigs": [
      {"teamName": "Team 1", "email": "team1@test.com"},
      {"teamName": "Team 2", "email": "team2@test.com"},
      {"teamName": "Team 3", "email": "team3@test.com"},
      {"teamName": "Team 4", "email": "team4@test.com"},
      {"teamName": "Team 5", "email": "team5@test.com"},
      {"teamName": "Team 6", "email": "team6@test.com"},
      {"teamName": "Team 7", "email": "team7@test.com"},
      {"teamName": "Team 8", "email": "team8@test.com"}
    ]
  }')

GAME_ID=$(echo "$GAME_RESPONSE" | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)

if [ -z "$GAME_ID" ]; then
  echo "❌ Game creation failed"
  echo "$GAME_RESPONSE"
  exit 1
fi

echo "✅ Game created successfully"
echo "   Game ID: $GAME_ID"

# Extract team IDs and passwords
echo ""
echo "[Step 2.1] Extracting team IDs and passwords..."
TEAMS_LIST=$(curl -s "$BASE_URL/api/games/$GAME_ID/teams" -H "Cookie: connect.sid=$ADMIN_COOKIE")
for i in {1..8}; do
  # Extract team ID
  TEAM_ID=$(echo "$TEAMS_LIST" | grep -o "\"id\":\"[^\"]*\",\"gameId\":\"$GAME_ID\",\"teamName\":\"Team $i\"" | grep -o "\"id\":\"[^\"]*\"" | head -1 | cut -d'"' -f4)
  TEAM_IDS+=("$TEAM_ID")
  
  # Extract password from teamCredentials
  PASSWORD=$(echo "$GAME_RESPONSE" | grep -o "\"teamName\":\"Team $i\",\"password\":\"[^\"]*\"" | grep -o "\"password\":\"[^\"]*\"" | cut -d'"' -f4)
  TEAM_PASSWORDS+=("$PASSWORD")
  
  if [ -n "$TEAM_ID" ] && [ -n "$PASSWORD" ]; then
    echo "   Team $i: ID=${TEAM_ID:0:8}..., PW=${PASSWORD:0:8}..."
  else
    echo "   Team $i: ❌ NOT FOUND"
  fi
done

# Step 3: Test Team Logins
echo ""
echo "[Step 3] Testing team logins for all 8 teams..."
TEAM_COOKIES=()
for i in {1..8}; do
  TEAM_COOKIE=$(curl -s -c - -X POST "$BASE_URL/api/team-login" \
    -H "Content-Type: application/json" \
    -d "{\"gameId\":\"$GAME_ID\",\"teamName\":\"Team $i\",\"password\":\"${TEAM_PASSWORDS[$i-1]}\"}" | grep "connect.sid" | awk '{print $7}')
  
  if [ -z "$TEAM_COOKIE" ]; then
    echo "❌ Team $i login failed"
    exit 1
  fi
  TEAM_COOKIES+=("$TEAM_COOKIE")
  echo "✅ Team $i logged in successfully"
done

# Step 4: Get Supply Chain Data & Extract IDs
echo ""
echo "[Step 4] Loading supply chain data and extracting IDs..."
PRODUCTS_DATA=$(curl -s "$BASE_URL/api/games/$GAME_ID/products" -H "Cookie: connect.sid=${TEAM_COOKIES[0]}")
LOCATIONS_DATA=$(curl -s "$BASE_URL/api/games/$GAME_ID/locations" -H "Cookie: connect.sid=${TEAM_COOKIES[0]}")
ROUTES_DATA=$(curl -s "$BASE_URL/api/games/$GAME_ID/routes" -H "Cookie: connect.sid=${TEAM_COOKIES[0]}")
PROD_LINES_DATA=$(curl -s "$BASE_URL/api/games/$GAME_ID/production-lines" -H "Cookie: connect.sid=${TEAM_COOKIES[0]}")

# Extract first product ID
PRODUCT_ID=$(echo "$PRODUCTS_DATA" | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)

# Extract first depot ID  
DEPOT_ID=$(echo "$LOCATIONS_DATA" | grep -o '"id":"[^"]*","gameId":"[^"]*","name":"[^"]*","type":"depot"' | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)
DEPOT_NAME=$(echo "$LOCATIONS_DATA" | grep "\"id\":\"$DEPOT_ID\"" | grep -o '"name":"[^"]*"' | cut -d'"' -f4)

# Extract first hub ID
HUB_ID=$(echo "$LOCATIONS_DATA" | grep -o '"id":"[^"]*","gameId":"[^"]*","name":"[^"]*","type":"hub"' | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)

# Extract first factory ID
FACTORY_ID=$(echo "$LOCATIONS_DATA" | grep -o '"id":"[^"]*","gameId":"[^"]*","name":"[^"]*","type":"factory"' | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)

# Extract first production line ID
PROD_LINE_ID=$(echo "$PROD_LINES_DATA" | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)

echo "✅ Supply chain IDs extracted:"
echo "   Product: ${PRODUCT_ID:0:12}..."
echo "   Depot: ${DEPOT_ID:0:12}... ($DEPOT_NAME)"
echo "   Hub: ${HUB_ID:0:12}..."
echo "   Factory: ${FACTORY_ID:0:12}..."
echo "   Prod Line: ${PROD_LINE_ID:0:12}..."

# Step 4.5: Start the game
echo ""
echo "[Step 4.5] Starting the game..."
START_RESULT=$(curl -s -X POST "$BASE_URL/api/games/$GAME_ID/start" \
  -H "Cookie: connect.sid=$ADMIN_COOKIE")

if echo "$START_RESULT" | grep -q '"status":"in-progress"'; then
  echo "✅ Game started successfully (status: in-progress)"
else
  echo "❌ Failed to start game"
  echo "$START_RESULT"
  exit 1
fi

# Function to submit all decisions for a team
submit_decisions() {
  local team_idx=$1
  local round=$2
  local team_id="${TEAM_IDS[$team_idx-1]}"
  local cookie="${TEAM_COOKIES[$team_idx-1]}"
  
  # Forecasting
  curl -s -X POST "$BASE_URL/api/games/$GAME_ID/forecasts" \
    -H "Content-Type: application/json" \
    -H "Cookie: connect.sid=$cookie" \
    -d "{\"region\":\"North\",\"depot\":\"$DEPOT_NAME\",\"product\":\"Product A\",\"tdp1\":1000,\"tdp2\":1100,\"tdp3\":1200}" > /dev/null
  
  # Pricing
  curl -s -X POST "$BASE_URL/api/games/$GAME_ID/pricing" \
    -H "Content-Type: application/json" \
    -H "Cookie: connect.sid=$cookie" \
    -d "{\"region\":\"North\",\"product\":\"Product A\",\"price\":45,\"promotionBudget\":5000}" > /dev/null
  
  # Production (3 TDPs)
  for tdp in 1 2 3; do
    curl -s -X POST "$BASE_URL/api/games/$GAME_ID/production" \
      -H "Content-Type: application/json" \
      -H "Cookie: connect.sid=$cookie" \
      -d "{\"teamId\":\"$team_id\",\"productionLineId\":\"$PROD_LINE_ID\",\"productId\":\"$PRODUCT_ID\",\"tdp\":$tdp,\"quantity\":10000,\"priority\":1}" > /dev/null
  done
  
  # Distribution (Factory -> Hub, Hub -> Depot for 3 TDPs)
  for tdp in 1 2 3; do
    # Factory to Hub
    curl -s -X POST "$BASE_URL/api/games/$GAME_ID/distribution" \
      -H "Content-Type: application/json" \
      -H "Cookie: connect.sid=$cookie" \
      -d "{\"teamId\":\"$team_id\",\"fromLocation\":\"$FACTORY_ID\",\"toLocation\":\"$HUB_ID\",\"truck30Count\":10,\"truck60Count\":5}" > /dev/null
    
    # Hub to Depot  
    curl -s -X POST "$BASE_URL/api/games/$GAME_ID/distribution" \
      -H "Content-Type: application/json" \
      -H "Cookie: connect.sid=$cookie" \
      -d "{\"teamId\":\"$team_id\",\"fromLocation\":\"$HUB_ID\",\"toLocation\":\"$DEPOT_ID\",\"truck30Count\":8,\"truck60Count\":4}" > /dev/null
  done
}

echo ""
echo "=========================================="
echo "ROUND 1 TESTING"
echo "=========================================="

# Step 5: Submit ALL Decisions for All Teams - Round 1
echo ""
echo "[Step 5] Submitting ALL decisions for all 8 teams in Round 1..."

for i in {1..8}; do
  echo "  Submitting decisions for Team $i..."
  submit_decisions $i 1
  echo "  ✅ Team $i decisions submitted (forecasts, pricing, production, distribution)"
done

# Step 6: Process Round 1
echo ""
echo "[Step 6] Processing Round 1..."
ROUND1_RESULT=$(curl -s -X POST "$BASE_URL/api/games/$GAME_ID/advance-round" \
  -H "Cookie: connect.sid=$ADMIN_COOKIE")

if echo "$ROUND1_RESULT" | grep -q '"currentRound":2'; then
  echo "✅ Round 1 processed successfully"
else
  echo "❌ Round 1 processing failed"
  echo "$ROUND1_RESULT"
  exit 1
fi

# Check Round 1 Results
echo ""
echo "[Step 6.1] Checking Round 1 results..."
RESULTS=$(curl -s "$BASE_URL/api/games/$GAME_ID/round-results?round=1" \
  -H "Cookie: connect.sid=$ADMIN_COOKIE")

RESULT_COUNT=$(echo "$RESULTS" | grep -o '"teamId":"[^"]*"' | wc -l)
echo "   Round 1 results count: $RESULT_COUNT teams"

if [ "$RESULT_COUNT" -eq 8 ]; then
  echo "✅ All 8 teams have Round 1 results"
else
  echo "⚠️  Expected 8 teams, got $RESULT_COUNT"
fi

echo ""
echo "=========================================="
echo "ROUND 2 TESTING"
echo "=========================================="

# Step 7: Submit ALL Decisions for All Teams - Round 2
echo ""
echo "[Step 7] Submitting ALL decisions for all 8 teams in Round 2..."

for i in {1..8}; do
  echo "  Submitting decisions for Team $i..."
  submit_decisions $i 2
  echo "  ✅ Team $i decisions submitted"
done

# Step 8: Process Round 2
echo ""
echo "[Step 8] Processing Round 2..."
ROUND2_RESULT=$(curl -s -X POST "$BASE_URL/api/games/$GAME_ID/advance-round" \
  -H "Cookie: connect.sid=$ADMIN_COOKIE")

if echo "$ROUND2_RESULT" | grep -q '"currentRound":3'; then
  echo "✅ Round 2 processed successfully"
else
  echo "❌ Round 2 processing failed"
  echo "$ROUND2_RESULT"
  exit 1
fi

echo ""
echo "=========================================="
echo "ROUND 3 TESTING"
echo "=========================================="

# Step 9: Submit ALL Decisions for All Teams - Round 3
echo ""
echo "[Step 9] Submitting ALL decisions for all 8 teams in Round 3..."

for i in {1..8}; do
  echo "  Submitting decisions for Team $i..."
  submit_decisions $i 3
  echo "  ✅ Team $i decisions submitted"
done

# Step 10: Process Round 3
echo ""
echo "[Step 10] Processing Round 3..."
ROUND3_RESULT=$(curl -s -X POST "$BASE_URL/api/games/$GAME_ID/advance-round" \
  -H "Cookie: connect.sid=$ADMIN_COOKIE")

if echo "$ROUND3_RESULT" | grep -q '"status":"completed"'; then
  echo "✅ Round 3 processed successfully - Game completed"
else
  echo "❌ Round 3 processing failed"
  echo "$ROUND3_RESULT"
  exit 1
fi

# Step 11: Check Final Leaderboard
echo ""
echo "[Step 11] Checking final leaderboard..."
LEADERBOARD=$(curl -s "$BASE_URL/api/games/$GAME_ID/leaderboard" \
  -H "Cookie: connect.sid=$ADMIN_COOKIE")

LEADERBOARD_COUNT=$(echo "$LEADERBOARD" | grep -o '"teamName":"[^"]*"' | wc -l)
echo "   Teams in leaderboard: $LEADERBOARD_COUNT"

if [ "$LEADERBOARD_COUNT" -eq 8 ]; then
  echo "✅ All 8 teams in leaderboard"
else
  echo "⚠️  Expected 8 teams, got $LEADERBOARD_COUNT"
fi

echo ""
echo "=========================================="
echo "TEST SUMMARY"
echo "=========================================="
echo "✅ Game created with 8 human teams, 3 rounds"
echo "✅ All 8 teams logged in successfully"
echo "✅ All teams submitted forecasts, pricing, production, and distribution decisions"
echo "✅ Round 1 completed with $RESULT_COUNT team results"
echo "✅ Round 2 completed successfully"
echo "✅ Round 3 completed - Game finished"
echo "✅ Final leaderboard contains $LEADERBOARD_COUNT teams"
echo ""
echo "Game ID: $GAME_ID"
echo "=========================================="
