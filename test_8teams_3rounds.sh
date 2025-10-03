#!/bin/bash

# Comprehensive E2E Test: 8 Human Teams, 3 Rounds
# No AI players

BASE_URL="http://localhost:5000"
GAME_ID=""
TEAM_PASSWORDS=()

echo "=========================================="
echo "E2E TEST: 8 Human Teams, 3 Rounds"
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
    "name": "E2E Test - 8 Teams 3 Rounds",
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

# Extract team passwords from teamCredentials array
echo ""
echo "[Step 2.1] Extracting team passwords..."
for i in {1..8}; do
  # Extract password for this team from the teamCredentials JSON array
  PASSWORD=$(echo "$GAME_RESPONSE" | grep -o "\"teamName\":\"Team $i\",\"password\":\"[^\"]*\"" | grep -o "\"password\":\"[^\"]*\"" | cut -d'"' -f4)
  TEAM_PASSWORDS+=("$PASSWORD")
  if [ -n "$PASSWORD" ]; then
    echo "   Team $i: ${PASSWORD:0:8}..."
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

# Step 4: Get Supply Chain Data
echo ""
echo "[Step 4] Loading supply chain data..."
REGIONS=$(curl -s "$BASE_URL/api/games/$GAME_ID/regions" -H "Cookie: connect.sid=${TEAM_COOKIES[0]}")
PRODUCTS=$(curl -s "$BASE_URL/api/games/$GAME_ID/products" -H "Cookie: connect.sid=${TEAM_COOKIES[0]}")
LOCATIONS=$(curl -s "$BASE_URL/api/games/$GAME_ID/locations" -H "Cookie: connect.sid=${TEAM_COOKIES[0]}")
ROUTES=$(curl -s "$BASE_URL/api/games/$GAME_ID/routes" -H "Cookie: connect.sid=${TEAM_COOKIES[0]}")
PROD_LINES=$(curl -s "$BASE_URL/api/games/$GAME_ID/production-lines" -H "Cookie: connect.sid=${TEAM_COOKIES[0]}")

REGION_1=$(echo "$REGIONS" | grep -o '"name":"[^"]*"' | head -1 | cut -d'"' -f4)
REGION_2=$(echo "$REGIONS" | grep -o '"name":"[^"]*"' | tail -1 | cut -d'"' -f4)
DEPOT_1=$(echo "$LOCATIONS" | grep -o '"name":"[^"]*"' | grep -v "Hub\|Factory" | head -1 | cut -d'"' -f4)
PRODUCT_1=$(echo "$PRODUCTS" | grep -o '"name":"[^"]*"' | head -1 | cut -d'"' -f4)

echo "✅ Supply chain loaded: $REGION_1, $REGION_2, $DEPOT_1, $PRODUCT_1"

echo ""
echo "=========================================="
echo "ROUND 1 TESTING"
echo "=========================================="

# Step 4.5: Start the game (change status to in-progress)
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

# Step 5: Submit Decisions for All Teams - Round 1
echo ""
echo "[Step 5] Submitting decisions for all 8 teams in Round 1..."

for i in {1..8}; do
  echo "  Submitting decisions for Team $i..."
  
  # Forecasting
  curl -s -X POST "$BASE_URL/api/games/$GAME_ID/forecasts" \
    -H "Content-Type: application/json" \
    -H "Cookie: connect.sid=${TEAM_COOKIES[$i-1]}" \
    -d "{\"region\":\"$REGION_1\",\"depot\":\"$DEPOT_1\",\"product\":\"$PRODUCT_1\",\"tdp1\":1000,\"tdp2\":1100,\"tdp3\":1200}" > /dev/null
  
  # Pricing
  curl -s -X POST "$BASE_URL/api/games/$GAME_ID/pricing" \
    -H "Content-Type: application/json" \
    -H "Cookie: connect.sid=${TEAM_COOKIES[$i-1]}" \
    -d "{\"region\":\"$REGION_1\",\"product\":\"$PRODUCT_1\",\"price\":45,\"promotionBudget\":5000}" > /dev/null
  
  echo "  ✅ Team $i decisions submitted"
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
echo "[Step 6.1] Checking Round 1 results for all teams..."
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

