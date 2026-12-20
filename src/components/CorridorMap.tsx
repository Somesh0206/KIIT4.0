import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  CheckCircle2,
  Compass,
  Database,
  Lock,
  Map as MapIcon,
  Monitor,
  Moon,
  RotateCcw,
  Satellite,
  Smartphone,
  Sprout,
  Sun,
  Truck,
} from 'lucide-react';
import type { UserRole } from './RoleSelectScreen';
import {
  CROP_CATALOG,
  MANDI_HUBS,
  RURAL_VILLAGES,
  type BackhaulTruck,
  type Coordinates,
  type CorridorKPIs,
  type LanguageCode,
} from '../utils/matchingEngine';
import {
  fetchRealRoadTrack,
  getCachedRoadTrack,
  getRouteCacheKey,
  type RoadTrackResult,
} from '../utils/roadRouting';
import { KPIBar } from './KPIBar';

export type MapStyleId = 'google' | 'apple' | 'satellite';
export type ViewMode = 'desktop' | 'mobile';

interface CorridorMapProps {
  trucks: BackhaulTruck[];
  kpis: CorridorKPIs;
  language: LanguageCode;
  mapStyle: MapStyleId;
  onMapStyleChange: (style: MapStyleId) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  role: UserRole;
  onRoleChange: (role: UserRole) => void;
  isDark: boolean;
  onToggleDark: () => void;
  selectedTruckId: string | null;
  onSelectTruck: (truckId: string) => void;
  onToggleDriverAccept: (truckId: string) => void;
  onResetDemo: () => void;
  isAdmin: boolean;
  onOpenAdminLogin: () => void;
  onOpenDatabase: () => void;
  dbCounts: { sellers: number; drivers: number };
  isMobileLayout?: boolean;
}

const TILE_CONFIGS: Record<
  MapStyleId,
  {
    url: string;
    subdomains: string[] | string;
    attribution: string;
    maxZoom: number;
  }
> = {
  google: {
    url: 'https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}',
    subdomains: ['0', '1', '2', '3'],
    attribution: '&copy; Google Maps',
    maxZoom: 19,
  },
  apple: {
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    subdomains: 'abcd',
    attribution: 'Apple Maps Style &copy; CARTO &copy; OSM',
    maxZoom: 19,
  },
  satellite: {
    url: 'https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}',
    subdomains: ['0', '1', '2', '3'],
    attribution: '&copy; Google Satellite Hybrid',
    maxZoom: 19,
  },
};

const MAP_STYLE_OPTIONS: { id: MapStyleId; label: string }[] = [
  { id: 'google', label: 'Google' },
  { id: 'apple', label: 'Apple' },
  { id: 'satellite', label: 'Satellite' },
];

function getMidpoint(points: Coordinates[]): Coordinates {
  if (points.length === 0) return [20.165, 85.74];
  return points[Math.floor(points.length / 2)];
}

function buildNavLinksHtml(
  coords: Coordinates,
  label: string,
  isDark: boolean
): string {
  const [lat, lng] = coords;
  const gUrl = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  const aUrl = `https://maps.apple.com/?ll=${lat},${lng}&q=${encodeURIComponent(label)}`;
  const gColor = isDark ? '#6EE7B7' : '#1B6B46';
  const aColor = isDark ? '#FBBF24' : '#B45309';
  return `
    <div style="margin-top:6px;padding-top:5px;border-top:1px solid rgba(100,140,120,0.22);display:flex;gap:8px;font-size:11px;font-weight:700;">
      <a href="${gUrl}" target="_blank" rel="noopener noreferrer" style="color:${gColor};text-decoration:none;">Google Maps ↗</a>
      <span style="color:#94A3B8;">·</span>
      <a href="${aUrl}" target="_blank" rel="noopener noreferrer" style="color:${aColor};text-decoration:none;">Apple Maps ↗</a>
    </div>
  `;
}

