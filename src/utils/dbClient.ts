export interface SellerDatasetRecord {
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

export interface DriverDatasetRecord {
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

export type DbStorageMode = 'mongodb' | 'local-fallback';

const SELLERS_LOCAL_KEY = 'backhaulpool_db_sellers';
const DRIVERS_LOCAL_KEY = 'backhaulpool_db_drivers';

function readLocal<T>(key: string): T[] {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T[]) : [];
  } catch {
    return [];
  }
}

function writeLocal<T>(key: string, items: T[]): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(items.slice(0, 100)));
  } catch {
    // ignore storage quota errors
  }
}

export async function fetchSellerDataset(): Promise<{
  records: SellerDatasetRecord[];
  storage: DbStorageMode;
}> {
  try {
    const res = await fetch('/api/sellers');
    if (res.ok) {
      const data = (await res.json()) as {
        ok?: boolean;
        records?: SellerDatasetRecord[];
        storage?: DbStorageMode;
      };
      if (data.ok && Array.isArray(data.records)) {
        const storage = data.storage ?? 'local-fallback';
        if (storage === 'mongodb') {
          writeLocal(SELLERS_LOCAL_KEY, data.records);
          return { records: data.records, storage };
        }
        // Merge server fallback with browser localStorage so records survive refresh
        const local = readLocal<SellerDatasetRecord>(SELLERS_LOCAL_KEY);
        const merged = mergeById(data.records, local);
        writeLocal(SELLERS_LOCAL_KEY, merged);
        return { records: merged, storage };
      }
    }
  } catch {
    // offline or local vite dev fallback
  }
  return {
    records: readLocal<SellerDatasetRecord>(SELLERS_LOCAL_KEY),
    storage: 'local-fallback',
  };
}

export async function saveSellerRecord(
  record: SellerDatasetRecord
): Promise<DbStorageMode> {
  const local = readLocal<SellerDatasetRecord>(SELLERS_LOCAL_KEY);
  writeLocal(SELLERS_LOCAL_KEY, mergeById([record], local));

  try {
    const res = await fetch('/api/sellers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(record),
    });
    if (res.ok) {
      const data = (await res.json()) as { storage?: DbStorageMode };
      return data.storage ?? 'local-fallback';
    }
  } catch {
    // fallback already saved in localStorage
  }
  return 'local-fallback';
}

export async function clearSellerDataset(): Promise<void> {
  writeLocal(SELLERS_LOCAL_KEY, []);
  try {
    await fetch('/api/sellers', { method: 'DELETE' });
  } catch {
    // ignore
  }
}

export async function fetchDriverDataset(): Promise<{
  records: DriverDatasetRecord[];
  storage: DbStorageMode;
}> {
  try {
    const res = await fetch('/api/drivers');
    if (res.ok) {
      const data = (await res.json()) as {
        ok?: boolean;
        records?: DriverDatasetRecord[];
        storage?: DbStorageMode;
      };
      if (data.ok && Array.isArray(data.records)) {
        const storage = data.storage ?? 'local-fallback';
        if (storage === 'mongodb') {
          writeLocal(DRIVERS_LOCAL_KEY, data.records);
          return { records: data.records, storage };
        }
        const local = readLocal<DriverDatasetRecord>(DRIVERS_LOCAL_KEY);
        const merged = mergeById(data.records, local);
        writeLocal(DRIVERS_LOCAL_KEY, merged);
        return { records: merged, storage };
      }
    }
  } catch {
    // offline or local vite dev fallback
  }
  return {
    records: readLocal<DriverDatasetRecord>(DRIVERS_LOCAL_KEY),
    storage: 'local-fallback',
  };
}

export async function saveDriverRecord(
  record: DriverDatasetRecord
): Promise<DbStorageMode> {
  const local = readLocal<DriverDatasetRecord>(DRIVERS_LOCAL_KEY);
  writeLocal(DRIVERS_LOCAL_KEY, mergeById([record], local));

  try {
    const res = await fetch('/api/drivers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(record),
    });
    if (res.ok) {
      const data = (await res.json()) as { storage?: DbStorageMode };
      return data.storage ?? 'local-fallback';
    }
  } catch {
    // already persisted locally
  }
  return 'local-fallback';
}

export async function updateDriverStatus(
  id: string,
  driverAccepted: boolean,
  driverExtraEarnings: number
): Promise<void> {
  const local = readLocal<DriverDatasetRecord>(DRIVERS_LOCAL_KEY).map((d) =>
    d.id === id ? { ...d, driverAccepted, driverExtraEarnings } : d
  );
  writeLocal(DRIVERS_LOCAL_KEY, local);

  try {
    await fetch('/api/drivers', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, driverAccepted, driverExtraEarnings }),
    });
  } catch {
    // ignore
  }
}

export async function clearCustomDriverDataset(): Promise<void> {
  const local = readLocal<DriverDatasetRecord>(DRIVERS_LOCAL_KEY).filter(
    (d) => !d.isCustomDriver
  );
  writeLocal(DRIVERS_LOCAL_KEY, local);
  try {
    await fetch('/api/drivers', { method: 'DELETE' });
  } catch {
    // ignore
  }
}

function mergeById<T extends { id: string }>(primary: T[], secondary: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of [...primary, ...secondary]) {
    if (!map.has(item.id)) map.set(item.id, item);
  }
  return Array.from(map.values());
}