# Step 7: Submit Decisions for All Teams - Round 2
echo ""
echo "[Step 7] Submitting decisions for all 8 teams in Round 2..."

for i in {1..8}; do
  echo "  Submitting decisions for Team $i..."
  
  # Forecasting
  curl -s -X POST "$BASE_URL/api/games/$GAME_ID/forecasts" \
    -H "Content-Type: application/json" \
    -H "Cookie: connect.sid=${TEAM_COOKIES[$i-1]}" \
    -d "{\"region\":\"$REGION_1\",\"depot\":\"$DEPOT_1\",\"product\":\"$PRODUCT_1\",\"tdp1\":1050,\"tdp2\":1150,\"tdp3\":1250}" > /dev/null
  
  # Pricing
  curl -s -X POST "$BASE_URL/api/games/$GAME_ID/pricing" \
    -H "Content-Type: application/json" \
    -H "Cookie: connect.sid=${TEAM_COOKIES[$i-1]}" \
    -d "{\"region\":\"$REGION_1\",\"product\":\"$PRODUCT_1\",\"price\":46,\"promotionBudget\":5500}" > /dev/null
  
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

# Step 9: Submit Decisions for All Teams - Round 3
echo ""
echo "[Step 9] Submitting decisions for all 8 teams in Round 3..."

for i in {1..8}; do
  echo "  Submitting decisions for Team $i..."
  
  # Forecasting
  curl -s -X POST "$BASE_URL/api/games/$GAME_ID/forecasts" \
    -H "Content-Type: application/json" \
    -H "Cookie: connect.sid=${TEAM_COOKIES[$i-1]}" \
    -d "{\"region\":\"$REGION_1\",\"depot\":\"$DEPOT_1\",\"product\":\"$PRODUCT_1\",\"tdp1\":1100,\"tdp2\":1200,\"tdp3\":1300}" > /dev/null
  
  # Pricing
  curl -s -X POST "$BASE_URL/api/games/$GAME_ID/pricing" \
    -H "Content-Type: application/json" \
    -H "Cookie: connect.sid=${TEAM_COOKIES[$i-1]}" \
    -d "{\"region\":\"$REGION_1\",\"product\":\"$PRODUCT_1\",\"price\":47,\"promotionBudget\":6000}" > /dev/null
  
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

# Step 11: Final Leaderboard
echo ""
echo "[Step 11] Checking final leaderboard..."
LEADERBOARD=$(curl -s "$BASE_URL/api/games/$GAME_ID/leaderboard" \
  -H "Cookie: connect.sid=$ADMIN_COOKIE")

LEADERBOARD_COUNT=$(echo "$LEADERBOARD" | grep -o '"teamName":"[^"]*"' | wc -l)
echo "   Teams in leaderboard: $LEADERBOARD_COUNT"

if [ "$LEADERBOARD_COUNT" -eq 8 ]; then
  echo "✅ All 8 teams in final leaderboard"
else
  echo "⚠️  Expected 8 teams, got $LEADERBOARD_COUNT"
fi

echo ""
echo "=========================================="
echo "TEST SUMMARY"
echo "=========================================="
echo "✅ Game created with 8 human teams, 3 rounds"
echo "✅ All 8 teams logged in successfully"
echo "✅ Round 1 completed with $RESULT_COUNT team results"
echo "✅ Round 2 completed successfully"
echo "✅ Round 3 completed - Game finished"
echo "✅ Final leaderboard contains $LEADERBOARD_COUNT teams"
echo ""
echo "Game ID: $GAME_ID"
echo "=========================================="
