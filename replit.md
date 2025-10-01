# SupplySim - Multiplayer Supply Chain Management Game

## Overview

SupplySim is a real-time multiplayer business simulation game focused on supply chain management. Players compete in teams (human and AI-controlled) across multiple rounds, making strategic decisions about forecasting, pricing, distribution, and production planning. The game tracks performance through KPIs including revenue, service level, costs, and profit margins, with results calculated through a sophisticated simulation engine.

The application is a full-stack web application built with a React frontend and Express backend, featuring real-time multiplayer functionality through WebSockets and a data-intensive dashboard interface.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Framework**: React 18 with TypeScript using Vite as the build tool

**UI Component System**: Hybrid approach using shadcn/ui components (Radix UI primitives) with a custom design system combining Material Design principles and business intelligence dashboard patterns. The design emphasizes data clarity and information hierarchy over visual flourish.

**Styling**: Tailwind CSS with extensive custom theming including:
- HSL-based color system supporting light/dark modes
- Custom design tokens for professional blue primary, success green secondary, and alert red accent colors
- Inter/Roboto font stack optimized for dashboard readability
- Utility classes for elevation effects (hover-elevate, active-elevate-2)

**State Management**: 
- TanStack Query (React Query) for server state management with custom query client configuration
- Local component state via React hooks
- WebSocket integration for real-time game state synchronization

**Routing**: Wouter (lightweight client-side routing)

**Key Pages**:
- Landing: Marketing/hero page with feature showcase
- Lobby: Game browsing and admin game setup interface
- Game: Main gameplay dashboard with tabbed interface for forecasts, pricing, distribution, and analytics

**Admin Game Setup**:
- Comprehensive game configuration form for admins
- Configurable parameters:
  - Game name
  - Admin email (required)
  - Total number of teams (4-8, enforced)
  - Number of human teams with individual names and email addresses (minimum 1)
  - Number of rounds (3, 6, 9, or 12 only)
  - Round duration (2 hours to 7 days)
- Auto-creation of human and AI teams during setup
- AI teams automatically fill remaining slots (totalTeams - humanTeams)
- Automatic supply chain configuration seeding for each new game

### Backend Architecture

**Runtime**: Node.js with Express.js framework

**Language**: TypeScript with ES modules

**API Design**: RESTful HTTP endpoints with WebSocket support for real-time features

**Key API Routes**:
- `POST /api/games` - Create new game with auto-seeded supply chain
- `PATCH /api/games/:gameId` - Update game properties (e.g., configurationStatus)
- `GET /api/games/:gameId` - Get game details
- `POST /api/games/:gameId/start` - Start a game
- `/api/games/:id/teams` - Team management
- `/api/games/:id/forecasts` - Forecast decision submissions
- `/api/games/:id/pricing` - Pricing decision submissions
- `/api/games/:id/distribution` - Distribution decision submissions
- `/ws` - WebSocket endpoint for real-time game updates

**Business Logic**:
- **Round Progression System** (`roundProgression.ts`): Orchestrates round advancement with idempotency checks to prevent duplicate processing, automatically invokes Gemini-enhanced AI for AI teams
- **Gemini-Enhanced AI Engine**: Hybrid algorithmic + AI approach for strategic decision-making:
  - **Base Layer** (`aiEngine.ts`): Generates foundational decisions using data-driven algorithms
    - **Data-Driven Analysis**: Loads actual supply chain configuration (regions, products, locations, routes, sales history) from database
    - **Sales History Analysis**: Analyzes 3 years of historical TDP-level sales data to detect trends and seasonality
    - **Intelligent Forecasting**: Generates depot-product forecasts based on historical patterns, growth trends, and seasonal factors
    - **Dynamic Pricing**: Sets competitive prices adjusted for regional market dynamics (developed vs emerging markets)
    - **Optimized Distribution**: Calculates truck allocations across actual supply chain routes using demand aggregation
  - **AI Enhancement Layer** (`geminiService.ts`): Strategic refinement using Gemini 2.5 Flash
    - **Context-Aware Prompts**: Provides comprehensive game context (regions, products, historical sales, market dynamics)
    - **Strategic Reasoning**: AI reviews algorithmic decisions and applies strategic adjustments based on market conditions
    - **Bounded Adjustments**: Strict ±15% multiplier limits enforced via Zod validation and clamping functions
    - **Safety Features**: 5-second timeout, JSON parsing with code fence removal, non-negative output validation, case-insensitive name matching
    - **Graceful Fallback**: Returns algorithmic decisions if Gemini fails or times out
    - **Production-Ready**: Development-only logging, no secrets exposure, comprehensive error handling
  - **Safety Guards**: Multiple NaN checks, value clamps, and fallbacks ensure valid decisions at all times
