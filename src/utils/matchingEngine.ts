export type Coordinates = [number, number]; // [lat, lng]

export type LanguageCode = 'en' | 'hi' | 'or';

export type SpoilageUrgency = 'critical' | 'moderate' | 'low';

export type ProduceCategory = 'vegetable' | 'fruit' | 'grocery';

export type CropId =
  | 'tomatoes'
  | 'brinjal'
  | 'paddy'
  | 'onion'
  | 'greens'
  | 'milk'
  | 'potato'
  | 'okra'
  | 'mango'
  | 'banana'
  | 'papaya'
  | 'pulses'
  | 'spices'
  | 'grocery_pack';

export interface Village {
  id: string;
  name: string;
  localName: Record<LanguageCode, string>;
  block: string;
  coords: Coordinates;
  corridorTag: string;
}

export interface MandiHub {
  id: string;
  name: string;
  shortName: string;
  type: 'mandi' | 'cold-storage';
  coords: Coordinates;
}

export interface CropMeta {
  id: CropId;
  category: ProduceCategory;
  emoji: string;
  urgency: SpoilageUrgency;
  spoilageWeight: number;
  countdownLabel: Record<LanguageCode, string>;
  defaultPickupWindow: string;
  names: Record<LanguageCode, string>;
  keywords: string[];
}

export interface SellerProfile {
  sellerName: string;
  farmOrStoreName: string;
  address: string;
  villageId: string;
}

export interface CustomDriverInput {
  driverName: string;
  vehicleModel: string;
  plateNumber: string;
  departureWindow: string;
  corridorId: 'pipili-bbsr' | 'khordha-bbsr' | 'bbsr-khordha';
  maxCapacityKg: number;
}

export interface FarmerLoadInput {
  id?: string;
  farmerName?: string;
  storeAddress?: string;
  category?: ProduceCategory;
  customItemName?: string;
  cropId: CropId;
  weightKg: number;
  villageId: string;
  destinationHubId?: string;
  pickupWindow?: string;
  rawTranscript?: string;
  language?: LanguageCode;
}

export interface PooledLoad {
  id: string;
  farmerName: string;
  storeAddress?: string;
  category: ProduceCategory;
  customItemName?: string;
  cropId: CropId;
  weightKg: number;
  villageId: string;
  destinationHubId: string;
  urgency: SpoilageUrgency;
  spoilageWeight: number;
  pickupWindow: string;
  rawTranscript: string;
  language: LanguageCode;
  truckId: string;
  marginalDetourKm: number;
  soloAutoFare: number;
  initialSplitFare: number;
  splitFare: number;
  savingsPercent: number;
  fareDropFromInitial: number;
  timestamp: string;
}

export interface BackhaulTruck {
  id: string;
  plateNumber: string;
  name: string;
  driverName: string;
  vehicleModel: string;
  originName: string;
  originCoords: Coordinates;
  destinationHubId: string;
  destinationName: string;
  destinationCoords: Coordinates;
  maxCapacityKg: number;
  /** Unmatched empty return waypoints along the highway corridor */
  baseReturnRoute: Coordinates[];
  /** Active route waypoints (updates to curve through matched villages) */
  activeRoute: Coordinates[];
  baseEmptyKm: number;
  detourKm: number;
  currentLoadKg: number;
  fillPercent: number;
  pooledLoads: PooledLoad[];
  driverExtraEarnings: number;
  driverAccepted: boolean;
  departureWindow: string;
  isCustomDriver?: boolean;
}

export interface MatchResult {
  matched: boolean;
  reason?: string;
  matchedTruck?: BackhaulTruck;
  matchedLoad?: PooledLoad;
  updatedTrucks: BackhaulTruck[];
  /** Map of previously pooled loadId -> new lowered splitFare */
  fareUpdates: Record<string, { previousFare: number; newFare: number }>;
}

export interface CorridorKPIs {
  totalPooledWeightKg: number;
  avgCostSavedPercent: number;
  emptyBackhaulKmSaved: number;
  activeTrucksCount: number;
  totalLoadsCount: number;
  totalDriverExtraIncome: number;
}

// ─── Pre-Seeded Hubs (Bhubaneswar / Khordha Corridor, Odisha) ────────────────

export const MANDI_HUBS: MandiHub[] = [
  {
    id: 'hub-bbsr-mandi',
    name: 'Bhubaneswar Wholesale Mandi (Aiginia)',
    shortName: 'BBSR Mandi',
    type: 'mandi',
    coords: [20.2585, 85.7925],
  },
  {
    id: 'hub-khordha-cold',
    name: 'Khordha Cold-Storage & Block Mandi',
    shortName: 'Khordha Cold Hub',
    type: 'cold-storage',
    coords: [20.1835, 85.6215],
  },
];

// ─── 4 Pre-Seeded Rural Villages along the NH-16 / NH-316 Corridor ───────────

