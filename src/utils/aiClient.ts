import {
  CROP_CATALOG,
  RURAL_VILLAGES,
  calculateSoloAutoFare,
  MANDI_HUBS,
  parseFarmerMessage,
  type BackhaulTruck,
  type CropId,
  type FarmerLoadInput,
  type LanguageCode,
  type SellerProfile,
} from './matchingEngine';

export interface AIChatResult {
  intent:
    | 'book_load'
    | 'fare_quote'
    | 'spoilage_advice'
    | 'truck_status'
    | 'general_help';
  replyText: string;
  extractedLoad?: FarmerLoadInput;
  suggestedFollowUps: string[];
  aiProvider: 'gemini' | 'backhaul-ai-engine';
}

function localFallbackAI(
  message: string,
  language: LanguageCode,
  trucks: BackhaulTruck[],
  sellerProfile: SellerProfile | null
): AIChatResult {
  const q = message.toLowerCase();
  const isQuestion =
    q.includes('?') ||
    /\b(how|what|which|when|where|why|can|cost|price|rate|fare|spoil|heat|fresh|cold|available|trucks?|help|explain|compare|कितना|कैसे|कौन|कब|କେତେ|କିପରି|କେଉଁ)\b/i.test(
      q
    );
  const isPriceQuestion =
    /\b(how much|cost|price|rate|fare|money|rupee|save|savings|split|auto|किराया|कितना|ଭଡ଼ା|କେତେ)\b/i.test(
      q
    );
  const isExplicitBook =
    !isPriceQuestion &&
    !q.includes('?') &&
    /\b(book|send|ship|pickup|pick up|pool|dispatch|ready|load|बुक|भेज|ପଠାଇ|ବୁକ୍)\b/i.test(
      q
    );

  const parsed = parseFarmerMessage(message, language);
  const crop = CROP_CATALOG[parsed.cropId] ?? CROP_CATALOG.tomatoes;
  const village =
    RURAL_VILLAGES.find((v) => v.id === (sellerProfile?.villageId ?? parsed.villageId)) ??
    RURAL_VILLAGES[0];
  const available = trucks.filter((t) => t.maxCapacityKg - t.currentLoadKg > 20);

  if (isPriceQuestion && (isQuestion || !/\bbook\b/i.test(q))) {
    const solo = calculateSoloAutoFare(
      village.coords,
      MANDI_HUBS[0].coords,
      parsed.weightKg
    );
    const pool = Math.round(solo * 0.44);
    const savedPct = Math.round(((solo - pool) / solo) * 100);
    return {
      intent: 'fare_quote',
      replyText:
        language === 'hi'
          ? `${village.localName.hi} से ${parsed.weightKg} किलो ${crop.names.hi} का अकेला ऑटो किराया ~₹${solo} है। BackhaulPool के खाली ट्रक में यह लगभग ₹${pool} (${savedPct}% बचत) होगा!`
          : language === 'or'
          ? `${village.localName.or} ରୁ ${parsed.weightKg} କେଜି ${crop.names.or} ପାଇଁ ଏକା ଅଟୋ ~₹${solo} ନିଏ। BackhaulPool ରେ ~₹${pool} (${savedPct}% ସଞ୍ଚୟ) ପଡ଼ିବ!`
          : `Sending ${parsed.weightKg} kg ${crop.names.en} from ${village.name} costs ~₹${solo} by solo auto, versus ~₹${pool} (${savedPct}% saved) on a pooled BackhaulPool returning truck!`,
      suggestedFollowUps: [
        `Book ${parsed.weightKg} kg ${crop.names.en} from ${village.name}`,
        'Which trucks are available?',
      ],
      aiProvider: 'backhaul-ai-engine',
    };
  }

  if (
    isQuestion &&
    !isExplicitBook &&
    /\b(spoil|heat|fresh|cold|storage|wilt|milk|tomato|गर्मी|खराब|कोल्ड|ଖରାପ|ଶୀତଳ)\b/i.test(
      q
    )
  ) {
    return {
      intent: 'spoilage_advice',
      replyText:
        language === 'hi'
          ? 'टमाटर, साग, दूध और आम को 1.5× प्राथमिकता मिलती है — इन्हें सुबह 5:40–6:00 बजे सबसे कम मोड़ वाले ट्रक या खोर्धा कोल्ड-स्टोरेज हब भेजा जाता है।'
          : language === 'or'
          ? 'ଟମାଟୋ, ଶାଗ, କ୍ଷୀର ଓ ଆମ୍ବ କୁ 1.5× ପ୍ରାଥମିକତା ଦିଆଯାଏ — ସକାଳ ୫:୪୦–୬:୦୦ ଭିତରେ ନିକଟ ଟ୍ରକ୍ କିମ୍ବା ଖୋର୍ଦ୍ଧା ଶୀତଳ ଭଣ୍ଡାର କୁ ପଠାଯାଏ।'
          : 'Critical perishables (tomatoes, greens, milk, mangoes) get 1.5× spoilage priority, auto-matching earliest 5:40–6:00 AM trucks with lowest detour or Khordha Cold-Storage Hub.',
      suggestedFollowUps: [
        '60 kg tomatoes, Village Pipili to Mandi, ready 6 AM',
        '80 kg leafy greens Mendhasal to Cold Storage',
      ],
      aiProvider: 'backhaul-ai-engine',
    };
  }

  if (
    isQuestion &&
    !isExplicitBook &&
    /\b(truck|driver|available|free|timing|time|when|route|ट्रक|समय|ଟ୍ରକ୍)\b/i.test(
      q
    )
  ) {
    const list = available
      .slice(0, 3)
      .map(
        (t) =>
          `${t.name} (${t.maxCapacityKg - t.currentLoadKg} kg free, ${t.departureWindow})`
      )
      .join(' • ');
    return {
      intent: 'truck_status',
      replyText:
        available.length > 0
          ? `${available.length} returning trucks have free space: ${list}.`
          : 'All returning trucks are full right now.',
      suggestedFollowUps: [
        '60 kg tomatoes, Village Pipili to Mandi, ready 6 AM',
        'How much for 100 kg onions from Jatni?',
      ],
      aiProvider: 'backhaul-ai-engine',
    };
  }

  // Check if message mentions any crop or weight -> book load
  const hasCropMention = Object.values(CROP_CATALOG).some((meta) =>
    meta.keywords.some((kw) => q.includes(kw.toLowerCase()))
  );
  const hasNumber = /\d+/.test(q);

  if (hasCropMention || hasNumber || isExplicitBook) {
    return {
      intent: 'book_load',
      replyText:
        language === 'hi'
          ? `${village.localName.hi} से ${parsed.weightKg} किलो ${crop.names.hi} के लिए सबसे अच्छा खाली ट्रक मैच कर दिया गया है!`
          : language === 'or'
          ? `${village.localName.or} ରୁ ${parsed.weightKg} କେଜି ${crop.names.or} ପାଇଁ ସବୁଠୁ ଭଲ ଫେରୁଥିବା ଟ୍ରକ୍ ମିଳିଗଲା!`
          : `Matched ${parsed.weightKg} kg ${crop.names.en} from ${village.name} to the optimal returning truck!`,
      extractedLoad: {
        ...parsed,
        villageId: parsed.villageId,
      },
      suggestedFollowUps: ['How does pooling lower my fare?'],
      aiProvider: 'backhaul-ai-engine',
    };
  }

  return {
    intent: 'general_help',
    replyText:
      'I can estimate split fares, show live returning trucks, advise on spoilage protection, or book your produce immediately. Try asking "How much for 80 kg tomatoes from Pipili?" or say "60 kg tomatoes Pipili".',
    suggestedFollowUps: [
      'How much for 80 kg tomatoes from Pipili?',
      'Which trucks are available now?',
      '60 kg tomatoes, Village Pipili to Mandi, ready 6 AM',
    ],
    aiProvider: 'backhaul-ai-engine',
  };
}

