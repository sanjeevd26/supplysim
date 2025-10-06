# SupplySim AI - Multiplayer Supply Chain Management Game

## Overview

SupplySim AI is a real-time multiplayer business simulation game focused on supply chain management. Players compete in teams, making strategic decisions about forecasting, pricing, distribution, and production. The game tracks performance through key KPIs (revenue, service level, costs, profit) calculated by a sophisticated simulation engine. It is a full-stack web application with a React frontend and Express backend, featuring real-time multiplayer functionality via WebSockets. The project aims to provide a robust and engaging platform for learning and practicing supply chain strategies in a competitive environment.

**Core Design Principle**: Teams do NOT compete for production or distribution facilities - each team has independent, full access to 100% of all facilities. The ONLY competition between teams occurs in the market demand phase, where teams compete for customer sales based on pricing and promotion decisions. Priority fields in production and distribution plans are used by each team to prioritize their OWN decisions, not to compete with other teams.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend

**Framework**: React 18 with TypeScript and Vite.
**UI Component System**: Hybrid approach using shadcn/ui (Radix UI primitives) and a custom design system blending Material Design with business intelligence dashboard patterns, emphasizing data clarity.
**Styling**: Tailwind CSS with custom theming (HSL-based light/dark modes, professional color palette, Inter/Roboto fonts, elevation effects).
**State Management**: TanStack Query for server state, React hooks for local state, WebSocket for real-time game state.
**Routing**: Wouter for client-side routing.
**Key Pages**: Landing, Lobby (game browsing/setup with unified admin access), Game (unified view for both admins and players - admins can select teams to view, players see their own team), Decision Center (comprehensive decision-making hub with 5 planning tabs), Network Management (admin-only unified view showing network diagram and routes table side by side), Briefing (game information with Data tab showing actual route-based transportation costs and location-based storage costs from database).
**Unified Admin Access**: Admins have full access to all games through a single "Manage" button in the Lobby (no separate "Observe" mode). The Game page adapts to show team selection for admins while players see only their assigned team. Two intervention modes: (1) Setup Mode via GameSetupWizard for configuring initial parameters, (2) Management Mode via Game page for controlling round progression, reviewing submissions, and monitoring all game aspects. Admins connect via WebSocket observer connections, players via participant connections.
**Admin Game Setup**: Comprehensive wizard for configuring game parameters, including automatic creation of human and AI teams and supply chain seeding. Step 7 features an interactive React Flow-based network diagram editor with drag-and-drop route management.
**Decision Center**: Dedicated page for all decision-making with tabbed interface: (1) Forecast Plan - predict demand for next 3 months/9 TDPs with Excel copy-paste support for bulk data entry, (2) Marketing Plan - set pricing and promotion budgets, (3) Distribution Plan - plan product movement, (4) Trucking Plan - reserve trucking capacity (30/60-pallet trucks), (5) Production Plan - schedule manufacturing with priorities. Features round submission workflow with validation and WebSocket broadcasting.
**Excel Copy-Paste Integration**: Forecast Plan tab supports direct copy-paste from spreadsheets (Excel, Google Sheets). Users can copy tab-separated or comma-separated values and paste into any cell. Values automatically spread across TDP columns and down rows, with batched backend updates to prevent request storms.
**React Flow Network Editor**: Interactive drag-and-drop network diagram using @xyflow/react. Custom LocationNode components with compact, professional styling and connection handles (input/output ports), visual validation of factory→hub/depot and hub→depot flows, route creation via dragging between node handles, route deletion via edge click, and persistent node positioning stored in location_diagram_state table. Admin-only editable mode with view/edit toggle. Network Management page shows unified view with diagram and routes table side by side as the default.

### Backend

