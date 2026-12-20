#include <algorithm>
#include <cmath>
#include <iomanip>
#include <iostream>
#include <string>
#include <unordered_map>
#include <vector>

namespace backhaulpool {

constexpr double EARTH_RADIUS_KM = 6371.0;
constexpr double RURAL_ROAD_FACTOR = 1.18;
constexpr double PI = 3.14159265358979323846;

struct Coordinates {
    double lat;
    double lng;
};

struct Village {
    std::string id;
    std::string name;
    Coordinates coords;
};

struct CropMeta {
    std::string id;
    std::string name;
    std::string urgency;
    double spoilageWeight;
    std::string defaultPickupWindow;
};

struct PooledLoad {
    std::string id;
    std::string cropId;
    int weightKg = 0;
    std::string villageId;
    std::string pickupWindow;
    double marginalDetourKm = 0.0;
    int soloAutoFare = 0;
    int initialSplitFare = 0;
    int splitFare = 0;
    int savingsPercent = 0;
    int fareDropFromInitial = 0;
};

struct BackhaulTruck {
    std::string id;
    std::string plateNumber;
    std::string name;
    std::string driverName;
    std::string destinationHubId;
    std::string destinationName;
    Coordinates destinationCoords;
    int maxCapacityKg = 500;
    std::vector<Coordinates> activeRoute;
    double baseEmptyKm = 0.0;
    double detourKm = 0.0;
    int currentLoadKg = 0;
    int fillPercent = 0;
    std::vector<PooledLoad> pooledLoads;
    int driverExtraEarnings = 0;
};

inline double toRad(double deg) { return deg * PI / 180.0; }

double haversineKm(const Coordinates& a, const Coordinates& b) {
    double dLat = toRad(b.lat - a.lat);
    double dLng = toRad(b.lng - a.lng);
    double lat1 = toRad(a.lat);
    double lat2 = toRad(b.lat);

    double sinLat = std::sin(dLat / 2.0);
    double sinLng = std::sin(dLng / 2.0);
    double h = sinLat * sinLat + std::cos(lat1) * std::cos(lat2) * sinLng * sinLng;
    return EARTH_RADIUS_KM * 2.0 * std::atan2(std::sqrt(h), std::sqrt(1.0 - h));
}

double routeDistanceKm(const std::vector<Coordinates>& pts) {
    double total = 0.0;
    for (size_t i = 0; i + 1 < pts.size(); ++i) {
        total += haversineKm(pts[i], pts[i + 1]) * RURAL_ROAD_FACTOR;
    }
    return std::round(total * 100.0) / 100.0;
}

std::pair<std::vector<Coordinates>, double> insertWaypointMinDetour(
    const std::vector<Coordinates>& route,
    const Coordinates& pickup
) {
    for (const auto& pt : route) {
        if (haversineKm(pt, pickup) < 0.25) {
            return {route, 0.4};
        }
    }

    size_t bestIdx = 1;
    double minAdded = 1e9;
    for (size_t i = 0; i + 1 < route.size(); ++i) {
        double before = haversineKm(route[i], route[i + 1]) * RURAL_ROAD_FACTOR;
        double after = (haversineKm(route[i], pickup) + haversineKm(pickup, route[i + 1])) * RURAL_ROAD_FACTOR;
        double added = std::max(0.5, after - before);
        if (added < minAdded) {
            minAdded = added;
            bestIdx = i + 1;
        }
    }

    std::vector<Coordinates> updated = route;
    updated.insert(updated.begin() + static_cast<std::ptrdiff_t>(bestIdx), pickup);
    return {updated, std::round(minAdded * 10.0) / 10.0};
}

int calculateSoloAutoFare(const Coordinates& village, const Coordinates& hub, int weightKg) {
    double directKm = haversineKm(village, hub) * RURAL_ROAD_FACTOR;
    return static_cast<int>(std::llround(150.0 + directKm * 18.5 + weightKg * 0.42));
}

void recalculateTruckSplitFares(BackhaulTruck& truck) {
    size_t n = truck.pooledLoads.size();
    if (n == 0) return;

    int totalWeightKg = 0;
    std::vector<double> shareWeights(n, 0.0);
    double totalShareWeight = 0.0;

    for (size_t i = 0; i < n; ++i) {
        totalWeightKg += truck.pooledLoads[i].weightKg;
        shareWeights[i] = truck.pooledLoads[i].weightKg * 0.65
                        + truck.pooledLoads[i].marginalDetourKm * 14.0
                        + 28.0;
        totalShareWeight += shareWeights[i];
    }

    double discount = std::min(0.24, std::max(0.0, static_cast<double>(n - 1) * 0.08));
    int totalPoolCost = static_cast<int>(std::llround(
        (190.0 + truck.detourKm * 18.0 + totalWeightKg * 0.48) * (1.0 - discount)
    ));

    int totalCollected = 0;
    for (size_t i = 0; i < n; ++i) {
        auto& ld = truck.pooledLoads[i];
        double ratio = totalShareWeight > 0.0 ? (shareWeights[i] / totalShareWeight) : (1.0 / n);
        int cap = static_cast<int>(std::llround(ld.soloAutoFare * 0.72));
        int fare = std::max(45, std::min(cap, static_cast<int>(std::llround(totalPoolCost * ratio))));

        if (ld.initialSplitFare == 0) ld.initialSplitFare = fare;
        ld.splitFare = fare;
        ld.fareDropFromInitial = std::max(0, ld.initialSplitFare - fare);
        ld.savingsPercent = std::max(
            10,
            static_cast<int>(std::llround((static_cast<double>(ld.soloAutoFare - fare) / ld.soloAutoFare) * 100.0))
        );
        totalCollected += fare;
    }

    truck.driverExtraEarnings = static_cast<int>(std::llround(totalCollected * 0.88));
}

class MatchingEngine {
public:
    MatchingEngine() {
        villages_ = {
            {"vil-pipili",    {"vil-pipili",    "Pipili",    {20.1145, 85.8305}}},
            {"vil-delang",    {"vil-delang",    "Delang",    {20.0725, 85.7685}}},
            {"vil-jatni",     {"vil-jatni",     "Jatni",     {20.1615, 85.7085}}},
            {"vil-mendhasal", {"vil-mendhasal", "Mendhasal", {20.2365, 85.6965}}}
        };

        crops_ = {
            {"tomatoes", {"tomatoes", "Tomatoes",     "critical", 1.50, "5:50 AM"}},
            {"greens",   {"greens",   "Leafy Greens", "critical", 1.55, "5:45 AM"}},
            {"milk",     {"milk",     "Fresh Milk",   "critical", 1.60, "5:40 AM"}},
            {"mango",    {"mango",    "Mangoes",      "critical", 1.45, "5:55 AM"}},
            {"brinjal",  {"brinjal",  "Brinjal",      "moderate", 1.15, "6:20 AM"}},
            {"paddy",    {"paddy",    "Paddy",        "low",      0.85, "7:00 AM"}},
            {"onion",    {"onion",    "Onions",       "low",      0.90, "6:50 AM"}}
        };

        Coordinates bbsr{20.2585, 85.7925};
        Coordinates khordha{20.1835, 85.6215};

        std::vector<Coordinates> r1 = {{20.0485, 85.7920}, {20.1160, 85.8220}, {20.1890, 85.8140}, bbsr};
        std::vector<Coordinates> r2 = {khordha, {20.1720, 85.7020}, {20.2280, 85.7340}, bbsr};
        std::vector<Coordinates> r3 = {bbsr, {20.2380, 85.7140}, {20.1940, 85.6620}, khordha};

        trucks_ = {
            {"truck-1", "OD-02-BH-4821", "Kalia Tata Ace",        "Bikram Sahoo",    "hub-bbsr-mandi",   "BBSR Mandi",       bbsr,    500, r1, routeDistanceKm(r1), 0, 0, 0, {}, 0},
            {"truck-2", "OD-02-KH-7194", "Bapi Bolero Pik-Up",    "Ramesh Swain",    "hub-bbsr-mandi",   "BBSR Mandi",       bbsr,    650, r2, routeDistanceKm(r2), 0, 0, 0, {}, 0},
            {"truck-3", "OD-02-PL-3309", "Surya Dost+ Cold Link", "Prakash Mohanty", "hub-khordha-cold", "Khordha Cold Hub", khordha, 600, r3, routeDistanceKm(r3), 0, 0, 0, {}, 0}
        };
    }

