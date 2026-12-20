import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { CheckCircle2, RotateCcw, Truck } from 'lucide-react';
import {
  CROP_CATALOG,
  MANDI_HUBS,
  RURAL_VILLAGES,
  type BackhaulTruck,
  type Coordinates,
  type CorridorKPIs,
  type LanguageCode,
} from '../utils/matchingEngine';
import { KPIBar } from './KPIBar';

interface CorridorMapProps {
  trucks: BackhaulTruck[];
  kpis: CorridorKPIs;
  language: LanguageCode;
  selectedTruckId: string | null;
  onSelectTruck: (truckId: string) => void;
  onToggleDriverAccept: (truckId: string) => void;
  onResetDemo: () => void;
}

/**
 * Generates a smooth organic curve through waypoints using quadratic midpoint
 * interpolation so matched backhaul routes bend gracefully through village pins.
 */
function buildCurvedRoute(points: Coordinates[]): Coordinates[] {
  if (points.length <= 2) return points;

  const curved: Coordinates[] = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const next = points[i + 1];

    const startLat = (prev[0] + curr[0]) / 2;
    const startLng = (prev[1] + curr[1]) / 2;
    const endLat = (curr[0] + next[0]) / 2;
    const endLng = (curr[1] + next[1]) / 2;

    const steps = 10;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const inv = 1 - t;
      const lat =
        inv * inv * startLat + 2 * inv * t * curr[0] + t * t * endLat;
      const lng =
        inv * inv * startLng + 2 * inv * t * curr[1] + t * t * endLng;
      curved.push([lat, lng]);
    }
  }
  curved.push(points[points.length - 1]);
  return curved;
}

function getMidpoint(points: Coordinates[]): Coordinates {
  if (points.length === 0) return [20.165, 85.74];
  return points[Math.floor(points.length / 2)];
}

