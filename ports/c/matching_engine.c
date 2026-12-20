#define _CRT_SECURE_NO_WARNINGS
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#ifndef M_PI
#define M_PI 3.14159265358979323846
#endif

#define EARTH_RADIUS_KM 6371.0
#define RURAL_ROAD_FACTOR 1.18
#define MAX_WAYPOINTS 16
#define MAX_LOADS 12
#define NUM_VILLAGES 4
#define NUM_TRUCKS 3

typedef struct {
    double lat;
    double lng;
} Coordinates;

typedef struct {
    const char *id;
    const char *name;
    Coordinates coords;
} Village;

typedef struct {
    const char *id;
    const char *name;
    const char *urgency;
    double spoilageWeight;
    const char *defaultPickupWindow;
} CropMeta;

typedef struct {
    char id[32];
    char cropId[24];
    int weightKg;
    char villageId[24];
    char pickupWindow[16];
    double marginalDetourKm;
    int soloAutoFare;
    int initialSplitFare;
    int splitFare;
    int savingsPercent;
    int fareDropFromInitial;
} PooledLoad;

typedef struct {
    char id[24];
    char plateNumber[24];
    char name[48];
    char driverName[32];
    char destinationHubId[24];
    char destinationName[32];
    Coordinates destinationCoords;
    int maxCapacityKg;
    Coordinates activeRoute[MAX_WAYPOINTS];
    int routeCount;
    double baseEmptyKm;
    double detourKm;
    int currentLoadKg;
    int fillPercent;
    PooledLoad pooledLoads[MAX_LOADS];
    int loadCount;
    int driverExtraEarnings;
} BackhaulTruck;

static const Village RURAL_VILLAGES[NUM_VILLAGES] = {
    {"vil-pipili",    "Pipili",    {20.1145, 85.8305}},
    {"vil-delang",    "Delang",    {20.0725, 85.7685}},
    {"vil-jatni",     "Jatni",     {20.1615, 85.7085}},
    {"vil-mendhasal", "Mendhasal", {20.2365, 85.6965}}
};

static const CropMeta CROP_CATALOG[] = {
    {"tomatoes", "Tomatoes",     "critical", 1.50, "5:50 AM"},
    {"greens",   "Leafy Greens", "critical", 1.55, "5:45 AM"},
    {"milk",     "Fresh Milk",   "critical", 1.60, "5:40 AM"},
    {"mango",    "Mangoes",      "critical", 1.45, "5:55 AM"},
    {"brinjal",  "Brinjal",      "moderate", 1.15, "6:20 AM"},
    {"okra",     "Okra",         "moderate", 1.18, "6:25 AM"},
    {"paddy",    "Paddy",        "low",      0.85, "7:00 AM"},
    {"onion",    "Onions",       "low",      0.90, "6:50 AM"},
    {"potato",   "Potatoes",     "low",      0.88, "6:55 AM"}
};

static const int CROP_COUNT = (int)(sizeof(CROP_CATALOG) / sizeof(CROP_CATALOG[0]));

static Coordinates make_coord(double lat, double lng) {
    Coordinates c;
    c.lat = lat;
    c.lng = lng;
    return c;
}

static void copy_str(char *dst, size_t dstSize, const char *src) {
    if (dstSize == 0) return;
    snprintf(dst, dstSize, "%s", src ? src : "");
}

static double to_rad(double deg) {
    return deg * M_PI / 180.0;
}

static double haversine_km(Coordinates a, Coordinates b) {
    double dLat = to_rad(b.lat - a.lat);
    double dLng = to_rad(b.lng - a.lng);
    double lat1 = to_rad(a.lat);
    double lat2 = to_rad(b.lat);

    double sinLat = sin(dLat / 2.0);
    double sinLng = sin(dLng / 2.0);
    double h = sinLat * sinLat + cos(lat1) * cos(lat2) * sinLng * sinLng;
    double c = 2.0 * atan2(sqrt(h), sqrt(1.0 - h));
    return EARTH_RADIUS_KM * c;
}

static double round1(double val) {
    return floor(val * 10.0 + 0.5) / 10.0;
}

static double route_distance_km(const Coordinates *pts, int count) {
    double total = 0.0;
    for (int i = 0; i < count - 1; i++) {
        total += haversine_km(pts[i], pts[i + 1]) * RURAL_ROAD_FACTOR;
    }
    return floor(total * 100.0 + 0.5) / 100.0;
}

