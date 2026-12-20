import type { VercelRequest, VercelResponse } from '@vercel/node';

interface IncomingTruckSummary {
  id: string;
  name: string;
  driverName: string;
  plateNumber: string;
  vehicleModel: string;
  destinationName: string;
  maxCapacityKg: number;
  currentLoadKg: number;
  fillPercent: number;
  departureWindow: string;
  driverAccepted: boolean;
  driverExtraEarnings: number;
  detourKm: number;
}

interface ChatRequestBody {
  message?: string;
  language?: 'en' | 'hi' | 'or';
  trucks?: IncomingTruckSummary[];
  sellerProfile?: {
    sellerName: string;
    farmOrStoreName: string;
    address: string;
    villageId: string;
  } | null;
}

export interface AIChatResponse {
  ok: boolean;
  intent:
    | 'book_load'
    | 'fare_quote'
    | 'spoilage_advice'
    | 'truck_status'
    | 'general_help';
  replyText: string;
  extractedLoad?: {
    cropId: string;
    weightKg: number;
    villageId: string;
    destinationHubId?: string;
    pickupWindow?: string;
    customItemName?: string;
  };
  suggestedFollowUps: string[];
  aiProvider: 'gemini' | 'backhaul-ai-engine';
}

const CROP_KEYWORDS: Array<{
  cropId: string;
  name: string;
  urgency: 'critical' | 'moderate' | 'low';
  keywords: string[];
}> = [
  {
    cropId: 'tomatoes',
    name: 'Tomatoes',
    urgency: 'critical',
    keywords: ['tomato', 'tomatoes', 'tamatar', 'टमाटर', 'ଟମାଟୋ', 'ବିଲାତି'],
  },
  {
    cropId: 'greens',
    name: 'Leafy Greens',
    urgency: 'critical',
    keywords: ['green', 'greens', 'spinach', 'palak', 'saag', 'साग', 'पालक', 'ଶାଗ'],
  },
  {
    cropId: 'milk',
    name: 'Fresh Milk',
    urgency: 'critical',
    keywords: ['milk', 'doodh', 'khira', 'दूध', 'କ୍ଷୀର'],
  },
  {
    cropId: 'mango',
    name: 'Mangoes',
    urgency: 'critical',
    keywords: ['mango', 'mangoes', 'aam', 'amba', 'आम', 'ଆମ୍ବ'],
  },
  {
    cropId: 'banana',
    name: 'Bananas',
    urgency: 'moderate',
    keywords: ['banana', 'bananas', 'kela', 'kadali', 'केला', 'କଦଳୀ'],
  },
  {
    cropId: 'papaya',
    name: 'Papaya / Guava',
    urgency: 'moderate',
    keywords: ['papaya', 'guava', 'fruit', 'fruits', 'पपीता', 'फल', 'ଫଳ'],
  },
  {
    cropId: 'brinjal',
    name: 'Brinjal',
    urgency: 'moderate',
    keywords: ['brinjal', 'eggplant', 'baingan', 'baigana', 'बैंगन', 'ବାଇଗଣ'],
  },
  {
    cropId: 'okra',
    name: 'Okra / Bhindi',
    urgency: 'moderate',
    keywords: ['okra', 'bhindi', 'bhendi', 'भिंडी', 'ଭେଣ୍ଡି'],
  },
  {
    cropId: 'paddy',
    name: 'Paddy / Rice',
    urgency: 'low',
    keywords: ['paddy', 'rice', 'grain', 'dhan', 'धान', 'ଅନାଜ', 'ଧାନ'],
  },
  {
    cropId: 'onion',
    name: 'Onions',
    urgency: 'low',
    keywords: ['onion', 'onions', 'pyaz', 'piaja', 'प्याज', 'ପିଆଜ'],
  },
  {
    cropId: 'potato',
    name: 'Potatoes',
    urgency: 'low',
    keywords: ['potato', 'potatoes', 'aloo', 'alu', 'आलू', 'ଆଳୁ'],
  },
  {
    cropId: 'pulses',
    name: 'Pulses / Dal',
    urgency: 'low',
    keywords: ['dal', 'pulse', 'pulses', 'lentil', 'दाल', 'ଡାଲି'],
  },
  {
    cropId: 'spices',
    name: 'Spices & Oil',
    urgency: 'low',
    keywords: ['spice', 'spices', 'turmeric', 'chilli', 'oil', 'मसाला', 'ମସଲା'],
  },
  {
    cropId: 'grocery_pack',
    name: 'Mixed Grocery',
    urgency: 'low',
    keywords: ['grocery', 'groceries', 'kirana', 'ration', 'किराना', 'ଗ୍ରୋସରୀ'],
  },
];

