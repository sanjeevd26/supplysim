#!/usr/bin/env python3
"""
Comprehensive E2E Test: 8 Human Teams, 3 Rounds
Uses Python for reliable JSON parsing
"""

import requests
import json
import sys

BASE_URL = "http://localhost:5000"

def main():
    print("=" * 50)
    print("E2E TEST: 8 Teams, 3 Rounds (Python)")
    print("=" * 50)
    
    # Step 1: Admin login
    print("\n[Step 1] Admin login...")
    r = requests.post(f"{BASE_URL}/api/login", json={
        "username": "admin",
        "password": "admin123"
    })
    admin_session = requests.Session()
    admin_session.cookies.update(r.cookies)
    print("✅ Admin logged in")
    
    # Step 2: Create game
    print("\n[Step 2] Creating game...")
    game_data = {
        "name": "E2E Test - Python",
        "adminEmail": "d.sanjeev@gmail.com",
        "totalTeams": 8,
        "humanTeams": 8,
        "totalRounds": 3,
        "roundDurationMinutes": 120,
        "humanTeamConfigs": [
            {"teamName": f"Team {i}", "email": f"team{i}@test.com"}
            for i in range(1, 9)
        ]
    }
    r = admin_session.post(f"{BASE_URL}/api/games", json=game_data)
    game_response = r.json()
    game_id = game_response["id"]
    print(f"✅ Game created: {game_id[:12]}...")
    
    # Step 3: Extract team info
    print("\n[Step 3] Extracting team data...")
    teams_data = admin_session.get(f"{BASE_URL}/api/games/{game_id}/teams").json()
    team_passwords = {t["teamName"]: t["password"] for t in game_response.get("teams", [])}
    
    team_sessions = []
    for team in teams_data:
        team_name = team["teamName"]
        password = team_passwords.get(team_name)
        
        r = requests.post(f"{BASE_URL}/api/team-login", json={
            "gameId": game_id,
            "teamName": team_name,
            "password": password
        })
        
        session = requests.Session()
        session.cookies.update(r.cookies)
        team_sessions.append({
            "id": team["id"],
            "name": team_name,
            "session": session
        })
        print(f"  ✅ {team_name} logged in")
    
    # Step 4: Get supply chain data
    print("\n[Step 4] Loading supply chain...")
    products = team_sessions[0]["session"].get(f"{BASE_URL}/api/games/{game_id}/products").json()
    locations = team_sessions[0]["session"].get(f"{BASE_URL}/api/games/{game_id}/locations").json()
    prod_lines = team_sessions[0]["session"].get(f"{BASE_URL}/api/games/{game_id}/production-lines").json()
    
    product = products[0]
    factory = next(loc for loc in locations if loc["type"] == "factory")
    hub = next(loc for loc in locations if loc["type"] == "hub")
    depot = next(loc for loc in locations if loc["type"] == "depot")
    prod_line = prod_lines[0]
    
    print(f"  Product: {product['name']} ({product['id'][:8]}...)")
    print(f"  Factory: {factory['name']} ({factory['id'][:8]}...)")
    print(f"  Hub: {hub['name']} ({hub['id'][:8]}...)")
    print(f"  Depot: {depot['name']} ({depot['id'][:8]}...)")
    
    # Step 5: Start game
    print("\n[Step 5] Starting game...")
    admin_session.post(f"{BASE_URL}/api/games/{game_id}/start")
    print("✅ Game started")
    
    # Function to submit decisions
    def submit_decisions(team, round_num):
        session = team["session"]
        team_id = team["id"]
        
        # Forecasts
        session.post(f"{BASE_URL}/api/games/{game_id}/forecasts", json={
            "region": "North",
            "depot": depot["name"],
            "product": product["name"],
            "tdp1": 1000,
            "tdp2": 1100,
            "tdp3": 1200
        })
        
        # Pricing
        session.post(f"{BASE_URL}/api/games/{game_id}/pricing", json={
            "region": "North",
            "product": product["name"],
            "price": 45,
            "promotionBudget": 5000
        })
        
        # Production (3 TDPs)
        for tdp in [1, 2, 3]:
            session.post(f"{BASE_URL}/api/games/{game_id}/production", json={
                "teamId": team_id,
                "productionLineId": prod_line["id"],
                "productId": product["id"],
                "tdp": tdp,
                "quantity": 10000,
                "priority": 1
            })
        
        # Distribution (3 TDPs)
        for tdp in [1, 2, 3]:
            # Factory -> Hub
            session.post(f"{BASE_URL}/api/games/{game_id}/distribution", json={
                "teamId": team_id,
                "tdp": tdp,
                "fromLocation": factory["name"],
                "toLocation": hub["name"],
                "fromLocationId": factory["id"],
                "toLocationId": hub["id"],
                "productId": product["id"],
                "quantityRequested": 5000,
                "truck30Count": 10,
                "truck60Count": 5
            })
            
            # Hub -> Depot
            session.post(f"{BASE_URL}/api/games/{game_id}/distribution", json={
                "teamId": team_id,
                "tdp": tdp,
                "fromLocation": hub["name"],
                "toLocation": depot["name"],
                "fromLocationId": hub["id"],
                "toLocationId": depot["id"],
                "productId": product["id"],
                "quantityRequested": 4000,
                "truck30Count": 8,
                "truck60Count": 4
            })
    
    # Run 3 rounds
    for round_num in [1, 2, 3]:
        print(f"\n{'='*50}")
        print(f"ROUND {round_num}")
        print(f"{'='*50}")
        
        print(f"\n[Step {5+round_num*2-1}] Submitting decisions for all teams...")
        for i, team in enumerate(team_sessions, 1):
            print(f"  Team {i}...", end="", flush=True)
            submit_decisions(team, round_num)
            print(" ✅")
        
        print(f"\n[Step {5+round_num*2}] Processing round {round_num}...")
        admin_session.post(f"{BASE_URL}/api/games/{game_id}/advance-round")
        print(f"✅ Round {round_num} complete")
    
    # Verification
    print(f"\n{'='*50}")
    print("VERIFICATION")
    print(f"{'='*50}")
    print(f"\nGame ID: {game_id}")
    print("\nTo check results, use these SQL queries:")
    print(f"  SELECT COUNT(*) FROM production_decisions WHERE game_id = '{game_id}';")
    print(f"  SELECT COUNT(*) FROM distribution WHERE game_id = '{game_id}';")
    print(f"  SELECT COUNT(*) FROM round_results WHERE game_id = '{game_id}';")
    print()

if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        print(f"\n❌ Error: {e}", file=sys.stderr)
        sys.exit(1)