static const Village *find_village(const char *id) {
    for (int i = 0; i < NUM_VILLAGES; i++) {
        if (strcmp(RURAL_VILLAGES[i].id, id) == 0) return &RURAL_VILLAGES[i];
    }
    return &RURAL_VILLAGES[0];
}

static const CropMeta *find_crop(const char *id) {
    for (int i = 0; i < CROP_COUNT; i++) {
        if (strcmp(CROP_CATALOG[i].id, id) == 0) return &CROP_CATALOG[i];
    }
    return &CROP_CATALOG[0];
}

static double insert_waypoint_min_detour(
    const Coordinates *route,
    int count,
    Coordinates pickup,
    Coordinates *outRoute,
    int *outCount
) {
    for (int i = 0; i < count; i++) {
        if (haversine_km(route[i], pickup) < 0.25) {
            for (int j = 0; j < count; j++) outRoute[j] = route[j];
            *outCount = count;
            return 0.4;
        }
    }

    int bestIdx = 1;
    double minAdded = 1e9;
    for (int i = 0; i < count - 1; i++) {
        double segBefore = haversine_km(route[i], route[i + 1]) * RURAL_ROAD_FACTOR;
        double segAfter = (haversine_km(route[i], pickup) + haversine_km(pickup, route[i + 1])) * RURAL_ROAD_FACTOR;
        double added = segAfter - segBefore;
        if (added < 0.5) added = 0.5;
        if (added < minAdded) {
            minAdded = added;
            bestIdx = i + 1;
        }
    }

    int k = 0;
    for (int i = 0; i < bestIdx && k < MAX_WAYPOINTS; i++) outRoute[k++] = route[i];
    if (k < MAX_WAYPOINTS) outRoute[k++] = pickup;
    for (int i = bestIdx; i < count && k < MAX_WAYPOINTS; i++) outRoute[k++] = route[i];
    *outCount = k;
    return round1(minAdded);
}

static int calculate_solo_auto_fare(Coordinates village, Coordinates hub, int weightKg) {
    double directKm = haversine_km(village, hub) * RURAL_ROAD_FACTOR;
    double fare = 150.0 + directKm * 18.5 + weightKg * 0.42;
    return (int)llround(fare);
}

static void recalculate_truck_split_fares(BackhaulTruck *truck) {
    int n = truck->loadCount;
    if (n <= 0) return;

    int totalWeightKg = 0;
    double shareWeights[MAX_LOADS];
    double totalShareWeight = 0.0;

    for (int i = 0; i < n; i++) {
        totalWeightKg += truck->pooledLoads[i].weightKg;
        shareWeights[i] = truck->pooledLoads[i].weightKg * 0.65
                        + truck->pooledLoads[i].marginalDetourKm * 14.0
                        + 28.0;
        totalShareWeight += shareWeights[i];
    }

    double discount = (n - 1) * 0.08;
    if (discount > 0.24) discount = 0.24;

    double rawPoolCost = (190.0 + truck->detourKm * 18.0 + totalWeightKg * 0.48) * (1.0 - discount);
    int totalPoolCost = (int)llround(rawPoolCost);
    int totalCollected = 0;

    for (int i = 0; i < n; i++) {
        PooledLoad *ld = &truck->pooledLoads[i];
        double ratio = totalShareWeight > 0.0 ? (shareWeights[i] / totalShareWeight) : (1.0 / (double)n);
        int cap = (int)llround(ld->soloAutoFare * 0.72);
        int fare = (int)llround(totalPoolCost * ratio);
        if (fare > cap) fare = cap;
        if (fare < 45) fare = 45;

        if (ld->initialSplitFare == 0) {
            ld->initialSplitFare = fare;
        }
        ld->splitFare = fare;
        ld->fareDropFromInitial = ld->initialSplitFare > fare ? (ld->initialSplitFare - fare) : 0;

        int pct = (int)llround(((double)(ld->soloAutoFare - fare) / (double)ld->soloAutoFare) * 100.0);
        ld->savingsPercent = pct < 10 ? 10 : pct;
        totalCollected += fare;
    }

    truck->driverExtraEarnings = (int)llround(totalCollected * 0.88);
}