**Runtime**: Node.js with Express.js.
**Language**: TypeScript with ES modules.
**API Design**: RESTful HTTP endpoints with WebSocket support for real-time features.
**Player Experience Flow**: Structured round lifecycle with four distinct phases controlled by admin:
- **Briefing Phase** (`roundStatus: 'briefing'`): Players view game briefing; admin starts round when ready
- **Decision Phase** (`roundStatus: 'decision'`): Players access Decision Center; countdown timer shows time remaining; admin can lock submissions
- **Locked Phase** (`roundStatus: 'locked'`): Players locked out; admin reviews team submissions, processes round (runs simulation engine), and reviews calculated results before publishing
- **Results Phase** (`roundStatus: 'results'`): Players view Analytics/results; admin moves to next round briefing
**Round Lifecycle API**: Admin-only endpoints for phase transitions: `/start-round`, `/lock-round`, `/process-round`, `/publish-results`, `/next-round`. WebSocket broadcasts notify all participants of phase changes.
**Admin Results Workflow**: After locking the round, admin navigates to Submissions page to review team decision counts, clicks "Process Results" to run simulation engine (which calculates all KPIs and round results), reviews results on AdminResultsReview page, then clicks "Publish to Players" to make results visible. This two-step process ensures admin validation before player visibility.
**Detailed Results Database**: Three dedicated tables store granular TDP-level operational data: (1) production_results - captures factory production with efficiency losses and changeover penalties, (2) distribution_results - tracks shipment details including truck utilization, spot-booking, and costs, (3) sales_results - records demand fulfillment and lost sales by depot. These tables enable deep performance analysis and debugging.
**AdminResultsReview Enhanced UI**: Tabbed interface with four views: (1) Summary - aggregated financial and operational KPIs, (2) Production Details - TDP-level production data with efficiency metrics per factory, (3) Distribution Details - shipment tracking with truck allocation and costs per route, (4) Sales Details - demand fulfillment analysis per depot. Team selection dropdown allows admins to drill into any team's detailed performance, with auto-selection of first team on load.
**Business Logic**:
- **Round Progression System**: Each round represents 1 month of business activity, processed as 3 sequential TDPs (Time Decision Periods) with specific phases for demand, production, and distribution.
- **TDP-by-TDP Sequential Processing**: Core architecture for processing game rounds, including inventory balancing, lead time reconciliation, and sales constraints. Includes comprehensive 8-validation framework inspired by SCM optimization patterns: (1) Inventory Balance, (2) Period Continuity, (3) Sales Constraints, (4) Production-Distribution Balance, (5) Enhanced Lead Time Logging, (6) Production Capacity Utilization, (7) Production Output Bounds, (8) Distribution Feasibility.
- **Inventory Holding Cost Calculation**: Location-based weighted average method. Each TDP calculates inventory distribution across all locations (factories, hubs, depots), applies location-specific storageCostPerPalletPerTDP rates, and sums across all three TDPs for monthly total. Uses actual database values ensuring briefing costs match engine calculations.
- **Forecast Accuracy Calculation**: TDP-level accuracy metric with demand-weighted rollup to round level.
- **AI-Powered Initial Inventory Generator**: Uses Gemini 2.5 Flash to create strategic scarcity at game start, distributing initial inventory based on projected demand.
- **Demand Engine**: TDP-level sales resolution system, allocating inventory, calculating fulfilled/lost sales, and tracking service levels.
- **Advanced ML-Based AI Engine**: Sophisticated machine learning system with five distinct AI personalities (cost_minimizer, revenue_maximizer, balanced, risk_taker, service_focused) and four difficulty levels (easy, medium, hard, expert). AI opponents learn from historical performance, analyze competitor strategies, and adapt their decision-making based on past mistakes. Uses Gemini 2.5 Flash for strategic reasoning with personality-driven prompts and adaptive learning.
- **AI Personality & Difficulty Configuration**: Admins can configure each AI team's behavior during game setup via the Teams & Players step. Five personalities available: (1) Cost Minimizer - focuses on minimizing production, distribution, and inventory costs even if service levels suffer, (2) Revenue Maximizer - prioritizes maximizing sales and revenue through aggressive pricing and high service levels, (3) Balanced - seeks equilibrium across all KPIs, (4) Risk Taker - takes bold moves with volatile pricing and inventory strategies, (5) Service Focused - prioritizes customer satisfaction and service level above all else. Four difficulty levels determine AI sophistication: Easy (simple heuristics), Medium (basic optimization), Hard (advanced strategies), Expert (near-optimal play with learning). Configuration is stored in teams table and used during AI decision generation.
- **AI-Powered Capacity Determination**: Uses Gemini 2.5 Flash to calculate demand-driven production capacities at game setup.
- **Production Simulation Engine**: Team-independent percentage-based priority allocation system. Each team has full independent access to 100% of production line capacity. Priority determines order within each team's own production plans. Includes efficiency losses (5-7% random) and changeover penalties (3% for multi-product lines).
- **Distribution Engine**: Team-independent shipment and inventory management system with route-based planning, spot-booking at 2x cost, and in-transit loss tracking (1-3% random per shipment). Each team operates with their own inventory pools. Priority determines order within each team's own distribution plans (lower priority number = higher priority). Features intelligent truck load optimization targeting 100% capacity utilization using a 4-level tie-breaking algorithm: (1) maximize utilization, (2) prefer fewer trucks when utilization equal, (3) prefer larger trucks (60P) when truck count equal, (4) minimize waste as final tie-breaker.
- **Simulation Engine**: Calculates round results based on team decisions and economic models, incorporating history-based demand generation, price elasticity, and cost/revenue computations.
**WebSocket Architecture**: Connection pooling, broadcast messaging, auto-reconnection, and specific message types for game updates.
**Deterministic Name Generation**: Unique, realistic names for game entities are generated deterministically using a seeded PRNG.
**Email Notification System**: Integrated SendGrid-based email service for all crucial game phases. Sends transactional emails for: (1) Game Setup - welcome emails with login credentials when players are created, (2) Round Briefing - notifications when new round briefing is available, (3) Decision Phase Start - alerts when decision period opens with deadline information, (4) Round Locked - confirmation when decisions are locked for processing, (5) Results Published - notifications when round results are available. All emails include direct links to relevant game pages and are sent asynchronously without blocking API responses.

