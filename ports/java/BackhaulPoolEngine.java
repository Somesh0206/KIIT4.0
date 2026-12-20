import java.util.*;

public class BackhaulPoolEngine {
    static final double EARTH_RADIUS_KM = 6371.0;
    static final double RURAL_ROAD_FACTOR = 1.18;

    record Coordinates(double lat, double lng) {}
    record Village(String id, String name, Coordinates coords) {}
    record CropMeta(String id, String name, String urgency, double spoilageWeight, String defaultPickupWindow) {}

    static class PooledLoad {
        String id;
        String cropId;
        int weightKg;
        String villageId;
        String pickupWindow;
        double marginalDetourKm;
        int soloAutoFare;
        int initialSplitFare;
        int splitFare;
        int savingsPercent;
        int fareDropFromInitial;
    }

    static class BackhaulTruck {
        String id;
        String plateNumber;
        String name;
        String driverName;
        String destinationHubId;
        String destinationName;
        Coordinates destinationCoords;
        int maxCapacityKg;
        List<Coordinates> activeRoute;
        double baseEmptyKm;
        double detourKm;
        int currentLoadKg;
        int fillPercent;
        List<PooledLoad> pooledLoads = new ArrayList<>();
        int driverExtraEarnings;

        BackhaulTruck(String id, String plate, String name, String driver, String hubId, String hubName,
                      Coordinates destCoords, int capKg, List<Coordinates> route) {
            this.id = id;
            this.plateNumber = plate;
            this.name = name;
            this.driverName = driver;
            this.destinationHubId = hubId;
            this.destinationName = hubName;
            this.destinationCoords = destCoords;
            this.maxCapacityKg = capKg;
            this.activeRoute = new ArrayList<>(route);
            this.baseEmptyKm = routeDistanceKm(route);
        }
    }

    static final Map<String, Village> VILLAGES = Map.of(
        "vil-pipili",    new Village("vil-pipili",    "Pipili",    new Coordinates(20.1145, 85.8305)),
        "vil-delang",    new Village("vil-delang",    "Delang",    new Coordinates(20.0725, 85.7685)),
        "vil-jatni",     new Village("vil-jatni",     "Jatni",     new Coordinates(20.1615, 85.7085)),
        "vil-mendhasal", new Village("vil-mendhasal", "Mendhasal", new Coordinates(20.2365, 85.6965))
    );

    static final Map<String, CropMeta> CROPS = Map.of(
        "tomatoes", new CropMeta("tomatoes", "Tomatoes",     "critical", 1.50, "5:50 AM"),
        "greens",   new CropMeta("greens",   "Leafy Greens", "critical", 1.55, "5:45 AM"),
        "milk",     new CropMeta("milk",     "Fresh Milk",   "critical", 1.60, "5:40 AM"),
        "mango",    new CropMeta("mango",    "Mangoes",      "critical", 1.45, "5:55 AM"),
        "brinjal",  new CropMeta("brinjal",  "Brinjal",      "moderate", 1.15, "6:20 AM"),
        "paddy",    new CropMeta("paddy",    "Paddy",        "low",      0.85, "7:00 AM"),
        "onion",    new CropMeta("onion",    "Onions",       "low",      0.90, "6:50 AM")
    );

    static int loadCounter = 0;

    static double haversineKm(Coordinates a, Coordinates b) {
        double dLat = Math.toRadians(b.lat() - a.lat());
        double dLng = Math.toRadians(b.lng() - a.lng());
        double lat1 = Math.toRadians(a.lat());
        double lat2 = Math.toRadians(b.lat());
        double sinLat = Math.sin(dLat / 2.0);
        double sinLng = Math.sin(dLng / 2.0);
        double h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
        return EARTH_RADIUS_KM * 2.0 * Math.atan2(Math.sqrt(h), Math.sqrt(1.0 - h));
    }

    static double routeDistanceKm(List<Coordinates> pts) {
        double total = 0.0;
        for (int i = 0; i < pts.size() - 1; i++) {
            total += haversineKm(pts.get(i), pts.get(i + 1)) * RURAL_ROAD_FACTOR;
        }
        return Math.round(total * 100.0) / 100.0;
    }

    record DetourInsertion(List<Coordinates> route, double addedKm) {}

