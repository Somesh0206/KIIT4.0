from __future__ import annotations
from dataclasses import dataclass, field
import math
from typing import Dict, List, Optional, Tuple

EARTH_RADIUS_KM = 6371.0
RURAL_ROAD_FACTOR = 1.18

Coordinates = Tuple[float, float]


@dataclass(frozen=True)
class Village:
    id: str
    name: str
    coords: Coordinates


@dataclass(frozen=True)
class CropMeta:
    id: str
    name: str
    category: str
    urgency: str
    spoilage_weight: float
    default_pickup_window: str


@dataclass
class PooledLoad:
    id: str
    crop_id: str
    weight_kg: int
    village_id: str
    pickup_window: str
    marginal_detour_km: float
    solo_auto_fare: int
    initial_split_fare: int = 0
    split_fare: int = 0
    savings_percent: int = 0
    fare_drop_from_initial: int = 0


@dataclass
class BackhaulTruck:
    id: str
    plate_number: str
    name: str
    driver_name: str
    destination_hub_id: str
    destination_name: str
    destination_coords: Coordinates
    max_capacity_kg: int
    active_route: List[Coordinates]
    base_empty_km: float
    detour_km: float = 0.0
    current_load_kg: int = 0
    fill_percent: int = 0
    pooled_loads: List[PooledLoad] = field(default_factory=list)
    driver_extra_earnings: int = 0


VILLAGES: Dict[str, Village] = {
    "vil-pipili": Village("vil-pipili", "Pipili", (20.1145, 85.8305)),
    "vil-delang": Village("vil-delang", "Delang", (20.0725, 85.7685)),
    "vil-jatni": Village("vil-jatni", "Jatni", (20.1615, 85.7085)),
    "vil-mendhasal": Village("vil-mendhasal", "Mendhasal", (20.2365, 85.6965)),
}

CROPS: Dict[str, CropMeta] = {
    "tomatoes": CropMeta("tomatoes", "Tomatoes", "vegetable", "critical", 1.50, "5:50 AM"),
    "greens": CropMeta("greens", "Leafy Greens", "vegetable", "critical", 1.55, "5:45 AM"),
    "milk": CropMeta("milk", "Fresh Milk", "grocery", "critical", 1.60, "5:40 AM"),
    "mango": CropMeta("mango", "Mangoes", "fruit", "critical", 1.45, "5:55 AM"),
    "brinjal": CropMeta("brinjal", "Brinjal", "vegetable", "moderate", 1.15, "6:20 AM"),
    "banana": CropMeta("banana", "Bananas", "fruit", "moderate", 1.20, "6:15 AM"),
    "paddy": CropMeta("paddy", "Paddy", "grocery", "low", 0.85, "7:00 AM"),
    "onion": CropMeta("onion", "Onions", "vegetable", "low", 0.90, "6:50 AM"),
    "potato": CropMeta("potato", "Potatoes", "vegetable", "low", 0.88, "6:55 AM"),
}


def haversine_km(a: Coordinates, b: Coordinates) -> float:
    d_lat = math.radians(b[0] - a[0])
    d_lng = math.radians(b[1] - a[1])
    lat1 = math.radians(a[0])
    lat2 = math.radians(b[0])
    h = math.sin(d_lat / 2.0) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(d_lng / 2.0) ** 2
    return EARTH_RADIUS_KM * 2.0 * math.atan2(math.sqrt(h), math.sqrt(1.0 - h))


def route_distance_km(pts: List[Coordinates]) -> float:
    total = sum(haversine_km(pts[i], pts[i + 1]) * RURAL_ROAD_FACTOR for i in range(len(pts) - 1))
    return round(total, 2)


def insert_waypoint_min_detour(
    route: List[Coordinates], pickup: Coordinates
) -> Tuple[List[Coordinates], float]:
    for pt in route:
        if haversine_km(pt, pickup) < 0.25:
            return list(route), 0.4

    best_idx = 1
    min_added = float("inf")
    for i in range(len(route) - 1):
        before = haversine_km(route[i], route[i + 1]) * RURAL_ROAD_FACTOR
        after = (haversine_km(route[i], pickup) + haversine_km(pickup, route[i + 1])) * RURAL_ROAD_FACTOR
        added = max(0.5, after - before)
        if added < min_added:
            min_added = added
            best_idx = i + 1

    updated = list(route)
    updated.insert(best_idx, pickup)
    return updated, round(min_added, 1)


def calculate_solo_auto_fare(village: Coordinates, hub: Coordinates, weight_kg: int) -> int:
    direct_km = haversine_km(village, hub) * RURAL_ROAD_FACTOR
    return int(round(150.0 + direct_km * 18.5 + weight_kg * 0.42))


def recalculate_split_fares(truck: BackhaulTruck) -> None:
    n = len(truck.pooled_loads)
    if n == 0:
        return

    total_weight = sum(ld.weight_kg for ld in truck.pooled_loads)
    share_weights = [ld.weight_kg * 0.65 + ld.marginal_detour_km * 14.0 + 28.0 for ld in truck.pooled_loads]
    total_share = sum(share_weights)

    discount = min(0.24, max(0.0, (n - 1) * 0.08))
    total_pool_cost = int(round((190.0 + truck.detour_km * 18.0 + total_weight * 0.48) * (1.0 - discount)))

    total_collected = 0
    for ld, sw in zip(truck.pooled_loads, share_weights):
        ratio = sw / total_share if total_share > 0 else 1.0 / n
        cap = int(round(ld.solo_auto_fare * 0.72))
        fare = max(45, min(cap, int(round(total_pool_cost * ratio))))

        if ld.initial_split_fare == 0:
            ld.initial_split_fare = fare
        ld.split_fare = fare
        ld.fare_drop_from_initial = max(0, ld.initial_split_fare - fare)
        ld.savings_percent = max(10, int(round(((ld.solo_auto_fare - fare) / ld.solo_auto_fare) * 100.0)))
        total_collected += fare

    truck.driver_extra_earnings = int(round(total_collected * 0.88))


