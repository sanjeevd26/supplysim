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

// Name vocabulary banks - European-sounding (Developed Market)
const EUROPEAN_REGION_PREFIXES = [
  'Nova', 'Alta', 'Magna', 'Terra', 'Brava', 'Costa', 'Sierra', 'Valle',
  'Monte', 'Prima', 'Vera', 'Bella', 'Clara', 'Luna'
];

const EUROPEAN_REGION_SUFFIXES = [
  'varia', 'donia', 'lonia', 'marca', 'burgia', 'tania', 'vencia', 'lusia',
  'rania', 'sonia', 'govia', 'rovia', 'lavia', 'dalia'
];

const EUROPEAN_CITY_PREFIXES = [
  'Alten', 'Bren', 'Carlsen', 'Delen', 'Elmen', 'Fran', 'Greven', 'Halden',
  'Inden', 'Jorden', 'Karlen', 'Loren', 'Maren', 'Norden', 'Olsen', 'Praten',
  'Raven', 'Soren', 'Traden', 'Urben', 'Valen', 'Warden', 'Yoren', 'Zalen'
];

const EUROPEAN_CITY_SUFFIXES = [
  'burg', 'stadt', 'heim', 'dorf', 'furt', 'haven', 'dam', 'wich',
  'ton', 'ville', 'mark', 'feld', 'stein', 'berg', 'hausen', 'ingen'
];

// Name vocabulary banks - Indian-sounding (Emerging Market)
const INDIAN_REGION_PREFIXES = [
  'Maha', 'Raja', 'Karna', 'Andhra', 'Tamil', 'Gujara', 'Kerala', 'Madhya',
  'Uttar', 'Hima', 'Ganga', 'Yamuna', 'Narmada', 'Krishna'
];

const INDIAN_REGION_SUFFIXES = [
  'puram', 'desh', 'rashtra', 'kshetra', 'nagar', 'bad', 'pur',
  'garh', 'giri', 'puri', 'sthana', 'patna', 'vati', 'pradesh'
];

const INDIAN_CITY_PREFIXES = [
  'Ananda', 'Bharat', 'Chandra', 'Deva', 'Ganga', 'Hima', 'Jaya', 'Krishna',
  'Lakshmi', 'Mitra', 'Nanda', 'Prana', 'Rama', 'Shanti', 'Surya', 'Tejas',
  'Udaya', 'Vara', 'Vijaya', 'Yasha', 'Amrita', 'Bodhi', 'Deepa', 'Kiran'
];

const INDIAN_CITY_SUFFIXES = [
  'pur', 'puram', 'nagar', 'bad', 'garh', 'ganj', 'wadi', 'durg',
  'palli', 'patna', 'kota', 'gram', 'vati', 'pura', 'varam', 'khand'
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
  'Pure', 'Fresh', 'Soft', 'Silk', 'Velvet', 'Aura', 'Glow',
  'Radiant', 'Essence', 'Bliss', 'Luxe', 'Gentle', 'Smooth', 'Natural', 'Organic', 'Calm'
];

const PERSONAL_CARE_SUFFIXES = [
  'Care', 'Touch', 'Dew', 'Mist', 'Bloom', 'Shine', 'Wave',
  'Breeze', 'Clean', 'Shield', 'Guard', 'Protect', 'Renew', 'Sense', 'Grace', 'Zen'
];

const NUTRITION_PREFIXES = [
  'Vita', 'Nutri', 'Energy', 'Power', 'Super', 'Ultra', 'Mega', 'Turbo',
  'Peak', 'Core', 'Apex', 'Active', 'Dynamic', 'Strong', 'Force', 'Vital'
];

const NUTRITION_SUFFIXES = [
  'Fuel', 'Boost', 'Plus', 'Max', 'Pro', 'Charge', 'Surge',
  'Nutrition', 'Health', 'Strength', 'Fit', 'Performance', 'Build', 'Edge', 'Zone', 'Drive'
];

// Company name vocabulary
const COMPANY_PREFIXES = [
  'Bright', 'Nova', 'Alpha', 'Apex', 'Crown', 'Summit', 'Prime', 'Elite',
  'Global', 'Unity', 'Stellar', 'Nexus', 'Horizon', 'Pinnacle', 'Vertex', 'Zenith',
  'Cascade', 'Aurora', 'Titan', 'Omega', 'Vista', 'Quantum', 'Crystal', 'Phoenix'
];