export const RURAL_VILLAGES: Village[] = [
  {
    id: 'vil-pipili',
    name: 'Pipili',
    localName: { en: 'Pipili', hi: 'पिपिली', or: 'ପିପିଲି' },
    block: 'Pipili Block · NH-316',
    coords: [20.1145, 85.8305],
    corridorTag: 'NH-316 South',
  },
  {
    id: 'vil-delang',
    name: 'Delang',
    localName: { en: 'Delang', hi: 'डेलांग', or: 'ଡେଲାଙ୍ଗ' },
    block: 'Delang Block · Daya Link',
    coords: [20.0725, 85.7685],
    corridorTag: 'Daya–Pipili Link',
  },
  {
    id: 'vil-jatni',
    name: 'Jatni',
    localName: { en: 'Jatni', hi: 'जटनी', or: 'ଜଟଣୀ' },
    block: 'Jatni Block · Khordha Rd',
    coords: [20.1615, 85.7085],
    corridorTag: 'Khordha–BBSR Link',
  },
  {
    id: 'vil-mendhasal',
    name: 'Mendhasal',
    localName: { en: 'Mendhasal', hi: 'मेंधासाल', or: 'ମେଣ୍ଢାଶାଳ' },
    block: 'Bhubaneswar Rural · NH-16',
    coords: [20.2365, 85.6965],
    corridorTag: 'NH-16 West',
  },
];

// ─── Crop Catalog with Spoilage Priority Weights ─────────────────────────────

