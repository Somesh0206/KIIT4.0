#include <algorithm>
#include <cmath>
#include <cstddef>
#include <iomanip>
#include <iostream>
#include <map>
#include <sstream>
#include <string>
#include <utility>
#include <vector>

namespace backhaulpool {

const double EARTH_RADIUS_KM = 6371.0;
const double RURAL_ROAD_FACTOR = 1.18;
const double PI = 3.14159265358979323846;

inline int roundToInt(double val) {
    return static_cast<int>(std::floor(val + 0.5));
}

inline double round1(double val) {
    return std::floor(val * 10.0 + 0.5) / 10.0;
}

inline double round2(double val) {
    return std::floor(val * 100.0 + 0.5) / 100.0;
}

inline std::string intToString(int value) {
    std::ostringstream oss;
    oss << value;
    return oss.str();
}

struct Coordinates {
    double lat;
    double lng;

    Coordinates(double latitude = 0.0, double longitude = 0.0)
        : lat(latitude), lng(longitude) {}
};

struct Village {
    std::string id;
    std::string name;
    Coordinates coords;

    Village() : id(), name(), coords() {}
    Village(const std::string &villageId, const std::string &villageName,
            const Coordinates &villageCoords)
        : id(villageId), name(villageName), coords(villageCoords) {}
};

struct CropMeta {
    std::string id;
    std::string name;
    std::string urgency;
    double spoilageWeight;
    std::string defaultPickupWindow;

    CropMeta()
        : id(), name(), urgency(), spoilageWeight(1.0), defaultPickupWindow() {}
    CropMeta(const std::string &cropId, const std::string &cropName,
             const std::string &cropUrgency, double weight,
             const std::string &pickup)
        : id(cropId), name(cropName), urgency(cropUrgency),
          spoilageWeight(weight), defaultPickupWindow(pickup) {}
};

struct PooledLoad {
    std::string id;
    std::string cropId;
    int weightKg;
    std::string villageId;
    std::string pickupWindow;
    double marginalDetourKm;
    int soloAutoFare;
    int initialSplitFare;
    int splitFare;
    int savingsPercent;
    int fareDropFromInitial;

    PooledLoad()
        : id(), cropId(), weightKg(0), villageId(), pickupWindow(),
          marginalDetourKm(0.0), soloAutoFare(0), initialSplitFare(0),
          splitFare(0), savingsPercent(0), fareDropFromInitial(0) {}
};

struct BackhaulTruck {
    std::string id;
    std::string plateNumber;
    std::string name;
    std::string driverName;
    std::string destinationHubId;
    std::string destinationName;
    Coordinates destinationCoords;
    int maxCapacityKg;
    std::vector<Coordinates> activeRoute;
    double baseEmptyKm;
    double detourKm;
    int currentLoadKg;
    int fillPercent;
    std::vector<PooledLoad> pooledLoads;
    int driverExtraEarnings;

