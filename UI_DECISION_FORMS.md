# UI Decision Forms - Implementation Guide

## Overview

Human teams need UI forms to submit 4 types of decisions each round:
1. **Forecasting** ✅ (already implemented)
2. **Pricing** ✅ (already implemented)
3. **Production** ⚠️ (API ready, UI needed)
4. **Distribution** ⚠️ (API ready, UI needed)

## Production Decision Form

### API Endpoint
`POST /api/games/:gameId/production`

### Required Fields
```typescript
{
  teamId: string;          // Auto-filled from session
  productionLineId: string; // Dropdown: Select from available production lines
  productId: string;       // Dropdown: Select product to manufacture
  tdp: 1 | 2 | 3;         // Radio buttons or tabs (TDP 1, TDP 2, TDP 3)
  quantity: number;        // Number input (units to produce)
  priority: number;        // Number input (1-10, lower = higher priority)
}
```

### UI Design Recommendations

**Layout**: Tab-based form with 3 tabs (TDP 1, TDP 2, TDP 3)

**Form Fields**:
1. **Production Line** (Dropdown)
   - Display: `{factory.name} - {line.name} (Capacity: {line.capacity}/TDP)`
   - Group by factory location
   - Show available capacity and products each line can produce

2. **Product** (Dropdown)
   - Filter to show only products this production line can make
   - Display: `{product.name} (Unit Cost: ${product.unitCost})`

3. **Quantity** (Number Input)
   - Validation: Max = production line capacity
   - Show capacity utilization percentage as user types
   - Warning if exceeds capacity (0 units will be produced)

4. **Priority** (Number Input or Slider)
   - Range: 1-10
   - Label: "Priority (1 = Highest, 10 = Lowest)"
   - Tooltip: "When multiple plans compete for capacity, lower priority wins"

**Key Features**:
- **Add Multiple Plans**: Allow users to add multiple production plans per TDP
- **Capacity Visualization**: Show total capacity used across all plans for each TDP
- **Validation**: Warn if total planned quantity exceeds capacity
- **Copy Across TDPs**: Button to copy TDP 1 plans to TDPs 2 and 3
- **Save Draft**: Auto-save as user types (upsert behavior)

### Example UI Flow
```
┌─────────────────────────────────────┐
│ Production Planning - Round 2       │
├─────────────────────────────────────┤
│ [TDP 1] [TDP 2] [TDP 3]            │  ← Tabs
├─────────────────────────────────────┤
│                                     │
│ Production Line: [Factory A - Line 1▼] │
│ Product:        [VitaMax          ▼] │
│ Quantity:       [8000            ] │
│ Priority:       [1               ] │
│                                     │
│ Capacity Used: 8000 / 10000 (80%) │
│                                     │
│ [+ Add Another Plan]                │
│                                     │
│ Current Plans:                      │
│ • Line 1: VitaMax × 8000 (P:1)     │
│                                     │
│ [Copy to All TDPs] [Save]          │
└─────────────────────────────────────┘
```

---

## Distribution Decision Form

### API Endpoint
`POST /api/games/:gameId/distribution`

### Required Fields
```typescript
{
  teamId: string;             // Auto-filled from session
  tdp: 1 | 2 | 3;            // Radio buttons or tabs
  fromLocation: string;       // Location name (text)
  toLocation: string;         // Location name (text)
  fromLocationId: string;     // UUID
  toLocationId: string;       // UUID
  productId: string;          // UUID
  quantityRequested: number;  // Units to ship
  truck30Count?: number;      // Optional (defaults to 0)
  truck60Count?: number;      // Optional (defaults to 0)
}
```

### UI Design Recommendations

**Layout**: Tab-based form with 3 tabs (TDP 1, TDP 2, TDP 3)

**Form Fields**:
1. **Route** (Dropdown or Visual Map)
   - Display: `{fromLocation.name} → {toLocation.name}`
   - Filter to show only valid routes (from routes table)
   - Show route cost and transit time
   - Visual: Interactive supply chain map where users click source → destination

2. **Product** (Dropdown)
   - Display: `{product.name}`
   - Show available inventory at source location
   - Warning if quantity exceeds available inventory

3. **Quantity** (Number Input)
   - Validation: Show available inventory at source
   - Warning if exceeds available (will use spot shipping at 2× cost)
   - Auto-calculate truck requirements

4. **Truck Allocation** (Auto-calculated or Manual)
   - **30-pallet trucks**: [Number Input] (capacity: 30 pallets)
   - **60-pallet trucks**: [Number Input] (capacity: 60 pallets)
   - Auto-fill based on quantity and route constraints
   - Show total cost breakdown