export const CROP_CATALOG: Record<CropId, CropMeta> = {
  tomatoes: {
    id: 'tomatoes',
    category: 'vegetable',
    emoji: '🍅',
    urgency: 'critical',
    spoilageWeight: 1.5,
    countdownLabel: {
      en: 'Critical · <2h heat risk',
      hi: 'अति आवश्यक · <2 घंटे',
      or: 'ଜରୁରୀ · <୨ ଘଣ୍ଟା',
    },
    defaultPickupWindow: '5:50 AM',
    names: { en: 'Tomatoes', hi: 'टमाटर', or: 'ଟମାଟୋ' },
    keywords: ['tomato', 'tomatoes', 'tamatar', 'टमाटर', 'ଟମାଟୋ', 'ବିଲାତି'],
  },
  greens: {
    id: 'greens',
    category: 'vegetable',
    emoji: '🥬',
    urgency: 'critical',
    spoilageWeight: 1.55,
    countdownLabel: {
      en: 'Critical · <2h wilt risk',
      hi: 'अति आवश्यक · <2 घंटे',
      or: 'ଜରୁରୀ · <୨ ଘଣ୍ଟା',
    },
    defaultPickupWindow: '5:45 AM',
    names: { en: 'Leafy Greens', hi: 'हरी साग', or: 'ଶାଗ' },
    keywords: ['green', 'greens', 'spinach', 'palak', 'saag', 'साग', 'पालक', 'ଶାଗ'],
  },
  milk: {
    id: 'milk',
    category: 'grocery',
    emoji: '🥛',
    urgency: 'critical',
    spoilageWeight: 1.6,
    countdownLabel: {
      en: 'Critical · <90m chill',
      hi: 'अति आवश्यक · <90 मिनट',
      or: 'ଜରୁରୀ · <୯୦ ମିନିଟ୍',
    },
    defaultPickupWindow: '5:40 AM',
    names: { en: 'Fresh Milk', hi: 'ताज़ा दूध', or: 'ତାଜା କ୍ଷୀର' },
    keywords: ['milk', 'doodh', 'khira', 'दूध', 'କ୍ଷୀର'],
  },
  brinjal: {
    id: 'brinjal',
    category: 'vegetable',
    emoji: '🍆',
    urgency: 'moderate',
    spoilageWeight: 1.15,
    countdownLabel: {
      en: 'Moderate · <3h window',
      hi: 'मध्यम · <3 घंटे',
      or: 'ମଧ୍ୟମ · <୩ ଘଣ୍ଟା',
    },
    defaultPickupWindow: '6:20 AM',
    names: { en: 'Brinjal', hi: 'बैंगन', or: 'ବାଇଗଣ' },
    keywords: ['brinjal', 'eggplant', 'baingan', 'baigana', 'बैंगन', 'ବାଇଗଣ'],
  },
  okra: {
    id: 'okra',
    category: 'vegetable',
    emoji: '🫛',
    urgency: 'moderate',
    spoilageWeight: 1.18,
    countdownLabel: {
      en: 'Moderate · <3h window',
      hi: 'मध्यम · <3 घंटे',
      or: 'ମଧ୍ୟମ · <୩ ଘଣ୍ଟା',
    },
    defaultPickupWindow: '6:25 AM',
    names: { en: 'Okra / Bhindi', hi: 'भिंडी', or: 'ଭେଣ୍ଡି' },
    keywords: ['okra', 'bhindi', 'bhendi', 'भिंडी', 'ଭେଣ୍ଡି'],
  },
  mango: {
    id: 'mango',
    category: 'fruit',
    emoji: '🥭',
    urgency: 'critical',
    spoilageWeight: 1.45,
    countdownLabel: {
      en: 'Critical · <2h ripe risk',
      hi: 'अति आवश्यक · <2 घंटे',
      or: 'ଜରୁରୀ · <୨ ଘଣ୍ଟା',
    },
    defaultPickupWindow: '5:55 AM',
    names: { en: 'Mangoes', hi: 'आम', or: 'ଆମ୍ବ' },
    keywords: ['mango', 'mangoes', 'aam', 'amba', 'आम', 'ଆମ୍ବ'],
  },
  banana: {
    id: 'banana',
    category: 'fruit',
    emoji: '🍌',
    urgency: 'moderate',
    spoilageWeight: 1.2,
    countdownLabel: {
      en: 'Moderate · <3h window',
      hi: 'मध्यम · <3 घंटे',
      or: 'ମଧ୍ୟମ · <୩ ଘଣ୍ଟା',
    },
    defaultPickupWindow: '6:15 AM',
    names: { en: 'Bananas', hi: 'केला', or: 'କଦଳୀ' },
    keywords: ['banana', 'bananas', 'kela', 'kadali', 'केला', 'କଦଳୀ'],
  },
  papaya: {
    id: 'papaya',
    category: 'fruit',
    emoji: '🍈',
    urgency: 'moderate',
    spoilageWeight: 1.22,
    countdownLabel: {
      en: 'Moderate · <3h window',
      hi: 'मध्यम · <3 घंटे',
      or: 'ମଧ୍ୟମ · <୩ ଘଣ୍ଟା',
    },
    defaultPickupWindow: '6:20 AM',
    names: { en: 'Papaya / Guava', hi: 'पपीता / अमरूद', or: 'ଅମୃତଭଣ୍ଡା' },
    keywords: ['papaya', 'guava', 'fruit', 'fruits', 'पपीता', 'फल', 'ଫଳ'],
  },
  paddy: {
    id: 'paddy',
    category: 'grocery',
    emoji: '🌾',
    urgency: 'low',
    spoilageWeight: 0.85,
    countdownLabel: {
      en: 'Stable · Dry Grain',
      hi: 'स्थिर · सूखा अनाज',
      or: 'ସ୍ଥିର · ଶୁଖିଲା ଧାନ',
    },
    defaultPickupWindow: '7:00 AM',
    names: { en: 'Paddy / Rice', hi: 'धान / चावल', or: 'ଧାନ / ଚାଉଳ' },
    keywords: ['paddy', 'rice', 'grain', 'dhan', 'dhana', 'धान', 'अनाज', 'ଧାନ'],
  },
  onion: {
    id: 'onion',
    category: 'vegetable',
    emoji: '🧅',
    urgency: 'low',
    spoilageWeight: 0.9,
    countdownLabel: {
      en: 'Stable · Dry Produce',
      hi: 'स्थिर · प्याज',
      or: 'ସ୍ଥିର · ପିଆଜ',
    },
    defaultPickupWindow: '6:50 AM',
    names: { en: 'Onions', hi: 'प्याज', or: 'ପିଆଜ' },
    keywords: ['onion', 'onions', 'pyaz', 'piaja', 'प्याज', 'ପିଆଜ'],
  },
  potato: {
    id: 'potato',
    category: 'vegetable',
    emoji: '🥔',
    urgency: 'low',
    spoilageWeight: 0.88,
    countdownLabel: {
      en: 'Stable · Dry Produce',
      hi: 'स्थिर · आलू',
      or: 'ସ୍ଥିର · ଆଳୁ',
    },
    defaultPickupWindow: '6:55 AM',
    names: { en: 'Potatoes', hi: 'आलू', or: 'ଆଳୁ' },
    keywords: ['potato', 'potatoes', 'aloo', 'alu', 'आलू', 'ଆଳୁ'],
  },
  pulses: {
    id: 'pulses',
    category: 'grocery',
    emoji: '🫘',
    urgency: 'low',
    spoilageWeight: 0.85,
    countdownLabel: {
      en: 'Stable · Dry Grocery',
      hi: 'स्थिर · दाल / किराना',
      or: 'ସ୍ଥିର · ଡାଲି',
    },
    defaultPickupWindow: '7:05 AM',
    names: { en: 'Pulses / Dal', hi: 'दाल / दलहन', or: 'ଡାଲି' },
    keywords: ['dal', 'dahl', 'pulse', 'pulses', 'lentil', 'दाल', 'ଡାଲି'],
  },
  spices: {
    id: 'spices',
    category: 'grocery',
    emoji: '🌶️',
    urgency: 'low',
    spoilageWeight: 0.88,
    countdownLabel: {
      en: 'Stable · Spices & Oil',
      hi: 'स्थिर · मसाले / तेल',
      or: 'ସ୍ଥିର · ମସଲା',
    },
    defaultPickupWindow: '7:10 AM',
    names: { en: 'Spices & Oil', hi: 'मसाले और तेल', or: 'ମସଲା ଓ ତେଲ' },
    keywords: ['spice', 'spices', 'turmeric', 'chilli', 'oil', 'मसाला', 'ମସଲା'],
  },
  grocery_pack: {
    id: 'grocery_pack',
    category: 'grocery',
    emoji: '🛒',
    urgency: 'low',
    spoilageWeight: 0.86,
    countdownLabel: {
      en: 'Stable · Mixed Grocery',
      hi: 'स्थिर · किराना सामान',
      or: 'ସ୍ଥିର · ଗ୍ରୋସରୀ',
    },
    defaultPickupWindow: '7:00 AM',
    names: { en: 'Mixed Grocery', hi: 'किराना सामान', or: 'ଗ୍ରୋସରୀ ସାମଗ୍ରୀ' },
    keywords: ['grocery', 'groceries', 'kirana', 'ration', 'किराना', 'ଗ୍ରୋସରୀ'],
  },
};