    int matchLoad(const std::string& cropId, int weightKg, const std::string& villageId, const std::string& pickupWindow) {
        const auto& village = villages_.count(villageId) ? villages_.at(villageId) : villages_.at("vil-pipili");
        const auto& crop = crops_.count(cropId) ? crops_.at(cropId) : crops_.at("tomatoes");

        int bestIdx = -1;
        double bestScore = 1e9;
        double bestDetour = 0.0;
        std::vector<Coordinates> bestRoute;

        for (size_t i = 0; i < trucks_.size(); ++i) {
            if (trucks_[i].maxCapacityKg - trucks_[i].currentLoadKg < weightKg) continue;

            auto inserted = insertWaypointMinDetour(trucks_[i].activeRoute, village.coords);
            double addedKm = inserted.second;
            if (addedKm > 14.0) continue;

            double poolingBonus = (!trucks_[i].pooledLoads.empty() && addedKm <= 5.5) ? 2.4 : 0.0;
            double score = addedKm * crop.spoilageWeight - poolingBonus;
            if (score < bestScore) {
                bestScore = score;
                bestIdx = static_cast<int>(i);
                bestDetour = addedKm;
                bestRoute = std::move(inserted.first);
            }
        }

        if (bestIdx < 0) return -1;

        auto& truck = trucks_[bestIdx];
        truck.activeRoute = std::move(bestRoute);
        truck.detourKm = std::round((truck.detourKm + bestDetour) * 10.0) / 10.0;
        truck.currentLoadKg += weightKg;
        truck.fillPercent = std::min(100, static_cast<int>(std::llround((static_cast<double>(truck.currentLoadKg) / truck.maxCapacityKg) * 100.0)));

        PooledLoad ld;
        ld.id = "load-" + std::to_string(++loadSeq_);
        ld.cropId = crop.id;
        ld.weightKg = weightKg;
        ld.villageId = village.id;
        ld.pickupWindow = pickupWindow.empty() ? crop.defaultPickupWindow : pickupWindow;
        ld.marginalDetourKm = bestDetour;
        ld.soloAutoFare = calculateSoloAutoFare(village.coords, truck.destinationCoords, weightKg);

        truck.pooledLoads.push_back(ld);
        recalculateTruckSplitFares(truck);
        return bestIdx;
    }

