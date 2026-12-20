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
const ADMIN_TOKEN_SESSION_KEY = 'backhaulpool_admin_token';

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

function mergeById<T extends { id: string }>(primary: T[], secondary: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of [...primary, ...secondary]) {
    if (!map.has(item.id)) map.set(item.id, item);
  }
  return Array.from(map.values());
}

export function getStoredAdminToken(): string | null {
  try {
    return window.sessionStorage.getItem(ADMIN_TOKEN_SESSION_KEY);
  } catch {
    return null;
  }
}

export function setStoredAdminToken(token: string | null): void {
  try {
    if (token) {
      window.sessionStorage.setItem(ADMIN_TOKEN_SESSION_KEY, token);
    } else {
      window.sessionStorage.removeItem(ADMIN_TOKEN_SESSION_KEY);
    }
  } catch {
    // ignore
  }
}

export async function loginAdmin(
  username: string,
  password: string
): Promise<{ ok: boolean; token?: string; error?: string }> {
  try {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      token?: string;
      error?: string;
    };
    if (res.ok && data.ok && data.token) {
      setStoredAdminToken(data.token);
      return { ok: true, token: data.token };
    }
    return {
      ok: false,
      error: data.error || 'Invalid admin username or password.',
    };
  } catch {
    return {
      ok: false,
      error: 'Could not reach admin authentication server.',
    };
  }
}

export async function verifyAdminSession(token: string): Promise<boolean> {
  try {
    const res = await fetch('/api/admin/login', {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { ok?: boolean };
    return Boolean(data.ok);
  } catch {
    return false;
  }
}

export async function fetchSellerDataset(adminToken: string): Promise<{
  records: SellerDatasetRecord[];
  storage: DbStorageMode;
  authorized: boolean;
}> {
  if (!adminToken) {
    return { records: [], storage: 'local-fallback', authorized: false };
  }

  try {
    const res = await fetch('/api/sellers', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.status === 401) {
      return { records: [], storage: 'local-fallback', authorized: false };
    }
    if (res.ok) {
      const data = (await res.json()) as {
        ok?: boolean;
        records?: SellerDatasetRecord[];
        storage?: DbStorageMode;
      };
      if (data.ok && Array.isArray(data.records)) {
        const storage = data.storage ?? 'local-fallback';
        if (storage === 'mongodb') {
          return { records: data.records, storage, authorized: true };
        }
        const local = readLocal<SellerDatasetRecord>(SELLERS_LOCAL_KEY);
        const merged = mergeById(data.records, local);
        return { records: merged, storage, authorized: true };
      }
    }
  } catch {
    // ignore
  }
  return {
    records: readLocal<SellerDatasetRecord>(SELLERS_LOCAL_KEY),
    storage: 'local-fallback',
    authorized: true,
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
    // already stored locally
  }
  return 'local-fallback';
}

export async function clearSellerDataset(adminToken: string): Promise<void> {
  if (!adminToken) return;
  writeLocal(SELLERS_LOCAL_KEY, []);
  try {
    await fetch('/api/sellers', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
  } catch {
    // ignore
  }
}

export async function fetchDriverDataset(adminToken: string): Promise<{
  records: DriverDatasetRecord[];
  storage: DbStorageMode;
  authorized: boolean;
}> {
  if (!adminToken) {
    return { records: [], storage: 'local-fallback', authorized: false };
  }

  try {
    const res = await fetch('/api/drivers', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.status === 401) {
      return { records: [], storage: 'local-fallback', authorized: false };
    }
    if (res.ok) {
      const data = (await res.json()) as {
        ok?: boolean;
        records?: DriverDatasetRecord[];
        storage?: DbStorageMode;
      };
      if (data.ok && Array.isArray(data.records)) {
        const storage = data.storage ?? 'local-fallback';
        if (storage === 'mongodb') {
          return { records: data.records, storage, authorized: true };
        }
        const local = readLocal<DriverDatasetRecord>(DRIVERS_LOCAL_KEY);
        const merged = mergeById(data.records, local);
        return { records: merged, storage, authorized: true };
      }
    }
  } catch {
    // ignore
  }
  return {
    records: readLocal<DriverDatasetRecord>(DRIVERS_LOCAL_KEY),
    storage: 'local-fallback',
    authorized: true,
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
    // already stored locally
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

export async function clearCustomDriverDataset(
  adminToken: string
): Promise<void> {
  if (!adminToken) return;
  const local = readLocal<DriverDatasetRecord>(DRIVERS_LOCAL_KEY).filter(
    (d) => !d.isCustomDriver
  );
  writeLocal(DRIVERS_LOCAL_KEY, local);
  try {
    await fetch('/api/drivers', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
  } catch {
    // ignore
  }
}