// ─── Haversine Distance Utility (km) ─────────────────────────────────────────

const EARTH_RADIUS_KM = 6371;
const RURAL_ROAD_FACTOR = 1.18; // Realistic road tortuosity factor along Odisha block roads

export function haversineKm(a: Coordinates, b: Coordinates): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const lat1 = toRad(a[0]);
  const lat2 = toRad(b[0]);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);

  const h =
    sinDLat * sinDLat +
    Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;

  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return EARTH_RADIUS_KM * c;
}

export function routeDistanceKm(points: Coordinates[]): number {
  let total = 0;
  for (let i = 0; i < points.length - 1; i++) {
    total += haversineKm(points[i], points[i + 1]) * RURAL_ROAD_FACTOR;
  }
  return Number(total.toFixed(2));
}

/**
 * Finds the best insertion position for a village pickup coordinate along an
 * existing polyline (between origin and destination) that minimizes extra road km.
 */
function insertWaypointMinDetour(
  route: Coordinates[],
  pickup: Coordinates
): { newRoute: Coordinates[]; addedKm: number } {
  // Check if the exact village coordinate is already on the route
  const alreadyVisited = route.some(
    (pt) => haversineKm(pt, pickup) < 0.25
  );
  if (alreadyVisited) {
    return { newRoute: [...route], addedKm: 0.4 }; // Minor farm-gate lane stop
  }

  let bestIndex = 1;
  let minAddedKm = Infinity;

  for (let i = 0; i < route.length - 1; i++) {
    const segBefore = haversineKm(route[i], route[i + 1]) * RURAL_ROAD_FACTOR;
    const segAfter =
      (haversineKm(route[i], pickup) + haversineKm(pickup, route[i + 1])) *
      RURAL_ROAD_FACTOR;
    const added = Math.max(0.5, segAfter - segBefore);

    if (added < minAddedKm) {
      minAddedKm = added;
      bestIndex = i + 1;
    }
  }

  const newRoute = [
    ...route.slice(0, bestIndex),
    pickup,
    ...route.slice(bestIndex),
  ];

  return {
    newRoute,
    addedKm: Number(minAddedKm.toFixed(1)),
  };
}

// ─── Seed Factory for 3 Returning Empty Mini-Trucks ──────────────────────────