    const std::vector<BackhaulTruck>& trucks() const { return trucks_; }

private:
    std::unordered_map<std::string, Village> villages_;
    std::unordered_map<std::string, CropMeta> crops_;
    std::vector<BackhaulTruck> trucks_;
    int loadSeq_ = 0;
};

} // namespace backhaulpool

int main() {
    std::cout << "=== BackhaulPool Matching Engine (C++17 Port) ===\n\n";
    backhaulpool::MatchingEngine engine;

    int t1 = engine.matchLoad("tomatoes", 60, "vil-pipili", "6:00 AM");
    int firstFareBefore = engine.trucks()[t1].pooledLoads[0].splitFare;
    std::cout << "[Load 1] 60 kg Tomatoes (Pipili) -> " << engine.trucks()[t1].name
              << " | Detour: +" << std::fixed << std::setprecision(1) << engine.trucks()[t1].detourKm
              << " km | Split Fare: Rs." << firstFareBefore
              << " vs Solo Rs." << engine.trucks()[t1].pooledLoads[0].soloAutoFare << "\n\n";

    int t2 = engine.matchLoad("brinjal", 120, "vil-delang", "6:20 AM");
    int firstFareAfter = engine.trucks()[t1].pooledLoads[0].splitFare;
    const auto& ld2 = engine.trucks()[t2].pooledLoads.back();
    std::cout << "[Load 2] 120 kg Brinjal (Delang) -> " << engine.trucks()[t2].name
              << " | Total Detour: +" << engine.trucks()[t2].detourKm
              << " km | Fill: " << engine.trucks()[t2].fillPercent << "%\n"
              << "   Farmer 2 Split Fare: Rs." << ld2.splitFare << " vs Solo Rs." << ld2.soloAutoFare << "\n"
              << "   Farmer 1 Dynamic Fare Drop: Rs." << firstFareBefore << " -> Rs." << firstFareAfter
              << " (Saved Rs." << (firstFareBefore - firstFareAfter) << " more!)\n\n";

    int t3 = engine.matchLoad("onion", 50, "vil-jatni", "6:50 AM");
    std::cout << "[Load 3] 50 kg Onions (Jatni) -> " << engine.trucks()[t3].name << "\n";

    if (firstFareAfter >= firstFareBefore) {
        std::cerr << "FAIL: Expected Farmer 1 fare to drop!\n";
        return 1;
    }

    std::cout << "\nPASS (C++17): Dynamic split-fare pooling verified!\n";
    return 0;
}