**Key Features**:
- **Inventory Visibility**: Show current inventory at each location
- **Route Validation**: Only show valid routes (from routes table)
- **Cost Calculator**: Real-time cost calculation (trucks + transit loss)
- **Multi-Product Support**: Add multiple shipments per TDP
- **Visual Map**: Interactive supply chain diagram (optional but recommended)
- **Lead Time Warning**: Show arrival TDP (ships TDP N → arrives TDP N+1)
- **Spot Shipping Alert**: Warn if quantity requires spot booking (2× cost)

### Example UI Flow
```
┌─────────────────────────────────────┐
│ Distribution Planning - Round 2     │
├─────────────────────────────────────┤
│ [TDP 1] [TDP 2] [TDP 3]            │  ← Tabs
├─────────────────────────────────────┤
│                                     │
│ Route: [Factory A → Hub North   ▼] │
│ Product: [VitaMax                ▼] │
│                                     │
│ Available at Factory A: 12,000 units│
│ Quantity to Ship: [5000         ]  │
│                                     │
│ Truck Allocation:                   │
│ • 30-pallet trucks: [10]  (300 pal) │
│ • 60-pallet trucks: [5]   (300 pal) │
│ Total capacity: 600 pallets         │
│                                     │
│ Cost Estimate:                      │
│ • Regular shipping: $8,500          │
│ • Transit loss (2%): 100 units     │
│ • Arrival: TDP 2                   │
│                                     │
│ [+ Add Another Shipment]            │
│ [Save Distribution Plan]            │
└─────────────────────────────────────┘
```

---

## Technical Implementation Notes

### API Integration
Both endpoints use **upsert** behavior:
- If decision exists for (team, round, tdp, production line/route), update it
- Otherwise, create new record
- This allows auto-save and iterative editing

### Error Handling
```typescript
// Example error handling
try {
  await apiRequest(`/api/games/${gameId}/production`, {
    method: 'POST',
    body: JSON.stringify(productionPlan)
  });
  toast.success("Production plan saved");
} catch (error) {
  toast.error(error.message || "Failed to save");
}
```

### Data Loading
Use TanStack Query for efficient data loading:
```typescript
// Load available production lines
const { data: prodLines } = useQuery({
  queryKey: ['/api/games', gameId, 'production-lines']
});

// Load current inventory
const { data: inventory } = useQuery({
  queryKey: ['/api/teams', teamId, 'inventory']
});
```

### State Management
- **Round Context**: Track current round from game state
- **TDP Selection**: Use tabs or radio buttons, default to TDP 1
- **Form State**: Use react-hook-form with zodResolver for validation
- **Real-time Updates**: WebSocket messages for capacity/inventory changes

---

## Priority Order

1. **Production Form** (Higher Priority)
   - Simpler UI (fewer fields)
   - Critical for inventory replenishment
   - No route/map complexity

2. **Distribution Form** (Medium Priority)
   - More complex (requires route visualization)
   - Dependent on production creating inventory
   - Consider starting with simple form, add map later

---

## Testing Checklist

### Production Form
- [ ] Can add multiple production plans per TDP
- [ ] Capacity validation works correctly
- [ ] Priority sorting affects which plans execute
- [ ] Can edit and update existing plans (upsert)
- [ ] Copy across TDPs function works
- [ ] Quantity exceeding capacity shows warning

### Distribution Form
- [ ] Only valid routes appear in dropdown
- [ ] Available inventory shown correctly
- [ ] Truck allocation auto-calculates
- [ ] Cost estimation accurate
- [ ] Multiple shipments per TDP supported
- [ ] Spot shipping warning triggers correctly
- [ ] Lead time (TDP N → N+1) displayed

---

## Current Status

### Implemented ✅
- Forecast submission form
- Pricing submission form
- Production API endpoint (POST /api/games/:gameId/production)
- Distribution API endpoint (POST /api/games/:gameId/distribution)

### Needed ⚠️
- Production decision UI form
- Distribution decision UI form
- Visual supply chain map (optional enhancement)
- Inventory visibility dashboard

---

## Database Verification Queries

After implementing forms, test data persistence:

```sql
-- Check production decisions saved
SELECT COUNT(*) FROM production_decisions WHERE game_id = '{gameId}';

-- Check distribution decisions saved
SELECT COUNT(*) FROM distribution WHERE game_id = '{gameId}';

-- Expected counts for 8 teams, 3 rounds, 3 TDPs:
-- Production: 72 records (8 × 3 × 3)
-- Distribution: 144+ records (8 × 3 × 3 × 2+ routes)
```