    BackhaulTruck(const std::string &truckId, const std::string &plate,
                  const std::string &truckName, const std::string &driver,
                  const std::string &hubId, const std::string &hubName,
                  const Coordinates &destCoords, int capacityKg,
                  const std::vector<Coordinates> &route, double emptyKm)
        : id(truckId), plateNumber(plate), name(truckName), driverName(driver),
          destinationHubId(hubId), destinationName(hubName),
          destinationCoords(destCoords), maxCapacityKg(capacityKg),
          activeRoute(route), baseEmptyKm(emptyKm), detourKm(0.0),
          currentLoadKg(0), fillPercent(0), pooledLoads(),
          driverExtraEarnings(0) {}
};

inline double toRad(double deg) { return deg * PI / 180.0; }

double haversineKm(const Coordinates &a, const Coordinates &b) {
    double dLat = toRad(b.lat - a.lat);
    double dLng = toRad(b.lng - a.lng);
    double lat1 = toRad(a.lat);
    double lat2 = toRad(b.lat);

    double sinLat = std::sin(dLat / 2.0);
    double sinLng = std::sin(dLng / 2.0);
    double h =
        sinLat * sinLat + std::cos(lat1) * std::cos(lat2) * sinLng * sinLng;
    return EARTH_RADIUS_KM * 2.0 * std::atan2(std::sqrt(h), std::sqrt(1.0 - h));
}

double routeDistanceKm(const std::vector<Coordinates> &pts) {
    double total = 0.0;
    for (std::size_t i = 0; i + 1 < pts.size(); ++i) {
        total += haversineKm(pts[i], pts[i + 1]) * RURAL_ROAD_FACTOR;
    }
    return round2(total);
}

std::pair<std::vector<Coordinates>, double>
insertWaypointMinDetour(const std::vector<Coordinates> &route,
                        const Coordinates &pickup) {
    for (std::size_t i = 0; i < route.size(); ++i) {
        if (haversineKm(route[i], pickup) < 0.25) {
            return std::make_pair(route, 0.4);
        }
    }

    std::size_t bestIdx = 1;
    double minAdded = 1e9;
    for (std::size_t i = 0; i + 1 < route.size(); ++i) {
        double before = haversineKm(route[i], route[i + 1]) * RURAL_ROAD_FACTOR;
        double after =
            (haversineKm(route[i], pickup) + haversineKm(pickup, route[i + 1])) *
            RURAL_ROAD_FACTOR;
        double added = std::max(0.5, after - before);
        if (added < minAdded) {
            minAdded = added;
            bestIdx = i + 1;
        }
    }

    std::vector<Coordinates> updated = route;
    updated.insert(updated.begin() + static_cast<std::ptrdiff_t>(bestIdx),
                   pickup);
    return std::make_pair(updated, round1(minAdded));
}

int calculateSoloAutoFare(const Coordinates &village, const Coordinates &hub,
                          int weightKg) {
    double directKm = haversineKm(village, hub) * RURAL_ROAD_FACTOR;
    return roundToInt(150.0 + directKm * 18.5 + weightKg * 0.42);
}

void recalculateTruckSplitFares(BackhaulTruck &truck) {
    std::size_t n = truck.pooledLoads.size();
    if (n == 0) return;

    int totalWeightKg = 0;
    std::vector<double> shareWeights(n, 0.0);
    double totalShareWeight = 0.0;

    for (std::size_t i = 0; i < n; ++i) {
        totalWeightKg += truck.pooledLoads[i].weightKg;
        shareWeights[i] = truck.pooledLoads[i].weightKg * 0.65 +
                          truck.pooledLoads[i].marginalDetourKm * 14.0 + 28.0;
        totalShareWeight += shareWeights[i];
    }

    double discount =
        std::min(0.24, std::max(0.0, static_cast<double>(n - 1) * 0.08));
    int totalPoolCost = roundToInt(
        (190.0 + truck.detourKm * 18.0 + totalWeightKg * 0.48) *
        (1.0 - discount));

    int totalCollected = 0;
    for (std::size_t i = 0; i < n; ++i) {
        PooledLoad &ld = truck.pooledLoads[i];
        double ratio = totalShareWeight > 0.0
                           ? (shareWeights[i] / totalShareWeight)
                           : (1.0 / static_cast<double>(n));
        int cap = roundToInt(ld.soloAutoFare * 0.72);
        int fare = std::max(45, std::min(cap, roundToInt(totalPoolCost * ratio)));

        if (ld.initialSplitFare == 0) ld.initialSplitFare = fare;
        ld.splitFare = fare;
        ld.fareDropFromInitial = std::max(0, ld.initialSplitFare - fare);
        ld.savingsPercent = std::max(
            10,
            roundToInt((static_cast<double>(ld.soloAutoFare - fare) /
                        static_cast<double>(ld.soloAutoFare)) *
                       100.0));
        totalCollected += fare;
    }

    truck.driverExtraEarnings = roundToInt(totalCollected * 0.88);
}

class MatchingEngine {
public:
    MatchingEngine() : loadSeq_(0) {
        villages_["vil-pipili"] = Village("vil-pipili", "Pipili", Coordinates(20.1145, 85.8305));
        villages_["vil-delang"] = Village("vil-delang", "Delang", Coordinates(20.0725, 85.7685));
        villages_["vil-jatni"] = Village("vil-jatni", "Jatni", Coordinates(20.1615, 85.7085));
        villages_["vil-mendhasal"] = Village("vil-mendhasal", "Mendhasal", Coordinates(20.2365, 85.6965));

        crops_["tomatoes"] = CropMeta("tomatoes", "Tomatoes", "critical", 1.50, "5:50 AM");
        crops_["greens"] = CropMeta("greens", "Leafy Greens", "critical", 1.55, "5:45 AM");
        crops_["milk"] = CropMeta("milk", "Fresh Milk", "critical", 1.60, "5:40 AM");
        crops_["mango"] = CropMeta("mango", "Mangoes", "critical", 1.45, "5:55 AM");
        crops_["brinjal"] = CropMeta("brinjal", "Brinjal", "moderate", 1.15, "6:20 AM");
        crops_["paddy"] = CropMeta("paddy", "Paddy", "low", 0.85, "7:00 AM");
        crops_["onion"] = CropMeta("onion", "Onions", "low", 0.90, "6:50 AM");

        Coordinates bbsr(20.2585, 85.7925);
        Coordinates khordha(20.1835, 85.6215);

        std::vector<Coordinates> r1;
        r1.push_back(Coordinates(20.0485, 85.7920));
        r1.push_back(Coordinates(20.1160, 85.8220));
        r1.push_back(Coordinates(20.1890, 85.8140));
        r1.push_back(bbsr);

        std::vector<Coordinates> r2;
        r2.push_back(khordha);
        r2.push_back(Coordinates(20.1720, 85.7020));
        r2.push_back(Coordinates(20.2280, 85.7340));
        r2.push_back(bbsr);

        std::vector<Coordinates> r3;
        r3.push_back(bbsr);
        r3.push_back(Coordinates(20.2380, 85.7140));
        r3.push_back(Coordinates(20.1940, 85.6620));
        r3.push_back(khordha);

        trucks_.push_back(BackhaulTruck(
            "truck-1", "OD-02-BH-4821", "Kalia Tata Ace", "Bikram Sahoo",
            "hub-bbsr-mandi", "BBSR Mandi", bbsr, 500, r1, routeDistanceKm(r1)));
        trucks_.push_back(BackhaulTruck(
            "truck-2", "OD-02-KH-7194", "Bapi Bolero Pik-Up", "Ramesh Swain",
            "hub-bbsr-mandi", "BBSR Mandi", bbsr, 650, r2, routeDistanceKm(r2)));
        trucks_.push_back(BackhaulTruck(
            "truck-3", "OD-02-PL-3309", "Surya Dost+ Cold Link", "Prakash Mohanty",
            "hub-khordha-cold", "Khordha Cold Hub", khordha, 600, r3, routeDistanceKm(r3)));
    }

