# SupplySim AI - Multiplayer Supply Chain Management Game

## Overview

SupplySim AI is a real-time multiplayer business simulation game focused on supply chain management. Players compete in teams, making strategic decisions about forecasting, pricing, distribution, and production. The game tracks performance through key KPIs (revenue, service level, costs, profit) calculated by a sophisticated simulation engine. It is a full-stack web application with a React frontend and Express backend, featuring real-time multiplayer functionality via WebSockets. The project aims to provide a robust and engaging platform for learning and practicing supply chain strategies in a competitive environment.

The core design principle dictates that teams do not compete for production or distribution facilities; each team has independent, full access to 100% of all facilities. The only competition occurs in the market demand phase, where teams vie for customer sales based on pricing and promotion decisions.

## Recent Changes (January 24, 2026)

- **Enhanced AI Agent System with Human-like Personalities**: Replaced the old 5-personality system with 4 distinct human-like AI agents, each with unique behavioral characteristics:
  1. **The Cautious Analyst** - Conservative, data-driven strategist who prioritizes stability over rapid growth (Behavior: Conservative, Ambition: Moderate, Intelligence: Analytical, Confidence: Medium)
  2. **The Bold Dominator** - Aggressive market controller who plays to WIN at all costs (Behavior: Aggressive, Ambition: Very High, Intelligence: Street Smart, Confidence: Overconfident)
  3. **The Adaptive Balancer** - Flexible strategist who reads the market and adapts (Behavior: Adaptive, Ambition: High, Intelligence: Well Rounded, Confidence: High)
  4. **The Creative Maverick** - Unconventional thinker who finds unique competitive advantages (Behavior: Experimental, Ambition: High, Intelligence: Creative, Confidence: Variable)
- **Added Emotional State System for AI**: AI agents now have emotional states (Confident, Optimistic, Neutral, Cautious, Defensive) that vary based on recent performance, affecting decision-making and adding human-like variability
- **Enhanced PersonalityTraits with Human Characteristics**: Added new modifiers including decisionVariability, emotionalResponse, longTermFocus, and marketIntuition for more nuanced AI behavior
- **Backwards Compatibility for Legacy Types**: System maps old personality types (cost_minimizer→cautious_analyst, revenue_maximizer→bold_dominator, balanced→adaptive_balancer, risk_taker→creative_maverick) for existing games
- **Updated Game Setup UI**: TeamsPlayersStep now displays new agent types with full descriptions and characteristic traits

## Previous Changes (October 12, 2025)

- **Implemented Monthly Sales Buffer Stock Calculation for Starting Inventory**: Completely rewrote initial inventory calculation to use full monthly sales as base instead of TDP average. Each region's buffer stock is now calculated correctly: (1) Calculate total inventory for each location type (Depots 40-55%, Hubs 30-45%, Factories 20-30% of monthly sales), (2) Split each total among locations using adaptive `generateRandomSplit()` with 23-43% per location when feasible (3-4 locations), adjusted bounds for other cases (1 location=100%, 2 locations=40-60%, 5+ locations=proportional), (3) All percentages sum to exactly 100%. Both fallback and AI paths updated. Verified with SIOM Test game: Veradonia ForceMax with 37,462 monthly sales → Depot total 17,700 (47.2%), Hub total 15,700 (41.9%), Factory total 9,800 (26.2%).
- **Fixed Regional Buffer Stock Calculation for Starting Inventory**: Corrected critical bug where inventory was calculated using global sales across all regions instead of regional sales. The system now calculates buffer stock separately for each region based on that region's Year 3 Month 12 sales data. Both AI and fallback paths were updated: (1) `calculateFallbackInitialInventory` builds depotId→regionId mapping and processes each region independently, (2) `generateInitialInventoryWithAI` calculates regional demand map (regionId→productId→monthly sales) and passes it to Gemini, (3) `buildInitialInventoryContext` displays regional sales breakdowns with buffer targets per region. Each region's buffer stock now correctly reflects its actual demand patterns.
- **Implemented Adaptive Random Distribution Logic for Starting Inventory**: Added `generateRandomSplit()` helper function that creates randomized percentage splits summing to 100% for distributing inventory totals among locations. Function handles all cases: 1 location (100%), 2 locations (40-60% each), 3-4 locations (23-43% each), 5+ locations (proportional splits). Each location type gets total buffer calculated from monthly sales (Depots 40-55%, Hubs 30-45%, Factories 20-30%), then split among locations. This creates realistic strategic variety in inventory positioning while maintaining appropriate buffer levels based on monthly demand.
- **Fixed Starting Inventory Topology Constraints**: Corrected critical bug in initial inventory calculation where factories received products they couldn't produce and hubs/depots received products incompatible with their route network. Updated `calculateFallbackInitialInventory` in geminiService.ts to enforce production-line constraints for factories (only assign inventory if production line exists for that product) and route-topology constraints for hubs/depots (only assign inventory if incoming routes exist for product's category). Updated Gemini AI prompt to include these constraints, ensuring AI-generated inventory respects supply chain topology. For example, Nordenfurt factory (Personal Care only) will no longer incorrectly receive Nutrition products like MegaBoost.

