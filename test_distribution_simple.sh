#!/bin/bash

# Simple Distribution Test - Manually specified IDs

BASE_URL="http://localhost:5000"

# Use the game from the last test
GAME_ID="b6c4f947-7b2f-45d2-bf22-a82cecd92320"
TEAM_ID="2e4a0d05-e309-46a0-9e67-80fe8b16ef09"  # Team 1

# Login as admin to get supply chain IDs
ADMIN_COOKIE=$(curl -s -c - -X POST "$BASE_URL/api/login" \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}' | grep "connect.sid" | awk '{print $7}')

echo "Getting supply chain data..."

# Get locations using admin cookie
LOCATIONS=$(curl -s "$BASE_URL/api/games/$GAME_ID/locations" -H "Cookie: connect.sid=$ADMIN_COOKIE")

# Get products
PRODUCTS=$(curl -s "$BASE_URL/api/games/$GAME_ID/products" -H "Cookie: connect.sid=$ADMIN_COOKIE")

echo "Locations response (first 500 chars):"
echo "$LOCATIONS" | head -c 500
echo ""
echo ""

echo "Products response (first 300 chars):"
echo "$PRODUCTS" | head -c 300
echo ""
echo ""

# Extract using simpler patterns - just get first ID for each type
FACTORY_ID=$(echo "$LOCATIONS" | grep -o '"id":"[^"]*"[^}]*"type":"factory"' | head -1 | grep -o '"id":"[^"]*"' | cut -d'"' -f4)
echo "Factory ID: $FACTORY_ID"

HUB_ID=$(echo "$LOCATIONS" | grep -o '"id":"[^"]*"[^}]*"type":"hub"' | head -1 | grep -o '"id":"[^"]*"' | cut -d'"' -f4)
echo "Hub ID: $HUB_ID"

DEPOT_ID=$(echo "$LOCATIONS" | grep -o '"id":"[^"]*"[^}]*"type":"depot"' | head -1 | grep -o '"id":"[^"]*"' | cut -d'"' -f4)
echo "Depot ID: $DEPOT_ID"

PRODUCT_ID=$(echo "$PRODUCTS" | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)
echo "Product ID: $PRODUCT_ID"

# Login as team
TEAM_COOKIE=$(curl -s -c - -X POST "$BASE_URL/api/team-login" \
  -H "Content-Type: application/json" \
  -d "{\"gameId\":\"$GAME_ID\",\"teamName\":\"Team 1\",\"password\":\"dYCyuCesdkCQwCXc\"}" | grep "connect.sid" | awk '{print $7}')

echo "Team logged in"
echo ""

# Try to submit distribution with minimal valid data
echo "Submitting distribution decision..."
RESPONSE=$(curl -s -X POST "$BASE_URL/api/games/$GAME_ID/distribution" \
  -H "Content-Type: application/json" \
  -H "Cookie: connect.sid=$TEAM_COOKIE" \
  -d "{
    \"teamId\": \"$TEAM_ID\",
    \"tdp\": 1,
    \"fromLocation\": \"Factory1\",
    \"toLocation\": \"Hub1\",
    \"fromLocationId\": \"$FACTORY_ID\",
    \"toLocationId\": \"$HUB_ID\",
    \"productId\": \"$PRODUCT_ID\",
    \"quantityRequested\": 5000,
    \"truck30Count\": 10,
    \"truck60Count\": 5
  }")

echo "Response:"
echo "$RESPONSE"
echo ""

# Check if it was saved
COUNT=$(curl -s "http://localhost:5000/api/teams/$TEAM_ID/distribution?round=1" -H "Cookie: connect.sid=$TEAM_COOKIE" | grep -c "\"tdp\"")
echo "Distribution records found: $COUNT"