export async function queryBackhaulAI(params: {
  message: string;
  language: LanguageCode;
  trucks: BackhaulTruck[];
  sellerProfile: SellerProfile | null;
}): Promise<AIChatResult> {
  const { message, language, trucks, sellerProfile } = params;

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 9000);

    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        message,
        language,
        sellerProfile,
        trucks: trucks.map((t) => ({
          id: t.id,
          name: t.name,
          driverName: t.driverName,
          plateNumber: t.plateNumber,
          vehicleModel: t.vehicleModel,
          destinationName: t.destinationName,
          maxCapacityKg: t.maxCapacityKg,
          currentLoadKg: t.currentLoadKg,
          fillPercent: t.fillPercent,
          departureWindow: t.departureWindow,
          driverAccepted: t.driverAccepted,
          driverExtraEarnings: t.driverExtraEarnings,
          detourKm: t.detourKm,
        })),
      }),
    });

    window.clearTimeout(timer);

    if (response.ok) {
      const data = (await response.json()) as {
        ok?: boolean;
        intent?: AIChatResult['intent'];
        replyText?: string;
        extractedLoad?: {
          cropId?: string;
          weightKg?: number;
          villageId?: string;
          destinationHubId?: string;
          pickupWindow?: string;
          customItemName?: string;
        };
        suggestedFollowUps?: string[];
        aiProvider?: 'gemini' | 'backhaul-ai-engine';
      };

      if (data.ok && data.replyText) {
        const extracted = data.extractedLoad
          ? {
              cropId:
                data.extractedLoad.cropId &&
                data.extractedLoad.cropId in CROP_CATALOG
                  ? (data.extractedLoad.cropId as CropId)
                  : 'tomatoes',
              weightKg: Number(data.extractedLoad.weightKg) || 60,
              villageId: data.extractedLoad.villageId || 'vil-pipili',
              destinationHubId: data.extractedLoad.destinationHubId,
              pickupWindow: data.extractedLoad.pickupWindow,
              customItemName: data.extractedLoad.customItemName,
              rawTranscript: message,
              language,
            }
          : undefined;

        return {
          intent: data.intent ?? 'general_help',
          replyText: data.replyText,
          extractedLoad: extracted,
          suggestedFollowUps: data.suggestedFollowUps ?? [],
          aiProvider: data.aiProvider ?? 'backhaul-ai-engine',
        };
      }
    }
  } catch {
    // Fallback cleanly in local Vite dev mode when /api serverless isn't running
  }

  return localFallbackAI(message, language, trucks, sellerProfile);
}