export function createInitialTrucks(): BackhaulTruck[] {
  const bbsr = MANDI_HUBS[0];
  const khordha = MANDI_HUBS[1];

  const route1: Coordinates[] = [
    [20.0485, 85.7920], // Sakhigopal / South Delang drop point
    [20.1160, 85.8220], // NH-316 Pipili bypass
    [20.1890, 85.8140], // Uttara Chhak
    bbsr.coords,
  ];

  const route2: Coordinates[] = [
    khordha.coords,
    [20.1720, 85.7020], // Jatni Bypass
    [20.2280, 85.7340], // Pitapalli / NH-16
    bbsr.coords,
  ];

  const route3: Coordinates[] = [
    bbsr.coords,
    [20.2380, 85.7140], // Mendhasal link
    [20.1940, 85.6620], // Khordha Industrial Approach
    khordha.coords,
  ];

  return [
    {
      id: 'truck-1',
      plateNumber: 'OD-02-BH-4821',
      name: 'Kalia Tata Ace',
      driverName: 'Bikram Sahoo',
      vehicleModel: 'Tata Ace Gold',
      originName: 'Sakhigopal Drop (Empty Return)',
      originCoords: route1[0],
      destinationHubId: bbsr.id,
      destinationName: bbsr.shortName,
      destinationCoords: bbsr.coords,
      maxCapacityKg: 500,
      baseReturnRoute: route1,
      activeRoute: route1,
      baseEmptyKm: routeDistanceKm(route1),
      detourKm: 0,
      currentLoadKg: 0,
      fillPercent: 0,
      pooledLoads: [],
      driverExtraEarnings: 0,
      driverAccepted: false,
      departureWindow: '5:45 – 6:30 AM',
    },
    {
      id: 'truck-2',
      plateNumber: 'OD-02-KH-7194',
      name: 'Bapi Bolero Pik-Up',
      driverName: 'Ramesh Swain',
      vehicleModel: 'Mahindra Bolero Pik-Up',
      originName: 'Khordha Town (Empty Return)',
      originCoords: route2[0],
      destinationHubId: bbsr.id,
      destinationName: bbsr.shortName,
      destinationCoords: bbsr.coords,
      maxCapacityKg: 650,
      baseReturnRoute: route2,
      activeRoute: route2,
      baseEmptyKm: routeDistanceKm(route2),
      detourKm: 0,
      currentLoadKg: 0,
      fillPercent: 0,
      pooledLoads: [],
      driverExtraEarnings: 0,
      driverAccepted: false,
      departureWindow: '6:00 – 6:50 AM',
    },
    {
      id: 'truck-3',
      plateNumber: 'OD-02-PL-3309',
      name: 'Surya Dost+ Cold Link',
      driverName: 'Prakash Mohanty',
      vehicleModel: 'Ashok Leyland Dost+',
      originName: 'BBSR Depot (Empty Return)',
      originCoords: route3[0],
      destinationHubId: khordha.id,
      destinationName: khordha.shortName,
      destinationCoords: khordha.coords,
      maxCapacityKg: 600,
      baseReturnRoute: route3,
      activeRoute: route3,
      baseEmptyKm: routeDistanceKm(route3),
      detourKm: 0,
      currentLoadKg: 0,
      fillPercent: 0,
      pooledLoads: [],
      driverExtraEarnings: 0,
      driverAccepted: false,
      departureWindow: '6:15 – 7:10 AM',
    },
  ];
}

export function createCustomDriverTruck(input: CustomDriverInput): BackhaulTruck {
  const bbsr = MANDI_HUBS[0];
  const khordha = MANDI_HUBS[1];

  const corridorRoutes: Record<
    CustomDriverInput['corridorId'],
    {
      originName: string;
      destinationHub: MandiHub;
      route: Coordinates[];
    }
  > = {
    'pipili-bbsr': {
      originName: 'Sakhigopal / Pipili Return',
      destinationHub: bbsr,
      route: [
        [20.0485, 85.792],
        [20.116, 85.822],
        [20.189, 85.814],
        bbsr.coords,
      ],
    },
    'khordha-bbsr': {
      originName: 'Khordha Town Return',
      destinationHub: bbsr,
      route: [
        khordha.coords,
        [20.172, 85.702],
        [20.228, 85.734],
        bbsr.coords,
      ],
    },
    'bbsr-khordha': {
      originName: 'BBSR Depot Return',
      destinationHub: khordha,
      route: [
        bbsr.coords,
        [20.238, 85.714],
        [20.194, 85.662],
        khordha.coords,
      ],
    },
  };

  const chosen = corridorRoutes[input.corridorId];
  const firstWord = input.driverName.trim().split(/\s+/)[0] || 'My';
  const shortModel = input.vehicleModel.split(' ').slice(0, 2).join(' ');

  return {
    id: `truck-custom-${Date.now()}`,
    plateNumber: input.plateNumber.trim().toUpperCase() || 'OD-02-NEW-0001',
    name: `${firstWord}'s ${shortModel}`,
    driverName: input.driverName.trim(),
    vehicleModel: input.vehicleModel,
    originName: chosen.originName,
    originCoords: chosen.route[0],
    destinationHubId: chosen.destinationHub.id,
    destinationName: chosen.destinationHub.shortName,
    destinationCoords: chosen.destinationHub.coords,
    maxCapacityKg: input.maxCapacityKg,
    baseReturnRoute: chosen.route,
    activeRoute: chosen.route,
    baseEmptyKm: routeDistanceKm(chosen.route),
    detourKm: 0,
    currentLoadKg: 0,
    fillPercent: 0,
    pooledLoads: [],
    driverExtraEarnings: 0,
    driverAccepted: false,
    departureWindow: input.departureWindow.trim() || '6:00 – 7:00 AM',
    isCustomDriver: true,
  };
}

// ─── Economics & Dynamic Split-Fare Engine ───────────────────────────────────

/**
 * Computes baseline solo auto-rickshaw / mini-auto fare from village to hub.
 */
