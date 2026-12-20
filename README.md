# BackhaulPool (KIIT 4.0)

[![Live Demo](https://img.shields.io/badge/Live%20Demo-kiit40.vercel.app-1B6B46?style=for-the-badge&logo=vercel&logoColor=white)](https://kiit40.vercel.app/)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](#languages-used)
[![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)](#languages-used)
[![Java](https://img.shields.io/badge/Java-ED8B00?style=for-the-badge&logo=openjdk&logoColor=white)](#languages-used)
[![C++](https://img.shields.io/badge/C++-00599C?style=for-the-badge&logo=cplusplus&logoColor=white)](#languages-used)
[![C](https://img.shields.io/badge/C-A8B9CC?style=for-the-badge&logo=c&logoColor=black)](#languages-used)
[![React](https://img.shields.io/badge/React%2019-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](#tech-stack)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](#tech-stack)
[![MongoDB](https://img.shields.io/badge/MongoDB-4EA94B?style=for-the-badge&logo=mongodb&logoColor=white)](#tech-stack)

**BackhaulPool** is a WhatsApp-first rural micro-freight pooling platform that matches small farm-gate harvests into empty returning mini-trucks along Odisha highway corridors (Bhubaneswar, Khordha, Pipili, Delang, Jatni, Mendhasal).

- **Live Web App:** [kiit40.vercel.app](https://kiit40.vercel.app/)
- **Live Python Serverless Matching API:** [kiit40.vercel.app/api/match](https://kiit40.vercel.app/api/match)

---

## Languages Used

| Language | Role in BackhaulPool | Source Files |
| :--- | :--- | :--- |
| **TypeScript / TSX** | Full React 19 UI, Leaflet corridor map, voice/AI WhatsApp simulator, Driver & Seller consoles, Vercel Node serverless APIs (`/api/chat`, `/api/sellers`, `/api/drivers`, `/api/admin/login`) | [`src/`](./src), [`api/`](./api) |
| **Python 3** | Live Vercel serverless matching API (`/api/match`) & standalone dataclass port of the Haversine + spoilage-weighted dynamic split-fare engine | [`api/match.py`](./api/match.py), [`ports/python/matching_engine.py`](./ports/python/matching_engine.py) |
| **Java** | Complete Java 17+ port of the corridor matching & dynamic split-fare engine | [`ports/java/BackhaulPoolEngine.java`](./ports/java/BackhaulPoolEngine.java) |
| **C++** | Portable C++ (`C++98`–`C++20`) port of the corridor matching & dynamic split-fare engine | [`ports/cpp/matching_engine.cpp`](./ports/cpp/matching_engine.cpp) |
| **C** | Zero-dependency C99/C11 port of the corridor matching & dynamic split-fare engine | [`ports/c/matching_engine.c`](./ports/c/matching_engine.c) |
| **HTML5 & CSS3** | Responsive daylight/dark themes, animated backhaul vectors, pulsing thermal spoilage halos, safe-area Android/iOS/Windows/Linux/macOS support | [`index.html`](./index.html), [`src/index.css`](./src/index.css) |

---

## Key Features

- **Role Entry Gate (Seller / Driver / Admin):** Dedicated experiences for Sellers (multi-item Vegetables, Fruits & Grocery form + AI WhatsApp voice chat) and Drivers (vehicle/number plate/timings registration + one-tap return-trip acceptance).
- **Real Mic Voice Input + Audio Playback:** Hold or tap to speak in English, Hindi (`हिन्दी`), or Odia (`ଓଡ଼ିଆ`), play back your own recorded voice, and listen to the spoken dispatch solution.
- **AI Logistics Assistant (`/api/chat`):** Powered by Gemini 2.5 Flash (with built-in BackhaulPool Logistics AI fallback) to answer fare estimates, spoilage advice, and live truck availability, or book produce directly.
- **Real Road Tracks & Multi-Map Switcher:** Switch between **Google Maps**, **Apple Maps Style**, and **Satellite Hybrid**, with routes snapped to real Odisha highways via OSRM.
- **Admin-Protected MongoDB Database (2 Datasets):** Separate `sellers` and `drivers` collections stored via MongoDB (`api/sellers.ts`, `api/drivers.ts`) behind HMAC-SHA256 Admin password authentication (`api/admin/login.ts`).
- **Cross-Platform Ready:** Auto-detecting + manual **Mobile / Desktop Mode**, **Light / Dark Mode**, and safe-area compatibility across Android, iOS, Windows, Linux, and macOS.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, Leaflet.js, Lucide Icons
- **Maps & Routing:** Google Maps, Google Satellite Hybrid, CARTO Voyager (Apple-style), OSRM Real Road Routing
- **Backend & Database:** Vercel Serverless Functions (Node.js + Python 3), MongoDB (`mongodb` driver), HMAC-SHA256 Auth
- **AI & Voice:** Google Gemini 2.5 Flash API, Web Speech Recognition, MediaRecorder API, Web Speech Synthesis

---

## Local Commands

```bash
# Run frontend dev server
npm install
npm run dev

# Verify TypeScript matching engine split-fare drop
npm run test:engine

# Run multi-language core engine ports
gcc -std=c11 -O2 ports/c/matching_engine.c -lm -o bp_c && ./bp_c
g++ -std=c++14 -O2 ports/cpp/matching_engine.cpp -o bp_cpp && ./bp_cpp
java ports/java/BackhaulPoolEngine.java
python ports/python/matching_engine.py
```
