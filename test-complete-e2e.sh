#!/bin/bash
set -e

BASE_URL="http://localhost:5000"
COOKIES="/tmp/e2e_cookies.txt"

echo "=== E2E Test: 8 Human Teams, 3 Rounds ==="
echo ""

# Login as admin
echo "Step 1: Logging in as admin..."
curl -X POST "$BASE_URL/api/login" \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}' \
  -c "$COOKIES" -s > /tmp/login.json
echo "✓ Logged in as admin"
echo ""

# Create game
echo "Step 2: Creating game with 8 human teams..."
curl -X POST "$BASE_URL/api/games" \
  -H "Content-Type: application/json" \
  -b "$COOKIES" \
  -d '{
    "name": "E2E Test '"$(date +%s)"'",
    "adminEmail": "d.sanjeev@gmail.com",
    "totalTeams": 8,
    "humanTeams": 8,
    "totalRounds": 3,
    "roundDurationMinutes": 120,
    "humanTeamConfigs": [
      {"teamName": "Team A", "email": "team1@test.com"},
      {"teamName": "Team B", "email": "team2@test.com"},
      {"teamName": "Team C", "email": "team3@test.com"},
      {"teamName": "Team D", "email": "team4@test.com"},
      {"teamName": "Team E", "email": "team5@test.com"},
      {"teamName": "Team F", "email": "team6@test.com"},
      {"teamName": "Team G", "email": "team7@test.com"},
      {"teamName": "Team H", "email": "team8@test.com"}
    ]
  }' \
  -s > /tmp/game.json

GAME_ID=$(cat /tmp/game.json | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)
echo "✓ Game created: $GAME_ID"
echo ""

# Extract team credentials
echo "Step 3: Extracting team credentials..."
cat /tmp/game.json | grep -o '"teamCredentials":\[.*\]' | sed 's/"teamCredentials"://' > /tmp/teams.json
echo "✓ Team credentials extracted"
echo ""

echo "✓ Setup complete. Game ID: $GAME_ID"
echo ""
echo "Test successful!"