    static DetourInsertion insertWaypointMinDetour(List<Coordinates> route, Coordinates pickup) {
        for (Coordinates pt : route) {
            if (haversineKm(pt, pickup) < 0.25) {
                return new DetourInsertion(new ArrayList<>(route), 0.4);
            }
        }
        int bestIdx = 1;
        double minAdded = Double.POSITIVE_INFINITY;
        for (int i = 0; i < route.size() - 1; i++) {
            double before = haversineKm(route.get(i), route.get(i + 1)) * RURAL_ROAD_FACTOR;
            double after = (haversineKm(route.get(i), pickup) + haversineKm(pickup, route.get(i + 1))) * RURAL_ROAD_FACTOR;
            double added = Math.max(0.5, after - before);
            if (added < minAdded) {
                minAdded = added;
                bestIdx = i + 1;
            }
        }
        List<Coordinates> updated = new ArrayList<>(route);
        updated.add(bestIdx, pickup);
        return new DetourInsertion(updated, Math.round(minAdded * 10.0) / 10.0);
    }

    static int calculateSoloAutoFare(Coordinates village, Coordinates hub, int weightKg) {
        double directKm = haversineKm(village, hub) * RURAL_ROAD_FACTOR;
        return (int) Math.round(150.0 + directKm * 18.5 + weightKg * 0.42);
    }

    static void recalculateSplitFares(BackhaulTruck truck) {
        int n = truck.pooledLoads.size();
        if (n == 0) return;

        int totalWeight = 0;
        double[] shareWeights = new double[n];
        double totalShareWeight = 0.0;
        for (int i = 0; i < n; i++) {
            PooledLoad ld = truck.pooledLoads.get(i);
            totalWeight += ld.weightKg;
            shareWeights[i] = ld.weightKg * 0.65 + ld.marginalDetourKm * 14.0 + 28.0;
            totalShareWeight += shareWeights[i];
        }

        double discount = Math.min(0.24, Math.max(0.0, (n - 1) * 0.08));
        int totalPoolCost = (int) Math.round((190.0 + truck.detourKm * 18.0 + totalWeight * 0.48) * (1.0 - discount));

        int totalCollected = 0;
        for (int i = 0; i < n; i++) {
            PooledLoad ld = truck.pooledLoads.get(i);
            double ratio = totalShareWeight > 0 ? shareWeights[i] / totalShareWeight : (1.0 / n);
            int cap = (int) Math.round(ld.soloAutoFare * 0.72);
            int fare = Math.max(45, Math.min(cap, (int) Math.round(totalPoolCost * ratio)));

            if (ld.initialSplitFare == 0) ld.initialSplitFare = fare;
            ld.splitFare = fare;
            ld.fareDropFromInitial = Math.max(0, ld.initialSplitFare - fare);
            ld.savingsPercent = Math.max(10, (int) Math.round(((double) (ld.soloAutoFare - fare) / ld.soloAutoFare) * 100.0));
            totalCollected += fare;
        }
        truck.driverExtraEarnings = (int) Math.round(totalCollected * 0.88);
    }

    static List<BackhaulTruck> createInitialTrucks() {
        Coordinates bbsr = new Coordinates(20.2585, 85.7925);
        Coordinates khordha = new Coordinates(20.1835, 85.6215);

        return List.of(
            new BackhaulTruck("truck-1", "OD-02-BH-4821", "Kalia Tata Ace", "Bikram Sahoo",
                "hub-bbsr-mandi", "BBSR Mandi", bbsr, 500,
                List.of(new Coordinates(20.0485, 85.7920), new Coordinates(20.1160, 85.8220),
                        new Coordinates(20.1890, 85.8140), bbsr)),
            new BackhaulTruck("truck-2", "OD-02-KH-7194", "Bapi Bolero Pik-Up", "Ramesh Swain",
                "hub-bbsr-mandi", "BBSR Mandi", bbsr, 650,
                List.of(khordha, new Coordinates(20.1720, 85.7020), new Coordinates(20.2280, 85.7340), bbsr)),
            new BackhaulTruck("truck-3", "OD-02-PL-3309", "Surya Dost+ Cold Link", "Prakash Mohanty",
                "hub-khordha-cold", "Khordha Cold Hub", khordha, 600,
                List.of(bbsr, new Coordinates(20.2380, 85.7140), new Coordinates(20.1940, 85.6620), khordha))
        );
    }