### Data Storage

**Storage**: PostgreSQL (Neon serverless) with Drizzle ORM.
**Schema Design**: Core tables for users, games, teams, participants, decisions, supply chain configuration, and sales history.
**Key Design Patterns**: UUID primary keys, upsert operations, timestamp tracking, Zod validation, enum-based status.
**Supply Chain Seeding**: Automatic generation of a comprehensive supply chain network and historical sales data upon game creation.
**Market Type-Based Costs**: Transportation costs are dynamically set based on region market type. Developed markets (European-style region names) use 30P=$1000/60P=$1900. Emerging markets (Indian-style region names) use 30P=$800/60P=$1520. These costs are displayed in the Data tab of the Briefing page.
**Interactive Network Diagram**: Enhanced visualization component with hover tooltips showing route details (lead time, costs, efficiency), click-to-sticky popovers for detailed route information, and location selection to highlight connected routes. Supports both mouse and keyboard interactions.
**Drag-and-Drop Network Editor**: React Flow-based interactive diagram editor allowing admins to create and delete routes via drag-and-drop during game setup. Node positions are persisted in location_diagram_state table with debounced auto-save. Route operations are validated (factory→hub/depot, hub→depot) and immediately synced with backend via TanStack Query mutations.

### Authentication and Authorization

**System**: Unified authentication system where all users (admins and players) have individual accounts with unique username/password credentials.
**Security**: scrypt password hashing, httpOnly/secure cookies, server-side session storage.
**User Roles**: Admin (full access) and Player (limited to assigned games/teams).
**Access Control**: Protected API routes and frontend components using middleware and role checking; data filtering ensures players only see relevant game data.
**User Creation**: All users are created with game and team assignments during game setup (via player management) or through the admin user management page. Every user must be tagged to a specific game and team.

## External Dependencies

### Core Framework Dependencies

- **React Ecosystem**: `react`, `react-dom`, `@tanstack/react-query`, `wouter`.
- **UI Components**: `@radix-ui/*`, `shadcn/ui`.
- **Styling**: `tailwindcss`.
- **Forms**: `react-hook-form`, `@hookform/resolvers`, `zod`.

### Backend Dependencies

- **Server**: `express`, `ws`.
- **Database**: `drizzle-orm`, `@neondatabase/serverless`, `drizzle-zod`.

### Third-Party Services

- **Database Hosting**: Neon (serverless PostgreSQL).
- **AI Services**: Google Gemini AI (gemini-2.5-flash model via `@google/genai`).

### Asset Dependencies

- **Fonts**: Google Fonts (Inter, Roboto).
- **Icons**: `lucide-react`.