export function calculateSoloAutoFare(
  villageCoords: Coordinates,
  hubCoords: Coordinates,
  weightKg: number
): number {
  const directRoadKm = haversineKm(villageCoords, hubCoords) * RURAL_ROAD_FACTOR;
  const baseFare = 150;
  const distanceCharge = directRoadKm * 18.5;
  const weightCharge = weightKg * 0.42;
  return Math.round(baseFare + distanceCharge + weightCharge);
}

/**
 * Recalculates dynamic split fares for ALL farmers pooled onto a truck.
 * Shared fixed backhaul dispatch cost + consolidation efficiency ensures
 * that adding a 2nd or 3rd farmer actively lowers earlier farmers' fares.
 */
function recalculateTruckSplitFares(
  loads: PooledLoad[],
  totalDetourKm: number
): {
  recalculatedLoads: PooledLoad[];
  driverExtraEarnings: number;
  fareUpdates: Record<string, { previousFare: number; newFare: number }>;
} {
  const totalWeightKg = loads.reduce((sum, l) => sum + l.weightKg, 0);

  // Shared backhaul pool economics:
  // Fixed backhaul dispatch (₹190) split across pooled farmers + fuel for detour + weight handling
  const fixedDispatchFee = 190;
  const detourFuelFee = totalDetourKm * 18;
  const weightHandlingFee = totalWeightKg * 0.48;

  // Multi-farmer pooling synergy lowers per-kg handling & coordination overhead
  const consolidationDiscount = Math.min(0.24, Math.max(0, (loads.length - 1) * 0.08));
  const rawPoolCost = (fixedDispatchFee + detourFuelFee + weightHandlingFee) * (1 - consolidationDiscount);
  const totalPoolCost = Math.round(rawPoolCost);

  // Individual share proportional to weight + marginal detour + small base slot
  const weights = loads.map((l) => l.weightKg * 0.65 + l.marginalDetourKm * 14 + 28);
  const totalShareWeight = weights.reduce((sum, w) => sum + w, 0);

  const fareUpdates: Record<string, { previousFare: number; newFare: number }> = {};

  const recalculatedLoads = loads.map((load, idx) => {
    const shareRatio = totalShareWeight > 0 ? weights[idx] / totalShareWeight : 1 / loads.length;
    // Cap split fare at 72% of solo auto fare so backhaul always beats solo auto
    const computedFare = Math.max(
      45,
      Math.min(Math.round(load.soloAutoFare * 0.72), Math.round(totalPoolCost * shareRatio))
    );

    const previousFare = load.splitFare;
    const isExistingLoad = load.initialSplitFare > 0;
    const initialSplitFare = isExistingLoad ? load.initialSplitFare : computedFare;

    if (isExistingLoad && computedFare < previousFare) {
      fareUpdates[load.id] = { previousFare, newFare: computedFare };
    }

    const savingsPercent = Math.max(
      10,
      Math.round(((load.soloAutoFare - computedFare) / load.soloAutoFare) * 100)
    );

    return {
      ...load,
      initialSplitFare,
      splitFare: computedFare,
      savingsPercent,
      fareDropFromInitial: Math.max(0, initialSplitFare - computedFare),
    };
  });

  // Driver keeps 88% of total pooled micro-freight revenue as pure bonus income on return leg
  const totalCollected = recalculatedLoads.reduce((sum, l) => sum + l.splitFare, 0);
  const driverExtraEarnings = Math.round(totalCollected * 0.88);

  return {
    recalculatedLoads,
    driverExtraEarnings,
    fareUpdates,
  };
}

const FARMER_NAMES = [
  'Suresh Jena',
  'Mamina Behera',
  'Kalandi Parida',
  'Bishnu Nayak',
  'Sabita Pradhan',
  'Narayan Dash',
  'Gitanjali Rout',
];

let loadCounter = 0;

export function resetLoadCounter(): void {
  loadCounter = 0;
}

/**
 * Core BackhaulPool matching engine.
 * (1) Checks truck remaining capacity constraints
 * (2) Computes corridor detour distance using Haversine coordinates
 * (3) Applies spoilage priority weight (critical tomatoes/greens vs low paddy/grain)
 * (4) Recalculates dynamic split fares for every farmer on the matched truck
 */