    static BackhaulTruck matchLoad(List<BackhaulTruck> trucks, String cropId, int weightKg, String villageId, String pickupWindow) {
        Village village = VILLAGES.getOrDefault(villageId, VILLAGES.get("vil-pipili"));
        CropMeta crop = CROPS.getOrDefault(cropId, CROPS.get("tomatoes"));

        BackhaulTruck bestTruck = null;
        DetourInsertion bestInsertion = null;
        double bestScore = Double.POSITIVE_INFINITY;

        for (BackhaulTruck t : trucks) {
            if (t.maxCapacityKg - t.currentLoadKg < weightKg) continue;
            DetourInsertion ins = insertWaypointMinDetour(t.activeRoute, village.coords());
            if (ins.addedKm() > 14.0) continue;

            double poolingBonus = (!t.pooledLoads.isEmpty() && ins.addedKm() <= 5.5) ? 2.4 : 0.0;
            double score = ins.addedKm() * crop.spoilageWeight() - poolingBonus;
            if (score < bestScore) {
                bestScore = score;
                bestTruck = t;
                bestInsertion = ins;
            }
        }

        if (bestTruck == null || bestInsertion == null) return null;

        bestTruck.activeRoute = bestInsertion.route();
        bestTruck.detourKm = Math.round((bestTruck.detourKm + bestInsertion.addedKm()) * 10.0) / 10.0;
        bestTruck.currentLoadKg += weightKg;
        bestTruck.fillPercent = Math.min(100, (int) Math.round(((double) bestTruck.currentLoadKg / bestTruck.maxCapacityKg) * 100.0));

        PooledLoad ld = new PooledLoad();
        ld.id = "load-" + (++loadCounter);
        ld.cropId = crop.id();
        ld.weightKg = weightKg;
        ld.villageId = village.id();
        ld.pickupWindow = pickupWindow != null ? pickupWindow : crop.defaultPickupWindow();
        ld.marginalDetourKm = bestInsertion.addedKm();
        ld.soloAutoFare = calculateSoloAutoFare(village.coords(), bestTruck.destinationCoords, weightKg);

        bestTruck.pooledLoads.add(ld);
        recalculateSplitFares(bestTruck);
        return bestTruck;
    }

    public static void main(String[] args) {
        System.out.println("=== BackhaulPool Matching Engine (Java Port) ===\n");
        List<BackhaulTruck> trucks = createInitialTrucks();

        BackhaulTruck t1 = matchLoad(trucks, "tomatoes", 60, "vil-pipili", "6:00 AM");
        int firstFareBefore = t1.pooledLoads.get(0).splitFare;
        System.out.printf("[Load 1] 60 kg Tomatoes (Pipili) -> %s (%s)%n", t1.name, t1.plateNumber);
        System.out.printf("   Detour: +%.1f km | Fill: %d%% | Split Fare: Rs.%d vs Solo Rs.%d (%d%% saved)%n%n",
            t1.detourKm, t1.fillPercent, firstFareBefore, t1.pooledLoads.get(0).soloAutoFare, t1.pooledLoads.get(0).savingsPercent);

        BackhaulTruck t2 = matchLoad(trucks, "brinjal", 120, "vil-delang", "6:20 AM");
        int firstFareAfter = t1.pooledLoads.get(0).splitFare;
        PooledLoad ld2 = t2.pooledLoads.get(t2.pooledLoads.size() - 1);
        System.out.printf("[Load 2] 120 kg Brinjal (Delang) -> %s (%s)%n", t2.name, t2.plateNumber);
        System.out.printf("   Total Detour: +%.1f km | Fill: %d%% | Split Fare: Rs.%d vs Solo Rs.%d (%d%% saved)%n",
            t2.detourKm, t2.fillPercent, ld2.splitFare, ld2.soloAutoFare, ld2.savingsPercent);
        System.out.printf("   Farmer 1 Dynamic Fare Drop: Rs.%d -> Rs.%d (Saved Rs.%d more!)%n%n",
            firstFareBefore, firstFareAfter, firstFareBefore - firstFareAfter);

        BackhaulTruck t3 = matchLoad(trucks, "onion", 50, "vil-jatni", "6:50 AM");
        System.out.printf("[Load 3] 50 kg Onions (Jatni) -> %s (%s)%n", t3.name, t3.plateNumber);

        if (firstFareAfter >= firstFareBefore) {
            throw new IllegalStateException("Expected Farmer 1 fare to drop!");
        }
        System.out.println("\nPASS (Java): Dynamic split-fare pooling verified!");
    }
}
