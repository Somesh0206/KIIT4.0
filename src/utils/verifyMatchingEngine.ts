import {
  createInitialTrucks,
  matchLoadToBackhaul,
  computeCorridorKPIs,
  parseFarmerMessage,
} from './matchingEngine.ts';

console.log('=== BackhaulPool Matching Engine Console Verification ===\n');

let trucks = createInitialTrucks();

// Load 1: 60 kg Tomatoes from Pipili (Critical)
const res1 = matchLoadToBackhaul(
  {
    cropId: 'tomatoes',
    weightKg: 60,
    villageId: 'vil-pipili',
    pickupWindow: '6:00 AM',
  },
  trucks
);

if (!res1.matched || !res1.matchedLoad || !res1.matchedTruck) {
  throw new Error('Load 1 failed to match!');
}

trucks = res1.updatedTrucks;
const firstFarmerInitialFare = res1.matchedLoad.splitFare;

console.log(
  `[Load 1] 60 kg Tomatoes (Pipili) -> ${res1.matchedTruck.name} (${res1.matchedTruck.plateNumber})`
);
console.log(
  `   Detour: +${res1.matchedTruck.detourKm} km | Fill: ${res1.matchedTruck.fillPercent}%`
);
console.log(
  `   Farmer 1 Split Fare: Rs.${firstFarmerInitialFare} vs Solo Auto Rs.${res1.matchedLoad.soloAutoFare} (${res1.matchedLoad.savingsPercent}% saved)\n`
);

// Load 2: 120 kg Brinjal from Delang (Moderate) -> pools onto the same corridor truck!
const res2 = matchLoadToBackhaul(
  {
    cropId: 'brinjal',
    weightKg: 120,
    villageId: 'vil-delang',
    pickupWindow: '6:20 AM',
  },
  trucks
);

if (!res2.matched || !res2.matchedLoad || !res2.matchedTruck) {
  throw new Error('Load 2 failed to match!');
}

trucks = res2.updatedTrucks;
const updatedTruck = trucks.find((t) => t.id === res1.matchedTruck!.id)!;
const firstFarmerAfterPool = updatedTruck.pooledLoads[0].splitFare;

console.log(
  `[Load 2] 120 kg Brinjal (Delang) -> ${res2.matchedTruck.name} (${res2.matchedTruck.plateNumber})`
);
console.log(
  `   Total Detour: +${res2.matchedTruck.detourKm} km | Fill: ${res2.matchedTruck.fillPercent}%`
);
console.log(
  `   Farmer 2 Split Fare: Rs.${res2.matchedLoad.splitFare} vs Solo Auto Rs.${res2.matchedLoad.soloAutoFare} (${res2.matchedLoad.savingsPercent}% saved)`
);
console.log(
  `   Farmer 1 Fare Dynamically Updated: Rs.${firstFarmerInitialFare} -> Rs.${firstFarmerAfterPool} (Dropped by Rs.${firstFarmerInitialFare - firstFarmerAfterPool}!)\n`
);

if (firstFarmerAfterPool >= firstFarmerInitialFare) {
  throw new Error(
    `Expected Farmer 1 fare to drop after Load 2 joined! Initial=${firstFarmerInitialFare}, After=${firstFarmerAfterPool}`
  );
}

// Load 3: Natural language parse test ("50 kg onion")
const parsed = parseFarmerMessage('50 kg onion Jatni', 'en');
const res3 = matchLoadToBackhaul(parsed, trucks);
trucks = res3.updatedTrucks;
console.log(
  `[Load 3 - Parsed "50 kg onion Jatni"] -> crop=${parsed.cropId}, weight=${parsed.weightKg}kg, village=${parsed.villageId} -> matched ${res3.matchedTruck?.name}`
);

const kpis = computeCorridorKPIs(trucks);
console.log('\n[Live Corridor KPIs]', kpis);
console.log('\nPASS: Dynamic split-fare pooling verified successfully!');
