// Deterministic name generator for games
// Uses a seeded PRNG to generate unique but realistic names per game

// Simple hash function to convert gameId to seed
function hashCode(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  return Math.abs(hash);
}

// Mulberry32 PRNG - deterministic random number generator
function mulberry32(seed: number) {
  return function() {
    let t = seed += 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// Name vocabulary banks
const REGION_PREFIXES = [
  'Nova', 'Terra', 'Aqua', 'Aero', 'Metro', 'Centra', 'Neo', 'Alto', 'Magna',
  'Prima', 'Vera', 'Luma', 'Stella', 'Luna', 'Sol', 'Vista', 'Sierra', 'Costa'
];

const REGION_SUFFIXES = [
  'land', 'ria', 'sia', 'nia', 'polis', 'haven', 'shore', 'bay', 'valley',
  'plains', 'ridge', 'peak', 'coast', 'vista', 'dale', 'field', 'mont'
];

const CITY_PREFIXES = [
  'River', 'Lake', 'Ocean', 'Mountain', 'Forest', 'Garden', 'Pearl', 'Coral',
  'Crystal', 'Silver', 'Golden', 'Emerald', 'Sapphire', 'Ruby', 'Diamond', 'Amber',
  'Spring', 'Summer', 'Autumn', 'Winter', 'Sun', 'Moon', 'Star', 'Dawn', 'Dusk'
];

const CITY_SUFFIXES = [
  'ton', 'ville', 'city', 'port', 'ford', 'burg', 'dale', 'field', 'wood',
  'brook', 'haven', 'crest', 'view', 'shore', 'side', 'hill', 'ridge', 'vale'
];

const FACTORY_PREFIXES = [
  'Iron', 'Steel', 'Bright', 'Clear', 'Pure', 'Prime', 'Excel', 'Apex',
  'Summit', 'Peak', 'Crown', 'Royal', 'Noble', 'Elite', 'Grand', 'Supreme'
];

const FACTORY_SUFFIXES = [
  'Works', 'Mills', 'Plant', 'Forge', 'Industries', 'Manufacturing', 'Foundry',
  'Factory', 'Production', 'Fabrication', 'Assembly', 'Complex'
];

const HUB_PREFIXES = [
  'Central', 'Regional', 'District', 'Metro', 'Urban', 'Commerce', 'Trade',
  'Gateway', 'Junction', 'Transit', 'Logistics', 'Distribution'
];

const HUB_SUFFIXES = [
  'Hub', 'Center', 'Terminal', 'Exchange', 'Depot', 'Station', 'Plaza',
  'Complex', 'Facility', 'Port', 'Yard', 'Junction'
];

const DEPOT_PREFIXES = [
  'East', 'West', 'North', 'South', 'New', 'Old', 'Upper', 'Lower',
  'Lake', 'River', 'Hill', 'Valley', 'Park', 'Bay', 'Grove', 'Harbor'
];

const DEPOT_SUFFIXES = [
  'Depot', 'Center', 'Warehouse', 'Storage', 'Terminal', 'Facility',
  'Station', 'Point', 'Plaza', 'Market', 'Exchange', 'District'
];

const PERSONAL_CARE_PREFIXES = [
  'Vita', 'Pure', 'Fresh', 'Soft', 'Silk', 'Velvet', 'Aura', 'Glow',
  'Radiant', 'Essence', 'Bliss', 'Luxe', 'Elite', 'Premium', 'Natural', 'Organic'
];

const PERSONAL_CARE_SUFFIXES = [
  'Care', 'Plus', 'Pro', 'Max', 'Prime', 'Essence', 'Glow', 'Shine',
  'Fresh', 'Pure', 'Soft', 'Clean', 'Shield', 'Guard', 'Protect', 'Renew'
];

const NUTRITION_PREFIXES = [
  'Vita', 'Nutri', 'Energy', 'Power', 'Super', 'Ultra', 'Mega', 'Pro',
  'Peak', 'Prime', 'Core', 'Elite', 'Active', 'Boost', 'Plus', 'Max'
];

const NUTRITION_SUFFIXES = [
  'Fuel', 'Boost', 'Plus', 'Max', 'Pro', 'Power', 'Energy', 'Vita',
  'Nutrition', 'Health', 'Strong', 'Fit', 'Active', 'Peak', 'Prime', 'Core'
];

// Helper to pick unique items from array
function pickUnique<T>(
  rng: () => number,
  array: T[],
  count: number,
  used: Set<T> = new Set()
): T[] {
  const available = array.filter(item => !used.has(item));
  const shuffled = [...available].sort(() => rng() - 0.5);
  const selected = shuffled.slice(0, count);
  selected.forEach(item => used.add(item));
  return selected;
}

// Generate region name
function generateRegionName(rng: () => number, used: Set<string>): string {
  let name = '';
  let attempts = 0;
  while ((!name || used.has(name)) && attempts < 100) {
    const prefix = REGION_PREFIXES[Math.floor(rng() * REGION_PREFIXES.length)];
    const suffix = REGION_SUFFIXES[Math.floor(rng() * REGION_SUFFIXES.length)];
    name = prefix + suffix;
    attempts++;
  }
  used.add(name);
  return name;
}

// Generate city name
function generateCityName(rng: () => number, used: Set<string>): string {
  let name = '';
  let attempts = 0;
  while ((!name || used.has(name)) && attempts < 100) {
    const prefix = CITY_PREFIXES[Math.floor(rng() * CITY_PREFIXES.length)];
    const suffix = CITY_SUFFIXES[Math.floor(rng() * CITY_SUFFIXES.length)];
    name = prefix + suffix;
    attempts++;
  }
  used.add(name);
  return name;
}

// Generate location name by type
function generateLocationName(
  rng: () => number,
  type: 'factory' | 'hub' | 'depot',
  used: Set<string>
): string {
  let name = '';
  let attempts = 0;
  
  const prefixes = type === 'factory' ? FACTORY_PREFIXES :
                   type === 'hub' ? HUB_PREFIXES : DEPOT_PREFIXES;
  const suffixes = type === 'factory' ? FACTORY_SUFFIXES :
                   type === 'hub' ? HUB_SUFFIXES : DEPOT_SUFFIXES;
  
  while ((!name || used.has(name)) && attempts < 100) {
    const prefix = prefixes[Math.floor(rng() * prefixes.length)];
    const suffix = suffixes[Math.floor(rng() * suffixes.length)];
    name = prefix + suffix;
    attempts++;
  }
  used.add(name);
  return name;
}

// Generate product name by category
function generateProductName(
  rng: () => number,
  category: 'Personal Care' | 'Nutrition',
  used: Set<string>
): string {
  let name = '';
  let attempts = 0;
  
  const prefixes = category === 'Personal Care' ? PERSONAL_CARE_PREFIXES : NUTRITION_PREFIXES;
  const suffixes = category === 'Personal Care' ? PERSONAL_CARE_SUFFIXES : NUTRITION_SUFFIXES;
  
  while ((!name || used.has(name)) && attempts < 100) {
    const prefix = prefixes[Math.floor(rng() * prefixes.length)];
    const suffix = suffixes[Math.floor(rng() * suffixes.length)];
    name = prefix + suffix;
    attempts++;
  }
  used.add(name);
  return name;
}

export interface GeneratedNames {
  regions: Array<{
    name: string;
    capital: string;
    marketType: 'developed' | 'emerging';
  }>;
  factories: Array<{
    name: string;
    regionIndex: number;
    productsCategory: 'Personal Care' | 'Nutrition';
  }>;
  hubs: Array<{
    name: string;
    regionIndex: number;
  }>;
  depots: Array<{
    name: string;
    regionIndex: number;
  }>;
  products: Array<{
    name: string;
    category: 'Personal Care' | 'Nutrition';
  }>;
}

export function generateNamesForGame(gameId: string): GeneratedNames {
  const seed = hashCode(gameId);
  const rng = mulberry32(seed);
  const usedNames = new Set<string>();
  
  // Generate 2 regions
  const regions = [
    {
      name: generateRegionName(rng, usedNames),
      capital: generateCityName(rng, usedNames),
      marketType: 'developed' as const
    },
    {
      name: generateRegionName(rng, usedNames),
      capital: generateCityName(rng, usedNames),
      marketType: 'emerging' as const
    }
  ];
  
  // Generate 6 factories (3 Personal Care, 3 Nutrition)
  // Distribute across regions
  const factories = [
    // Region 0: 2 Personal Care, 1 Nutrition
    { name: generateLocationName(rng, 'factory', usedNames), regionIndex: 0, productsCategory: 'Personal Care' as const },
    { name: generateLocationName(rng, 'factory', usedNames), regionIndex: 0, productsCategory: 'Personal Care' as const },
    { name: generateLocationName(rng, 'factory', usedNames), regionIndex: 0, productsCategory: 'Nutrition' as const },
    // Region 1: 1 Personal Care, 2 Nutrition
    { name: generateLocationName(rng, 'factory', usedNames), regionIndex: 1, productsCategory: 'Personal Care' as const },
    { name: generateLocationName(rng, 'factory', usedNames), regionIndex: 1, productsCategory: 'Nutrition' as const },
    { name: generateLocationName(rng, 'factory', usedNames), regionIndex: 1, productsCategory: 'Nutrition' as const }
  ];
  
  // Generate 4 hubs (distributed across regions)
  const hubs = [
    { name: generateLocationName(rng, 'hub', usedNames), regionIndex: 0 },
    { name: generateLocationName(rng, 'hub', usedNames), regionIndex: 1 },
    { name: generateLocationName(rng, 'hub', usedNames), regionIndex: 1 },
    { name: generateLocationName(rng, 'hub', usedNames), regionIndex: 1 }
  ];
  
  // Generate 6 depots (3 per region)
  const depots = [
    { name: generateLocationName(rng, 'depot', usedNames), regionIndex: 0 },
    { name: generateLocationName(rng, 'depot', usedNames), regionIndex: 0 },
    { name: generateLocationName(rng, 'depot', usedNames), regionIndex: 0 },
    { name: generateLocationName(rng, 'depot', usedNames), regionIndex: 1 },
    { name: generateLocationName(rng, 'depot', usedNames), regionIndex: 1 },
    { name: generateLocationName(rng, 'depot', usedNames), regionIndex: 1 }
  ];
  
  // Generate 6 products (3 Personal Care, 3 Nutrition)
  const products = [
    { name: generateProductName(rng, 'Personal Care', usedNames), category: 'Personal Care' as const },
    { name: generateProductName(rng, 'Personal Care', usedNames), category: 'Personal Care' as const },
    { name: generateProductName(rng, 'Personal Care', usedNames), category: 'Personal Care' as const },
    { name: generateProductName(rng, 'Nutrition', usedNames), category: 'Nutrition' as const },
    { name: generateProductName(rng, 'Nutrition', usedNames), category: 'Nutrition' as const },
    { name: generateProductName(rng, 'Nutrition', usedNames), category: 'Nutrition' as const }
  ];
  
  return {
    regions,
    factories,
    hubs,
    depots,
    products
  };
}