const COMPANY_SUFFIXES = [
  'side', 'star', 'corp', 'group', 'world', 'global', 'industries', 'solutions',
  'ventures', 'enterprises', 'holdings', 'partners', 'systems', 'brands', 'products', 'works'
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

// Generate region name based on market type
function generateRegionName(rng: () => number, used: Set<string>, marketType: 'developed' | 'emerging'): string {
  const prefixes = marketType === 'developed' ? EUROPEAN_REGION_PREFIXES : INDIAN_REGION_PREFIXES;
  const suffixes = marketType === 'developed' ? EUROPEAN_REGION_SUFFIXES : INDIAN_REGION_SUFFIXES;
  
  let name = '';
  let attempts = 0;
  while ((!name || used.has(name)) && attempts < 100) {
    const prefix = prefixes[Math.floor(rng() * prefixes.length)];
    const suffix = suffixes[Math.floor(rng() * suffixes.length)];
    name = prefix + suffix;
    attempts++;
  }
  used.add(name);
  return name;
}

// Generate city name based on market type
function generateCityName(rng: () => number, used: Set<string>, marketType: 'developed' | 'emerging'): string {
  const prefixes = marketType === 'developed' ? EUROPEAN_CITY_PREFIXES : INDIAN_CITY_PREFIXES;
  const suffixes = marketType === 'developed' ? EUROPEAN_CITY_SUFFIXES : INDIAN_CITY_SUFFIXES;
  
  let name = '';
  let attempts = 0;
  while ((!name || used.has(name)) && attempts < 100) {
    const prefix = prefixes[Math.floor(rng() * prefixes.length)];
    const suffix = suffixes[Math.floor(rng() * suffixes.length)];
    name = prefix + suffix;
    attempts++;
  }
  used.add(name);
  return name;
}

// Generate location name by type (using city/town names)
function generateLocationName(
  rng: () => number,
  type: 'factory' | 'hub' | 'depot',
  used: Set<string>,
  marketType: 'developed' | 'emerging'
): string {
  // All locations use city/town names regardless of type
  return generateCityName(rng, used, marketType);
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
    
    // Prevent identical prefix and suffix (e.g., avoid "PowerPower")
    if (prefix === suffix) {
      attempts++;
      continue;
    }
    
    name = prefix + suffix;
    attempts++;
  }
  used.add(name);
  return name;
}

// Generate company name
function generateCompanyName(rng: () => number, used: Set<string>): string {
  let name = '';
  let attempts = 0;
  
  while ((!name || used.has(name)) && attempts < 100) {
    const prefix = COMPANY_PREFIXES[Math.floor(rng() * COMPANY_PREFIXES.length)];
    const suffix = COMPANY_SUFFIXES[Math.floor(rng() * COMPANY_SUFFIXES.length)];
    
    // Capitalize suffix for proper company name format
    const capitalizedSuffix = suffix.charAt(0).toUpperCase() + suffix.slice(1);
    name = prefix + capitalizedSuffix;
    attempts++;
  }
  used.add(name);
  return name + ' Corporation';
}

export interface GeneratedNames {
  companyName: string;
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
  
  // Generate company name
  const companyName = generateCompanyName(rng, usedNames);
  
  // Generate 2 regions
  const regions = [
    {
      name: generateRegionName(rng, usedNames, 'developed'),
      capital: generateCityName(rng, usedNames, 'developed'),
      marketType: 'developed' as const
    },
    {
      name: generateRegionName(rng, usedNames, 'emerging'),
      capital: generateCityName(rng, usedNames, 'emerging'),
      marketType: 'emerging' as const
    }
  ];
  
  // Generate 6 factories (3 Personal Care, 3 Nutrition)
  // Distribute across regions matching network diagram
  const factories = [
    // Region 0 (Developed): 2 Personal Care, 1 Nutrition
    { name: generateLocationName(rng, 'factory', usedNames, 'developed'), regionIndex: 0, productsCategory: 'Personal Care' as const },
    { name: generateLocationName(rng, 'factory', usedNames, 'developed'), regionIndex: 0, productsCategory: 'Personal Care' as const },
    { name: generateLocationName(rng, 'factory', usedNames, 'developed'), regionIndex: 0, productsCategory: 'Nutrition' as const },
    // Region 1 (Emerging): 2 Personal Care, 1 Nutrition
    { name: generateLocationName(rng, 'factory', usedNames, 'emerging'), regionIndex: 1, productsCategory: 'Personal Care' as const },
    { name: generateLocationName(rng, 'factory', usedNames, 'emerging'), regionIndex: 1, productsCategory: 'Personal Care' as const },
    { name: generateLocationName(rng, 'factory', usedNames, 'emerging'), regionIndex: 1, productsCategory: 'Nutrition' as const }
  ];
  
  // Generate 3 hubs: 1 in Developed (shared), 2 in Emerging (shared)
  const hubs = [
    { name: generateLocationName(rng, 'hub', usedNames, 'developed'), regionIndex: 0 },
    { name: generateLocationName(rng, 'hub', usedNames, 'emerging'), regionIndex: 1 },
    { name: generateLocationName(rng, 'hub', usedNames, 'emerging'), regionIndex: 1 }
  ];
  
  // Generate 6 depots (3 per region)
  const depots = [
    { name: generateLocationName(rng, 'depot', usedNames, 'developed'), regionIndex: 0 },
    { name: generateLocationName(rng, 'depot', usedNames, 'developed'), regionIndex: 0 },
    { name: generateLocationName(rng, 'depot', usedNames, 'developed'), regionIndex: 0 },
    { name: generateLocationName(rng, 'depot', usedNames, 'emerging'), regionIndex: 1 },
    { name: generateLocationName(rng, 'depot', usedNames, 'emerging'), regionIndex: 1 },
    { name: generateLocationName(rng, 'depot', usedNames, 'emerging'), regionIndex: 1 }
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
    companyName,
    regions,
    factories,
    hubs,
    depots,
    products
  };
}