export function matchLoadToBackhaul(
  newLoad: FarmerLoadInput,
  trucks: BackhaulTruck[]
): MatchResult {
  const village = RURAL_VILLAGES.find((v) => v.id === newLoad.villageId) ?? RURAL_VILLAGES[0];
  const crop = CROP_CATALOG[newLoad.cropId] ?? CROP_CATALOG.tomatoes;
  const desiredHubId = newLoad.destinationHubId;

  interface CandidateScore {
    truck: BackhaulTruck;
    newRoute: Coordinates[];
    marginalDetourKm: number;
    score: number;
  }

  const candidates: CandidateScore[] = [];

  for (const truck of trucks) {
    // 1. Capacity constraint check
    const remainingKg = truck.maxCapacityKg - truck.currentLoadKg;
    if (remainingKg < newLoad.weightKg) {
      continue;
    }

    // 2. Corridor detour calculation via Haversine coordinates
    const { newRoute, addedKm } = insertWaypointMinDetour(truck.activeRoute, village.coords);

    // Reject extreme detours (> 14 km off corridor)
    if (addedKm > 14) {
      continue;
    }

    // Hub preference penalty if farmer explicitly requested cold storage vs wholesale mandi
    const hubMismatchPenalty =
      desiredHubId && desiredHubId !== truck.destinationHubId ? 5.5 : 0;

    // 3. Spoilage priority weighting:
    // Critical perishables strongly prefer minimal detour & earliest truck,
    // while consolidation bonus rewards pooling onto an already-active corridor nearby.
    const poolingAffinityBonus =
      truck.pooledLoads.length > 0 && addedKm <= 5.5 ? 2.4 : 0;

    // Lower score = better match
    const score =
      addedKm * crop.spoilageWeight + hubMismatchPenalty - poolingAffinityBonus;

    candidates.push({
      truck,
      newRoute,
      marginalDetourKm: addedKm,
      score,
    });
  }

  if (candidates.length === 0) {
    return {
      matched: false,
      reason: 'No returning mini-truck has enough capacity within corridor detour limits.',
      updatedTrucks: trucks,
      fareUpdates: {},
    };
  }

  // Pick lowest-cost (best) candidate
  candidates.sort((a, b) => a.score - b.score);
  const best = candidates[0];

  loadCounter += 1;
  const loadId = newLoad.id ?? `load-${loadCounter}`;
  const farmerName =
    newLoad.farmerName ?? FARMER_NAMES[(loadCounter - 1) % FARMER_NAMES.length];

  const hubCoords = best.truck.destinationCoords;
  const soloAutoFare = calculateSoloAutoFare(village.coords, hubCoords, newLoad.weightKg);

  const pendingLoad: PooledLoad = {
    id: loadId,
    farmerName,
    storeAddress: newLoad.storeAddress,
    category: newLoad.category ?? crop.category,
    customItemName: newLoad.customItemName,
    cropId: crop.id,
    weightKg: newLoad.weightKg,
    villageId: village.id,
    destinationHubId: best.truck.destinationHubId,
    urgency: crop.urgency,
    spoilageWeight: crop.spoilageWeight,
    pickupWindow: newLoad.pickupWindow ?? crop.defaultPickupWindow,
    rawTranscript:
      newLoad.rawTranscript ??
      `${newLoad.weightKg} kg ${newLoad.customItemName ?? crop.names.en}, ${village.name} to ${best.truck.destinationName}`,
    language: newLoad.language ?? 'en',
    truckId: best.truck.id,
    marginalDetourKm: best.marginalDetourKm,
    soloAutoFare,
    initialSplitFare: 0,
    splitFare: 0,
    savingsPercent: 0,
    fareDropFromInitial: 0,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };

  const newTotalDetourKm = Number(
    (best.truck.detourKm + best.marginalDetourKm).toFixed(1)
  );
  const combinedLoads = [...best.truck.pooledLoads, pendingLoad];

  // 4. Recalculate dynamic split fares for all farmers on this truck
  const { recalculatedLoads, driverExtraEarnings, fareUpdates } =
    recalculateTruckSplitFares(combinedLoads, newTotalDetourKm);

  const matchedLoad = recalculatedLoads[recalculatedLoads.length - 1];
  const newLoadKg = best.truck.currentLoadKg + newLoad.weightKg;
  const fillPercent = Math.min(
    100,
    Math.round((newLoadKg / best.truck.maxCapacityKg) * 100)
  );

  const updatedMatchedTruck: BackhaulTruck = {
    ...best.truck,
    activeRoute: best.newRoute,
    detourKm: newTotalDetourKm,
    currentLoadKg: newLoadKg,
    fillPercent,
    pooledLoads: recalculatedLoads,
    driverExtraEarnings,
  };

  const updatedTrucks = trucks.map((t) =>
    t.id === updatedMatchedTruck.id ? updatedMatchedTruck : t
  );

  return {
    matched: true,
    matchedTruck: updatedMatchedTruck,
    matchedLoad,
    updatedTrucks,
    fareUpdates,
  };
}

// ─── Natural Language Multilingual Parser ────────────────────────────────────

let fallbackVillageIndex = 0;

export function resetParserState(): void {
  fallbackVillageIndex = 0;
}