    int matchLoad(const std::string &cropId, int weightKg,
                  const std::string &villageId,
                  const std::string &pickupWindow) {
        std::map<std::string, Village>::const_iterator vIt = villages_.find(villageId);
        if (vIt == villages_.end()) vIt = villages_.find("vil-pipili");
        const Village &village = vIt->second;

        std::map<std::string, CropMeta>::const_iterator cIt = crops_.find(cropId);
        if (cIt == crops_.end()) cIt = crops_.find("tomatoes");
        const CropMeta &crop = cIt->second;

        int bestIdx = -1;
        double bestScore = 1e9;
        double bestDetour = 0.0;
        std::vector<Coordinates> bestRoute;

        for (std::size_t i = 0; i < trucks_.size(); ++i) {
            if (trucks_[i].maxCapacityKg - trucks_[i].currentLoadKg < weightKg)
                continue;

            std::pair<std::vector<Coordinates>, double> inserted =
                insertWaypointMinDetour(trucks_[i].activeRoute, village.coords);
            double addedKm = inserted.second;
            if (addedKm > 14.0) continue;

            double poolingBonus =
                (!trucks_[i].pooledLoads.empty() && addedKm <= 5.5) ? 2.4 : 0.0;
            double score = addedKm * crop.spoilageWeight - poolingBonus;
            if (score < bestScore) {
                bestScore = score;
                bestIdx = static_cast<int>(i);
                bestDetour = addedKm;
                bestRoute = inserted.first;
            }
        }

        if (bestIdx < 0) return -1;

        BackhaulTruck &truck = trucks_[static_cast<std::size_t>(bestIdx)];
        truck.activeRoute = bestRoute;
        truck.detourKm = round1(truck.detourKm + bestDetour);
        truck.currentLoadKg += weightKg;
        truck.fillPercent = std::min(
            100,
            roundToInt((static_cast<double>(truck.currentLoadKg) /
                        static_cast<double>(truck.maxCapacityKg)) *
                       100.0));

        PooledLoad ld;
        ld.id = "load-" + intToString(++loadSeq_);
        ld.cropId = crop.id;
        ld.weightKg = weightKg;
        ld.villageId = village.id;
        ld.pickupWindow =
            pickupWindow.empty() ? crop.defaultPickupWindow : pickupWindow;
        ld.marginalDetourKm = bestDetour;
        ld.soloAutoFare = calculateSoloAutoFare(village.coords,
                                                truck.destinationCoords, weightKg);

        truck.pooledLoads.push_back(ld);
        recalculateTruckSplitFares(truck);
        return bestIdx;
    }