export function CorridorMap({
  trucks,
  kpis,
  language,
  mapStyle,
  onMapStyleChange,
  viewMode,
  onViewModeChange,
  role,
  onRoleChange,
  isDark,
  onToggleDark,
  selectedTruckId,
  onSelectTruck,
  onToggleDriverAccept,
  onResetDemo,
  isAdmin,
  onOpenAdminLogin,
  onOpenDatabase,
  dbCounts,
  isMobileLayout = false,
}: CorridorMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const dynamicLayerRef = useRef<L.LayerGroup | null>(null);

  // Store OSRM real road-snapped tracks keyed by waypoint signature
  const [roadTracks, setRoadTracks] = useState<Record<string, RoadTrackResult>>({});

  // Fetch real OSRM driving road geometry whenever any truck route changes
  useEffect(() => {
    let cancelled = false;

    const loadAllRealRoutes = async () => {
      const updates: Record<string, RoadTrackResult> = {};
      await Promise.all(
        trucks.map(async (truck) => {
          const waypoints =
            truck.pooledLoads.length > 0
              ? truck.activeRoute
              : truck.baseReturnRoute;
          const key = getRouteCacheKey(waypoints);
          const cached = getCachedRoadTrack(waypoints);
          if (cached) {
            updates[key] = cached;
            return;
          }
          const track = await fetchRealRoadTrack(waypoints);
          updates[key] = track;
        })
      );

      if (!cancelled && Object.keys(updates).length > 0) {
        setRoadTracks((prev) => ({ ...prev, ...updates }));
      }
    };

    void loadAllRealRoutes();
    return () => {
      cancelled = true;
    };
  }, [trucks]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [20.165, 85.735],
      zoom: 11,
      zoomControl: false,
      attributionControl: true,
    });

    const initialCfg = TILE_CONFIGS[mapStyle];
    const tileLayer = L.tileLayer(initialCfg.url, {
      attribution: initialCfg.attribution,
      subdomains: initialCfg.subdomains,
      maxZoom: initialCfg.maxZoom,
    }).addTo(map);

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    const dynamicLayer = L.layerGroup().addTo(map);
    mapRef.current = map;
    tileLayerRef.current = tileLayer;
    dynamicLayerRef.current = dynamicLayer;

    const allPoints: Coordinates[] = [
      ...RURAL_VILLAGES.map((v) => v.coords),
      ...MANDI_HUBS.map((h) => h.coords),
      [20.0485, 85.792],
    ];
    map.fitBounds(L.latLngBounds(allPoints), {
      paddingTopLeft: isMobileLayout ? [24, 96] : [46, 68],
      paddingBottomRight: isMobileLayout ? [24, 92] : [46, 92],
      maxZoom: 12,
    });

    const observer = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    observer.observe(mapContainerRef.current);

    return () => {
      observer.disconnect();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      dynamicLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Swap map tile provider cleanly whenever mapStyle changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const cfg = TILE_CONFIGS[mapStyle];
    const nextLayer = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      subdomains: cfg.subdomains,
      maxZoom: cfg.maxZoom,
    });
    nextLayer.addTo(map);
    nextLayer.bringToBack();
    tileLayerRef.current = nextLayer;
  }, [mapStyle]);

  // Re-render real road tracks, spoilage countdown halos, and hub markers
  useEffect(() => {
    const map = mapRef.current;
    const layer = dynamicLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    const isHighContrastBg = mapStyle === 'satellite' || isDark;
    const popupInk = isDark ? '#ECFDF5' : '#18261F';

    // 1. Render Truck Real Road Tracks (Empty Dashed Amber vs Matched Glowing Emerald)
    trucks.forEach((truck) => {
      const isMatched = truck.pooledLoads.length > 0;
      const isSelected = selectedTruckId === truck.id;
      const waypoints = isMatched ? truck.activeRoute : truck.baseReturnRoute;
      const key = getRouteCacheKey(waypoints);
      const realTrack = roadTracks[key] ?? getCachedRoadTrack(waypoints);
      const pathCoords = realTrack?.coordinates ?? waypoints;
      const realRoadTag = realTrack?.isRealRoad
        ? `Real Road Track · ${realTrack.distanceKm ?? truck.baseEmptyKm} km`
        : 'Snapping to highway…';

      if (!isMatched) {
        // Unmatched returning empty truck along real road track
        L.polyline(pathCoords, {
          color: isHighContrastBg ? '#FBBF24' : '#D97706',
          weight: isSelected ? 4.4 : 3.4,
          opacity: isHighContrastBg ? 0.9 : 0.76,
          dashArray: '8 9',
          lineCap: 'round',
          lineJoin: 'round',
          className: 'empty-backhaul-path',
        }).addTo(layer);

        const mid = getMidpoint(pathCoords);
        const emptyIcon = L.divIcon({
          className: '',
          iconSize: [142, 26],
          iconAnchor: [71, 13],
          html: `
            <div style="
              display:inline-flex;align-items:center;gap:5px;
              background:${isDark ? 'rgba(18,30,24,0.94)' : 'rgba(250,248,244,0.94)'};
              border:1.5px dashed ${isDark ? 'rgba(251,191,36,0.75)' : 'rgba(217,119,6,0.75)'};
              color:${isDark ? '#FDE68A' : '#92400E'};
              padding:3px 9px;border-radius:999px;
              font-size:10.5px;font-weight:700;white-space:nowrap;
              box-shadow:0 3px 10px rgba(0,0,0,0.2);
            ">
              <span style="width:6px;height:6px;border-radius:999px;background:#F59E0B;"></span>
              <span>Empty · ${truck.name.split(' ')[0]}</span>
            </div>
          `,
        });

        L.marker(mid, { icon: emptyIcon, interactive: true })
          .on('click', () => onSelectTruck(truck.id))
          .bindPopup(
            `<div style="font-size:12px;line-height:1.45;color:${popupInk};">
              <strong style="color:#F59E0B;">${truck.name} (${truck.plateNumber})</strong><br/>
              Empty return: ${truck.originName} → ${truck.destinationName}<br/>
              Free capacity: <strong>${truck.maxCapacityKg} kg</strong><br/>
              <span style="font-size:10.5px;opacity:0.75;">🛣️ ${realRoadTag}</span>
              ${buildNavLinksHtml(truck.destinationCoords, truck.destinationName, isDark)}
            </div>`,
            { className: 'backhaul-popup' }
          )
          .addTo(layer);
      } else {
        // Matched pooled truck along real road track: glowing emerald
        L.polyline(pathCoords, {
          color: isHighContrastBg ? '#6EE7B7' : truck.driverAccepted ? '#10B981' : '#34D399',
          weight: isSelected ? 15 : 12,
          opacity: isHighContrastBg ? 0.42 : isSelected ? 0.34 : 0.26,
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(layer);

        L.polyline(pathCoords, {
          color: isHighContrastBg ? '#10B981' : '#1B6B46',
          weight: isSelected ? 5.6 : 4.8,
          opacity: 0.98,
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(layer);

        L.polyline(pathCoords, {
          color: '#ECFDF5',
          weight: 2.2,
          opacity: 0.85,
          dashArray: '4 16',
          lineCap: 'round',
          className: 'emerald-flow-path',
        }).addTo(layer);

        const mid = getMidpoint(pathCoords);
        const badgeBg = truck.driverAccepted ? '#134E33' : '#1B6B46';
        const routePillIcon = L.divIcon({
          className: '',
          iconSize: [210, 32],
          iconAnchor: [105, 16],
          html: `
            <div style="
              display:inline-flex;align-items:center;gap:6px;
              background:${badgeBg};
              color:#FAF8F4;
              border:2px solid #FAF8F4;
              padding:4px 10px;border-radius:999px;
              font-size:11px;font-weight:800;white-space:nowrap;
              box-shadow:0 8px 20px rgba(0,0,0,0.34);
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
            `<div style="font-size:12px;line-height:1.45;color:${popupInk};">
              <strong style="color:${isDark ? '#6EE7B7' : '#1B6B46'};">${truck.name} · ${truck.plateNumber}</strong><br/>
              Driver: <strong>${truck.driverName}</strong> (${truck.driverAccepted ? 'Confirmed ✓' : 'Awaiting tap'})<br/>
              Pooled: <strong>${truck.currentLoadKg} / ${truck.maxCapacityKg} kg (${truck.fillPercent}%)</strong><br/>
              Extra Return Earnings: <strong style="color:${isDark ? '#6EE7B7' : '#1B6B46'};">+₹${truck.driverExtraEarnings}</strong><br/>
              <span style="font-size:10.5px;opacity:0.75;">🛣️ ${realRoadTag}</span>
              ${buildNavLinksHtml(truck.destinationCoords, truck.destinationName, isDark)}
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
            box-shadow:0 6px 18px rgba(0,0,0,0.32);
          ">
            <span>${isCold ? '❄️' : '🏛️'}</span>
            <span>${hub.shortName}</span>
          </div>
        `,
      });

      L.marker(hub.coords, { icon: hubIcon, zIndexOffset: 400 })
        .bindPopup(
          `<div style="font-size:12px;color:${popupInk};">
            <strong>${hub.name}</strong><br/>
            Type: ${isCold ? 'Cold-Storage & Block Mandi' : 'District Wholesale Mandi'}
            ${buildNavLinksHtml(hub.coords, hub.name, isDark)}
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
        const idleVillageIcon = L.divIcon({
          className: '',
          iconSize: [110, 26],
          iconAnchor: [55, 13],
          html: `
            <div style="
              display:inline-flex;align-items:center;gap:5px;
              background:${isDark ? 'rgba(18,30,24,0.94)' : 'rgba(250,248,244,0.95)'};
              border:1.5px solid ${isDark ? 'rgba(52,211,153,0.35)' : 'rgba(24,38,31,0.26)'};
              color:${isDark ? '#ECFDF5' : '#18261F'};
              padding:2px 8px;border-radius:999px;
              font-size:11px;font-weight:700;white-space:nowrap;
              box-shadow:0 2px 8px rgba(0,0,0,0.2);
            ">
              <span style="width:7px;height:7px;border-radius:999px;background:#10B981;"></span>
              <span>${village.localName[language]}</span>
            </div>
          `,
        });

        L.marker(village.coords, { icon: idleVillageIcon })
          .bindPopup(
            `<div style="font-size:12px;color:${popupInk};">
              <strong>Village ${village.name}</strong><br/>
              ${village.block} · Ready for farm-gate pooling
              ${buildNavLinksHtml(village.coords, `Village ${village.name}, Odisha`, isDark)}
            </div>`,
            { className: 'backhaul-popup' }
          )
          .addTo(layer);
        return;
      }

      const totalKg = villageLoads.reduce((s, x) => s + x.load.weightKg, 0);
      const allConfirmed = villageLoads.every((x) => x.driverAccepted);
      const hasCritical = villageLoads.some((x) => x.load.urgency === 'critical');
      const hasModerate = villageLoads.some((x) => x.load.urgency === 'moderate');
      const leadCrop = CROP_CATALOG[villageLoads[villageLoads.length - 1].load.cropId];

      let ringColor = '#64748B';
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
              background:${ringColor}28;
            "></div>
            <div style="
              position:relative;z-index:2;
              width:32px;height:32px;border-radius:999px;
              background:#FAF8F4;border:2.5px solid ${ringColor};
              display:flex;align-items:center;justify-content:center;
              font-size:16px;
              box-shadow:0 4px 12px rgba(0,0,0,0.3);
            ">${leadCrop.emoji}</div>
            <div style="
              position:absolute;top:-14px;left:50%;transform:translateX(-50%);
              background:${badgeBg};color:#FAF8F4;
              padding:2px 7px;border-radius:999px;
              font-size:10px;font-weight:800;white-space:nowrap;
              border:1.5px solid #FAF8F4;
              box-shadow:0 3px 10px rgba(0,0,0,0.26);
            ">${village.localName[language]} · ${totalKg}kg · ${riskShort}</div>
          </div>
        `,
      });

      const breakdownHtml = villageLoads
        .map(({ load }) => {
          const c = CROP_CATALOG[load.cropId];
          const label = load.customItemName ?? c.names.en;
          const storeLine = load.storeAddress
            ? `<div style="font-size:10.5px;opacity:0.78;margin-left:18px;">🏡 ${load.farmerName} · ${load.storeAddress}</div>`
            : '';
          return `<div>${c.emoji} <strong>${load.weightKg} kg ${label}</strong> — ₹${load.splitFare} <span style="text-decoration:line-through;opacity:0.6;">₹${load.soloAutoFare}</span> (${load.savingsPercent}% saved)${storeLine}</div>`;
        })
        .join('');

      L.marker(village.coords, { icon: haloMarkerIcon, zIndexOffset: 700 })
        .bindPopup(
          `<div style="font-size:12px;line-height:1.45;color:${popupInk};">
            <strong style="color:${isDark ? '#FDE68A' : badgeBg};">Village ${village.name} Pickup</strong>
            <div style="margin-top:4px;">${breakdownHtml}</div>
            ${buildNavLinksHtml(village.coords, `Village ${village.name}, Odisha`, isDark)}
          </div>`,
          { className: 'backhaul-popup' }
        )
        .addTo(layer);
    });
  }, [trucks, roadTracks, selectedTruckId, language, mapStyle, isDark, onSelectTruck]);

  const activeTrucks = trucks.filter((t) => t.pooledLoads.length > 0);
  const pillSurface = isDark
    ? 'border-emerald-400/20 bg-[#121E18]/92 text-[#ECFDF5]'
    : 'border-[#1B6B46]/20 bg-[#FAF8F4]/94 text-[#18261F]';

  return (
    <main
      className={`relative h-full w-full flex-1 overflow-hidden map-style-${mapStyle} ${
        isDark ? 'map-dark' : ''
      }`}
    >
      {/* Full-bleed Leaflet Map Canvas */}
      <div ref={mapContainerRef} className="h-full w-full" />

      {/* Top-Left: Map Layer Switcher (Google / Apple / Satellite) + Driver Accept Pill Cards */}
      <div
        className={`pointer-events-none absolute z-[1000] flex flex-col gap-2 ${
          isMobileLayout
            ? 'top-2.5 left-2.5 right-2.5'
            : 'top-3.5 left-3.5 max-w-[345px]'
        }`}
      >
        {/* Map Provider Switcher Pill: Google | Apple | Satellite */}
        <div
          className={`pointer-events-auto inline-flex w-fit items-center gap-0.5 rounded-xl border p-1 shadow-md backdrop-blur-md ${pillSurface}`}
        >
          {MAP_STYLE_OPTIONS.map((opt) => {
            const active = mapStyle === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onMapStyleChange(opt.id)}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition-all ${
                  active
                    ? 'bg-[#1B6B46] text-[#FAF8F4] shadow-xs'
                    : isDark
                    ? 'text-emerald-100/80 hover:bg-emerald-400/15'
                    : 'text-[#18261F] hover:bg-[#1B6B46]/10'
                }`}
              >
                {opt.id === 'google' && <MapIcon className="h-3 w-3" />}
                {opt.id === 'apple' && <Compass className="h-3 w-3" />}
                {opt.id === 'satellite' && <Satellite className="h-3 w-3" />}
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>

        {/* Driver Accept Toggle Pill Card(s) */}
        {activeTrucks.length === 0 ? (
          <div
            className={`pointer-events-auto inline-flex w-fit items-center gap-2 rounded-2xl border px-3 py-1.5 shadow-md backdrop-blur-md ${pillSurface}`}
          >
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#D97706] animate-pulse" />
            <div className="text-[11px] font-bold">
              3 Empty Mini-Trucks ·{' '}
              <span className={isDark ? 'text-emerald-400' : 'text-[#1B6B46]'}>
                Real Road Tracks
              </span>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-1.5 max-h-[220px] overflow-y-auto chat-scroller pr-0.5">
            {activeTrucks.map((truck) => (
              <div
                key={truck.id}
                className={`pointer-events-auto animate-card-pop rounded-2xl border p-2 shadow-[0_10px_26px_rgba(0,0,0,0.22)] backdrop-blur-md ${pillSurface}`}
              >
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Truck
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isDark ? 'text-emerald-400' : 'text-[#1B6B46]'
                      }`}
                    />
                    <span className="truncate text-[11px] font-extrabold">
                      {truck.driverName} · {truck.name.split(' ')[0]}
                    </span>
                  </div>
                  <span
                    className={`font-mono-num shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                      isDark
                        ? 'bg-emerald-400/18 text-emerald-300'
                        : 'bg-[#1B6B46]/12 text-[#1B6B46]'
                    }`}
                  >
                    {truck.fillPercent}% · {truck.pooledLoads.length}{' '}
                    {truck.pooledLoads.length === 1 ? 'farm' : 'farms'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleDriverAccept(truck.id)}
                  className={`flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11.5px] font-extrabold transition-all active:scale-[0.98] ${
                    truck.driverAccepted
                      ? 'bg-[#1B6B46] text-[#FAF8F4] shadow-xs'
                      : 'bg-[#D97706] text-white hover:bg-[#B45309] shadow-xs'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  {truck.driverAccepted ? (
                    <span>
                      Accepted · +₹{truck.driverExtraEarnings} Locked
                    </span>
                  ) : (
                    <span>
                      Accept +₹{truck.driverExtraEarnings} extra on return trip
                    </span>
                  )}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Top-Right Desktop Controls: Seller/Driver + Dark Mode + Desktop/Mobile + Reset */}
      {!isMobileLayout && (
        <div className="pointer-events-none absolute top-3.5 right-3.5 z-[1000] flex items-center gap-1.5">
          {/* Seller / Driver Role Switcher */}
          <div
            className={`pointer-events-auto inline-flex items-center gap-0.5 rounded-xl border p-1 shadow-md backdrop-blur-md ${pillSurface}`}
            role="group"
            aria-label="Switch user role"
          >
            <button
              type="button"
              onClick={() => onRoleChange('seller')}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-extrabold transition-all ${
                role === 'seller'
                  ? 'bg-[#1B6B46] text-[#FAF8F4] shadow-xs'
                  : isDark
                  ? 'text-emerald-200/70 hover:text-white'
                  : 'text-[#52635A] hover:text-[#18261F]'
              }`}
              title="Seller / Farmer Mode"
            >
              <Sprout className="h-3.5 w-3.5" />
              <span>Seller</span>
            </button>
            <button
              type="button"
              onClick={() => onRoleChange('driver')}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-extrabold transition-all ${
                role === 'driver'
                  ? 'bg-[#D97706] text-white shadow-xs'
                  : isDark
                  ? 'text-emerald-200/70 hover:text-white'
                  : 'text-[#52635A] hover:text-[#18261F]'
              }`}
              title="Driver Dispatch Mode"
            >
              <Truck className="h-3.5 w-3.5" />
              <span>Driver</span>
            </button>
          </div>

          {/* Admin-Only Database Viewer (Hidden completely from non-admins!) */}
          {isAdmin ? (
            <button
              type="button"
              onClick={onOpenDatabase}
              title="Admin Only: View MongoDB sellers & drivers datasets"
              className="pointer-events-auto inline-flex h-[34px] cursor-pointer items-center gap-1 rounded-xl border border-[#1B6B46] bg-[#1B6B46] px-2.5 text-[11px] font-extrabold text-white shadow-md transition-all hover:bg-[#145335] active:scale-95"
            >
              <Database className="h-3.5 w-3.5 text-amber-300" />
              <span>DB</span>
              <span className="font-mono-num rounded-md bg-white/20 px-1 py-0.5 text-[9.5px] text-white">
                {dbCounts.sellers + dbCounts.drivers}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAdminLogin}
              title="Admin Login"
              aria-label="Admin Login"
              className={`pointer-events-auto inline-flex h-[34px] cursor-pointer items-center gap-1 rounded-xl border px-2 text-[11px] font-extrabold shadow-md backdrop-blur-md transition-all hover:border-[#D97706] active:scale-95 ${pillSurface}`}
            >
              <Lock className="h-3.5 w-3.5 text-[#D97706]" />
            </button>
          )}

          {/* Dark / Light Mode Toggle */}
          <button
            type="button"
            onClick={onToggleDark}
            aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className={`pointer-events-auto inline-flex h-[34px] cursor-pointer items-center gap-1 rounded-xl border px-2.5 text-[11.5px] font-extrabold shadow-md backdrop-blur-md transition-all active:scale-95 ${pillSurface} hover:border-[#1B6B46]`}
          >
            {isDark ? (
              <Sun className="h-3.5 w-3.5 text-amber-300" />
            ) : (
              <Moon className="h-3.5 w-3.5 text-[#1B6B46]" />
            )}
          </button>

          {/* Desktop / Mobile View Mode Toggle */}
          <div
            className={`pointer-events-auto inline-flex items-center gap-0.5 rounded-xl border p-1 shadow-md backdrop-blur-md ${pillSurface}`}
            role="group"
            aria-label="Switch layout mode"
          >
            <button
              type="button"
              onClick={() => onViewModeChange('desktop')}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-extrabold transition-all ${
                viewMode === 'desktop'
                  ? isDark
                    ? 'bg-emerald-500 text-[#0B1712] shadow-xs'
                    : 'bg-[#18261F] text-[#FAF8F4] shadow-xs'
                  : isDark
                  ? 'text-emerald-200/70 hover:text-white'
                  : 'text-[#52635A] hover:text-[#18261F]'
              }`}
              title="Desktop Split View"
            >
              <Monitor className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('mobile')}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-extrabold transition-all ${
                viewMode === 'mobile'
                  ? isDark
                    ? 'bg-emerald-500 text-[#0B1712] shadow-xs'
                    : 'bg-[#18261F] text-[#FAF8F4] shadow-xs'
                  : isDark
                  ? 'text-emerald-200/70 hover:text-white'
                  : 'text-[#52635A] hover:text-[#18261F]'
              }`}
              title="Mobile Mode"
            >
              <Smartphone className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={onResetDemo}
            className={`pointer-events-auto inline-flex h-[34px] cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 text-[11.5px] font-extrabold shadow-md backdrop-blur-md transition-all hover:border-[#1B6B46] hover:bg-[#1B6B46] hover:text-[#FAF8F4] active:scale-95 ${pillSurface}`}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
        </div>
      )}

      {/* Floating Bottom Frosted Glass Economics KPI Bar */}
      <KPIBar kpis={kpis} compact={isMobileLayout} isDark={isDark} />
    </main>
  );
}
