import type { CropId, LanguageCode, SpoilageUrgency } from '../utils/matchingEngine';

export interface VoicePreset {
  id: string;
  cropId: CropId;
  weightKg: number;
  villageId: string;
  pickupWindow: string;
  urgency: SpoilageUrgency;
  shortLabel: Record<LanguageCode, string>;
  urgencyTag: Record<LanguageCode, string>;
  transcript: Record<LanguageCode, string>;
  duration: string;
}

export const VOICE_PRESETS: VoicePreset[] = [
  {
    id: 'preset-tomatoes',
    cropId: 'tomatoes',
    weightKg: 60,
    villageId: 'vil-pipili',
    pickupWindow: '6:00 AM',
    urgency: 'critical',
    shortLabel: {
      en: '60 kg Tomatoes · Critical',
      hi: '60 किलो टमाटर · अति आवश्यक',
      or: '୬୦ କେଜି ଟମାଟୋ · ଜରୁରୀ',
    },
    urgencyTag: {
      en: 'Critical',
      hi: 'अति आवश्यक',
      or: 'ଜରୁରୀ',
    },
    transcript: {
      en: '60 kg tomatoes, Village Pipili to Mandi, ready 6 AM',
      hi: '60 किलो टमाटर, गाँव पिपिली से मंडी, सुबह 6 बजे तैयार',
      or: '୬୦ କେଜି ଟମାଟୋ, ପିପିଲି ଗାଁ ରୁ ମଣ୍ଡି, ସକାଳ ୬ଟା ପ୍ରସ୍ତୁତ',
    },
    duration: '0:04',
  },
  {
    id: 'preset-brinjal',
    cropId: 'brinjal',
    weightKg: 120,
    villageId: 'vil-delang',
    pickupWindow: '6:20 AM',
    urgency: 'moderate',
    shortLabel: {
      en: '120 kg Brinjal · Moderate',
      hi: '120 किलो बैंगन · मध्यम',
      or: '୧୨୦ କେଜି ବାଇଗଣ · ମଧ୍ୟମ',
    },
    urgencyTag: {
      en: 'Moderate',
      hi: 'मध्यम',
      or: 'ମଧ୍ୟମ',
    },
    transcript: {
      en: '120 kg brinjal, Village Delang to Mandi, ready 6:20 AM',
      hi: '120 किलो बैंगन, गाँव डेलांग से मंडी, सुबह 6:20 तैयार',
      or: '୧୨୦ କେଜି ବାଇଗଣ, ଡେଲାଙ୍ଗ ଗାଁ ରୁ ମଣ୍ଡି, ସକାଳ ୬:୨୦ ପ୍ରସ୍ତୁତ',
    },
    duration: '0:05',
  },
  {
    id: 'preset-paddy',
    cropId: 'paddy',
    weightKg: 200,
    villageId: 'vil-jatni',
    pickupWindow: '7:00 AM',
    urgency: 'low',
    shortLabel: {
      en: '200 kg Paddy · Non-perishable',
      hi: '200 किलो धान · सूखा अनाज',
      or: '୨୦୦ କେଜି ଧାନ · ଶୁଖିଲା',
    },
    urgencyTag: {
      en: 'Non-perishable',
      hi: 'स्थिर',
      or: 'ସ୍ଥିର',
    },
    transcript: {
      en: '200 kg paddy, Village Jatni to Mandi, ready 7 AM',
      hi: '200 किलो धान, गाँव जटनी से मंडी, सुबह 7 बजे तैयार',
      or: '୨୦୦ କେଜି ଧାନ, ଜଟଣୀ ଗାଁ ରୁ ମଣ୍ଡି, ସକାଳ ୭ଟା ପ୍ରସ୍ତୁତ',
    },
    duration: '0:04',
  },
];

export const HOLD_TO_SPEAK_SAMPLES: Record<LanguageCode, string[]> = {
  en: [
    '60 kg tomatoes, Village Pipili to Mandi, ready 6 AM',
    '80 kg leafy greens, Mendhasal to Cold Storage, ready 5:45 AM',
    '90 kg onions, Village Jatni to Mandi, ready 6:45 AM',
    '45 kg fresh milk, Pipili to Mandi, ready 5:40 AM',
  ],
  hi: [
    '60 किलो टमाटर, गाँव पिपिली से मंडी, सुबह 6 बजे तैयार',
    '80 किलो हरी साग, मेंधासाल से कोल्ड स्टोरेज, 5:45 तैयार',
    '90 किलो प्याज, गाँव जटनी से मंडी, 6:45 बजे तैयार',
    '45 किलो ताज़ा दूध, पिपिली से मंडी, 5:40 तैयार',
  ],
  or: [
    '୬୦ କେଜି ଟମାଟୋ, ପିପିଲି ଗାଁ ରୁ ମଣ୍ଡି, ସକାଳ ୬ଟା ପ୍ରସ୍ତୁତ',
    '୮୦ କେଜି ଶାଗ, ମେଣ୍ଢାଶାଳ ରୁ ଶୀତଳ ଭଣ୍ଡାର, ୫:୪୫ ପ୍ରସ୍ତୁତ',
    '୯୦ କେଜି ପିଆଜ, ଜଟଣୀ ଗାଁ ରୁ ମଣ୍ଡି, ୬:୪୫ ପ୍ରସ୍ତୁତ',
    '୪୫ କେଜି କ୍ଷୀର, ପିପିଲି ରୁ ମଣ୍ଡି, ୫:୪୦ ପ୍ରସ୍ତୁତ',
  ],
};

