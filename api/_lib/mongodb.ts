import { MongoClient, type Db, type Collection } from 'mongodb';

export interface SellerRecord {
  id: string;
  sellerName: string;
  farmOrStoreName: string;
  address: string;
  villageId: string;
  villageName: string;
  category: 'vegetable' | 'fruit' | 'grocery';
  itemName: string;
  cropId: string;
  weightKg: number;
  pickupWindow: string;
  splitFare?: number;
  soloAutoFare?: number;
  truckId?: string;
  truckName?: string;
  createdAt: string;
}

export interface DriverRecord {
  id: string;
  driverName: string;
  vehicleModel: string;
  plateNumber: string;
  departureWindow: string;
  corridorId: 'pipili-bbsr' | 'khordha-bbsr' | 'bbsr-khordha';
  maxCapacityKg: number;
  driverAccepted: boolean;
  driverExtraEarnings: number;
  isCustomDriver?: boolean;
  createdAt: string;
}

const globalForMongo = globalThis as unknown as {
  __backhaulMongoClient?: MongoClient;
  __backhaulMongoPromise?: Promise<MongoClient>;
  __backhaulFallbackSellers?: SellerRecord[];
  __backhaulFallbackDrivers?: DriverRecord[];
};

const SEEDED_DRIVERS: DriverRecord[] = [
  {
    id: 'truck-1',
    driverName: 'Bikram Sahoo',
    vehicleModel: 'Tata Ace Gold',
    plateNumber: 'OD-02-BH-4821',
    departureWindow: '5:45 – 6:30 AM',
    corridorId: 'pipili-bbsr',
    maxCapacityKg: 500,
    driverAccepted: false,
    driverExtraEarnings: 0,
    isCustomDriver: false,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'truck-2',
    driverName: 'Ramesh Swain',
    vehicleModel: 'Mahindra Bolero Pik-Up',
    plateNumber: 'OD-02-KH-7194',
    departureWindow: '6:00 – 6:50 AM',
    corridorId: 'khordha-bbsr',
    maxCapacityKg: 650,
    driverAccepted: false,
    driverExtraEarnings: 0,
    isCustomDriver: false,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'truck-3',
    driverName: 'Prakash Mohanty',
    vehicleModel: 'Ashok Leyland Dost+',
    plateNumber: 'OD-02-PL-3309',
    departureWindow: '6:15 – 7:10 AM',
    corridorId: 'bbsr-khordha',
    maxCapacityKg: 600,
    driverAccepted: false,
    driverExtraEarnings: 0,
    isCustomDriver: false,
    createdAt: new Date().toISOString(),
  },
];

export function getFallbackStore(): {
  sellers: SellerRecord[];
  drivers: DriverRecord[];
} {
  if (!globalForMongo.__backhaulFallbackSellers) {
    globalForMongo.__backhaulFallbackSellers = [];
  }
  if (!globalForMongo.__backhaulFallbackDrivers) {
    globalForMongo.__backhaulFallbackDrivers = [...SEEDED_DRIVERS];
  }
  return {
    sellers: globalForMongo.__backhaulFallbackSellers,
    drivers: globalForMongo.__backhaulFallbackDrivers,
  };
}

/**
 * Returns connected MongoDB database when MONGODB_URI is configured,
 * or null so API routes seamlessly fall back to in-memory/local storage.
 */
export async function getMongoDb(): Promise<Db | null> {
  const uri = process.env.MONGODB_URI;
  if (!uri) return null;

  try {
    if (!globalForMongo.__backhaulMongoPromise) {
      const client = new MongoClient(uri, {
        serverSelectionTimeoutMS: 4500,
        connectTimeoutMS: 4500,
      });
      globalForMongo.__backhaulMongoClient = client;
      globalForMongo.__backhaulMongoPromise = client.connect();
    }
    const connected = await globalForMongo.__backhaulMongoPromise;
    return connected.db(process.env.MONGODB_DB || 'backhaulpool');
  } catch {
    globalForMongo.__backhaulMongoPromise = undefined;
    return null;
  }
}

export async function getCollections(): Promise<{
  storage: 'mongodb' | 'local-fallback';
  sellersCollection?: Collection<SellerRecord>;
  driversCollection?: Collection<DriverRecord>;
}> {
  const db = await getMongoDb();
  if (!db) {
    return { storage: 'local-fallback' };
  }

  return {
    storage: 'mongodb',
    sellersCollection: db.collection<SellerRecord>('sellers'),
    driversCollection: db.collection<DriverRecord>('drivers'),
  };
}