    const std::vector<BackhaulTruck> &trucks() const { return trucks_; }

private:
    std::map<std::string, Village> villages_;
    std::map<std::string, CropMeta> crops_;
    std::vector<BackhaulTruck> trucks_;
    int loadSeq_;
};

} // namespace backhaulpool

int main() {
    std::cout << "=== BackhaulPool Matching Engine (C++ Port) ===\n\n";
    backhaulpool::MatchingEngine engine;

    int t1 = engine.matchLoad("tomatoes", 60, "vil-pipili", "6:00 AM");
    if (t1 < 0) {
        std::cerr << "FAIL: Load 1 did not match!\n";
        return 1;
    }
    const backhaulpool::BackhaulTruck &truck1 =
        engine.trucks()[static_cast<std::size_t>(t1)];
    int firstFareBefore = truck1.pooledLoads[0].splitFare;
    std::cout << "[Load 1] 60 kg Tomatoes (Pipili) -> " << truck1.name
              << " | Detour: +" << std::fixed << std::setprecision(1)
              << truck1.detourKm << " km | Split Fare: Rs." << firstFareBefore
              << " vs Solo Rs." << truck1.pooledLoads[0].soloAutoFare << "\n\n";

    int t2 = engine.matchLoad("brinjal", 120, "vil-delang", "6:20 AM");
    if (t2 < 0) {
        std::cerr << "FAIL: Load 2 did not match!\n";
        return 1;
    }
    const backhaulpool::BackhaulTruck &truck1After =
        engine.trucks()[static_cast<std::size_t>(t1)];
    const backhaulpool::BackhaulTruck &truck2 =
        engine.trucks()[static_cast<std::size_t>(t2)];
    int firstFareAfter = truck1After.pooledLoads[0].splitFare;
    const backhaulpool::PooledLoad &ld2 = truck2.pooledLoads.back();

    std::cout << "[Load 2] 120 kg Brinjal (Delang) -> " << truck2.name
              << " | Total Detour: +" << truck2.detourKm
              << " km | Fill: " << truck2.fillPercent << "%\n"
              << "   Farmer 2 Split Fare: Rs." << ld2.splitFare
              << " vs Solo Rs." << ld2.soloAutoFare << "\n"
              << "   Farmer 1 Dynamic Fare Drop: Rs." << firstFareBefore
              << " -> Rs." << firstFareAfter << " (Saved Rs."
              << (firstFareBefore - firstFareAfter) << " more!)\n\n";

    int t3 = engine.matchLoad("onion", 50, "vil-jatni", "6:50 AM");
    if (t3 < 0) {
        std::cerr << "FAIL: Load 3 did not match!\n";
        return 1;
    }
    std::cout << "[Load 3] 50 kg Onions (Jatni) -> "
              << engine.trucks()[static_cast<std::size_t>(t3)].name << "\n";

    if (firstFareAfter >= firstFareBefore) {
        std::cerr << "FAIL: Expected Farmer 1 fare to drop!\n";
        return 1;
    }

    std::cout << "\nPASS (C++): Dynamic split-fare pooling verified!\n";
    return 0;
}
