import type { Coordinates } from './matchingEngine';

export interface RoadTrackResult {
  coordinates: Coordinates[];
  distanceKm: number | null;
  isRealRoad: boolean;
}

const routeCache = new Map<string, RoadTrackResult>();
const inFlightRequests = new Map<string, Promise<RoadTrackResult>>();

function deduplicateWaypoints(points: Coordinates[]): Coordinates[] {
  const result: Coordinates[] = [];
  for (const pt of points) {
    const prev = result[result.length - 1];
    if (
      !prev ||
      Math.abs(prev[0] - pt[0]) > 0.0005 ||
      Math.abs(prev[1] - pt[1]) > 0.0005
    ) {
      result.push(pt);
    }
  }
  return result;
}

export function getRouteCacheKey(waypoints: Coordinates[]): string {
  return deduplicateWaypoints(waypoints)
    .map(([lat, lng]) => `${lat.toFixed(4)},${lng.toFixed(4)}`)
    .join(';');
}

export function getCachedRoadTrack(
  waypoints: Coordinates[]
): RoadTrackResult | undefined {
  return routeCache.get(getRouteCacheKey(waypoints));
}

/**
 * Fetches real driving road geometry (snapped to actual highways & rural tracks)
 * via OSRM GeoJSON routing, with in-memory caching and clean fallback.
 */
export async function fetchRealRoadTrack(
  waypoints: Coordinates[]
): Promise<RoadTrackResult> {
  const cleaned = deduplicateWaypoints(waypoints);
  if (cleaned.length < 2) {
    return { coordinates: cleaned, distanceKm: 0, isRealRoad: false };
  }

  const key = getRouteCacheKey(cleaned);
  const cached = routeCache.get(key);
  if (cached) return cached;

  const existing = inFlightRequests.get(key);
  if (existing) return existing;

  const coordsParam = cleaned
    .map(([lat, lng]) => `${lng.toFixed(5)},${lat.toFixed(5)}`)
    .join(';');

  const url = `https://router.project-osrm.org/route/v1/driving/${coordsParam}?overview=full&geometries=geojson`;

  const promise = (async (): Promise<RoadTrackResult> => {
    try {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 7000);
      const response = await fetch(url, { signal: controller.signal });
      window.clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`OSRM HTTP ${response.status}`);
      }

      const data = (await response.json()) as {
        code?: string;
        routes?: Array<{
          distance?: number;
          geometry?: { coordinates?: [number, number][] };
        }>;
      };

      const route = data.routes?.[0];
      const rawCoords = route?.geometry?.coordinates;
      if (data.code === 'Ok' && rawCoords && rawCoords.length >= 2) {
        const leafletCoords: Coordinates[] = rawCoords.map(([lng, lat]) => [
          lat,
          lng,
        ]);
        const distanceKm =
          typeof route.distance === 'number'
            ? Number((route.distance / 1000).toFixed(1))
            : null;
        const track: RoadTrackResult = {
          coordinates: leafletCoords,
          distanceKm,
          isRealRoad: true,
        };
        routeCache.set(key, track);
        return track;
      }
      throw new Error('OSRM returned empty geometry');
    } catch {
      const fallback: RoadTrackResult = {
        coordinates: cleaned,
        distanceKm: null,
        isRealRoad: false,
      };
      return fallback;
    } finally {
      inFlightRequests.delete(key);
    }
  })();

  inFlightRequests.set(key, promise);
  return promise;
}