export function CorridorMap({
  trucks,
  kpis,
  language,
  selectedTruckId,
  onSelectTruck,
  onToggleDriverAccept,
  onResetDemo,
}: CorridorMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const dynamicLayerRef = useRef<L.LayerGroup | null>(null);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [20.165, 85.735],
      zoom: 11,
      zoomControl: false,
      attributionControl: true,
    });

    // Clean sunlit daylight map tiles (CartoDB Voyager with OSM clarity)
    L.tileLayer(
      'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
      {
        attribution: '&copy; OpenStreetMap &copy; CARTO',
        subdomains: 'abcd',
        maxZoom: 18,
      }
    ).addTo(map);

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    const dynamicLayer = L.layerGroup().addTo(map);
    mapRef.current = map;
    dynamicLayerRef.current = dynamicLayer;

    // Fit corridor cleanly with margins for top pills & bottom glass KPI bar
    const allPoints: Coordinates[] = [
      ...RURAL_VILLAGES.map((v) => v.coords),
      ...MANDI_HUBS.map((h) => h.coords),
      [20.0485, 85.792],
    ];
    map.fitBounds(L.latLngBounds(allPoints), {
      paddingTopLeft: [46, 68],
      paddingBottomRight: [46, 92],
      maxZoom: 12,
    });

    const handleResize = () => {
      map.invalidateSize();
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      map.remove();
      mapRef.current = null;
      dynamicLayerRef.current = null;
    };
  }, []);

  // Re-render routes, village spoilage halos, and hub markers whenever trucks update
  useEffect(() => {
    const map = mapRef.current;
    const layer = dynamicLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    // 1. Render Truck Backhaul Vectors (Empty Dashed Amber vs Matched Glowing Emerald)
    trucks.forEach((truck) => {
      const isMatched = truck.pooledLoads.length > 0;
      const isSelected = selectedTruckId === truck.id;
      const pathCoords = isMatched
        ? buildCurvedRoute(truck.activeRoute)
        : buildCurvedRoute(truck.baseReturnRoute);

      if (!isMatched) {
        // Unmatched returning empty truck: dashed muted-amber path
        L.polyline(pathCoords, {
          color: '#D97706',
          weight: isSelected ? 4 : 3,
          opacity: 0.65,
          dashArray: '8 9',
          lineCap: 'round',
          className: 'empty-backhaul-path',
        }).addTo(layer);

        // Compact floating empty truck tag
        const mid = getMidpoint(pathCoords);
        const emptyIcon = L.divIcon({
          className: '',
          iconSize: [148, 26],
          iconAnchor: [74, 13],
          html: `
            <div style="
              display:inline-flex;align-items:center;gap:5px;
              background:rgba(250,248,244,0.92);
              border:1px dashed rgba(217,119,6,0.65);
              color:#92400E;
              padding:3px 9px;border-radius:999px;
              font-size:10.5px;font-weight:700;white-space:nowrap;
              box-shadow:0 3px 10px rgba(24,38,31,0.08);
            ">
              <span style="width:6px;height:6px;border-radius:999px;background:#D97706;"></span>
              <span>Empty · ${truck.name.split(' ')[0]}</span>
            </div>
          `,
        });

        L.marker(mid, { icon: emptyIcon, interactive: true })
          .on('click', () => onSelectTruck(truck.id))
          .bindPopup(
            `<div style="font-size:12px;line-height:1.4;color:#18261F;">
              <strong style="color:#B45309;">${truck.name} (${truck.plateNumber})</strong><br/>
              Empty return: ${truck.originName} → ${truck.destinationName}<br/>
              Free capacity: <strong>${truck.maxCapacityKg} kg</strong>
            </div>`,
            { className: 'backhaul-popup' }
          )
          .addTo(layer);
      } else {
        // Matched pooled truck: glowing emerald route!
        // Outer soft emerald glow
        L.polyline(pathCoords, {
          color: truck.driverAccepted ? '#10B981' : '#34D399',
          weight: isSelected ? 14 : 11,
          opacity: isSelected ? 0.34 : 0.24,
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(layer);

        // Solid Harvest Green main corridor
        L.polyline(pathCoords, {
          color: '#1B6B46',
          weight: isSelected ? 5.5 : 4.5,
          opacity: 0.96,
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(layer);

        // Subtle animated flow dots along the emerald route
        L.polyline(pathCoords, {
          color: '#ECFDF5',
          weight: 2,
          opacity: 0.78,
          dashArray: '4 16',
          lineCap: 'round',
          className: 'emerald-flow-path',
        }).addTo(layer);

        // Floating Route Telemetry Badge (+2.4 km detour · 78% full)
        const mid = getMidpoint(pathCoords);
        const badgeBg = truck.driverAccepted ? '#134E33' : '#1B6B46';
        const routePillIcon = L.divIcon({
          className: '',
          iconSize: [215, 32],
          iconAnchor: [107, 16],
          html: `
            <div style="
              display:inline-flex;align-items:center;gap:6px;
              background:${badgeBg};
              color:#FAF8F4;
              border:2px solid #FAF8F4;
              padding:4px 10px;border-radius:999px;
              font-size:11px;font-weight:800;white-space:nowrap;
              box-shadow:0 8px 20px rgba(27,107,70,0.34);
            ">
              <span>${truck.driverAccepted ? '✓' : '🚛'}</span>
              <span>+${truck.detourKm} km detour</span>
              <span style="opacity:0.55;">·</span>
              <span style="color:#FDE68A;">${truck.fillPercent}% full</span>
            </div>
          `,
        });

        L.marker(mid, { icon: routePillIcon, zIndexOffset: 500 })
          .on('click', () => onSelectTruck(truck.id))
          .bindPopup(
            `<div style="font-size:12px;line-height:1.45;color:#18261F;">
              <strong style="color:#1B6B46;">${truck.name} · ${truck.plateNumber}</strong><br/>
              Driver: <strong>${truck.driverName}</strong> (${truck.driverAccepted ? 'Confirmed ✓' : 'Awaiting tap'})<br/>
              Pooled: <strong>${truck.currentLoadKg} / ${truck.maxCapacityKg} kg (${truck.fillPercent}%)</strong><br/>
              Extra Return Earnings: <strong style="color:#1B6B46;">+₹${truck.driverExtraEarnings}</strong>
            </div>`,
            { className: 'backhaul-popup' }
          )
          .addTo(layer);
      }
    });

    // 2. Render Mandi & Cold-Storage Hubs
    MANDI_HUBS.forEach((hub) => {
      const isCold = hub.type === 'cold-storage';
      const hubIcon = L.divIcon({
        className: '',
        iconSize: [144, 34],
        iconAnchor: [72, 17],
        html: `
          <div style="
            display:inline-flex;align-items:center;gap:6px;
            background:#18261F;color:#FAF8F4;
            border:2px solid ${isCold ? '#38BDF8' : '#D97706'};
            padding:4px 10px;border-radius:12px;
            font-size:11px;font-weight:800;white-space:nowrap;
            box-shadow:0 6px 18px rgba(24,38,31,0.24);
          ">
            <span>${isCold ? '❄️' : '🏛️'}</span>
            <span>${hub.shortName}</span>
          </div>
        `,
      });

      L.marker(hub.coords, { icon: hubIcon, zIndexOffset: 400 })
        .bindPopup(
          `<div style="font-size:12px;color:#18261F;">
            <strong>${hub.name}</strong><br/>
            Type: ${isCold ? 'Cold-Storage & Block Mandi' : 'District Wholesale Mandi'}
          </div>`,
          { className: 'backhaul-popup' }
        )
        .addTo(layer);
    });

    // 3. Render Rural Villages + Spoilage Countdown Halos
    const allPooledLoads = trucks.flatMap((t) =>
      t.pooledLoads.map((l) => ({ load: l, driverAccepted: t.driverAccepted }))
    );

    RURAL_VILLAGES.forEach((village) => {
      const villageLoads = allPooledLoads.filter(
        (item) => item.load.villageId === village.id
      );

      if (villageLoads.length === 0) {
        // Quiet unbooked rural village pin
        const idleVillageIcon = L.divIcon({
          className: '',
          iconSize: [110, 26],
          iconAnchor: [55, 13],
          html: `
            <div style="
              display:inline-flex;align-items:center;gap:5px;
              background:rgba(250,248,244,0.92);
              border:1.5px solid rgba(24,38,31,0.22);
              color:#18261F;
              padding:2px 8px;border-radius:999px;
              font-size:11px;font-weight:700;white-space:nowrap;
              box-shadow:0 2px 8px rgba(24,38,31,0.08);
            ">
              <span style="width:7px;height:7px;border-radius:999px;background:#1B6B46;"></span>
              <span>${village.localName[language]}</span>
            </div>
          `,
        });

        L.marker(village.coords, { icon: idleVillageIcon })
          .bindPopup(
            `<div style="font-size:12px;color:#18261F;">
              <strong>Village ${village.name}</strong><br/>
              ${village.block} · Ready for farm-gate pooling
            </div>`,
            { className: 'backhaul-popup' }
          )
          .addTo(layer);
        return;
      }

      // Highest urgency load determines the Spoilage Countdown Halo color!
      const totalKg = villageLoads.reduce((s, x) => s + x.load.weightKg, 0);
      const allConfirmed = villageLoads.every((x) => x.driverAccepted);
      const hasCritical = villageLoads.some((x) => x.load.urgency === 'critical');
      const hasModerate = villageLoads.some((x) => x.load.urgency === 'moderate');
      const leadCrop = CROP_CATALOG[villageLoads[villageLoads.length - 1].load.cropId];

      let ringColor = '#475569'; // steady slate-blue for dry grain
      let badgeBg = '#334155';
      let ringClass = '';
      let riskShort = 'Dry';

      if (allConfirmed) {
        ringColor = '#16A34A';
        badgeBg = '#1B6B46';
        ringClass = 'halo-ring-safe';
        riskShort = 'Safe ✓';
      } else if (hasCritical) {
        ringColor = '#DC2626';
        badgeBg = '#B91C1C';
        ringClass = 'halo-ring-critical';
        riskShort = '<2h';
      } else if (hasModerate) {
        ringColor = '#D97706';
        badgeBg = '#B45309';
        ringClass = 'halo-ring-moderate';
        riskShort = '<3h';
      }

      const haloMarkerIcon = L.divIcon({
        className: '',
        iconSize: [52, 52],
        iconAnchor: [26, 26],
        html: `
          <div style="position:relative;width:52px;height:52px;display:flex;align-items:center;justify-content:center;">
            <div class="${ringClass}" style="
              position:absolute;inset:4px;border-radius:999px;
              border:3px solid ${ringColor};
              background:${ringColor}24;
            "></div>
            <div style="
              position:relative;z-index:2;
              width:32px;height:32px;border-radius:999px;
              background:#FAF8F4;border:2.5px solid ${ringColor};
              display:flex;align-items:center;justify-content:center;
              font-size:16px;
              box-shadow:0 4px 12px rgba(24,38,31,0.22);
            ">${leadCrop.emoji}</div>
            <div style="
              position:absolute;top:-14px;left:50%;transform:translateX(-50%);
              background:${badgeBg};color:#FAF8F4;
              padding:2px 7px;border-radius:999px;
              font-size:10px;font-weight:800;white-space:nowrap;
              border:1.5px solid #FAF8F4;
              box-shadow:0 3px 10px rgba(0,0,0,0.18);
            ">${village.localName[language]} · ${totalKg}kg · ${riskShort}</div>
          </div>
        `,
      });

      const breakdownHtml = villageLoads
        .map(({ load }) => {
          const c = CROP_CATALOG[load.cropId];
          return `<div>${c.emoji} <strong>${load.weightKg} kg ${c.names.en}</strong> — ₹${load.splitFare} <span style="text-decoration:line-through;opacity:0.6;">₹${load.soloAutoFare}</span> (${load.savingsPercent}% saved)</div>`;
        })
        .join('');

      L.marker(village.coords, { icon: haloMarkerIcon, zIndexOffset: 700 })
        .bindPopup(
          `<div style="font-size:12px;line-height:1.45;color:#18261F;">
            <strong style="color:${badgeBg};">Village ${village.name} Pickup</strong>
            <div style="margin-top:4px;">${breakdownHtml}</div>
          </div>`,
          { className: 'backhaul-popup' }
        )
        .addTo(layer);
    });
  }, [trucks, selectedTruckId, language, onSelectTruck]);

  const activeTrucks = trucks.filter((t) => t.pooledLoads.length > 0);

  return (
    <main className="relative h-full w-full flex-1 overflow-hidden">
      {/* Full-bleed Leaflet Map Canvas */}
      <div ref={mapContainerRef} className="h-full w-full" />

      {/* Top-Left Lightweight Driver Accept Toggle Pill Card(s) */}
      <div className="pointer-events-none absolute top-3.5 left-3.5 z-[1000] flex max-w-[340px] flex-col gap-2">
        {activeTrucks.length === 0 ? (
          <div className="pointer-events-auto inline-flex items-center gap-2 rounded-2xl border border-[#1B6B46]/18 bg-[#FAF8F4]/92 px-3.5 py-2 shadow-md backdrop-blur-md">
            <span className="h-2.5 w-2.5 rounded-full bg-[#D97706] animate-pulse" />
            <div className="text-[11.5px] font-bold text-[#18261F]">
              3 Empty Mini-Trucks Returning ·{' '}
              <span className="text-[#1B6B46]">NH-16 / NH-316 Odisha</span>
            </div>
          </div>
        ) : (
          activeTrucks.map((truck) => (
            <div
              key={truck.id}
              className="pointer-events-auto animate-card-pop rounded-2xl border border-[#1B6B46]/22 bg-[#FAF8F4]/94 p-2.5 shadow-[0_10px_26px_rgba(24,38,31,0.14)] backdrop-blur-md"
            >
              <div className="mb-1.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Truck className="h-3.5 w-3.5 shrink-0 text-[#1B6B46]" />
                  <span className="truncate text-[11.5px] font-extrabold text-[#18261F]">
                    {truck.driverName} · {truck.name.split(' ')[0]}
                  </span>
                </div>
                <span className="font-mono-num shrink-0 rounded-full bg-[#1B6B46]/12 px-2 py-0.5 text-[10px] font-extrabold text-[#1B6B46]">
                  {truck.fillPercent}% full · {truck.pooledLoads.length}{' '}
                  {truck.pooledLoads.length === 1 ? 'farm' : 'farms'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => onToggleDriverAccept(truck.id)}
                className={`flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[12px] font-extrabold transition-all active:scale-[0.98] ${
                  truck.driverAccepted
                    ? 'bg-[#1B6B46] text-[#FAF8F4] shadow-xs'
                    : 'bg-[#D97706] text-white hover:bg-[#B45309] shadow-xs'
                }`}
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                {truck.driverAccepted ? (
                  <span>
                    Accepted · +₹{truck.driverExtraEarnings} Locked on Return
                  </span>
                ) : (
                  <span>
                    Accept +₹{truck.driverExtraEarnings} extra on return trip
                  </span>
                )}
              </button>
            </div>
          ))
        )}
      </div>

      {/* Top-Right Compact Legend + Reset Demo Button */}
      <div className="pointer-events-none absolute top-3.5 right-3.5 z-[1000] flex items-center gap-2">
        <div className="pointer-events-auto hidden xl:flex items-center gap-2.5 rounded-xl border border-[#1B6B46]/15 bg-[#FAF8F4]/90 px-2.5 py-2 text-[10.5px] font-bold text-[#18261F] shadow-sm backdrop-blur-md">
          <span className="flex items-center gap-1.5">
            <span className="inline-block w-3.5 border-t-2 border-dashed border-[#D97706]" />
            Empty
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-1.5 w-3.5 rounded-full bg-[#1B6B46]" />
            Pooled
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-full bg-red-600" />
            Heat Risk
          </span>
        </div>

        <button
          type="button"
          onClick={onResetDemo}
          className="pointer-events-auto inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#18261F]/15 bg-[#FAF8F4]/95 px-3 py-2 text-[12px] font-extrabold text-[#18261F] shadow-md backdrop-blur-md transition-all hover:border-[#1B6B46] hover:bg-[#1B6B46] hover:text-[#FAF8F4] active:scale-95"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset Demo</span>
        </button>
      </div>

      {/* Floating Bottom Frosted Glass Economics KPI Bar */}
      <KPIBar kpis={kpis} />
    </main>
  );
}