static void init_trucks(BackhaulTruck trucks[NUM_TRUCKS]) {
    Coordinates bbsr = make_coord(20.2585, 85.7925);
    Coordinates khordha = make_coord(20.1835, 85.6215);

    memset(trucks, 0, sizeof(BackhaulTruck) * NUM_TRUCKS);

    /* Truck 1 */
    copy_str(trucks[0].id, sizeof(trucks[0].id), "truck-1");
    copy_str(trucks[0].plateNumber, sizeof(trucks[0].plateNumber), "OD-02-BH-4821");
    copy_str(trucks[0].name, sizeof(trucks[0].name), "Kalia Tata Ace");
    copy_str(trucks[0].driverName, sizeof(trucks[0].driverName), "Bikram Sahoo");
    copy_str(trucks[0].destinationHubId, sizeof(trucks[0].destinationHubId), "hub-bbsr-mandi");
    copy_str(trucks[0].destinationName, sizeof(trucks[0].destinationName), "BBSR Mandi");
    trucks[0].destinationCoords = bbsr;
    trucks[0].maxCapacityKg = 500;
    trucks[0].activeRoute[0] = make_coord(20.0485, 85.7920);
    trucks[0].activeRoute[1] = make_coord(20.1160, 85.8220);
    trucks[0].activeRoute[2] = make_coord(20.1890, 85.8140);
    trucks[0].activeRoute[3] = bbsr;
    trucks[0].routeCount = 4;
    trucks[0].baseEmptyKm = route_distance_km(trucks[0].activeRoute, 4);

    /* Truck 2 */
    copy_str(trucks[1].id, sizeof(trucks[1].id), "truck-2");
    copy_str(trucks[1].plateNumber, sizeof(trucks[1].plateNumber), "OD-02-KH-7194");
    copy_str(trucks[1].name, sizeof(trucks[1].name), "Bapi Bolero Pik-Up");
    copy_str(trucks[1].driverName, sizeof(trucks[1].driverName), "Ramesh Swain");
    copy_str(trucks[1].destinationHubId, sizeof(trucks[1].destinationHubId), "hub-bbsr-mandi");
    copy_str(trucks[1].destinationName, sizeof(trucks[1].destinationName), "BBSR Mandi");
    trucks[1].destinationCoords = bbsr;
    trucks[1].maxCapacityKg = 650;
    trucks[1].activeRoute[0] = khordha;
    trucks[1].activeRoute[1] = make_coord(20.1720, 85.7020);
    trucks[1].activeRoute[2] = make_coord(20.2280, 85.7340);
    trucks[1].activeRoute[3] = bbsr;
    trucks[1].routeCount = 4;
    trucks[1].baseEmptyKm = route_distance_km(trucks[1].activeRoute, 4);

    /* Truck 3 */
    copy_str(trucks[2].id, sizeof(trucks[2].id), "truck-3");
    copy_str(trucks[2].plateNumber, sizeof(trucks[2].plateNumber), "OD-02-PL-3309");
    copy_str(trucks[2].name, sizeof(trucks[2].name), "Surya Dost+ Cold Link");
    copy_str(trucks[2].driverName, sizeof(trucks[2].driverName), "Prakash Mohanty");
    copy_str(trucks[2].destinationHubId, sizeof(trucks[2].destinationHubId), "hub-khordha-cold");
    copy_str(trucks[2].destinationName, sizeof(trucks[2].destinationName), "Khordha Cold Hub");
    trucks[2].destinationCoords = khordha;
    trucks[2].maxCapacityKg = 600;
    trucks[2].activeRoute[0] = bbsr;
    trucks[2].activeRoute[1] = make_coord(20.2380, 85.7140);
    trucks[2].activeRoute[2] = make_coord(20.1940, 85.6620);
    trucks[2].activeRoute[3] = khordha;
    trucks[2].routeCount = 4;
    trucks[2].baseEmptyKm = route_distance_km(trucks[2].activeRoute, 4);
}

static int load_seq = 0;