export function parseFarmerMessage(
  text: string,
  language: LanguageCode
): FarmerLoadInput {
  const lower = text.toLowerCase();

  // Extract weight in kg (supports English/Hindi/Odia digits & quintals)
  const normalizedDigits = lower
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966))
    .replace(/[୦-୯]/g, (d) => String(d.charCodeAt(0) - 0x0b66));

  let weightKg = 60;
  const quintalMatch = normalizedDigits.match(/(\d+(?:\.\d+)?)\s*(?:q|quintal|क्विंटल|କ୍ୱିଣ୍ଟାଲ)/i);
  const kgMatch = normalizedDigits.match(/(\d+(?:\.\d+)?)\s*(?:kg|kilo|kilos|kilogram|किलो|केजी|କେଜି|କିଲୋ)?/i);

  if (quintalMatch) {
    weightKg = Math.round(parseFloat(quintalMatch[1]) * 100);
  } else if (kgMatch) {
    const parsed = Math.round(parseFloat(kgMatch[1]));
    if (parsed >= 5 && parsed <= 500) {
      weightKg = parsed;
    }
  }

  // Detect crop
  let cropId: CropId = 'onion';
  for (const meta of Object.values(CROP_CATALOG)) {
    if (meta.keywords.some((kw) => normalizedDigits.includes(kw.toLowerCase()))) {
      cropId = meta.id;
      break;
    }
  }

  // Detect village
  let villageId: string | undefined;
  const villageAliases: Record<string, string[]> = {
    'vil-pipili': ['pipili', 'pipli', 'पिपिली', 'ପିପିଲି'],
    'vil-delang': ['delang', 'delanga', 'डेलांग', 'ଡେଲାଙ୍ଗ'],
    'vil-jatni': ['jatni', 'jatani', 'जटनी', 'ଜଟଣୀ'],
    'vil-mendhasal': ['mendhasal', 'mendhasala', 'khordha', 'मेंधासाल', 'ମେଣ୍ଢାଶାଳ'],
  };

  for (const [vId, aliases] of Object.entries(villageAliases)) {
    if (aliases.some((alias) => normalizedDigits.includes(alias))) {
      villageId = vId;
      break;
    }
  }

  if (!villageId) {
    // Smartly cycle villages when user types shorthand like "50 kg onion"
    villageId = RURAL_VILLAGES[fallbackVillageIndex % RURAL_VILLAGES.length].id;
    fallbackVillageIndex += 1;
  }

  // Detect cold-storage destination request
  const wantsColdStorage =
    normalizedDigits.includes('cold') ||
    normalizedDigits.includes('khordha') ||
    normalizedDigits.includes('कोल्ड') ||
    normalizedDigits.includes('ଶୀତଳ');

  // Detect pickup time if provided (e.g. "6 AM", "6:30 am")
  const timeMatch = normalizedDigits.match(/\b(\d{1,2}(?::\d{2})?\s*(?:am|pm))\b/i);
  const pickupWindow = timeMatch ? timeMatch[1].toUpperCase() : undefined;

  return {
    cropId,
    weightKg,
    villageId,
    destinationHubId: wantsColdStorage ? 'hub-khordha-cold' : 'hub-bbsr-mandi',
    pickupWindow,
    rawTranscript: text.trim(),
    language,
  };
}

// ─── Live Corridor KPI Calculator ────────────────────────────────────────────

export function computeCorridorKPIs(trucks: BackhaulTruck[]): CorridorKPIs {
  const allLoads = trucks.flatMap((t) => t.pooledLoads);
  const activeTrucks = trucks.filter((t) => t.pooledLoads.length > 0);

  const totalPooledWeightKg = allLoads.reduce((sum, l) => sum + l.weightKg, 0);

  const totalSoloFare = allLoads.reduce((sum, l) => sum + l.soloAutoFare, 0);
  const totalSplitFare = allLoads.reduce((sum, l) => sum + l.splitFare, 0);
  const avgCostSavedPercent =
    totalSoloFare > 0
      ? Math.round(((totalSoloFare - totalSplitFare) / totalSoloFare) * 100)
      : 0;

  // Empty backhaul km eliminated = sum of empty return legs converted to productive haulage
  // plus avoided solo farmer auto return trips
  const emptyBackhaulKmSaved = Number(
    activeTrucks
      .reduce((sum, truck) => {
        const productiveCorridorKm = Math.max(0, truck.baseEmptyKm - truck.detourKm * 0.25);
        const avoidedSoloKm = truck.pooledLoads.length * 6.5;
        return sum + productiveCorridorKm + avoidedSoloKm;
      }, 0)
      .toFixed(1)
  );

  const totalDriverExtraIncome = activeTrucks.reduce(
    (sum, t) => sum + t.driverExtraEarnings,
    0
  );

  return {
    totalPooledWeightKg,
    avgCostSavedPercent,
    emptyBackhaulKmSaved,
    activeTrucksCount: activeTrucks.length,
    totalLoadsCount: allLoads.length,
    totalDriverExtraIncome,
  };
}
