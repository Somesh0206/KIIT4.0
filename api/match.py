from http.server import BaseHTTPRequestHandler
import json
import math

EARTH_RADIUS_KM = 6371.0
RURAL_ROAD_FACTOR = 1.18

VILLAGES = {
    "vil-pipili": ("Pipili", (20.1145, 85.8305)),
    "vil-delang": ("Delang", (20.0725, 85.7685)),
    "vil-jatni": ("Jatni", (20.1615, 85.7085)),
    "vil-mendhasal": ("Mendhasal", (20.2365, 85.6965)),
}

CROPS = {
    "tomatoes": ("Tomatoes", "critical", 1.50),
    "greens": ("Leafy Greens", "critical", 1.55),
    "milk": ("Fresh Milk", "critical", 1.60),
    "mango": ("Mangoes", "critical", 1.45),
    "brinjal": ("Brinjal", "moderate", 1.15),
    "paddy": ("Paddy", "low", 0.85),
    "onion": ("Onions", "low", 0.90),
}


def haversine_km(a, b):
    d_lat = math.radians(b[0] - a[0])
    d_lng = math.radians(b[1] - a[1])
    lat1 = math.radians(a[0])
    lat2 = math.radians(b[0])
    h = math.sin(d_lat / 2.0) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(d_lng / 2.0) ** 2
    return EARTH_RADIUS_KM * 2.0 * math.atan2(math.sqrt(h), math.sqrt(1.0 - h))


def run_demo_pool(loads):
    bbsr = (20.2585, 85.7925)
    khordha = (20.1835, 85.6215)
    trucks = [
        {"id": "truck-1", "name": "Kalia Tata Ace", "plate": "OD-02-BH-4821", "dest": bbsr, "cap": 500,
         "route": [(20.0485, 85.7920), (20.1160, 85.8220), (20.1890, 85.8140), bbsr], "detour": 0.0, "kg": 0, "loads": []},
        {"id": "truck-2", "name": "Bapi Bolero Pik-Up", "plate": "OD-02-KH-7194", "dest": bbsr, "cap": 650,
         "route": [khordha, (20.1720, 85.7020), (20.2280, 85.7340), bbsr], "detour": 0.0, "kg": 0, "loads": []},
        {"id": "truck-3", "name": "Surya Dost+ Cold Link", "plate": "OD-02-PL-3309", "dest": khordha, "cap": 600,
         "route": [bbsr, (20.2380, 85.7140), (20.1940, 85.6620), khordha], "detour": 0.0, "kg": 0, "loads": []},
    ]

    for idx, item in enumerate(loads, start=1):
        crop_id = item.get("cropId", "tomatoes")
        village_id = item.get("villageId", "vil-pipili")
        weight_kg = int(item.get("weightKg", 60))

        v_name, v_coords = VILLAGES.get(village_id, VILLAGES["vil-pipili"])
        c_name, urgency, s_weight = CROPS.get(crop_id, CROPS["tomatoes"])

        best_t = None
        best_score = float("inf")
        best_added = 0.0
        best_route = None

        for t in trucks:
            if t["cap"] - t["kg"] < weight_kg:
                continue
            route = t["route"]
            min_added = float("inf")
            best_pos = 1
            for i in range(len(route) - 1):
                before = haversine_km(route[i], route[i + 1]) * RURAL_ROAD_FACTOR
                after = (haversine_km(route[i], v_coords) + haversine_km(v_coords, route[i + 1])) * RURAL_ROAD_FACTOR
                added = max(0.5, after - before)
                if added < min_added:
                    min_added = added
                    best_pos = i + 1
            added_km = round(min_added, 1)
            if added_km > 14.0:
                continue
            bonus = 2.4 if (len(t["loads"]) > 0 and added_km <= 5.5) else 0.0
            score = added_km * s_weight - bonus
            if score < best_score:
                best_score = score
                best_t = t
                best_added = added_km
                nr = list(route)
                nr.insert(best_pos, v_coords)
                best_route = nr

        if not best_t:
            continue

        best_t["route"] = best_route
        best_t["detour"] = round(best_t["detour"] + best_added, 1)
        best_t["kg"] += weight_kg
        direct_km = haversine_km(v_coords, best_t["dest"]) * RURAL_ROAD_FACTOR
        solo_fare = int(round(150.0 + direct_km * 18.5 + weight_kg * 0.42))
        best_t["loads"].append({
            "id": f"load-{idx}",
            "crop": c_name,
            "urgency": urgency,
            "village": v_name,
            "weightKg": weight_kg,
            "marginalDetourKm": best_added,
            "soloAutoFare": solo_fare,
            "splitFare": 0,
        })

        n = len(best_t["loads"])
        total_wt = sum(l["weightKg"] for l in best_t["loads"])
        sw = [l["weightKg"] * 0.65 + l["marginalDetourKm"] * 14.0 + 28.0 for l in best_t["loads"]]
        tot_sw = sum(sw)
        disc = min(0.24, max(0.0, (n - 1) * 0.08))
        pool_cost = int(round((190.0 + best_t["detour"] * 18.0 + total_wt * 0.48) * (1.0 - disc)))
        for l, w in zip(best_t["loads"], sw):
            cap = int(round(l["soloAutoFare"] * 0.72))
            fare = max(45, min(cap, int(round(pool_cost * (w / tot_sw)))))
            l["splitFare"] = fare
            l["savingsPercent"] = max(10, int(round(((l["soloAutoFare"] - fare) / l["soloAutoFare"]) * 100.0)))

    return [
        {
            "id": t["id"],
            "name": t["name"],
            "plate": t["plate"],
            "detourKm": t["detour"],
            "fillPercent": min(100, int(round((t["kg"] / t["cap"]) * 100.0))),
            "loads": t["loads"],
        }
        for t in trucks
        if t["loads"]
    ]


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        demo = run_demo_pool([
            {"cropId": "tomatoes", "weightKg": 60, "villageId": "vil-pipili"},
            {"cropId": "brinjal", "weightKg": 120, "villageId": "vil-delang"},
        ])
        payload = {
            "ok": True,
            "runtime": "python3-vercel-serverless",
            "engine": "BackhaulPool Matching Engine",
            "matchedTrucks": demo,
        }
        body = json.dumps(payload).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        length = int(self.headers.get("Content-Length", "0"))
        raw = self.rfile.read(length) if length > 0 else b"{}"
        try:
            data = json.loads(raw.decode("utf-8"))
            loads = data.get("loads") or [
                {"cropId": "tomatoes", "weightKg": 60, "villageId": "vil-pipili"},
                {"cropId": "brinjal", "weightKg": 120, "villageId": "vil-delang"},
            ]
        except Exception:
            loads = [{"cropId": "tomatoes", "weightKg": 60, "villageId": "vil-pipili"}]

        payload = {
            "ok": True,
            "runtime": "python3-vercel-serverless",
            "matchedTrucks": run_demo_pool(loads),
        }
        body = json.dumps(payload).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(body)