static int match_load_to_backhaul(
    BackhaulTruck trucks[NUM_TRUCKS],
    const char *cropId,
    int weightKg,
    const char *villageId,
    const char *pickupWindow
) {
    const Village *village = find_village(villageId);
    const CropMeta *crop = find_crop(cropId);

    int bestIdx = -1;
    double bestScore = 1e9;
    double bestDetour = 0.0;
    Coordinates bestRoute[MAX_WAYPOINTS];
    int bestRouteCount = 0;

    for (int i = 0; i < NUM_TRUCKS; i++) {
        if (trucks[i].maxCapacityKg - trucks[i].currentLoadKg < weightKg) continue;
        if (trucks[i].loadCount >= MAX_LOADS) continue;

        Coordinates candRoute[MAX_WAYPOINTS];
        int candCount = 0;
        double addedKm = insert_waypoint_min_detour(
            trucks[i].activeRoute, trucks[i].routeCount, village->coords, candRoute, &candCount
        );
        if (addedKm > 14.0) continue;

        double poolingBonus = (trucks[i].loadCount > 0 && addedKm <= 5.5) ? 2.4 : 0.0;
        double score = addedKm * crop->spoilageWeight - poolingBonus;

        if (score < bestScore) {
            bestScore = score;
            bestIdx = i;
            bestDetour = addedKm;
            bestRouteCount = candCount;
            for (int r = 0; r < candCount; r++) bestRoute[r] = candRoute[r];
        }
    }

    if (bestIdx < 0) return -1;

    BackhaulTruck *t = &trucks[bestIdx];
    for (int r = 0; r < bestRouteCount; r++) t->activeRoute[r] = bestRoute[r];
    t->routeCount = bestRouteCount;
    t->detourKm = round1(t->detourKm + bestDetour);
    t->currentLoadKg += weightKg;
    t->fillPercent = (int)llround(((double)t->currentLoadKg / (double)t->maxCapacityKg) * 100.0);
    if (t->fillPercent > 100) t->fillPercent = 100;

    PooledLoad *ld = &t->pooledLoads[t->loadCount++];
    memset(ld, 0, sizeof(PooledLoad));
    snprintf(ld->id, sizeof(ld->id), "load-%d", ++load_seq);
    copy_str(ld->cropId, sizeof(ld->cropId), crop->id);
    ld->weightKg = weightKg;
    copy_str(ld->villageId, sizeof(ld->villageId), village->id);
    copy_str(ld->pickupWindow, sizeof(ld->pickupWindow), pickupWindow ? pickupWindow : crop->defaultPickupWindow);
    ld->marginalDetourKm = bestDetour;
    ld->soloAutoFare = calculate_solo_auto_fare(village->coords, t->destinationCoords, weightKg);

    recalculate_truck_split_fares(t);
    return bestIdx;
}

int main(void) {
    printf("=== BackhaulPool Matching Engine (C11 Port) ===\n\n");

    BackhaulTruck trucks[NUM_TRUCKS];
    init_trucks(trucks);

    int t1 = match_load_to_backhaul(trucks, "tomatoes", 60, "vil-pipili", "6:00 AM");
    if (t1 < 0) {
        fprintf(stderr, "FAIL: Load 1 did not match!\n");
        return 1;
    }
    int farmer1InitialFare = trucks[t1].pooledLoads[0].splitFare;
    printf("[Load 1] 60 kg Tomatoes (Pipili) -> %s (%s)\n", trucks[t1].name, trucks[t1].plateNumber);
    printf("   Detour: +%.1f km | Fill: %d%% | Split Fare: Rs.%d vs Solo Rs.%d (%d%% saved)\n\n",
           trucks[t1].detourKm, trucks[t1].fillPercent,
           farmer1InitialFare, trucks[t1].pooledLoads[0].soloAutoFare,
           trucks[t1].pooledLoads[0].savingsPercent);

    int t2 = match_load_to_backhaul(trucks, "brinjal", 120, "vil-delang", "6:20 AM");
    if (t2 < 0) {
        fprintf(stderr, "FAIL: Load 2 did not match!\n");
        return 1;
    }
    int farmer1AfterPool = trucks[t1].pooledLoads[0].splitFare;
    PooledLoad *ld2 = &trucks[t2].pooledLoads[trucks[t2].loadCount - 1];
    printf("[Load 2] 120 kg Brinjal (Delang) -> %s (%s)\n", trucks[t2].name, trucks[t2].plateNumber);
    printf("   Total Detour: +%.1f km | Fill: %d%% | Split Fare: Rs.%d vs Solo Rs.%d (%d%% saved)\n",
           trucks[t2].detourKm, trucks[t2].fillPercent,
           ld2->splitFare, ld2->soloAutoFare, ld2->savingsPercent);
    printf("   Farmer 1 Dynamic Fare Drop: Rs.%d -> Rs.%d (Saved Rs.%d more!)\n\n",
           farmer1InitialFare, farmer1AfterPool, farmer1InitialFare - farmer1AfterPool);

    int t3 = match_load_to_backhaul(trucks, "onion", 50, "vil-jatni", "6:50 AM");
    if (t3 < 0) {
        fprintf(stderr, "FAIL: Load 3 did not match!\n");
        return 1;
    }
    printf("[Load 3] 50 kg Onions (Jatni) -> %s (%s)\n", trucks[t3].name, trucks[t3].plateNumber);

    if (farmer1AfterPool >= farmer1InitialFare) {
        fprintf(stderr, "FAIL: Expected Farmer 1 fare to drop!\n");
        return 1;
    }

    printf("\nPASS (C11): Dynamic split-fare pooling verified!\n");
    return 0;
}