## Previous Changes (October 8, 2025)

- **Updated Z-Score Composite Weights**: Added Projected Service Level to the z-score composite calculation with balanced operational excellence weights: Gross Margin (20%), Market Share (15%), Service Level (15%), Projected Service Level (15%), Forecast Accuracy (15%), Revenue (12%), Days on Hand (8%). The new weighting emphasizes both current performance (Service Level) and future readiness (Projected Service Level) equally, while maintaining focus on profitability and market position.
- **Standardized Composite Score Display**: Unified all analytics views (Company Report, Competitor Report, Round Results) to consistently use z-score composite for rankings and performance comparisons. Replaced simple score metric with weighted z-score across all frontend components.
- **Replaced Cost to Serve KPI with Projected Service Level KPI**: System-wide replacement of the Cost to Serve metric with Projected Service Level across all components. The new KPI measures future service readiness as (starting inventory for next round / average demand per TDP) × 100. Updated schema (roundResults and teams tables), backend calculation logic in roundProgressionTDP.ts, all frontend displays (UnifiedAnalytics, MarketView, AdminResultsReview, StrategyGuide, TeamComparison, CompanyView, RoundResultsTab), and export utilities (CSV/Excel). Display format changed from currency ($) to percentage (%). Color coding logic updated to reflect higher-is-better metric (unlike Cost to Serve which was lower-is-better). Projected Service Level provides better visibility into inventory positioning and ability to meet future demand.
- **Replaced Price Realization KPI with Truck Utilization KPI**: System-wide replacement of the Price Realization metric with Truck Utilization across all components. The new KPI measures logistics efficiency as (used truck capacity / booked truck capacity) × 100. Updated schema (roundResults and teams tables), backend calculation logic in roundProgressionTDP.ts, all frontend displays (Dashboard, Analytics, Results, Admin Review), and export utilities (CSV/Excel). Truck utilization provides better visibility into distribution planning effectiveness and helps identify over-booking of transportation resources.
- **Detailed Data Analytics Tab**: Added a third "Detailed Data" tab to Analytics interface (admin-only access) providing comprehensive downloadable reports for debugging and analysis. Includes all player decisions (forecasts, pricing, distribution, production, trucking), engine results (production, distribution, sales), and KPI calculation inputs. Supports Excel export for both single-team and all-teams data. Frontend and backend enforce admin-only access with proper validation for rounds.
- **Fixed Forecast Accuracy Calculation**: Corrected critical bug in forecast accuracy formula - was dividing error by forecast instead of actual demand (now correctly: (1 - |forecast - actual| / actual) × 100).
- **Analytics Interface Redesign**: Consolidated all reporting into a single Analytics tab with Company Report and Competitor Report sub-tabs. Removed separate Dashboard/Analytics/Comparison tabs. Competitor Report now displays teams using the same KPI card layout as Company Report for easy visual comparison.
- **Unified Navigation Styling**: Standardized Analytics, Decision Centre, Briefing, and Lock Round buttons with consistent ghost variant styling.
- **Fixed Delete Functionality**: Implemented proper delete operations for Decision Centre tables (Distribution, Trucking, Production). Added backend DELETE endpoints and updated frontend to call these endpoints when rows are removed, ensuring data integrity between UI and database.
- **Removed Auto-save**: All Decision Centre tables now require explicit save actions via Save buttons, preventing race conditions and data corruption.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### UI/UX Decisions
The frontend uses a hybrid UI component system blending `shadcn/ui` (Radix UI primitives) with a custom design system inspired by Material Design and business intelligence dashboards, prioritizing data clarity. Styling is managed with Tailwind CSS, supporting HSL-based light/dark modes, a professional color palette, and Inter/Roboto fonts. Interactive network diagrams are built with `@xyflow/react`, featuring custom nodes, visual validation, and drag-and-drop route management.