const VILLAGE_MAP: Array<{ id: string; name: string; aliases: string[] }> = [
  { id: 'vil-pipili', name: 'Pipili', aliases: ['pipili', 'pipli', 'पिपिली', 'ପିପିଲି'] },
  { id: 'vil-delang', name: 'Delang', aliases: ['delang', 'delanga', 'डेलांग', 'ଡେଲାଙ୍ଗ'] },
  { id: 'vil-jatni', name: 'Jatni', aliases: ['jatni', 'jatani', 'जटनी', 'ଜଟଣୀ'] },
  {
    id: 'vil-mendhasal',
    name: 'Mendhasal',
    aliases: ['mendhasal', 'khordha', 'मेंधासाल', 'ମେଣ୍ଢାଶାଳ'],
  },
];

function extractBasicDetails(text: string, defaultVillageId?: string) {
  const normalized = text
    .toLowerCase()
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966))
    .replace(/[୦-୯]/g, (d) => String(d.charCodeAt(0) - 0x0b66));

  let weightKg: number | null = null;
  const qMatch = normalized.match(/(\d+(?:\.\d+)?)\s*(?:q|quintal|क्विंटल|କ୍ୱିଣ୍ଟାଲ)/i);
  const kgMatch = normalized.match(
    /(\d+(?:\.\d+)?)\s*(?:kg|kilo|kilos|kilogram|किलो|केजी|କେଜି|କିଲୋ)/i
  );
  const bareNum = normalized.match(/\b(\d{2,3})\b/);

  if (qMatch) weightKg = Math.round(parseFloat(qMatch[1]) * 100);
  else if (kgMatch) weightKg = Math.round(parseFloat(kgMatch[1]));
  else if (bareNum) weightKg = Math.round(parseFloat(bareNum[1]));

  const crop = CROP_KEYWORDS.find((c) =>
    c.keywords.some((kw) => normalized.includes(kw))
  );
  const village = VILLAGE_MAP.find((v) =>
    v.aliases.some((al) => normalized.includes(al))
  );
  const timeMatch = normalized.match(/\b(\d{1,2}(?::\d{2})?\s*(?:am|pm))\b/i);
  const wantsCold =
    normalized.includes('cold') ||
    normalized.includes('khordha') ||
    normalized.includes('कोल्ड') ||
    normalized.includes('ଶୀତଳ');

  return {
    normalized,
    weightKg,
    crop,
    village:
      village ??
      VILLAGE_MAP.find((v) => v.id === defaultVillageId) ??
      VILLAGE_MAP[0],
    pickupWindow: timeMatch ? timeMatch[1].toUpperCase() : undefined,
    wantsCold,
  };
}