export interface UiStrings {
  botSubtitle: string;
  welcomeTitle: string;
  welcomeHint: string;
  quickVoiceHeader: string;
  inputPlaceholder: string;
  holdToSpeak: string;
  listening: string;
  voiceNoteLabel: string;
  matchedBadge: string;
  pickupLabel: string;
  splitFareLabel: string;
  soloAutoLabel: string;
  savedLabel: string;
  poolDropLabel: string;
  wasLabel: string;
  driverConfirmed: string;
  detourLabel: string;
  fullLabel: string;
  playMyVoice: string;
  playingVoice: string;
  hearSolution: string;
  stopAudio: string;
  recordedMicBadge: string;
}

export const UI_STRINGS: Record<LanguageCode, UiStrings> = {
  en: {
    botSubtitle: 'Bhubaneswar–Khordha Corridor · Live',
    welcomeTitle: 'Namaskar! Hold the mic to speak and book an empty returning truck.',
    welcomeHint: 'Hold mic for real voice input, pick a preset, or type e.g. "50 kg onion"',
    quickVoiceHeader: 'Quick Voice Notes',
    inputPlaceholder: 'Type e.g. "50 kg onion" or "80 kg tomato Jatni"',
    holdToSpeak: 'Hold to Speak (Mic)',
    listening: 'Recording Mic… release to send',
    voiceNoteLabel: 'Voice Note',
    matchedBadge: 'BACKHAUL MATCHED',
    pickupLabel: 'Pickup',
    splitFareLabel: 'Split Fare',
    soloAutoLabel: 'Solo Auto',
    savedLabel: 'SAVED',
    poolDropLabel: 'Pool Drop!',
    wasLabel: 'Was',
    driverConfirmed: 'Driver Confirmed',
    detourLabel: 'detour',
    fullLabel: 'full',
    playMyVoice: 'Play Voice',
    playingVoice: 'Playing…',
    hearSolution: 'Hear Solution',
    stopAudio: 'Stop',
    recordedMicBadge: 'Mic',
  },
  hi: {
    botSubtitle: 'भुवनेश्वर–खोर्धा कॉरिडोर · लाइव',
    welcomeTitle: 'नमस्कार! खाली लौटते ट्रक में फसल जोड़ने के लिए माइक दबाकर बोलें।',
    welcomeHint: 'माइक दबाकर बोलें, प्रीसेट चुनें, या लिखें "50 किलो प्याज"',
    quickVoiceHeader: 'त्वरित वॉइस नोट्स',
    inputPlaceholder: 'लिखें जैसे "50 किलो प्याज" या "80 किलो टमाटर जटनी"',
    holdToSpeak: 'बोलने के लिए दबाएँ (माइक)',
    listening: 'माइक रिकॉर्डिंग… छोड़ें',
    voiceNoteLabel: 'वॉइस नोट',
    matchedBadge: 'ट्रक मैच हुआ',
    pickupLabel: 'पिकअप',
    splitFareLabel: 'शेयर किराया',
    soloAutoLabel: 'अकेला ऑटो',
    savedLabel: 'बचत',
    poolDropLabel: 'पूल छूट!',
    wasLabel: 'पहले',
    driverConfirmed: 'ड्राइवर पक्का',
    detourLabel: 'मोड़',
    fullLabel: 'भरा',
    playMyVoice: 'आवाज़ सुनें',
    playingVoice: 'चल रहा…',
    hearSolution: 'समाधान सुनें',
    stopAudio: 'रोकें',
    recordedMicBadge: 'माइक',
  },
  or: {
    botSubtitle: 'ଭୁବନେଶ୍ୱର–ଖୋର୍ଦ୍ଧା କରିଡର · ଲାଇଭ୍',
    welcomeTitle: 'ନମସ୍କାର! ଖାଲି ଫେରୁଥିବା ଟ୍ରକ୍‌ରେ ଫସଲ ପଠାଇବାକୁ ମାଇକ୍ ଦବାଇ କୁହନ୍ତୁ।',
    welcomeHint: 'ମାଇକ୍ ଦବାଇ କୁହନ୍ତୁ, ପ୍ରିସେଟ୍ ଚୟନ କରନ୍ତୁ, କିମ୍ବା ଲେଖନ୍ତୁ "50 kg onion"',
    quickVoiceHeader: 'ଦ୍ରୁତ ଭଏସ୍ ନୋଟ୍',
    inputPlaceholder: 'ଲେଖନ୍ତୁ "50 kg onion" କିମ୍ବା "୬୦ କେଜି ଟମାଟୋ"',
    holdToSpeak: 'କହିବାକୁ ଦବାଇ ରଖନ୍ତୁ (ମାଇକ୍)',
    listening: 'ମାଇକ୍ ରେକର୍ଡିଂ… ଛାଡ଼ନ୍ତୁ',
    voiceNoteLabel: 'ଭଏସ୍ ନୋଟ୍',
    matchedBadge: 'ଟ୍ରକ୍ ମିଳିଲା',
    pickupLabel: 'ପିକଅପ୍',
    splitFareLabel: 'ଭାଗ ଭଡ଼ା',
    soloAutoLabel: 'ଏକା ଅଟୋ',
    savedLabel: 'ସଞ୍ଚୟ',
    poolDropLabel: 'ପୁଲ୍ କମିଲା!',
    wasLabel: 'ଆଗରୁ',
    driverConfirmed: 'ଡ୍ରାଇଭର ନିଶ୍ଚିତ',
    detourLabel: 'ବାଟ ବୁଲା',
    fullLabel: 'ପୂର୍ଣ୍ଣ',
    playMyVoice: 'ସ୍ୱର ଶୁଣନ୍ତୁ',
    playingVoice: 'ଚାଲୁଛି…',
    hearSolution: 'ଉତ୍ତର ଶୁଣନ୍ତୁ',
    stopAudio: 'ବନ୍ଦ',
    recordedMicBadge: 'ମାଇକ୍',
  },
};
