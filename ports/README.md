# BackhaulPool Core Engine — Multi-Language Ports (C, C++, Java, Python)

All four ports implement the exact BackhaulPool corridor matching algorithm from `src/utils/matchingEngine.ts` (Haversine road-adjusted detour routing, spoilage-priority weighting, capacity checks, and dynamic multi-farmer split-fare recalculation).

## Run Each Port Locally

### C (C11)
```bash
gcc -O2 ports/c/matching_engine.c -lm -o matching_engine_c
./matching_engine_c
```

### C++ (C++17)
```bash
g++ -std=c++17 -O2 ports/cpp/matching_engine.cpp -o matching_engine_cpp
./matching_engine_cpp
```

### Java (Java 17+)
```bash
java ports/java/BackhaulPoolEngine.java
```

### Python 3
```bash
python ports/python/matching_engine.py
```

### Live Python Serverless API on Vercel
- `GET` / `POST` `https://kiit40.vercel.app/api/match`
