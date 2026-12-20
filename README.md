# BackhaulPool (KIIT4.0)

**BackhaulPool** is a WhatsApp-first micro-freight pooling engine that matches small farm-gate harvests into empty returning mini-trucks along rural Odisha highway corridors (Bhubaneswar / Khordha / Pipili / Delang / Jatni / Mendhasal).

- **Live Demo:** [kiit40.vercel.app](https://kiit40.vercel.app/)
- **Field Surface (Left 32%):** Sunlit zero-learning-curve WhatsApp & Hold-to-Speak Voice Simulator supporting **English, Hindi (`हिन्दी`), and Odia (`ଓଡ଼ିଆ`)**, quick voice presets, natural language crop/weight/village parsing, and scannable Visual Receipt Cards with live dynamic split-fare drops.
- **Dispatch Surface (Right 68%):** Full-bleed Leaflet.js + OpenStreetMap corridor canvas showing dashed amber empty backhaul vectors transforming into glowing emerald pooled routes (`+detour km · % full`), pulsing thermal spoilage countdown halos, one-tap Driver Accept confirmations, a Reset Demo button, and a floating frosted-glass economics KPI bar.

## Local Development

```bash
npm install
npm run dev
```

## Verify Matching Engine Split-Fare Economics

```bash
npm run test:engine
```

## Production Build

```bash
npm run build
```
