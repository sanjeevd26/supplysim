# SupplySim Design Guidelines

## Design Approach: Utility-Focused Dashboard System
**Selected Framework**: Hybrid approach combining Material Design principles with custom business intelligence dashboard patterns inspired by Tableau, Power BI, and strategic simulation games (Marketplace Simulations, Settlers of Catan Online)

**Rationale**: This is a data-intensive, decision-making tool where clarity, efficiency, and information hierarchy are paramount. Visual appeal supports functionality rather than driving it.

---

## Core Design Elements

### A. Color System (HSL Format)

**Primary Palette** (Already Specified)
- Primary: 221 65% 33% (#1E3A8A - Professional Blue)
- Secondary: 158 64% 42% (#059669 - Success Green)  
- Accent: 0 71% 51% (#DC2626 - Alert Red)
- Warning: 38 92% 50% (#F59E0B - Amber)

**Neutrals & Backgrounds**
- Background: 210 40% 98% (#F8FAFC - Light Grey)
- Surface: 0 0% 100% (White cards/panels)
- Text Primary: 217 33% 17% (#1F2937 - Dark Grey)
- Text Secondary: 215 20% 65% (Muted text)
- Border: 214 32% 91% (Dividers/borders)

**Dark Mode Variants**
- Background Dark: 222 47% 11% 
- Surface Dark: 217 33% 17%
- Border Dark: 217 33% 24%

**Status Colors**
- Profit/Positive: 158 64% 42% (Green)
- Loss/Negative: 0 71% 51% (Red)
- Pending/Neutral: 38 92% 50% (Amber)
- Information: 221 65% 33% (Blue)

### B. Typography
**Font Stack**: Inter (primary), Roboto (fallback), system-ui

**Hierarchy**:
- Game Title/Hero: text-4xl font-bold (36px)
- Dashboard Headers: text-2xl font-semibold (24px)
- Section Titles: text-xl font-semibold (20px)
- Card Headers: text-lg font-medium (18px)
- Body Text: text-base font-normal (16px)
- Table Data: text-sm font-normal (14px)
- Labels/Captions: text-xs font-medium (12px)

### C. Layout System
**Spacing Primitives**: Tailwind units of 4, 6, 8, 12 (e.g., p-4, gap-6, mb-8, py-12)

**Grid Structures**:
- Dashboard Grid: 12-column system with gap-6
- Card Layouts: 2-3 column responsive grids (grid-cols-1 md:grid-cols-2 lg:grid-cols-3)
- Data Tables: Full-width with alternating row backgrounds
- Sidebar: Fixed 280px width on desktop, collapsible on mobile

**Container Strategy**:
- Game Viewport: Full-height (h-screen) with fixed navigation
- Content Areas: max-w-7xl mx-auto with px-4
- Modals: max-w-4xl for complex decision forms

### D. Component Library

**Navigation**:
- Top bar with game logo, round indicator, team score, and user menu
- Persistent sidebar with decision panels: Forecast, Distribution, Production, Analytics
- Breadcrumb navigation for multi-step processes

**Data Display**:
- KPI Cards: Elevated cards (shadow-md) with icon, value, trend indicator
- Data Tables: Striped rows, sortable columns, sticky headers for long lists
- Charts: Use Chart.js for line graphs (sales trends), bar charts (comparisons), gauge charts (capacity utilization)
- Inventory Visualization: Grid-based depot view with color-coded stock levels

**Decision Forms**:
- Grouped input sections with clear labels
- Inline validation with color-coded feedback
- Stepper components for multi-stage planning (Forecast → Distribution → Production)
- Action panels with primary/secondary button patterns

**Game-Specific Components**:
- Round Timer: Countdown display with visual progress indicator
- Team Roster: Avatar grid showing online/offline status
- Decision Lock: Visual indicator when decisions are submitted
- Competitor Leaderboard: Ranking table with position changes

**Interactive Elements**:
- Primary Actions: Solid buttons with primary color (bg-[#1E3A8A])
- Secondary Actions: Outline buttons (border-[#1E3A8A] text-[#1E3A8A])
- Destructive Actions: Red solid buttons for critical decisions
- Toggle switches for binary options (e.g., Auto-forecast on/off)

### E. Animation Guidelines
**Minimal & Purposeful Only**:
- Page transitions: 150ms ease-in-out
- Button feedback: Scale on click (active:scale-95)
- Modal entry: Fade + slight scale (200ms)
- Real-time updates: Subtle pulse animation on data changes
- NO decorative scroll animations or parallax effects

---

## Page-Specific Layouts

### 1. Landing/Marketing Page
**Hero Section** (80vh):
- Large background image: Abstract supply chain network visualization (nodes, connections, data flow)
- Overlaid headline: "Master the Supply Chain Challenge" with blurred-background outline buttons
- Sub-headline emphasizing multiplayer competition
- CTA buttons: "Start Playing" (primary) + "Watch Demo" (outline with backdrop-blur-sm)

**Features Section** (3-column grid):
- Real-time Multiplayer, Strategic Decision Making, Performance Analytics
- Each card with icon, title, 2-line description

**How It Works** (4-step visual timeline):
- Linear progression: Join Game → Make Decisions → Compete → Win
- Icons with connecting lines between steps

**Leaderboard Preview** (Full-width section):
- Sample ranking table showing competitive nature
- "Join the Competition" CTA

### 2. Game Lobby
**Layout**: Centered card (max-w-5xl) with three sections
- Available Games List: Table with game name, players, status
- Create Game Panel: Form with game settings (rounds, difficulty, AI opponents)
- Team Management: Player assignment and readiness indicators

### 3. Main Game Dashboard
**Structure**: Fixed top nav + sidebar + main content grid

**Top Nav Bar** (h-16):
- Logo left, Round indicator center, Score/Timer right

**Sidebar** (280px, bg-surface):
- Current Round Summary (KPI cards)
- Quick Navigation (Decision modules)
- Team Chat toggle

**Main Content** (4-section dashboard):
1. Performance Overview: KPI cards grid (4-column: Revenue, Service Level, Cost, Profit)
2. Decision Panels: Tabbed interface (Forecast, Pricing, Distribution, Production)
3. Market Intelligence: Competitor comparison table
4. Visual Analytics: Charts section with sales trends and capacity utilization

### 4. Decision Input Forms
**Forecast Module**:
- Multi-column table: Product | Depot | TDP1 | TDP2 | TDP3... (editable cells)
- Bulk edit actions, historical data reference panel
- Submit button locks decision for the round

**Distribution Module**:
- Network diagram showing Factory → Hub → Depot flows
- Truck allocation inputs (30P/60P selection)
- Cost calculator showing transportation expenses

---

## Images Strategy

**Hero Image**: 
- Abstract digital supply chain network with glowing nodes and data connections
- Color palette: Blues and greens matching brand colors
- Placement: Full-width background with gradient overlay for text readability

**Dashboard Icons**:
- Use Heroicons for all UI elements
- Specific icons: TruckIcon (distribution), ChartBarIcon (analytics), CubeIcon (inventory), UserGroupIcon (teams)

**Game Illustrations**:
- Optional: Subtle background patterns in decision panels (geometric supply chain motifs)
- Factory/depot location markers: Simple SVG icons, not detailed illustrations

**No custom SVG generation required** - use icon libraries exclusively for consistency and performance.