### Technical Implementations
**Frontend**: Developed with React 18, TypeScript, and Vite. State management utilizes TanStack Query for server state, React hooks for local state, and WebSockets for real-time game state. Wouter handles client-side routing. Key pages include Landing, Lobby, Game (unified view for players and admins), Decision Center (with 5 planning tabs), Network Management (admin-only), and Briefing. The Decision Center supports Excel copy-paste for bulk data entry in the Forecast Plan.
**Backend**: Built on Node.js with Express.js and TypeScript. It features a RESTful API with WebSocket support for real-time features.
**Authentication**: A unified system uses scrypt password hashing, httpOnly/secure cookies, and server-side session storage. Users are assigned Admin or Player roles with corresponding access controls. All users are created and assigned to specific games and teams during game setup.
**Game Flow**: The game progresses through a structured round lifecycle managed by admins: Briefing, Decision, Locked (for processing), and Results phases, with WebSocket broadcasts for phase changes. Admins have a two-step results workflow: processing and then publishing results to players after review. Email notifications are sent via SendGrid for key game events.

### Feature Specifications
*   **Admin Tools**: Unified admin access from the Lobby, allowing game setup via a comprehensive wizard (including AI team creation and supply chain seeding) and in-game management of round progression, submissions, and monitoring.
*   **Decision Center**: Provides comprehensive tools for players to manage forecasts, marketing, distribution, trucking, and production plans.
*   **Detailed Results**: Granular TDP-level operational data (production, distribution, sales results) is stored and presented through an enhanced AdminResultsReview UI for deep analysis.
*   **AI Engine**: Features an advanced ML-based AI engine with 4 human-like agent types (cautious_analyst, bold_dominator, adaptive_balancer, creative_maverick) and four difficulty levels. Each agent has distinct behavioral characteristics (behavior, ambition, intelligence, confidence) and emotional states that vary based on performance. AI opponents learn, analyze competitor strategies, and adapt using Gemini 2.5 Flash for strategic reasoning. The system includes legacy compatibility for old personality types. Gemini 2.5 Flash also assists with initial inventory generation and demand-driven capacity determination.
*   **Simulation Engine**: Calculates round results based on team decisions, economic models, history-based demand generation, price elasticity, and cost/revenue computations. It includes TDP-by-TDP sequential processing with an 8-validation framework, location-based inventory holding cost calculation, and forecast accuracy metrics.
*   **Production and Distribution**: Team-independent systems with priority allocation. Production includes efficiency losses and changeover penalties. Distribution features route-based planning with timing-aware demand tracking, deterministic allocation to prevent over-shipment, strict inventory/demand consistency, and intelligent truck load optimization. The system handles multi-hop hub chains with cumulative lead time propagation.

### System Design Choices
*   **Core Principle**: Teams operate independently with full access to facilities; competition is solely market-based on pricing and promotion.
*   **Data Storage**: PostgreSQL (Neon serverless) with Drizzle ORM. Schema uses UUID primary keys, upsert operations, timestamp tracking, and Zod validation. Supply chain seeding and market type-based costs are dynamically generated.
*   **WebSocket Architecture**: Implements connection pooling, broadcast messaging, auto-reconnection, and specific message types for game updates.
*   **Deterministic Name Generation**: Utilizes a seeded PRNG for unique game entity names.

## External Dependencies

### Core Framework Dependencies
*   **React Ecosystem**: `react`, `react-dom`, `@tanstack/react-query`, `wouter`.
*   **UI Components**: `@radix-ui/*`, `shadcn/ui`.
*   **Styling**: `tailwindcss`.
*   **Forms**: `react-hook-form`, `@hookform/resolvers`, `zod`.

### Backend Dependencies
*   **Server**: `express`, `ws`.
*   **Database**: `drizzle-orm`, `@neondatabase/serverless`, `drizzle-zod`.

### Third-Party Services
*   **Database Hosting**: Neon (serverless PostgreSQL).
*   **AI Services**: Google Gemini AI (`gemini-2.5-flash` model via `@google/genai`).
*   **Email Service**: SendGrid.

### Asset Dependencies
*   **Fonts**: Google Fonts (Inter, Roboto).
*   **Icons**: `lucide-react`.