- **Simulation Engine** (`simulation.ts`): Calculates round results based on team decisions using economic models:
  - Dynamically extracts region-product combinations from pricing decisions (no hardcoded values)
  - Demand generation with variance and randomness
  - Price elasticity calculations
  - Promotion effectiveness modeling
  - Service level metrics
  - Cost calculations (production, inventory, transportation, promotion)
  - Revenue and profit margin computation

**WebSocket Architecture** (`ws.ts`):
- Connection pooling per game ID
- Broadcast messaging to all clients in a game
- Auto-reconnection support with game state recovery
- Message types: game_updated, team_updated, decision_submitted, round_completed, participant_ready

**Deterministic Name Generation** (`shared/nameGenerator.ts`):
- Generates unique, realistic names for each game using gameId as seed
- Mulberry32 PRNG ensures deterministic, reproducible name generation
- Vocabulary banks for regions, locations (factories/hubs/depots), and products
- Collision tracking prevents name reuse within a single game
- Each game gets unique names: regions, products, and 16 locations (6 factories, 4 hubs, 6 depots)
- Names are contextual: developed region (Novaria-style) vs emerging region (LalaLand-style) naming patterns
- Factory-product mappings generated based on category (Personal Care vs Nutrition)

### Data Storage Solution

**Storage**: PostgreSQL database using Neon serverless with Drizzle ORM (DbStorage implementation)

**Database Connection**: 
- Neon serverless PostgreSQL via `@neondatabase/serverless`
- Drizzle ORM for type-safe database queries
- Connection configured in `server/db.ts`
- Session storage using `connect-pg-simple` for PostgreSQL-backed sessions

**Schema Design** (defined in `shared/schema.ts`):

**Core Tables**:
- `users` - User authentication with role-based access control (admin, player)
- `games` - Game configuration and state (includes adminEmail, totalTeams, humanTeams, roundDurationMinutes, configurationStatus)
- `teams` - Team entities (human and AI) with optional email for human teams
- `participants` - Players within teams
- `forecasts` - Team forecast decisions per round/region/depot/product
- `pricing` - Team pricing decisions per round/region/product
- `distribution` - Team distribution decisions per round/route
- `round_results` - Calculated performance metrics per team per round

**Supply Chain Configuration Tables**:
- `regions` - Two regions with unique generated names and economic data (GDP, population, market type: developed/emerging)
- `categories` - Product categories (Personal Care, Nutrition)
- `products` - Six products with unique generated names, pricing and costs
- `locations` - Factories, hubs, and depots with generated names across both regions (15 total: 6 factories, 3 hubs, 6 depots)
- `productionLines` - Production lines across factories with specific product capabilities (determined by factory type)
- `routes` - 18 transportation routes connecting factories to hubs to depots
- `salesHistory` - TDP-level sales data (depot-product granularity) with 3,888 records per game (3 years × 12 months × 3 TDPs × 6 products × 6 depots)

**Key Design Patterns**:
- UUID primary keys via `gen_random_uuid()`
- Upsert operations for decision tables (forecast, pricing, distribution) to allow decision changes within a round
- Timestamp tracking with `defaultNow()`
- Zod schema validation using drizzle-zod integration
- Enum-based status tracking (waiting, in-progress, completed)

**Storage Abstraction**: Interface-based storage layer (`storage.ts`) with DbStorage implementation (`server/dbStorage.ts`)

**Supply Chain Seeding**:
- Automatic generation of comprehensive supply chain network when games are created
- Network topology: 6 factories (2 PC + 1 N per region) → 3 hubs (1 Novaria, 2 Lalaland) → 6 depots (3 per region)
- Includes: 2 regions, 2 categories, 6 products, 15 locations, 21 production lines
- Generates 3 years of historical sales data with realistic seasonality and growth patterns (3,888 records)
- Updates game configurationStatus from 'draft' to 'configured' upon successful seeding