function solveWithDomainAI(
  message: string,
  lang: 'en' | 'hi' | 'or',
  trucks: IncomingTruckSummary[],
  defaultVillageId?: string
): AIChatResponse {
  const details = extractBasicDetails(message, defaultVillageId);
  const q = details.normalized;

  const isQuestion =
    q.includes('?') ||
    /\b(how|what|which|when|where|why|can|cost|price|rate|fare|spoil|heat|fresh|cold|available|trucks?|help|explain|compare|कितना|कैसे|कौन|कब|କେତେ|କିପରି|କେଉଁ)\b/i.test(
      q
    );

  const isPriceQuestion =
    /\b(how much|cost|price|rate|fare|money|rupee|save|savings|split|cheap|auto|किराया|दाम|कितना|ଭଡ଼ା|କେତେ)\b/i.test(
      q
    );

  const isExplicitBooking =
    !isPriceQuestion &&
    !q.includes('?') &&
    /\b(book|send|ship|pickup|pick up|pool|dispatch|ready|load|schedule|बुक|भेज|पिकअप|ପଠାଇ|ବୁକ୍)\b/i.test(
      q
    );

  const availableTrucks = trucks.filter((t) => t.maxCapacityKg - t.currentLoadKg > 20);
  const bestTruck = availableTrucks[0] ?? trucks[0];

  // 1. Price / Fare Quote Question
  if (isPriceQuestion && (isQuestion || !/\bbook\b/i.test(q))) {
    const wt = details.weightKg ?? 60;
    const itemName = details.crop?.name ?? 'produce';
    const soloEstimate = Math.round(480 + wt * 0.45);
    const singlePool = Math.round(210 + wt * 0.55);
    const sharedPool = Math.round(singlePool * 0.56);
    const savePct = Math.round(((soloEstimate - sharedPool) / soloEstimate) * 100);

    const replyText =
      lang === 'hi'
        ? `${details.village.name} से ${wt} किलो ${itemName} के लिए अकेला ऑटो लगभग ₹${soloEstimate} लेता है। BackhaulPool के खाली लौटते ट्रक में यह ₹${singlePool} और दूसरे किसान के जुड़ने पर सिर्फ ~₹${sharedPool} (लगभग ${savePct}% बचत) हो जाता है!`
        : lang === 'or'
        ? `${details.village.name} ରୁ ${wt} କେଜି ${itemName} ପାଇଁ ଏକା ଅଟୋ ପ୍ରାୟ ₹${soloEstimate} ନିଏ। BackhaulPool ରେ ଏହା ₹${singlePool} ଏବଂ ଅନ୍ୟ ଚାଷୀ ମିଶିଲେ ~₹${sharedPool} (${savePct}% ସଞ୍ଚୟ) ହେବ!`
        : `For ${wt} kg ${itemName} from ${details.village.name}: a solo auto costs ~₹${soloEstimate}. On a BackhaulPool returning truck it starts around ₹${singlePool} and drops to ~₹${sharedPool} (${savePct}% saved) once another nearby farmer pools onto the same truck!`;

    return {
      ok: true,
      intent: 'fare_quote',
      replyText,
      suggestedFollowUps: [
        `Book ${wt} kg ${itemName} from ${details.village.name}`,
        'Which trucks are available now?',
      ],
      aiProvider: 'backhaul-ai-engine',
    };
  }

  // 2. Spoilage / Heat / Cold Storage Advice
  if (
    isQuestion &&
    !isExplicitBooking &&
    /\b(spoil|heat|fresh|cold|storage|rotten|wilt|temperature|milk|tomato|गर्मी|खराब|कोल्ड|ଖରାପ|ଶୀତଳ)\b/i.test(
      q
    )
  ) {
    const replyText =
      lang === 'hi'
        ? `टमाटर, हरी साग, दूध और पके आम दोपहर की गर्मी में जल्दी खराब होते हैं। BackhaulPool इन्हें 'Critical' प्राथमिकता देता है और सुबह 5:40–6:00 बजे के पहले लौटते ट्रक (या खोर्धा कोल्ड-स्टोरेज लिंक) में सबसे कम मोड़ के साथ भेजता है।`
        : lang === 'or'
        ? `ଟମାଟୋ, ଶାଗ, କ୍ଷୀର ଓ ଆମ୍ବ ଖରାରେ ଶୀଘ୍ର ନଷ୍ଟ ହୁଏ। BackhaulPool ଏଗୁଡ଼ିକୁ 'ଜରୁରୀ' ପ୍ରାଥମିକତା ଦେଇ ସକାଳ ୫:୪୦–୬:୦୦ ଭିତରେ ସବୁଠୁ ନିକଟ ଟ୍ରକ୍ କିମ୍ବା ଖୋର୍ଦ୍ଧା ଶୀତଳ ଭଣ୍ଡାର କୁ ପଠାଏ।`
        : `Perishables like tomatoes, leafy greens, fresh milk, and ripe mangoes face critical midday heat risk. BackhaulPool automatically assigns them 1.5× spoilage priority, matching the earliest 5:40–6:00 AM returning truck with minimal detour—or routing directly to Khordha Cold-Storage Hub.`;

    return {
      ok: true,
      intent: 'spoilage_advice',
      replyText,
      suggestedFollowUps: [
        '60 kg tomatoes, Village Pipili to Mandi, ready 6 AM',
        '80 kg leafy greens Mendhasal to Cold Storage',
      ],
      aiProvider: 'backhaul-ai-engine',
    };
  }

  // 3. Truck Availability / Timings Question
  if (
    isQuestion &&
    !isExplicitBooking &&
    /\b(truck|vehicle|driver|available|free|timing|time|when|route|corridor|track|ट्रक|गाड़ी|समय|ଟ୍ରକ୍|ସମୟ)\b/i.test(
      q
    )
  ) {
    const summaryList = availableTrucks
      .slice(0, 4)
      .map(
        (t) =>
          `${t.name} (${t.driverName}, ${t.maxCapacityKg - t.currentLoadKg} kg free, ${t.departureWindow} → ${t.destinationName})`
      )
      .join(' • ');

    const replyText =
      availableTrucks.length > 0
        ? lang === 'hi'
          ? `अभी ${availableTrucks.length} लौटते मिनी-ट्रक उपलब्ध हैं: ${summaryList}`
          : lang === 'or'
          ? `ବର୍ତ୍ତମାନ ${availableTrucks.length}ଟି ଫେରୁଥିବା ମିନି-ଟ୍ରକ୍ ଉପଲବ୍ଧ ଅଛି: ${summaryList}`
          : `${availableTrucks.length} returning mini-trucks have space right now: ${summaryList}.`
        : 'All corridor trucks are currently full. Tap Reset or add a new driver in Driver Mode.';

    return {
      ok: true,
      intent: 'truck_status',
      replyText,
      suggestedFollowUps: [
        '60 kg tomatoes from Pipili ready 6 AM',
        'How much to send 100 kg onions from Jatni?',
      ],
      aiProvider: 'backhaul-ai-engine',
    };
  }

  // 4. Direct Booking / Load Match (when crop OR weight is provided without being purely a question)
  if (details.crop || details.weightKg || isExplicitBooking) {
    const wt = details.weightKg ?? 60;
    const cropId = details.crop?.cropId ?? 'onion';
    const cropName = details.crop?.name ?? 'Onions';
    const truckHint = bestTruck ? bestTruck.name : 'an empty returning mini-truck';

    const replyText =
      lang === 'hi'
        ? `समझ गया! ${details.village.name} से ${wt} किलो ${cropName} को सबसे नजदीकी लौटते ट्रक (${truckHint}) में पूल किया जा रहा है। नीचे आपकी रसीद और लाइव रूट देखें।`
        : lang === 'or'
        ? `ବୁଝିଗଲି! ${details.village.name} ରୁ ${wt} କେଜି ${cropName} କୁ ନିକଟସ୍ଥ ଫେରୁଥିବା ଟ୍ରକ୍ (${truckHint}) ରେ ଯୋଡ଼ାଯାଉଛି। ତଳେ ରସିଦ୍ ଓ ଲାଇଭ୍ ରାସ୍ତା ଦେଖନ୍ତୁ।`
        : `Got it! Matching ${wt} kg of ${cropName} from ${details.village.name} onto the best returning truck (${truckHint}) with spoilage-aware routing. Check your Visual Receipt Card below!`;

    return {
      ok: true,
      intent: 'book_load',
      replyText,
      extractedLoad: {
        cropId,
        weightKg: Math.max(5, Math.min(500, wt)),
        villageId: details.village.id,
        destinationHubId: details.wantsCold
          ? 'hub-khordha-cold'
          : 'hub-bbsr-mandi',
        pickupWindow: details.pickupWindow,
      },
      suggestedFollowUps: [
        'How does pooling lower my fare?',
        'Which trucks have free capacity?',
      ],
      aiProvider: 'backhaul-ai-engine',
    };
  }

  // 5. General Helpful Assistant Reply
  const generalReply =
    lang === 'hi'
      ? `मैं BackhaulPool AI सहायक हूँ! आप मुझसे किराया पूछ सकते हैं ("पिपिली से 80 किलो टमाटर का किराया कितना होगा?"), खाली ट्रक देख सकते हैं, या सीधे फसल बुक कर सकते हैं ("60 किलो टमाटर पिपिली से मंडी")।`
      : lang === 'or'
      ? `ମୁଁ BackhaulPool AI ସହାୟକ! ଆପଣ ଭଡ଼ା ପଚାରିପାରିବେ ("ପିପିଲି ରୁ ୮୦ କେଜି ଟମାଟୋ ଭଡ଼ା କେତେ?"), ଖାଲି ଟ୍ରକ୍ ଦେଖିପାରିବେ, କିମ୍ବା ସିଧା ବୁକ୍ କରିପାରିବେ ("୬୦ କେଜି ଟମାଟୋ ପିପିଲି")।`
      : `I'm BackhaulPool AI! Ask me anything about rural transport fares, empty returning trucks, or spoilage protection—or simply tell me what you're shipping (e.g. "70 kg mangoes from Pipili ready 6 AM") and I'll match the best truck immediately.`;

  return {
    ok: true,
    intent: 'general_help',
    replyText: generalReply,
    suggestedFollowUps: [
      'How much to send 80 kg tomatoes from Pipili?',
      'Which trucks are available right now?',
      '60 kg tomatoes, Village Pipili to Mandi, ready 6 AM',
    ],
    aiProvider: 'backhaul-ai-engine',
  };
}