def create_initial_trucks() -> List[BackhaulTruck]:
    bbsr = (20.2585, 85.7925)
    khordha = (20.1835, 85.6215)
    r1 = [(20.0485, 85.7920), (20.1160, 85.8220), (20.1890, 85.8140), bbsr]
    r2 = [khordha, (20.1720, 85.7020), (20.2280, 85.7340), bbsr]
    r3 = [bbsr, (20.2380, 85.7140), (20.1940, 85.6620), khordha]

    return [
        BackhaulTruck("truck-1", "OD-02-BH-4821", "Kalia Tata Ace", "Bikram Sahoo",
                      "hub-bbsr-mandi", "BBSR Mandi", bbsr, 500, r1, route_distance_km(r1)),
        BackhaulTruck("truck-2", "OD-02-KH-7194", "Bapi Bolero Pik-Up", "Ramesh Swain",
                      "hub-bbsr-mandi", "BBSR Mandi", bbsr, 650, r2, route_distance_km(r2)),
        BackhaulTruck("truck-3", "OD-02-PL-3309", "Surya Dost+ Cold Link", "Prakash Mohanty",
                      "hub-khordha-cold", "Khordha Cold Hub", khordha, 600, r3, route_distance_km(r3)),
    ]


_load_counter = 0


def match_load_to_backhaul(
    trucks: List[BackhaulTruck],
    crop_id: str,
    weight_kg: int,
    village_id: str,
    pickup_window: Optional[str] = None,
) -> Optional[BackhaulTruck]:
    global _load_counter
    village = VILLAGES.get(village_id, VILLAGES["vil-pipili"])
    crop = CROPS.get(crop_id, CROPS["tomatoes"])

    best_truck: Optional[BackhaulTruck] = None
    best_route: List[Coordinates] = []
    best_detour = 0.0
    best_score = float("inf")

    for t in trucks:
        if t.max_capacity_kg - t.current_load_kg < weight_kg:
            continue
        cand_route, added_km = insert_waypoint_min_detour(t.active_route, village.coords)
        if added_km > 14.0:
            continue
        pooling_bonus = 2.4 if (len(t.pooled_loads) > 0 and added_km <= 5.5) else 0.0
        score = added_km * crop.spoilage_weight - pooling_bonus
        if score < best_score:
            best_score = score
            best_truck = t
            best_route = cand_route
            best_detour = added_km

    if best_truck is None:
        return None

    best_truck.active_route = best_route
    best_truck.detour_km = round(best_truck.detour_km + best_detour, 1)
    best_truck.current_load_kg += weight_kg
    best_truck.fill_percent = min(100, int(round((best_truck.current_load_kg / best_truck.max_capacity_kg) * 100.0)))

    _load_counter += 1
    ld = PooledLoad(
        id=f"load-{_load_counter}",
        crop_id=crop.id,
        weight_kg=weight_kg,
        village_id=village.id,
        pickup_window=pickup_window or crop.default_pickup_window,
        marginal_detour_km=best_detour,
        solo_auto_fare=calculate_solo_auto_fare(village.coords, best_truck.destination_coords, weight_kg),
    )
    best_truck.pooled_loads.append(ld)
    recalculate_split_fares(best_truck)
    return best_truck


if __name__ == "__main__":
    print("=== BackhaulPool Matching Engine (Python 3 Port) ===\n")
    fleet = create_initial_trucks()

    t1 = match_load_to_backhaul(fleet, "tomatoes", 60, "vil-pipili", "6:00 AM")
    assert t1 is not None
    first_before = t1.pooled_loads[0].split_fare
    print(f"[Load 1] 60 kg Tomatoes (Pipili) -> {t1.name} ({t1.plate_number})")
    print(f"   Detour: +{t1.detour_km} km | Fill: {t1.fill_percent}% | Split Fare: Rs.{first_before} vs Solo Rs.{t1.pooled_loads[0].solo_auto_fare} ({t1.pooled_loads[0].savings_percent}% saved)\n")

    t2 = match_load_to_backhaul(fleet, "brinjal", 120, "vil-delang", "6:20 AM")
    assert t2 is not None
    first_after = t1.pooled_loads[0].split_fare
    ld2 = t2.pooled_loads[-1]
    print(f"[Load 2] 120 kg Brinjal (Delang) -> {t2.name} ({t2.plate_number})")
    print(f"   Total Detour: +{t2.detour_km} km | Fill: {t2.fill_percent}% | Split Fare: Rs.{ld2.split_fare} vs Solo Rs.{ld2.solo_auto_fare} ({ld2.savings_percent}% saved)")
    print(f"   Farmer 1 Dynamic Fare Drop: Rs.{first_before} -> Rs.{first_after} (Saved Rs.{first_before - first_after} more!)\n")

    t3 = match_load_to_backhaul(fleet, "onion", 50, "vil-jatni", "6:50 AM")
    assert t3 is not None
    print(f"[Load 3] 50 kg Onions (Jatni) -> {t3.name} ({t3.plate_number})")

    assert first_after < first_before, "Expected Farmer 1 fare to drop!"
    print("\nPASS (Python 3): Dynamic split-fare pooling verified!")
