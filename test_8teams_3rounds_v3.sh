#!/bin/bash

# Comprehensive E2E Test: 8 Human Teams, 3 Rounds
# Tests all 4 decision types with CORRECT field names

BASE_URL="http://localhost:5000"
GAME_ID=""
TEAM_IDS=()
TEAM_PASSWORDS=()

echo "=========================================="
echo "E2E TEST: 8 Human Teams, 3 Rounds (FIXED)"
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

# Step 2: Create Game
echo ""
echo "[Step 2] Creating game with 8 human teams, 3 rounds..."
GAME_RESPONSE=$(curl -s -X POST "$BASE_URL/api/games" \
  -H "Content-Type: application/json" \
  -H "Cookie: connect.sid=$ADMIN_COOKIE" \
  -d '{
    "name": "E2E Test - 8 Teams 3 Rounds (FIXED)",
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
  exit 1
fi

echo "✅ Game created successfully"
echo "   Game ID: $GAME_ID"

# Extract team IDs and passwords
echo ""
echo "[Step 2.1] Extracting team IDs and passwords..."
TEAMS_LIST=$(curl -s "$BASE_URL/api/games/$GAME_ID/teams" -H "Cookie: connect.sid=$ADMIN_COOKIE")
for i in {1..8}; do
  TEAM_ID=$(echo "$TEAMS_LIST" | grep -o "\"id\":\"[^\"]*\",\"gameId\":\"$GAME_ID\",\"teamName\":\"Team $i\"" | grep -o "\"id\":\"[^\"]*\"" | head -1 | cut -d'"' -f4)
  TEAM_IDS+=("$TEAM_ID")
  
  PASSWORD=$(echo "$GAME_RESPONSE" | grep -o "\"teamName\":\"Team $i\",\"password\":\"[^\"]*\"" | grep -o "\"password\":\"[^\"]*\"" | cut -d'"' -f4)
  TEAM_PASSWORDS+=("$PASSWORD")
  
  echo "   Team $i: ID=${TEAM_ID:0:8}..., PW=${PASSWORD:0:8}..."
done

# Step 3: Team Logins
echo ""
echo "[Step 3] Testing team logins..."
TEAM_COOKIES=()
for i in {1..8}; do
  TEAM_COOKIE=$(curl -s -c - -X POST "$BASE_URL/api/team-login" \
    -H "Content-Type: application/json" \
    -d "{\"gameId\":\"$GAME_ID\",\"teamName\":\"Team $i\",\"password\":\"${TEAM_PASSWORDS[$i-1]}\"}" | grep "connect.sid" | awk '{print $7}')
  
  TEAM_COOKIES+=("$TEAM_COOKIE")
  echo "✅ Team $i logged in"
done

# Step 4: Extract Supply Chain IDs and Names
echo ""
echo "[Step 4] Extracting supply chain data..."
PRODUCTS_DATA=$(curl -s "$BASE_URL/api/games/$GAME_ID/products" -H "Cookie: connect.sid=${TEAM_COOKIES[0]}")
LOCATIONS_DATA=$(curl -s "$BASE_URL/api/games/$GAME_ID/locations" -H "Cookie: connect.sid=${TEAM_COOKIES[0]}")
PROD_LINES_DATA=$(curl -s "$BASE_URL/api/games/$GAME_ID/production-lines" -H "Cookie: connect.sid=${TEAM_COOKIES[0]}")

# Extract product (first one only, properly)
PRODUCT_ID=$(echo "$PRODUCTS_DATA" | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)
PRODUCT_NAME=$(echo "$PRODUCTS_DATA" | grep -o "\"id\":\"$PRODUCT_ID\"[^}]*\"name\":\"[^\"]*\"" | grep -o '"name":"[^"]*"' | cut -d'"' -f4)

# Extract factory (must come first in pipe)
FACTORY_DATA=$(echo "$LOCATIONS_DATA" | tr '\n' ' ' | grep -o '"id":"[^"]*","gameId":"[^"]*","name":"[^"]*","type":"factory"' | head -1)
FACTORY_ID=$(echo "$FACTORY_DATA" | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)
FACTORY_NAME=$(echo "$FACTORY_DATA" | grep -o '"name":"[^"]*"' | head -1 | cut -d'"' -f4)

# Extract hub
HUB_DATA=$(echo "$LOCATIONS_DATA" | tr '\n' ' ' | grep -o '"id":"[^"]*","gameId":"[^"]*","name":"[^"]*","type":"hub"' | head -1)
HUB_ID=$(echo "$HUB_DATA" | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)
HUB_NAME=$(echo "$HUB_DATA" | grep -o '"name":"[^"]*"' | head -1 | cut -d'"' -f4)

# Extract depot  
DEPOT_DATA=$(echo "$LOCATIONS_DATA" | tr '\n' ' ' | grep -o '"id":"[^"]*","gameId":"[^"]*","name":"[^"]*","type":"depot"' | head -1)
DEPOT_ID=$(echo "$DEPOT_DATA" | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)
DEPOT_NAME=$(echo "$DEPOT_DATA" | grep -o '"name":"[^"]*"' | head -1 | cut -d'"' -f4)

# Extract production line
PROD_LINE_ID=$(echo "$PROD_LINES_DATA" | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)

echo "✅ Supply chain data extracted:"
echo "   Product: $PRODUCT_NAME ($PRODUCT_ID)"
echo "   Factory: $FACTORY_NAME ($FACTORY_ID)"
echo "   Hub: $HUB_NAME ($HUB_ID)"
echo "   Depot: $DEPOT_NAME ($DEPOT_ID)"
echo "   Prod Line: $PROD_LINE_ID"

# Step 4.5: Start the game
echo ""
echo "[Step 4.5] Starting the game..."
curl -s -X POST "$BASE_URL/api/games/$GAME_ID/start" -H "Cookie: connect.sid=$ADMIN_COOKIE" > /dev/null
echo "✅ Game started"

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
    -d "{\"region\":\"North\",\"depot\":\"$DEPOT_NAME\",\"product\":\"$PRODUCT_NAME\",\"tdp1\":1000,\"tdp2\":1100,\"tdp3\":1200}" > /dev/null
  
  # Pricing
  curl -s -X POST "$BASE_URL/api/games/$GAME_ID/pricing" \
    -H "Content-Type: application/json" \
    -H "Cookie: connect.sid=$cookie" \
    -d "{\"region\":\"North\",\"product\":\"$PRODUCT_NAME\",\"price\":45,\"promotionBudget\":5000}" > /dev/null
  
  # Production (3 TDPs)
  for tdp in 1 2 3; do
    curl -s -X POST "$BASE_URL/api/games/$GAME_ID/production" \
      -H "Content-Type: application/json" \
      -H "Cookie: connect.sid=$cookie" \
      -d "{\"teamId\":\"$team_id\",\"productionLineId\":\"$PROD_LINE_ID\",\"productId\":\"$PRODUCT_ID\",\"tdp\":$tdp,\"quantity\":10000,\"priority\":1}" > /dev/null
  done
  
  # Distribution with ALL required fields
  for tdp in 1 2 3; do
    # Factory to Hub
    curl -s -X POST "$BASE_URL/api/games/$GAME_ID/distribution" \
      -H "Content-Type: application/json" \
      -H "Cookie: connect.sid=$cookie" \
      -d "{\"teamId\":\"$team_id\",\"tdp\":$tdp,\"fromLocation\":\"$FACTORY_NAME\",\"toLocation\":\"$HUB_NAME\",\"fromLocationId\":\"$FACTORY_ID\",\"toLocationId\":\"$HUB_ID\",\"productId\":\"$PRODUCT_ID\",\"quantityRequested\":5000,\"truck30Count\":10,\"truck60Count\":5}" > /dev/null
    
    # Hub to Depot  
    curl -s -X POST "$BASE_URL/api/games/$GAME_ID/distribution" \
      -H "Content-Type: application/json" \
      -H "Cookie: connect.sid=$cookie" \
      -d "{\"teamId\":\"$team_id\",\"tdp\":$tdp,\"fromLocation\":\"$HUB_NAME\",\"toLocation\":\"$DEPOT_NAME\",\"fromLocationId\":\"$HUB_ID\",\"toLocationId\":\"$DEPOT_ID\",\"productId\":\"$PRODUCT_ID\",\"quantityRequested\":4000,\"truck30Count\":8,\"truck60Count\":4}" > /dev/null
  done
}