async function tryGeminiAI(
  message: string,
  lang: 'en' | 'hi' | 'or',
  trucks: IncomingTruckSummary[],
  sellerProfile: ChatRequestBody['sellerProfile']
): Promise<AIChatResponse | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const langName = lang === 'hi' ? 'Hindi' : lang === 'or' ? 'Odia' : 'English';

  const systemPrompt = `You are BackhaulPool AI, a helpful rural agri-logistics assistant for the Bhubaneswar–Khordha–Pipili corridor in Odisha, India.
Respond strictly in valid JSON with this exact schema:
{
  "intent": "book_load" | "fare_quote" | "spoilage_advice" | "truck_status" | "general_help",
  "replyText": "concise, practical answer in ${langName} (2-3 short sentences max)",
  "extractedLoad": null OR {
    "cropId": "tomatoes"|"greens"|"milk"|"mango"|"banana"|"papaya"|"brinjal"|"okra"|"paddy"|"onion"|"potato"|"pulses"|"spices"|"grocery_pack",
    "weightKg": number (5-500),
    "villageId": "vil-pipili"|"vil-delang"|"vil-jatni"|"vil-mendhasal",
    "destinationHubId": "hub-bbsr-mandi"|"hub-khordha-cold",
    "pickupWindow": "e.g. 6:00 AM",
    "customItemName": "optional exact produce name if different"
  },
  "suggestedFollowUps": ["short follow-up 1", "short follow-up 2"]
}
Only set intent="book_load" and populate extractedLoad when the user wants to book/ship/send produce. If the user is asking a question (price, trucks, spoilage, how it works, general query), answer their question thoroughly and set extractedLoad to null.
Live Corridor Trucks: ${JSON.stringify(trucks)}
Active Seller Profile: ${JSON.stringify(sellerProfile ?? null)}`;

  try {
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [{ text: `${systemPrompt}\n\nUser message: ${message}` }],
            },
          ],
          generationConfig: {
            temperature: 0.3,
            responseMimeType: 'application/json',
          },
        }),
      }
    );

    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<AIChatResponse>;
    if (!parsed.replyText) return null;

    return {
      ok: true,
      intent: parsed.intent ?? 'general_help',
      replyText: parsed.replyText,
      extractedLoad: parsed.extractedLoad ?? undefined,
      suggestedFollowUps: Array.isArray(parsed.suggestedFollowUps)
        ? parsed.suggestedFollowUps.slice(0, 3)
        : [],
      aiProvider: 'gemini',
    };
  } catch {
    return null;
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const body = (req.body ?? {}) as ChatRequestBody;
  const message = String(body.message ?? '').trim();
  const language: 'en' | 'hi' | 'or' =
    body.language === 'hi' || body.language === 'or' ? body.language : 'en';
  const trucks = Array.isArray(body.trucks) ? body.trucks : [];

  if (!message) {
    return res.status(400).json({ ok: false, error: 'Empty message' });
  }

  // Try live Gemini API first if GEMINI_API_KEY is configured, else solve cleanly with BackhaulPool AI Engine
  const geminiResult = await tryGeminiAI(
    message,
    language,
    trucks,
    body.sellerProfile
  );
  if (geminiResult) {
    return res.status(200).json(geminiResult);
  }

  const fallbackResult = solveWithDomainAI(
    message,
    language,
    trucks,
    body.sellerProfile?.villageId
  );
  return res.status(200).json(fallbackResult);
}