**Network Diagram Visualization** (`client/src/components/NetworkDiagram.tsx`):
- 2×2 grid layout organized by category (Personal Care, Nutrition) and region (Novaria, Lalaland)
- Each cell displays the complete supply chain flow: factories → hubs → depots
- Network topology per region:
  - Novaria (developed): 2 Personal Care factories + 1 Nutrition factory → 1 shared hub → 3 depots
  - Lalaland (emerging): 2 Personal Care factories + 1 Nutrition factory → 2 shared hubs → 3 depots
- Vertical category labels with proper CSS `writingMode: 'vertical-rl'` styling
- Color-coded location types: factories (golden), hubs (brown), depots (blue-gray)
- Factories display associated product names
- Directional arrows show material flow through the network
- Legend explaining location types and their operational functions
- Hubs and depots appear in both category rows as they serve all products

### Authentication and Authorization

**Current State**: Fully implemented session-based authentication with role-based access control

**Authentication System**:
- Session-based auth using passport.js with LocalStrategy
- Password hashing with scrypt (salted, 64-byte derived keys)
- Express-session with httpOnly, secure cookies (production)
- Multi-device login support through server-side session storage
- Admin user (d.sanjeev@gmail.com) automatically seeded on startup

**User Roles**:
- **Admin**: Full access to all features, can create users and games, sees all data
- **Player**: Limited access, can only view their own games and participate in assigned teams

**Access Control**:
- Protected API routes using requireAuth and requireAdmin middleware
- Frontend protected routes using ProtectedRoute component with role checking
- Data filtering: Players only see games where they have team assignments
- Admin sees all games and can manage all users

**User Management**:
- Admin-only user creation through /users page
- Required fields: username, email, password, role
- Validation: unique username/email, minimum password length (6 chars)
- No self-registration - only admins can create accounts

**Security Features**:
- Passwords never sent to client (omitted from all API responses)
- SESSION_SECRET required and validated at startup
- Server-side role enforcement on all sensitive endpoints
- Client-side route protection with role-based rendering

**Default Credentials**:
- Email: d.sanjeev@gmail.com
- Username: admin
- Password: admin123 (change after first login)

## External Dependencies

### Core Framework Dependencies

- **React Ecosystem**: react, react-dom, @tanstack/react-query, wouter
- **UI Components**: @radix-ui/* (20+ component primitives), shadcn/ui patterns
- **Styling**: tailwindcss, postcss, autoprefixer, class-variance-authority, clsx
- **Forms**: react-hook-form, @hookform/resolvers, zod (validation)

### Backend Dependencies

- **Server**: express, ws (WebSocket)
- **Database**: drizzle-orm, @neondatabase/serverless, drizzle-zod
- **Build Tools**: vite, tsx, esbuild

### Development Tools

- **TypeScript**: Full type coverage across client/server/shared
- **Build**: Vite for frontend, esbuild for backend bundling
- **Database Migrations**: drizzle-kit

### Third-Party Services

**Database Hosting**: Neon (serverless PostgreSQL)
- Connection via `DATABASE_URL` environment variable
- Serverless driver for edge compatibility
- Configured through drizzle.config.ts

**AI Services**: Google Gemini AI
- Model: gemini-2.5-flash for fast strategic decision enhancement
- API via `@google/genai` package
- Requires `GEMINI_API_KEY` environment variable
- Used exclusively for AI team decision enhancement (not game simulation)

**Replit Integration**: 
- `@replit/vite-plugin-runtime-error-modal`
- `@replit/vite-plugin-cartographer` (development only)
- `@replit/vite-plugin-dev-banner` (development only)

### Asset Dependencies

- **Fonts**: Google Fonts (Inter, Roboto)
- **Icons**: lucide-react icon library
- **Images**: Custom generated hero image for landing page

### Configuration Files

- `components.json` - shadcn/ui configuration (New York style, Neutral base color)
- `tailwind.config.ts` - Extensive theme customization
- `tsconfig.json` - Path aliases (@/, @shared/, @assets/)
- `vite.config.ts` - Client build configuration with alias resolution
- `drizzle.config.ts` - Database schema and migration configuration