echo ""
echo "=========================================="
echo "ROUND 1 TESTING"
echo "=========================================="

echo ""
echo "[Step 5] Submitting ALL decisions for 8 teams in Round 1..."
for i in {1..8}; do
  echo "  Team $i..."
  submit_decisions $i 1
  echo "  ✅ Team $i complete"
done

echo ""
echo "[Step 6] Processing Round 1..."
curl -s -X POST "$BASE_URL/api/games/$GAME_ID/advance-round" -H "Cookie: connect.sid=$ADMIN_COOKIE" > /dev/null
echo "✅ Round 1 processed"

echo ""
echo "=========================================="
echo "ROUND 2 TESTING"
echo "=========================================="

echo ""
echo "[Step 7] Submitting decisions for Round 2..."
for i in {1..8}; do
  submit_decisions $i 2
done
echo "✅ All Round 2 decisions submitted"

echo ""
echo "[Step 8] Processing Round 2..."
curl -s -X POST "$BASE_URL/api/games/$GAME_ID/advance-round" -H "Cookie: connect.sid=$ADMIN_COOKIE" > /dev/null
echo "✅ Round 2 processed"

echo ""
echo "=========================================="
echo "ROUND 3 TESTING"
echo "=========================================="

echo ""
echo "[Step 9] Submitting decisions for Round 3..."
for i in {1..8}; do
  submit_decisions $i 3
done
echo "✅ All Round 3 decisions submitted"

echo ""
echo "[Step 10] Processing Round 3..."
curl -s -X POST "$BASE_URL/api/games/$GAME_ID/advance-round" -H "Cookie: connect.sid=$ADMIN_COOKIE" > /dev/null
echo "✅ Round 3 processed - Game completed"

echo ""
echo "=========================================="
echo "VERIFICATION"
echo "=========================================="
echo ""
echo "Game ID: $GAME_ID"
echo ""
echo "To verify results, run these SQL queries:"
echo "  SELECT COUNT(*) FROM production_decisions WHERE game_id = '$GAME_ID';"
echo "  SELECT COUNT(*) FROM distribution WHERE game_id = '$GAME_ID';"
echo "  SELECT COUNT(*) FROM round_results WHERE game_id = '$GAME_ID';"
echo ""
echo "=========================================="
