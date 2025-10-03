# SupplySim - Multiplayer Supply Chain Management Game

## Overview

SupplySim is a real-time multiplayer business simulation game focused on supply chain management. Players compete in teams, making strategic decisions about forecasting, pricing, distribution, and production. The game tracks performance through key KPIs (revenue, service level, costs, profit) calculated by a sophisticated simulation engine. It is a full-stack web application with a React frontend and Express backend, featuring real-time multiplayer functionality via WebSockets.

## User Preferences

Preferred communication style: Simple, everyday language.

## Recent Updates (December 2024)

### Forecast Accuracy Calculation Fix (October 3, 2024)
- **Critical Bug Fixed**: Forecast accuracy was incorrectly showing 100% because it compared forecasts against team's allocated market share instead of total market demand
- **Root Cause**: Teams forecast total market demand, but calculation compared against competitive allocation (team's share based on pricing/promotion)
- **Solution**: Changed calculation to sum `demandedUnits` across ALL teams (from `allSalesResults`) to get true total market demand at depot/product/TDP level
- **Impact**: Forecast accuracy now properly reflects forecasting errors from random market variations (20-30% general error + product-specific volatility)
- **Example**: If team forecasts 1000 units and market generates 1050 units (with random variation), accuracy reflects the 5% error, regardless of team's competitive share (which might be only 350 units)

### Production & Distribution Form State Management (October 3, 2024)
- **Complete UI Implementation**: Built ProductionForm.tsx and DistributionForm.tsx with TDP-based tabs, capacity tracking, route selection, and multi-plan submission
- **State Management Fixes**: Resolved critical bugs:
  - Deep-cloning in "Copy to All TDPs" prevents cross-TDP mutation
  - Prop-change detection resets hydration state when teamId/round/gameId changes
  - Query-based hydration loads existing decisions from GET endpoints
- **Data Persistence**: Forms now correctly load previously saved decisions and maintain state across dialog reopenings and team/round switches
- **API Integration**: Connected to existing upsert endpoints (POST /api/games/:gameId/production, POST /api/games/:gameId/distribution) and fetch endpoints (GET /api/teams/:teamId/production, GET /api/teams/:teamId/distribution)
- **Human Team Decision Flow Complete**: All 4 decision types now have working UI: Forecasts ✅, Pricing ✅, Production ✅, Distribution ✅

### Participant-Based Team Resolution & Data Segregation
- **Secure Team Assignment**: Implemented participant-based team resolution to prevent cross-player data leakage in multiplayer games
- **Auto-Join System**: Players automatically join games when navigating to game page, with intelligent team assignment:
  - Finds available human teams first
  - Creates new team if slots available
  - Falls back to AI team conversion when max teams reached
  - Prevents duplicate join attempts with state flags
- **Admin Bypass**: Admin users can view games without joining a team, allowing game management without participant records
- **Loading Guards**: Strict loading gates ensure UI only renders when team ownership is confirmed via participant records
- **Error Handling**: Graceful handling of max teams scenario with toast notifications

### Public Registration & Admin Controls (October 2024)
- **Public Registration**: Added POST /api/register endpoint for player self-registration with automatic password hashing (scrypt), duplicate username/email validation, and auto-login after successful registration
- **Admin Game Controls**: Added "Process Round" button on game page for admins, allowing round progression directly from the game view without returning to lobby
- **Improved Error Handling**: Enhanced mutation error handling with proper response.ok checks to surface server errors in UI toasts

## System Architecture

### Frontend

**Framework**: React 18 with TypeScript and Vite.
**UI Component System**: Hybrid approach using shadcn/ui (Radix UI primitives) and a custom design system blending Material Design with business intelligence dashboard patterns, emphasizing data clarity.
**Styling**: Tailwind CSS with custom theming (HSL-based light/dark modes, professional color palette, Inter/Roboto fonts, elevation effects).
**State Management**: TanStack Query for server state, React hooks for local state, WebSocket for real-time game state.
**Routing**: Wouter for client-side routing.
**Key Pages**: Landing, Lobby (game browsing/setup), Game (main gameplay dashboard with decision-making tabs).
**Admin Game Setup**: Comprehensive form for configuring game parameters (name, admin email, teams, rounds, duration), including automatic creation of human and AI teams and supply chain seeding.

### Backend

**Runtime**: Node.js with Express.js.
**Language**: TypeScript with ES modules.
**API Design**: RESTful HTTP endpoints with WebSocket support for real-time features.
**Business Logic**:
- **Round Progression System**: Each round represents 1 month of business activity, processed as 3 sequential TDPs (Time Decision Periods).
- **TDP-by-TDP Sequential Processing (FULLY INTEGRATED)**: Primary architecture processing each month as 3 TDPs sequentially. For each TDP: Demand phase allocates competitive sales with price-based shares and exact conservation, Production phase executes with capacity constraints and 1 TDP lead time, Distribution phase handles shipments with FIFO inventory deduction and 1 TDP lead time. Round results aggregate all metrics from the 3 TDPs including revenue, service levels, forecast accuracy, production costs (base + efficiency + changeover), transport costs (regular + spot), and inventory holding costs. Demand conservation guaranteed at all levels with bounded price multipliers and fallback for missing pricing data.
- **Inventory Holding Cost Calculation**: Period-average method capturing factory and location inventory (excluding in-transit). For each TDP, snapshots taken before sales (starting) and after all processing (ending). TDP average = (starting + ending) / 2, monthly average = (TDP1 + TDP2 + TDP3) / 3, holding cost = monthly average × $2/unit. Ensures accurate cost accounting across entire round.
- **Forecast Accuracy Calculation**: TDP-level accuracy metric with demand-weighted rollup to round level. For each (depot, product, TDP) combination, calculates percentage error between forecasted and actual demand. Errors are weighted by actual demand volume and aggregated using demand-weighted average (Σ|forecast-actual| / Σactual). Forecasts are deduplicated by (depot, product) before calculation to prevent double-counting. Accuracy displayed as KPI alongside revenue and service level.
- **AI-Powered Initial Inventory Generator**: Uses Gemini 2.5 Flash to create strategic scarcity at game start. Analyzes last 12 months of sales history to set initial inventory at 93-95% of projected Round 1 demand, distributed 40% factories / 35% hubs / 25% depots, ensuring 5-7% service losses.
- **Demand Engine**: TDP-level sales resolution system processing competitive sales at depots. Allocates inventory per team, calculates fulfilled vs lost sales, tracks service level and revenue. Properly structures inventory consumption for post-sales updates.
- **Gemini-Enhanced AI Engine**: Hybrid algorithmic + AI approach for strategic decision-making. A base layer generates foundational decisions (forecasting, pricing, distribution) using historical sales data and algorithms. An AI enhancement layer (using Gemini 2.5 Flash) refines these decisions with strategic reasoning based on game context, enforcing bounded adjustments (±15% multiplier) and graceful fallbacks.
- **AI-Powered Capacity Determination**: Uses Gemini 2.5 Flash to calculate demand-driven production capacities at game setup. Analyzes last 12 months of historical sales to set capacity targets 5-10% below average demand per TDP. Allocates larger capacity shares to dedicated production lines and smaller shares to flexible multi-product lines. All capacities rounded up to nearest 100 for clean numbers.
- **Production Simulation Engine**: Percentage-based priority allocation system. Plans sorted by priority (lower = higher), capacity treated as 100%, each plan consumes (Quantity/Capacity)×100%. Plans fulfilled only if they don't exceed remaining capacity; plans exceeding threshold produce zero units. 5-7% standard efficiency loss plus 3% changeover penalty when multiple unique products produced on same line/TDP. TDP-ready with 1 TDP lead time (produced TDP N → available TDP N+1).
- **Distribution Engine**: Comprehensive shipment and inventory management system with route-based planning, inventory checks, spot-booking at 2x cost, and 1-3% in-transit loss. Tracks shipments with 1 TDP lead time.
- **Simulation Engine**: Calculates round results based on team decisions and economic models, using history-based demand generation (actual sales data with team multipliers and random variations), product-specific volatility patterns, price elasticity, promotion effectiveness, and cost/revenue computations. Demand generation applies volatility as random variance around base demand: demand × (1 ± volatility), where volatility is picked randomly within product/region-specific ranges.
**WebSocket Architecture**: Connection pooling, broadcast messaging, auto-reconnection, and specific message types for game updates.
**Deterministic Name Generation**: Unique, realistic names for game entities (regions, locations, products) are generated deterministically using a seeded PRNG, ensuring reproducibility and context-aware naming.

### Data Storage

**Storage**: PostgreSQL (Neon serverless) with Drizzle ORM.
**Schema Design**: Core tables for users, games, teams, participants, and decisions (forecasts, pricing, distribution, production decisions). Extensive supply chain configuration tables (regions, categories, products, locations, production lines, routes) and detailed sales history (TDP-level). Production tracking tables (production_decisions, factory_inventory) for capacity-constrained manufacturing with 1 TDP lead time.
**Key Design Patterns**: UUID primary keys, upsert operations for decisions, timestamp tracking, Zod validation, enum-based status.
**Supply Chain Seeding**: Automatic generation of a comprehensive supply chain network (2 regions, 2 categories, 6 products, 15 locations, 21 production lines) with 3 years of realistic historical sales data and AI-calculated production capacities upon game creation.
**Network Diagram Visualization**: Frontend component for visualizing the supply chain network by category and region, showing factories, hubs, and depots with color-coded elements and directional flow.

### Authentication and Authorization

**System**: Dual authentication system supporting both individual user accounts and team-based shared credentials.
**Security**: scrypt password hashing, httpOnly/secure cookies, server-side session storage.
**User Roles**: Admin (full access) and Player (limited to assigned games/teams).
**Access Control**: Protected API routes and frontend components using middleware and role checking; data filtering ensures players only see relevant game data.

**Authentication Methods**:
1. **User Authentication** (Individual Accounts):
   - Admin user creation via POST /api/users (requires admin authentication)
   - Public player self-registration via POST /api/register (no authentication required)
   - Auto-login after successful registration
   - Password management via POST /api/change-password

2. **Team Authentication** (Multiplayer Shared Credentials):
   - Team-based login via POST /api/team-login (gameId, teamName, password)
   - Team logout via POST /api/team-logout (clears team session data)
   - Supports concurrent sessions - multiple players can login with same team credentials simultaneously
   - Strong random password generation (16-character alphanumeric) during game creation
   - Team password management via POST /api/change-team-password
   - Enables true multiplayer collaboration where team members can work from different machines
   - Team credentials returned to admin upon game creation for secure distribution to team members

**Default Credentials**: 
- Admin user seeded on startup (`d.sanjeev@gmail.com`, username `admin`, password `admin123`)
- Team passwords: Strong random 16-character alphanumeric strings generated during game setup

## External Dependencies

### Core Framework Dependencies

- **React Ecosystem**: `react`, `react-dom`, `@tanstack/react-query`, `wouter`.
- **UI Components**: `@radix-ui/*`, `shadcn/ui`.
- **Styling**: `tailwindcss`, `postcss`, `autoprefixer`, `class-variance-authority`, `clsx`.
- **Forms**: `react-hook-form`, `@hookform/resolvers`, `zod`.

### Backend Dependencies

- **Server**: `express`, `ws`.
- **Database**: `drizzle-orm`, `@neondatabase/serverless`, `drizzle-zod`.
- **Build Tools**: `vite`, `tsx`, `esbuild`.

### Third-Party Services

- **Database Hosting**: Neon (serverless PostgreSQL).
- **AI Services**: Google Gemini AI (gemini-2.5-flash model via `@google/genai` for AI team decision enhancement).
- **Replit Integration**: `@replit/vite-plugin-runtime-error-modal`, `@replit/vite-plugin-cartographer`, `@replit/vite-plugin-dev-banner`.

### Asset Dependencies

- **Fonts**: Google Fonts (Inter, Roboto).
- **Icons**: `lucide-react`.