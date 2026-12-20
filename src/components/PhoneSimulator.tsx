import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCheck,
  Clock,
  Coins,
  MapPin,
  Mic,
  Play,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Store,
  Trash2,
  TrendingDown,
  Truck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  CROP_CATALOG,
  RURAL_VILLAGES,
  type BackhaulTruck,
  type CropId,
  type FarmerLoadInput,
  type LanguageCode,
  type PooledLoad,
  type ProduceCategory,
  type SellerProfile,
} from '../utils/matchingEngine';
import {
  UI_STRINGS,
  VOICE_PRESETS,
  type VoicePreset,
} from '../data/translations';
import {
  buildSolutionVoiceScript,
  formatDurationSeconds,
  getRecognitionLocale,
  getSpeechRecognitionConstructor,
  speakText,
  stopSpeaking,
  type BrowserSpeechRecognition,
} from '../utils/voiceAudio';

export interface ChatTurn {
  id: string;
  loadId?: string;
  truckId?: string;
  transcript: string;
  aiReply?: string;
  aiProvider?: 'gemini' | 'backhaul-ai-engine';
  suggestedFollowUps?: string[];
  isVoiceNote: boolean;
  fromRealMic?: boolean;
  audioUrl?: string;
  duration?: string;
  language: LanguageCode;
  timestamp: string;
}

export interface VoiceSubmissionMeta {
  isVoiceNote: boolean;
  fromRealMic?: boolean;
  audioUrl?: string;
  duration?: string;
  micNotice?: string;
}

export interface SellerListingBatchItem {
  input: FarmerLoadInput;
  transcript: string;
}

interface SellerDraftItem {
  id: string;
  category: ProduceCategory;
  cropId: CropId;
  customItemName: string;
  weightKg: number;
}

interface PhoneSimulatorProps {
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  chatTurns: ChatTurn[];
  trucks: BackhaulTruck[];
  sellerProfile: SellerProfile | null;
  onSaveSellerProfile: (profile: SellerProfile) => void;
  onSubmitSellerListing: (
    items: SellerListingBatchItem[],
    profile: SellerProfile
  ) => void;
  onSubmitPreset: (preset: VoicePreset) => void;
  onSubmitText: (text: string, meta?: VoiceSubmissionMeta) => void;
  selectedTruckId: string | null;
  onSelectTruck: (truckId: string) => void;
  isDark?: boolean;
  isMobileLayout?: boolean;
  onViewMapForTruck?: (truckId: string) => void;
  autoSpeakSolution: boolean;
  onToggleAutoSpeak: () => void;
  isAiThinking?: boolean;
}

const LANGUAGES: { code: LanguageCode; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'or', label: 'ଓଡ଼ିଆ' },
];

export function PhoneSimulator({
  language,
  onLanguageChange,
  chatTurns,
  trucks,
  sellerProfile,
  onSaveSellerProfile,
  onSubmitSellerListing,
  onSubmitPreset,
  onSubmitText,
  selectedTruckId,
  onSelectTruck,
  isDark = false,
  isMobileLayout = false,
  onViewMapForTruck,
  autoSpeakSolution,
  onToggleAutoSpeak,
  isAiThinking = false,
}: PhoneSimulatorProps) {
  const [inputText, setInputText] = useState('');
  const [showSellerForm, setShowSellerForm] = useState(false);
  const [sellerName, setSellerName] = useState(sellerProfile?.sellerName ?? '');
  const [farmOrStoreName, setFarmOrStoreName] = useState(
    sellerProfile?.farmOrStoreName ?? ''
  );
  const [storeAddress, setStoreAddress] = useState(sellerProfile?.address ?? '');
  const [formVillageId, setFormVillageId] = useState(
    sellerProfile?.villageId ?? RURAL_VILLAGES[0].id
  );
  const [formCategory, setFormCategory] =
    useState<ProduceCategory>('vegetable');
  const [formCropId, setFormCropId] = useState<CropId>('tomatoes');
  const [customItemName, setCustomItemName] = useState('');
  const [formWeightKg, setFormWeightKg] = useState('60');
  const [formPickupTime, setFormPickupTime] = useState('6:00 AM');
  const [draftItems, setDraftItems] = useState<SellerDraftItem[]>([]);

  const [isRecording, setIsRecording] = useState(false);
  const [isHandsFreeMode, setIsHandsFreeMode] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [micStatusMessage, setMicStatusMessage] = useState<string | null>(null);
  const [micLevel, setMicLevel] = useState(0); // 0..1 live audio meter
  const [playingKey, setPlayingKey] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);

  // Voice session refs
  const sessionActiveRef = useRef(false);
  const stoppingRef = useRef(false);
  const handsFreeRef = useRef(false);
  const pointerDownAtRef = useRef(0);
  const recordStartTimeRef = useRef(0);

  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const meterRafRef = useRef<number>(0);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const spokenFinalRef = useRef('');
  const spokenInterimRef = useRef('');
  const speechErrorRef = useRef<string | null>(null);
  const lastAutoSpokenTurnRef = useRef<string | null>(null);

  const t = UI_STRINGS[language];

  // Auto-scroll chat feed smoothly on new receipt
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [chatTurns.length]);

  // Auto-speak the solution / AI reply when a brand-new turn arrives (if enabled)
  useEffect(() => {
    if (!autoSpeakSolution || chatTurns.length === 0) return;
    const latestTurn = chatTurns[chatTurns.length - 1];
    if (lastAutoSpokenTurnRef.current === latestTurn.id) return;
    lastAutoSpokenTurnRef.current = latestTurn.id;

    let script = latestTurn.aiReply ?? '';
    if (latestTurn.loadId && latestTurn.truckId) {
      const truck = trucks.find((tr) => tr.id === latestTurn.truckId);
      const load = truck?.pooledLoads.find((l) => l.id === latestTurn.loadId);
      if (truck && load) {
        const village =
          RURAL_VILLAGES.find((v) => v.id === load.villageId) ?? RURAL_VILLAGES[0];
        script = buildSolutionVoiceScript(
          load,
          truck,
          village.localName[language],
          language
        );
      }
    }

    if (!script) return;
    const key = `solution-${latestTurn.id}`;
    stopAnyPlayback();
    speakText(script, language, {
      onStart: () => setPlayingKey(key),
      onEnd: () => setPlayingKey((prev) => (prev === key ? null : prev)),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatTurns.length, autoSpeakSolution]);

  // Cleanup audio/mic resources on unmount
  useEffect(() => {
    return () => {
      stopAnyPlayback();
      teardownMicHardware();
    };
  }, []);

  const stopAnyPlayback = () => {
    stopSpeaking();
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      audioPlayerRef.current.currentTime = 0;
      audioPlayerRef.current = null;
    }
    setPlayingKey(null);
  };

  const stopVolumeMeter = () => {
    if (meterRafRef.current) {
      cancelAnimationFrame(meterRafRef.current);
      meterRafRef.current = 0;
    }
    if (audioContextRef.current) {
      void audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    setMicLevel(0);
  };

  const teardownMicHardware = () => {
    stopVolumeMeter();
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    mediaRecorderRef.current = null;
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((tr) => tr.stop());
      mediaStreamRef.current = null;
    }
  };

  const findLoadAndTruck = (
    loadId?: string,
    truckId?: string
  ): { load?: PooledLoad; truck?: BackhaulTruck } => {
    if (!loadId || !truckId) return {};
    const truck = trucks.find((tr) => tr.id === truckId);
    const load = truck?.pooledLoads.find((l) => l.id === loadId);
    return { load, truck };
  };

  const playAiAnswerVoice = (turn: ChatTurn) => {
    if (!turn.aiReply) return;
    const key = `ai-${turn.id}`;
    if (playingKey === key) {
      stopAnyPlayback();
      return;
    }
    stopAnyPlayback();
    speakText(turn.aiReply, language, {
      onStart: () => setPlayingKey(key),
      onEnd: () => setPlayingKey((prev) => (prev === key ? null : prev)),
    });
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed) return;
    setMicStatusMessage(null);
    onSubmitText(trimmed, { isVoiceNote: false });
    setInputText('');
  };

  const playUserVoice = (turn: ChatTurn) => {
    const key = `user-${turn.id}`;
    if (playingKey === key) {
      stopAnyPlayback();
      return;
    }
    stopAnyPlayback();

    if (turn.audioUrl) {
      const audio = new Audio(turn.audioUrl);
      audioPlayerRef.current = audio;
      setPlayingKey(key);
      audio.onended = () => {
        audioPlayerRef.current = null;
        setPlayingKey((prev) => (prev === key ? null : prev));
      };
      audio.onerror = () => {
        audioPlayerRef.current = null;
        setPlayingKey(null);
      };
      void audio.play().catch(() => {
        speakText(turn.transcript, turn.language, {
          onStart: () => setPlayingKey(key),
          onEnd: () => setPlayingKey((prev) => (prev === key ? null : prev)),
        });
      });
    } else {
      speakText(turn.transcript, turn.language, {
        onStart: () => setPlayingKey(key),
        onEnd: () => setPlayingKey((prev) => (prev === key ? null : prev)),
      });
    }
  };

  const playSolutionVoice = (
    turn: ChatTurn,
    load: PooledLoad,
    truck: BackhaulTruck
  ) => {
    const key = `solution-${turn.id}`;
    if (playingKey === key) {
      stopAnyPlayback();
      return;
    }
    stopAnyPlayback();

    const village =
      RURAL_VILLAGES.find((v) => v.id === load.villageId) ?? RURAL_VILLAGES[0];
    const script = buildSolutionVoiceScript(
      load,
      truck,
      village.localName[language],
      language
    );

    speakText(script, language, {
      onStart: () => setPlayingKey(key),
      onEnd: () => setPlayingKey((prev) => (prev === key ? null : prev)),
    });
  };

  // Start a real voice recognition + mic audio capture session
  const startVoiceSession = () => {
    if (sessionActiveRef.current) return;
    stopAnyPlayback();
    setMicStatusMessage(null);

    const SpeechRecCtor = getSpeechRecognitionConstructor();
    if (!SpeechRecCtor) {
      setMicStatusMessage(
        'Voice recognition requires Chrome, Edge, or Safari. Please type below or use a preset.'
      );
      return;
    }

    sessionActiveRef.current = true;
    stoppingRef.current = false;
    handsFreeRef.current = false;
    setIsHandsFreeMode(false);
    setIsRecording(true);
    setLiveTranscript('');
    spokenFinalRef.current = '';
    spokenInterimRef.current = '';
    speechErrorRef.current = null;
    audioChunksRef.current = [];
    recordStartTimeRef.current = Date.now();

    // 1. Start SpeechRecognition SYNCHRONOUSLY inside user gesture (critical for Chrome/Edge!)
    const startRecognition = (locale: string, isRetry = false) => {
      try {
        const rec = new SpeechRecCtor();
        rec.lang = locale;
        rec.continuous = true;
        rec.interimResults = true;

        rec.onresult = (event) => {
          let finalStr = '';
          let interimStr = '';
          for (let i = 0; i < event.results.length; i++) {
            const res = event.results[i];
            if (res.isFinal) {
              finalStr += `${res[0].transcript} `;
            } else {
              interimStr += res[0].transcript;
            }
          }
          spokenFinalRef.current = finalStr.trim();
          spokenInterimRef.current = interimStr.trim();
          const combined = `${finalStr}${interimStr}`.trim();
          setLiveTranscript(combined);
        };

        rec.onerror = (ev) => {
          speechErrorRef.current = ev.error;
          // If Windows mic contention occurs with MediaRecorder, release recorder & retry SpeechRecognition solo!
          if (ev.error === 'audio-capture' && !isRetry && sessionActiveRef.current) {
            if (mediaStreamRef.current) {
              mediaStreamRef.current.getTracks().forEach((tr) => tr.stop());
              mediaStreamRef.current = null;
              mediaRecorderRef.current = null;
              stopVolumeMeter();
            }
            window.setTimeout(() => {
              if (sessionActiveRef.current && !stoppingRef.current) {
                startRecognition('en-IN', true);
              }
            }, 120);
            return;
          }

          if (ev.error === 'language-not-supported' && !isRetry) {
            startRecognition('en-IN', true);
            return;
          }

          if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
            setMicStatusMessage(
              'Microphone blocked. Click the lock/mic icon in your browser address bar to allow access.'
            );
            sessionActiveRef.current = false;
            setIsRecording(false);
            setIsHandsFreeMode(false);
            teardownMicHardware();
          }
        };

        rec.onend = () => {
          // If user is still holding or in hands-free mode and hasn't asked to stop, keep alive until they finish or stop!
          if (sessionActiveRef.current && !stoppingRef.current) {
            const alreadyHasWords =
              `${spokenFinalRef.current} ${spokenInterimRef.current}`.trim().length >= 2;
            if (handsFreeRef.current && alreadyHasWords) {
              // In tap-to-speak hands-free mode, natural end of sentence submits cleanly!
              void finishVoiceSession();
              return;
            }
            try {
              rec.start();
            } catch {
              // ignore restart error
            }
          }
        };

        recognitionRef.current = rec;
        rec.start();
      } catch {
        setMicStatusMessage(
          'Could not start speech recognition. Please check browser mic permissions.'
        );
        sessionActiveRef.current = false;
        setIsRecording(false);
      }
    };

    startRecognition(getRecognitionLocale(language));

    // 2. Capture user's real audio clip via MediaRecorder + live volume bar (non-blocking)
    if (
      typeof navigator !== 'undefined' &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function'
    ) {
      navigator.mediaDevices
        .getUserMedia({ audio: true })
        .then((stream) => {
          if (!sessionActiveRef.current || stoppingRef.current) {
            stream.getTracks().forEach((tr) => tr.stop());
            return;
          }
          mediaStreamRef.current = stream;

          // Live microphone level visualizer so user sees real voice pickup!
          try {
            const AudioCtx =
              window.AudioContext ||
              (window as unknown as { webkitAudioContext: typeof AudioContext })
                .webkitAudioContext;
            if (AudioCtx) {
              const ctx = new AudioCtx();
              const source = ctx.createMediaStreamSource(stream);
              const analyser = ctx.createAnalyser();
              analyser.fftSize = 256;
              source.connect(analyser);
              audioContextRef.current = ctx;

              const dataArray = new Uint8Array(analyser.frequencyBinCount);
              const updateMeter = () => {
                if (!sessionActiveRef.current) return;
                analyser.getByteFrequencyData(dataArray);
                let sum = 0;
                for (let i = 0; i < dataArray.length; i++) sum += dataArray[i];
                const avg = sum / dataArray.length;
                setMicLevel(Math.min(1, avg / 55));
                meterRafRef.current = requestAnimationFrame(updateMeter);
              };
              meterRafRef.current = requestAnimationFrame(updateMeter);
            }
          } catch {
            // AudioContext optional
          }

          if (typeof MediaRecorder !== 'undefined') {
            try {
              const mimeType = MediaRecorder.isTypeSupported(
                'audio/webm;codecs=opus'
              )
                ? 'audio/webm;codecs=opus'
                : MediaRecorder.isTypeSupported('audio/webm')
                ? 'audio/webm'
                : '';

              const recorder = mimeType
                ? new MediaRecorder(stream, { mimeType })
                : new MediaRecorder(stream);

              recorder.ondataavailable = (ev) => {
                if (ev.data && ev.data.size > 0) {
                  audioChunksRef.current.push(ev.data);
                }
              };

              mediaRecorderRef.current = recorder;
              recorder.start(150);
            } catch {
              // MediaRecorder optional if browser restricts mime
            }
          }
        })
        .catch(() => {
          // SpeechRecognition may still run even if MediaRecorder stream isn't attached
        });
    }
  };

  // Finalize speech recognition + audio recording cleanly, waiting for final words!
  const finishVoiceSession = async () => {
    if (!sessionActiveRef.current || stoppingRef.current) return;
    stoppingRef.current = true;
    sessionActiveRef.current = false;
    handsFreeRef.current = false;
    setIsRecording(false);
    setIsHandsFreeMode(false);
    stopVolumeMeter();

    const elapsedMs = Date.now() - recordStartTimeRef.current;
    const duration = formatDurationSeconds(elapsedMs);

    // Wait for SpeechRecognition to finish emitting its final transcript (up to 1.5s)
    const waitForSpeechEnd = new Promise<void>((resolve) => {
      const rec = recognitionRef.current;
      recognitionRef.current = null;
      if (!rec) {
        resolve();
        return;
      }
      let settled = false;
      const done = () => {
        if (!settled) {
          settled = true;
          resolve();
        }
      };
      const safetyTimer = window.setTimeout(done, 1350);
      rec.onend = () => {
        window.clearTimeout(safetyTimer);
        // Tiny grace tick for last onresult state
        window.setTimeout(done, 80);
      };
      try {
        rec.stop();
      } catch {
        window.clearTimeout(safetyTimer);
        done();
      }
    });

    // Wait for MediaRecorder to assemble the user's real recorded audio Blob
    const waitForAudioBlob = new Promise<string | undefined>((resolve) => {
      const recorder = mediaRecorderRef.current;
      const stream = mediaStreamRef.current;
      mediaRecorderRef.current = null;
      mediaStreamRef.current = null;

      if (!recorder || recorder.state === 'inactive') {
        stream?.getTracks().forEach((tr) => tr.stop());
        resolve(undefined);
        return;
      }

      let settled = false;
      const done = (url?: string) => {
        if (!settled) {
          settled = true;
          stream?.getTracks().forEach((tr) => tr.stop());
          resolve(url);
        }
      };

      const safetyTimer = window.setTimeout(() => done(undefined), 900);
      recorder.onstop = () => {
        window.clearTimeout(safetyTimer);
        const blobType = recorder.mimeType || 'audio/webm';
        const blob =
          audioChunksRef.current.length > 0
            ? new Blob(audioChunksRef.current, { type: blobType })
            : null;
        const url =
          blob && blob.size > 0 ? URL.createObjectURL(blob) : undefined;
        done(url);
      };

      try {
        recorder.stop();
      } catch {
        window.clearTimeout(safetyTimer);
        done(undefined);
      }
    });

    const [, audioUrl] = await Promise.all([waitForSpeechEnd, waitForAudioBlob]);

    const capturedText = `${spokenFinalRef.current} ${spokenInterimRef.current}`.trim();
    setLiveTranscript('');
    stoppingRef.current = false;

    if (capturedText.length >= 2) {
      setMicStatusMessage(null);
      onSubmitText(capturedText, {
        isVoiceNote: true,
        fromRealMic: true,
        audioUrl,
        duration,
      });
      return;
    }

    // No speech detected — tell user clearly instead of silently injecting fake text!
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
    }
    if (speechErrorRef.current === 'not-allowed') {
      setMicStatusMessage(
        'Microphone access denied. Allow mic in browser settings and try again.'
      );
    } else if (speechErrorRef.current === 'network') {
      setMicStatusMessage(
        'Speech service needs internet (Chrome/Edge). Please check connection or type below.'
      );
    } else {
      setMicStatusMessage(
        'No voice detected — tap or hold mic and speak clearly, e.g. "60 kg tomatoes Pipili".'
      );
    }
  };

  // Supports BOTH Hold-to-Speak (>= 420ms hold) AND Tap-to-Speak (< 420ms tap)
  const handleMicPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    pointerDownAtRef.current = Date.now();

    // If already in hands-free tap-to-speak mode, tapping again stops & sends!
    if (sessionActiveRef.current && handsFreeRef.current) {
      void finishVoiceSession();
      return;
    }

    if (!sessionActiveRef.current) {
      startVoiceSession();
    }
  };

  const handleMicPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (!sessionActiveRef.current) return;

    const heldMs = Date.now() - pointerDownAtRef.current;
    if (heldMs < 420) {
      // Quick tap: stay in hands-free listening mode so user can speak naturally!
      handsFreeRef.current = true;
      setIsHandsFreeMode(true);
      return;
    }

    // Genuine Hold-to-Speak release: stop & submit captured voice!
    void finishVoiceSession();
  };

  const urgencyBadgeStyles = (
    urgency: 'critical' | 'moderate' | 'low',
    driverAccepted: boolean
  ) => {
    if (driverAccepted) {
      return isDark
        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30'
        : 'bg-[#1B6B46]/12 text-[#1B6B46] border-[#1B6B46]/25';
    }
    if (urgency === 'critical') {
      return isDark
        ? 'bg-red-500/20 text-red-300 border-red-400/30'
        : 'bg-red-50 text-red-700 border-red-200';
    }
    if (urgency === 'moderate') {
      return isDark
        ? 'bg-amber-500/20 text-amber-300 border-amber-400/30'
        : 'bg-amber-50 text-amber-800 border-amber-200';
    }
    return isDark
      ? 'bg-slate-700/60 text-slate-200 border-slate-600'
      : 'bg-slate-100 text-slate-700 border-slate-200';
  };

  const urgencyDotColor = (urgency: 'critical' | 'moderate' | 'low') => {
    if (urgency === 'critical') return 'bg-red-500';
    if (urgency === 'moderate') return 'bg-[#D97706]';
    return 'bg-slate-400';
  };

  const handleCardClick = (truckId: string) => {
    onSelectTruck(truckId);
    if (isMobileLayout && onViewMapForTruck) {
      onViewMapForTruck(truckId);
    }
  };

  const categoryItems = Object.values(CROP_CATALOG).filter(
    (item) => item.category === formCategory
  );

  const handleCategoryChange = (cat: ProduceCategory) => {
    setFormCategory(cat);
    const firstMatch = Object.values(CROP_CATALOG).find(
      (item) => item.category === cat
    );
    if (firstMatch) setFormCropId(firstMatch.id);
  };

  const handleAddDraftItem = () => {
    const weightNum = Math.max(5, Math.min(500, parseInt(formWeightKg, 10) || 50));
    setDraftItems((prev) => [
      ...prev,
      {
        id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        category: formCategory,
        cropId: formCropId,
        customItemName: customItemName.trim(),
        weightKg: weightNum,
      },
    ]);
    setCustomItemName('');
    setFormWeightKg('40');
  };

  const handleRemoveDraftItem = (id: string) => {
    setDraftItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSellerFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sellerName.trim() || !storeAddress.trim()) return;

    const village =
      RURAL_VILLAGES.find((v) => v.id === formVillageId) ?? RURAL_VILLAGES[0];
    const fullAddress = farmOrStoreName.trim()
      ? `${farmOrStoreName.trim()}, ${storeAddress.trim()}`
      : storeAddress.trim();

    const profile: SellerProfile = {
      sellerName: sellerName.trim(),
      farmOrStoreName: farmOrStoreName.trim() || `${sellerName.trim()}'s Farm`,
      address: storeAddress.trim(),
      villageId: formVillageId,
    };

    onSaveSellerProfile(profile);

    // Include all queued draft items; if user didn't click "+ Add Another Item", submit the current item directly!
    const currentWeight = Math.max(5, Math.min(500, parseInt(formWeightKg, 10) || 60));
    const itemsToDispatch: SellerDraftItem[] =
      draftItems.length > 0
        ? customItemName.trim()
          ? [
              ...draftItems,
              {
                id: 'current',
                category: formCategory,
                cropId: formCropId,
                customItemName: customItemName.trim(),
                weightKg: currentWeight,
              },
            ]
          : draftItems
        : [
            {
              id: 'current',
              category: formCategory,
              cropId: formCropId,
              customItemName: customItemName.trim(),
              weightKg: currentWeight,
            },
          ];

    const batch: SellerListingBatchItem[] = itemsToDispatch.map((entry) => {
      const chosenCrop = CROP_CATALOG[entry.cropId] ?? CROP_CATALOG.tomatoes;
      const displayItem = entry.customItemName || chosenCrop.names[language];
      const transcript = `${entry.weightKg} kg ${displayItem} (${entry.category}), ${fullAddress}, ${village.localName[language]}, ready ${formPickupTime}`;

      return {
        transcript,
        input: {
          farmerName: profile.sellerName,
          storeAddress: fullAddress,
          category: entry.category,
          customItemName: entry.customItemName || undefined,
          cropId: chosenCrop.id,
          weightKg: entry.weightKg,
          villageId: formVillageId,
          pickupWindow: formPickupTime.trim() || chosenCrop.defaultPickupWindow,
          rawTranscript: transcript,
          language,
        },
      };
    });

    onSubmitSellerListing(batch, profile);
    setDraftItems([]);
    setCustomItemName('');
    setShowSellerForm(false);
  };

  const formInputClass = isDark
    ? 'w-full rounded-xl border border-emerald-400/25 bg-[#0E1713] px-2.5 py-1.5 text-[11.5px] font-medium text-[#ECFDF5] placeholder:text-emerald-200/45 focus:border-emerald-400 focus:outline-none'
    : 'w-full rounded-xl border border-[#1B6B46]/20 bg-white px-2.5 py-1.5 text-[11.5px] font-medium text-[#18261F] placeholder:text-[#52635A]/70 focus:border-[#1B6B46] focus:outline-none';

  const innerContent = (
    <div
      className={
        isMobileLayout
          ? `flex h-full w-full flex-col overflow-hidden ${
              isDark ? 'bg-[#0E1713] text-[#ECFDF5]' : 'bg-[#FAF8F4] text-[#18261F]'
            }`
          : `flex h-full w-full flex-col overflow-hidden rounded-[28px] border-[5px] shadow-[0_18px_45px_rgba(0,0,0,0.22)] transition-colors ${
              isDark
                ? 'border-[#253B30] bg-[#0E1713] text-[#ECFDF5]'
                : 'border-[#1F2D25] bg-[#FAF8F4] text-[#18261F]'
            }`
      }
    >
      {/* Top WhatsApp / BackhaulPool Brand Header */}
      <header
        className={`shrink-0 px-3.5 pt-2.5 pb-2.5 text-[#FAF8F4] ${
          isDark ? 'bg-[#123D29]' : 'bg-[#1B6B46]'
        }`}
      >
        {!isMobileLayout && (
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-1 shadow-sm">
                <img
                  src="/logo.png"
                  alt="BackhaulPool"
                  className="h-full w-full object-contain"
                />
                <span className="absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full border-2 border-[#1B6B46] bg-emerald-400" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h1 className="font-display text-[15px] font-extrabold tracking-tight leading-none text-white">
                    BackhaulPool
                  </h1>
                  <span className="rounded-full bg-white/18 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-emerald-100">
                    Seller
                  </span>
                </div>
                <p className="mt-0.5 truncate text-[11px] font-medium text-emerald-100/90">
                  {t.botSubtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {/* Bigger Add Seller Store/Farm & Produce Button */}
              <button
                type="button"
                onClick={() => setShowSellerForm((p) => !p)}
                title="Add Seller Name, Farm/Store Address & Multiple Items"
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11.5px] font-extrabold shadow-sm transition-all active:scale-95 ${
                  showSellerForm
                    ? 'bg-amber-400 text-[#18261F]'
                    : 'bg-[#FAF8F4] text-[#1B6B46] hover:bg-white'
                }`}
              >
                {showSellerForm ? (
                  <X className="h-3.5 w-3.5" />
                ) : (
                  <Store className="h-3.5 w-3.5" />
                )}
                <span>{showSellerForm ? 'Close' : '+ Add Details'}</span>
              </button>

              {/* Auto-Speak Solution Voice Toggle */}
              <button
                type="button"
                onClick={onToggleAutoSpeak}
                title={
                  autoSpeakSolution
                    ? 'Auto-speak solution voice: ON'
                    : 'Auto-speak solution voice: OFF'
                }
                className={`inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl transition-all ${
                  autoSpeakSolution
                    ? 'bg-emerald-400/25 text-white ring-1 ring-emerald-300/50'
                    : 'bg-black/20 text-emerald-100/70 hover:text-white'
                }`}
              >
                {autoSpeakSolution ? (
                  <Volume2 className="h-4 w-4" />
                ) : (
                  <VolumeX className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>
        )}

        {/* Multilingual Toggle Pills: English / Hindi / Odia */}
        <div className="flex items-center gap-1.5">
          <div
            className="flex flex-1 items-center gap-1 rounded-full bg-black/22 p-0.5"
            role="tablist"
            aria-label="Select Language"
          >
            {LANGUAGES.map((lang) => {
              const active = language === lang.code;
              return (
                <button
                  key={lang.code}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onLanguageChange(lang.code)}
                  className={`flex-1 cursor-pointer rounded-full px-2 py-1 text-[11px] font-bold transition-all ${
                    active
                      ? 'bg-[#FAF8F4] text-[#1B6B46] shadow-xs'
                      : 'text-emerald-100/85 hover:text-white'
                  }`}
                >
                  {lang.label}
                </button>
              );
            })}
          </div>

          {isMobileLayout && (
            <>
              <button
                type="button"
                onClick={() => setShowSellerForm((p) => !p)}
                className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-[11.5px] font-extrabold shadow-xs ${
                  showSellerForm
                    ? 'bg-amber-400 text-[#18261F]'
                    : 'bg-[#FAF8F4] text-[#1B6B46]'
                }`}
              >
                <Store className="h-3.5 w-3.5" />
                <span>{showSellerForm ? 'Close' : '+ Add Details'}</span>
              </button>
              <button
                type="button"
                onClick={onToggleAutoSpeak}
                title="Toggle Auto-Speak Solution Voice"
                className={`flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl transition-colors ${
                  autoSpeakSolution
                    ? 'bg-emerald-400/25 text-white ring-1 ring-emerald-300/45'
                    : 'bg-black/25 text-emerald-100/70'
                }`}
              >
                {autoSpeakSolution ? (
                  <Volume2 className="h-4 w-4" />
                ) : (
                  <VolumeX className="h-4 w-4" />
                )}
              </button>
            </>
          )}
        </div>
      </header>

      {/* Scrollable WhatsApp Chat Feed */}
      <div
        ref={scrollRef}
        className={`chat-scroller flex-1 space-y-2.5 overflow-y-auto px-3 py-3 ${
          isDark ? 'wa-paper-bg-dark' : 'wa-paper-bg'
        }`}
      >
        {/* Prominent Full-Width Seller Add Details CTA (when form is collapsed) */}
        {!showSellerForm && (
          <button
            type="button"
            onClick={() => setShowSellerForm(true)}
            className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-2xl border-2 px-3.5 py-2.5 text-left shadow-xs transition-all active:scale-[0.99] ${
              isDark
                ? 'border-emerald-400/35 bg-[#15241D] text-emerald-100 hover:border-emerald-400'
                : 'border-[#1B6B46]/30 bg-white text-[#18261F] hover:border-[#1B6B46] hover:bg-[#1B6B46]/[0.03]'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#1B6B46] text-white">
                <Store className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[12.5px] font-extrabold leading-tight">
                  {sellerProfile
                    ? `${sellerProfile.farmOrStoreName} (${sellerProfile.sellerName})`
                    : 'Add Store / Farm & Multiple Items'}
                </div>
                <div
                  className={`text-[10.5px] font-semibold truncate ${
                    isDark ? 'text-emerald-200/70' : 'text-[#52635A]'
                  }`}
                >
                  {sellerProfile
                    ? 'Tap to add more vegetables, fruits or grocery items'
                    : 'Enter name, address & add 1 or more produce items'}
                </div>
              </div>
            </div>
            <span className="shrink-0 rounded-xl bg-[#1B6B46] px-2.5 py-1 text-[11px] font-extrabold text-white">
              + Add
            </span>
          </button>
        )}

        {/* Collapsible Seller Store / Farm & Multi-Item Listing Form */}
        {showSellerForm && (
          <form
            onSubmit={handleSellerFormSubmit}
            className={`animate-card-pop space-y-2 rounded-2xl border-2 p-3 shadow-md ${
              isDark
                ? 'border-emerald-400/40 bg-[#15241D]'
                : 'border-[#1B6B46]/35 bg-white'
            }`}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[13px] font-extrabold">
                Add Farm / Store & Produce
              </h2>
              <button
                type="button"
                onClick={() => setShowSellerForm(false)}
                className="cursor-pointer rounded-lg p-0.5 opacity-70 hover:opacity-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-0.5 block text-[10px] font-bold opacity-80">
                  Seller Name *
                </label>
                <input
                  type="text"
                  required
                  value={sellerName}
                  onChange={(e) => setSellerName(e.target.value)}
                  placeholder="e.g. Ramesh Jena"
                  className={formInputClass}
                />
              </div>
              <div>
                <label className="mb-0.5 block text-[10px] font-bold opacity-80">
                  Store / Farm Name
                </label>
                <input
                  type="text"
                  value={farmOrStoreName}
                  onChange={(e) => setFarmOrStoreName(e.target.value)}
                  placeholder="e.g. Maa Tarini Farm"
                  className={formInputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-0.5 block text-[10px] font-bold opacity-80">
                  Store / Farm Address *
                </label>
                <input
                  type="text"
                  required
                  value={storeAddress}
                  onChange={(e) => setStoreAddress(e.target.value)}
                  placeholder="Near Pipili Chhak, NH-316"
                  className={formInputClass}
                />
              </div>
              <div>
                <label className="mb-0.5 block text-[10px] font-bold opacity-80">
                  Corridor Village
                </label>
                <select
                  value={formVillageId}
                  onChange={(e) => setFormVillageId(e.target.value)}
                  className={formInputClass}
                >
                  {RURAL_VILLAGES.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.localName[language]} ({v.corridorTag})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Category Selector: Vegetables | Fruits | Grocery */}
            <div>
              <label className="mb-1 block text-[10px] font-bold opacity-80">
                What do you have? *
              </label>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'vegetable', label: '🥬 Vegetables' },
                    { id: 'fruit', label: '🥭 Fruits' },
                    { id: 'grocery', label: '🛒 Grocery' },
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleCategoryChange(cat.id)}
                    className={`cursor-pointer rounded-xl py-1.5 text-[10.5px] font-extrabold transition-all ${
                      formCategory === cat.id
                        ? 'bg-[#1B6B46] text-white shadow-xs'
                        : isDark
                        ? 'bg-white/8 text-emerald-100 hover:bg-white/15'
                        : 'bg-[#FAF8F4] text-[#18261F] border border-[#1B6B46]/15'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-0.5 block text-[10px] font-bold opacity-80">
                  Select Item
                </label>
                <select
                  value={formCropId}
                  onChange={(e) => setFormCropId(e.target.value as CropId)}
                  className={formInputClass}
                >
                  {categoryItems.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.emoji} {item.names[language]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-0.5 block text-[10px] font-bold opacity-80">
                  Custom Item (optional)
                </label>
                <input
                  type="text"
                  value={customItemName}
                  onChange={(e) => setCustomItemName(e.target.value)}
                  placeholder="e.g. Coriander / Dal"
                  className={formInputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-0.5 block text-[10px] font-bold opacity-80">
                  Weight (kg) *
                </label>
                <input
                  type="number"
                  min={5}
                  max={500}
                  required={draftItems.length === 0}
                  value={formWeightKg}
                  onChange={(e) => setFormWeightKg(e.target.value)}
                  className={`${formInputClass} font-mono-num`}
                />
              </div>
              <div>
                <label className="mb-0.5 block text-[10px] font-bold opacity-80">
                  Ready Time
                </label>
                <input
                  type="text"
                  value={formPickupTime}
                  onChange={(e) => setFormPickupTime(e.target.value)}
                  placeholder="6:00 AM"
                  className={formInputClass}
                />
              </div>
            </div>

            {/* Add Another Item Button */}
            <button
              type="button"
              onClick={handleAddDraftItem}
              className={`flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed py-2 text-[11.5px] font-extrabold transition-colors ${
                isDark
                  ? 'border-emerald-400/45 bg-emerald-500/12 text-emerald-200 hover:bg-emerald-500/22'
                  : 'border-[#1B6B46]/45 bg-[#FAF8F4] text-[#1B6B46] hover:bg-[#1B6B46]/10'
              }`}
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.6]" />
              <span>Add This Item & Add Another</span>
            </button>

            {/* Queued Multi-Item Basket Preview */}
            {draftItems.length > 0 && (
              <div
                className={`space-y-1.5 rounded-xl border p-2 ${
                  isDark
                    ? 'border-emerald-400/20 bg-[#0E1713]'
                    : 'border-[#1B6B46]/18 bg-[#FAF8F4]'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider opacity-80">
                  <span>Added Items ({draftItems.length})</span>
                  <span className="font-mono-num text-[#1B6B46] dark:text-emerald-300">
                    {draftItems.reduce((sum, it) => sum + it.weightKg, 0)} kg total
                  </span>
                </div>
                <div className="space-y-1">
                  {draftItems.map((it) => {
                    const meta = CROP_CATALOG[it.cropId] ?? CROP_CATALOG.tomatoes;
                    return (
                      <div
                        key={it.id}
                        className={`flex items-center justify-between gap-2 rounded-lg px-2 py-1 text-[11px] font-bold ${
                          isDark ? 'bg-[#15241D]' : 'bg-white border border-[#1B6B46]/10'
                        }`}
                      >
                        <span className="truncate">
                          {meta.emoji} {it.weightKg} kg{' '}
                          {it.customItemName || meta.names[language]}{' '}
                          <span className="text-[9.5px] uppercase opacity-65">
                            ({it.category})
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveDraftItem(it.id)}
                          aria-label="Remove item"
                          className="cursor-pointer rounded p-0.5 text-red-500 hover:bg-red-500/12"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <button
              type="submit"
              className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#1B6B46] py-2.5 text-[12.5px] font-extrabold text-[#FAF8F4] shadow-sm transition-colors hover:bg-[#145335]"
            >
              <Check className="h-4 w-4" />
              <span>
                {draftItems.length > 0
                  ? `Match All ${
                      draftItems.length + (customItemName.trim() ? 1 : 0)
                    } Items on Returning Trucks`
                  : 'Save Store & Match Returning Truck'}
              </span>
            </button>
          </form>
        )}

        {/* Compact Welcome Assistant Bubble */}
        <div
          className={`max-w-[92%] rounded-2xl rounded-tl-sm border px-3 py-2 shadow-xs ${
            isDark
              ? 'border-emerald-400/18 bg-[#15241D] text-[#ECFDF5]'
              : 'border-[#1B6B46]/12 bg-white/95 text-[#18261F]'
          }`}
        >
          <p className="text-[12.5px] font-semibold leading-snug">
            {t.welcomeTitle}
          </p>
          <p
            className={`mt-1 text-[11px] ${
              isDark ? 'text-emerald-200/70' : 'text-[#52635A]'
            }`}
          >
            {t.welcomeHint}
          </p>
        </div>

        {/* Dynamic Farmer Voice Notes + AI Answers + Visual Receipt Cards */}
        {chatTurns.map((turn) => {
          const { load, truck } = findLoadAndTruck(turn.loadId, turn.truckId);
          const crop = load ? CROP_CATALOG[load.cropId] : null;
          const village = load
            ? RURAL_VILLAGES.find((v) => v.id === load.villageId) ??
              RURAL_VILLAGES[0]
            : null;
          const isSelected = Boolean(truck && selectedTruckId === truck.id);
          const hasPoolDrop = Boolean(load && load.fareDropFromInitial > 0);
          const isPlayingUser = playingKey === `user-${turn.id}`;
          const isPlayingSolution = playingKey === `solution-${turn.id}`;
          const isPlayingAi = playingKey === `ai-${turn.id}`;

          return (
            <div key={turn.id} className="space-y-2 animate-card-pop">
              {/* Outgoing Farmer Voice / Text Bubble with Playable Audio */}
              <div className="flex justify-end">
                <div
                  className={`max-w-[90%] rounded-2xl rounded-tr-sm border px-3 py-2 shadow-xs ${
                    isDark
                      ? 'border-emerald-400/25 bg-[#163A29] text-emerald-50'
                      : 'border-[#1B6B46]/15 bg-[#DCF5E7] text-[#143022]'
                  }`}
                >
                  {(turn.isVoiceNote || turn.audioUrl) && (
                    <div className="mb-1.5 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => playUserVoice(turn)}
                        aria-label={isPlayingUser ? t.stopAudio : t.playMyVoice}
                        title={
                          turn.audioUrl
                            ? 'Play your recorded microphone voice'
                            : 'Play farmer voice note'
                        }
                        className={`flex h-6.5 w-6.5 shrink-0 cursor-pointer items-center justify-center rounded-full transition-transform active:scale-95 ${
                          isPlayingUser
                            ? 'bg-[#D97706] text-white'
                            : 'bg-[#1B6B46] text-white hover:bg-[#145335]'
                        }`}
                      >
                        {isPlayingUser ? (
                          <Square className="h-2.5 w-2.5 fill-current" />
                        ) : (
                          <Play className="h-3 w-3 fill-current ml-0.5" />
                        )}
                      </button>

                      <div className="flex items-center gap-0.5">
                        {[8, 14, 10, 16, 12, 18, 9, 14, 11, 7, 13, 8].map((h, i) => (
                          <span
                            key={i}
                            className={`w-0.5 rounded-full transition-all ${
                              isPlayingUser
                                ? 'voice-bar bg-[#D97706]'
                                : isDark
                                ? 'bg-emerald-300/75'
                                : 'bg-[#1B6B46]/70'
                            }`}
                            style={{
                              height: `${h}px`,
                              animationDelay: `${i * 0.06}s`,
                            }}
                          />
                        ))}
                      </div>

                      <span
                        className={`font-mono-num text-[10px] font-bold ${
                          isDark ? 'text-emerald-200' : 'text-[#1B6B46]'
                        }`}
                      >
                        {turn.duration ?? '0:04'}
                      </span>

                      {turn.fromRealMic && (
                        <span className="rounded-full bg-[#D97706]/20 px-1.5 py-0.5 text-[9px] font-extrabold text-[#D97706]">
                          {t.recordedMicBadge}
                        </span>
                      )}
                    </div>
                  )}

                  <p className="text-[12px] font-medium leading-snug">
                    “{turn.transcript}”
                  </p>
                  <div
                    className={`mt-1 flex items-center justify-between gap-2 text-[10px] ${
                      isDark ? 'text-emerald-200/75' : 'text-[#1B6B46]/75'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => playUserVoice(turn)}
                      className="inline-flex cursor-pointer items-center gap-1 font-bold underline-offset-2 hover:underline"
                    >
                      <Volume2 className="h-2.5 w-2.5" />
                      <span>{isPlayingUser ? t.playingVoice : t.playMyVoice}</span>
                    </button>
                    <span className="inline-flex items-center gap-1">
                      <span>{turn.timestamp}</span>
                      <CheckCheck className="h-3 w-3" />
                    </span>
                  </div>
                </div>
              </div>

              {/* AI Assistant Solution Bubble (Answers Queries + Explanations) */}
              {turn.aiReply && (
                <div
                  className={`max-w-[94%] rounded-2xl rounded-tl-sm border px-3 py-2 shadow-xs ${
                    isDark
                      ? 'border-emerald-400/22 bg-[#14251D] text-[#ECFDF5]'
                      : 'border-[#1B6B46]/18 bg-white text-[#18261F]'
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[#1B6B46] dark:text-emerald-300">
                      <Sparkles className="h-3 w-3 text-[#D97706]" />
                      <span>
                        {turn.aiProvider === 'gemini'
                          ? 'BackhaulPool Gemini AI'
                          : 'BackhaulPool AI'}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => playAiAnswerVoice(turn)}
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                        isPlayingAi
                          ? 'bg-[#D97706] text-white'
                          : isDark
                          ? 'bg-emerald-400/15 text-emerald-300'
                          : 'bg-[#1B6B46]/10 text-[#1B6B46]'
                      }`}
                    >
                      {isPlayingAi ? (
                        <>
                          <Square className="h-2.5 w-2.5 fill-current" />
                          <span>{t.stopAudio}</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-2.5 w-2.5" />
                          <span>{t.hearSolution}</span>
                        </>
                      )}
                    </button>
                  </div>

                  <p className="text-[12px] font-medium leading-relaxed">
                    {turn.aiReply}
                  </p>

                  {turn.suggestedFollowUps &&
                    turn.suggestedFollowUps.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {turn.suggestedFollowUps.map((chip, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() =>
                              onSubmitText(chip, { isVoiceNote: false })
                            }
                            className={`cursor-pointer rounded-lg border px-2 py-1 text-[10px] font-bold transition-colors ${
                              isDark
                                ? 'border-emerald-400/25 bg-white/6 text-emerald-200 hover:bg-emerald-500/20'
                                : 'border-[#1B6B46]/20 bg-[#FAF8F4] text-[#1B6B46] hover:bg-[#1B6B46]/10'
                            }`}
                          >
                            {chip}
                          </button>
                        ))}
                      </div>
                    )}
                </div>
              )}

              {/* Scannable Visual Receipt Card + Hear Solution Voice Button */}
              {load && truck && crop && village && (
              <div
                onClick={() => handleCardClick(truck.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') handleCardClick(truck.id);
                }}
                className={`w-full cursor-pointer rounded-2xl rounded-tl-sm border p-2.5 shadow-sm transition-all ${
                  isDark
                    ? isSelected
                      ? 'border-emerald-400 bg-[#15241D] ring-2 ring-emerald-400/20'
                      : 'border-emerald-400/18 bg-[#15241D] hover:border-emerald-400/45'
                    : isSelected
                    ? 'border-[#1B6B46] bg-white ring-2 ring-[#1B6B46]/15'
                    : 'border-[#1B6B46]/18 bg-white hover:border-[#1B6B46]/45'
                }`}
              >
                {/* Top Row: Large Crop Icon + Weight Badge + Urgency Badge */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border text-2xl ${
                        isDark
                          ? 'border-emerald-400/15 bg-[#0E1713]'
                          : 'border-[#1B6B46]/10 bg-[#FAF8F4]'
                      }`}
                    >
                      {crop.emoji}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-display text-[13.5px] font-extrabold leading-tight">
                          {load.customItemName ?? crop.names[language]}
                        </span>
                        <span
                          className={`font-mono-num rounded-md px-1.5 py-0.5 text-[11px] font-bold ${
                            isDark
                              ? 'bg-emerald-400/20 text-emerald-200'
                              : 'bg-[#18261F] text-[#FAF8F4]'
                          }`}
                        >
                          {load.weightKg} kg
                        </span>
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[9.5px] font-bold uppercase ${
                            isDark
                              ? 'bg-white/10 text-emerald-200'
                              : 'bg-[#1B6B46]/10 text-[#1B6B46]'
                          }`}
                        >
                          {load.category}
                        </span>
                      </div>
                      <div
                        className={`mt-0.5 truncate text-[11px] font-semibold ${
                          isDark ? 'text-emerald-200/70' : 'text-[#52635A]'
                        }`}
                      >
                        {village.localName[language]} → {truck.destinationName}
                      </div>
                      {load.storeAddress && (
                        <div
                          className={`mt-0.5 truncate text-[10px] font-semibold ${
                            isDark ? 'text-amber-300/90' : 'text-[#B45309]'
                          }`}
                        >
                          🏡 {load.farmerName} · {load.storeAddress}
                        </div>
                      )}
                    </div>
                  </div>

                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${urgencyBadgeStyles(
                      load.urgency,
                      truck.driverAccepted
                    )}`}
                  >
                    {truck.driverAccepted ? (
                      <>
                        <ShieldCheck className="h-3 w-3" />
                        <span>{t.driverConfirmed}</span>
                      </>
                    ) : (
                      <>
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${urgencyDotColor(
                            load.urgency
                          )} ${load.urgency !== 'low' ? 'animate-pulse' : ''}`}
                        />
                        <span>{crop.countdownLabel[language]}</span>
                      </>
                    )}
                  </span>
                </div>

                {/* Middle Row: Matched Truck + Color-Coded Pickup Window */}
                <div
                  className={`mt-2 flex items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 ${
                    isDark
                      ? 'border-emerald-400/15 bg-[#0E1713]'
                      : 'border-[#1B6B46]/10 bg-[#FAF8F4]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Truck
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isDark ? 'text-emerald-400' : 'text-[#1B6B46]'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="truncate text-[11.5px] font-bold">
                        {truck.name}
                      </div>
                      <div
                        className={`font-mono-num text-[10px] font-semibold ${
                          isDark ? 'text-emerald-200/65' : 'text-[#52635A]'
                        }`}
                      >
                        +{truck.detourKm} km {t.detourLabel} · {truck.fillPercent}%{' '}
                        {t.fullLabel}
                      </div>
                    </div>
                  </div>

                  <div
                    className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-extrabold font-mono-num ${
                      load.urgency === 'critical'
                        ? isDark
                          ? 'bg-red-500/20 text-red-300'
                          : 'bg-red-100 text-red-800'
                        : load.urgency === 'moderate'
                        ? isDark
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-amber-100 text-amber-900'
                        : isDark
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-emerald-100 text-[#1B6B46]'
                    }`}
                  >
                    <Clock className="h-3 w-3" />
                    <span>{load.pickupWindow}</span>
                  </div>
                </div>

                {/* Bottom Row: Split Fare Coin Badge vs Solo Auto Fare + Live Pool Drop */}
                <div className="mt-2 flex items-center justify-between gap-2 pt-0.5">
                  <div className="flex items-center gap-2">
                    <div className="inline-flex items-center gap-1 rounded-xl bg-[#1B6B46] px-2.5 py-1 text-white shadow-xs">
                      <Coins className="h-3.5 w-3.5 text-amber-300" />
                      <span className="font-mono-num text-[14px] font-extrabold">
                        ₹{load.splitFare}
                      </span>
                    </div>
                    <div className="leading-tight">
                      <div
                        className={`text-[9.5px] font-bold uppercase tracking-wide ${
                          isDark ? 'text-emerald-200/60' : 'text-[#52635A]'
                        }`}
                      >
                        {t.soloAutoLabel}
                      </div>
                      <div
                        className={`font-mono-num text-[11.5px] font-bold line-through decoration-red-500/70 ${
                          isDark ? 'text-emerald-200/60' : 'text-[#52635A]'
                        }`}
                      >
                        ₹{load.soloAutoFare}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-0.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono-num text-[10.5px] font-extrabold ${
                        isDark
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-[#D97706]/14 text-[#B45309]'
                      }`}
                    >
                      <Check className="h-3 w-3 stroke-[3]" />
                      {load.savingsPercent}% {t.savedLabel}
                    </span>

                    {hasPoolDrop && (
                      <span
                        className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-mono-num text-[9.5px] font-extrabold ${
                          isDark
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-emerald-100 text-[#1B6B46]'
                        }`}
                      >
                        <TrendingDown className="h-2.5 w-2.5" />
                        {t.poolDropLabel} {t.wasLabel} ₹{load.initialSplitFare}
                      </span>
                    )}
                  </div>
                </div>

                {/* Action Strip: Hear Solution Voice + (Mobile) Jump to Map */}
                <div className="mt-2 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      playSolutionVoice(turn, load, truck);
                    }}
                    className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl py-1.5 text-[11px] font-extrabold transition-all active:scale-[0.98] ${
                      isPlayingSolution
                        ? 'bg-[#D97706] text-white'
                        : isDark
                        ? 'bg-emerald-500/18 text-emerald-300 hover:bg-emerald-500/28'
                        : 'bg-[#1B6B46]/10 text-[#1B6B46] hover:bg-[#1B6B46]/18'
                    }`}
                  >
                    {isPlayingSolution ? (
                      <>
                        <Square className="h-3 w-3 fill-current" />
                        <span>{t.stopAudio}</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3.5 w-3.5" />
                        <span>{t.hearSolution}</span>
                      </>
                    )}
                  </button>

                  {isMobileLayout && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCardClick(truck.id);
                      }}
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-extrabold ${
                        isDark
                          ? 'bg-white/10 text-emerald-100'
                          : 'bg-[#18261F]/8 text-[#18261F]'
                      }`}
                    >
                      <MapPin className="h-3 w-3" />
                      <span>Map</span>
                    </button>
                  )}
                </div>
              </div>
              )}
            </div>
          );
        })}

        {/* AI Thinking Indicator */}
        {isAiThinking && (
          <div
            className={`max-w-[80%] animate-pulse rounded-2xl rounded-tl-sm border px-3 py-2 text-[11.5px] font-bold ${
              isDark
                ? 'border-emerald-400/20 bg-[#14251D] text-emerald-300'
                : 'border-[#1B6B46]/15 bg-white text-[#1B6B46]'
            }`}
          >
            ✨ BackhaulPool AI solving your query…
          </div>
        )}
      </div>

      {/* Sticky Bottom Controls: 3 Quick-Voice Presets + Real Mic Hold/Tap-to-Speak + Text Input */}
      <div
        className={`shrink-0 border-t px-2.5 pt-2 pb-2.5 ${
          isDark
            ? 'border-emerald-400/15 bg-[#121E18]'
            : 'border-[#1B6B46]/12 bg-[#FAF8F4]'
        }`}
      >
        <div className="mb-1.5 flex items-center justify-between px-0.5">
          <span
            className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider ${
              isDark ? 'text-emerald-200/70' : 'text-[#52635A]'
            }`}
          >
            <Sparkles className="h-3 w-3 text-[#D97706]" />
            {t.quickVoiceHeader}
          </span>
        </div>

        <div className="mb-2 flex flex-col gap-1">
          {VOICE_PRESETS.map((preset) => {
            const crop = CROP_CATALOG[preset.cropId];
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setMicStatusMessage(null);
                  onSubmitPreset(preset);
                }}
                className={`group flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-left transition-all active:scale-[0.99] ${
                  isDark
                    ? 'border-emerald-400/15 bg-[#16271F] text-[#ECFDF5] hover:border-emerald-400/50'
                    : 'border-[#1B6B46]/15 bg-white text-[#18261F] hover:border-[#1B6B46] hover:bg-[#1B6B46]/[0.04]'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span className="text-base leading-none">{crop.emoji}</span>
                  <span className="truncate text-[11.5px] font-bold">
                    {preset.shortLabel[language]}
                  </span>
                </span>
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${urgencyDotColor(
                    preset.urgency
                  )}`}
                />
              </button>
            );
          })}
        </div>

        {/* Live Transcript OR Mic Diagnostic Status Banner */}
        {isRecording && (
          <div className="mb-1.5 flex items-center justify-between gap-2 rounded-xl border border-[#D97706]/35 bg-[#D97706]/12 px-2.5 py-1.5 text-[11px] font-bold text-[#D97706]">
            <span className="truncate">
              {liveTranscript
                ? `🎙️ “${liveTranscript}”`
                : '🎙️ Listening… speak e.g. "60 kg tomatoes Pipili"'}
            </span>
            <span className="flex shrink-0 items-end gap-0.5 h-3.5">
              {[0.4, 0.7, 1, 0.7, 0.4].map((scale, i) => (
                <span
                  key={i}
                  className="w-1 rounded-full bg-[#D97706] transition-all duration-75"
                  style={{
                    height: `${Math.max(4, Math.round((0.25 + micLevel * 0.85) * 14 * scale))}px`,
                  }}
                />
              ))}
            </span>
          </div>
        )}

        {!isRecording && micStatusMessage && (
          <div
            className={`mb-1.5 flex items-start gap-1.5 rounded-xl border px-2.5 py-1.5 text-[10.5px] font-semibold leading-snug ${
              isDark
                ? 'border-amber-400/30 bg-amber-500/15 text-amber-200'
                : 'border-amber-300 bg-amber-50 text-amber-900'
            }`}
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
            <span>{micStatusMessage}</span>
          </div>
        )}

        {/* Real Microphone Hold-to-Speak / Tap-to-Speak Button */}
        <button
          type="button"
          onPointerDown={handleMicPointerDown}
          onPointerUp={handleMicPointerUp}
          onContextMenu={(e) => e.preventDefault()}
          className={`mb-2 flex w-full cursor-pointer select-none touch-none items-center justify-center gap-2 rounded-2xl py-2.5 text-[13px] font-extrabold tracking-tight shadow-sm transition-all active:scale-[0.985] ${
            isRecording
              ? 'bg-[#D97706] text-white shadow-[0_0_0_4px_rgba(217,119,6,0.28)]'
              : 'bg-[#1B6B46] text-[#FAF8F4] hover:bg-[#155739]'
          }`}
        >
          {isRecording ? (
            <>
              <Square className="h-3.5 w-3.5 fill-current animate-pulse" />
              <span>
                {isHandsFreeMode
                  ? 'Listening… Tap to Send'
                  : t.listening}
              </span>
            </>
          ) : (
            <>
              <Mic className="h-4 w-4" />
              <span>{t.holdToSpeak} · Tap or Hold</span>
            </>
          )}
        </button>

        {/* Natural Phrasing Text Input */}
        <form onSubmit={handleFormSubmit} className="flex items-center gap-1.5">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={t.inputPlaceholder}
            className={`h-9 flex-1 rounded-xl border px-3 text-[12px] font-medium focus:outline-none focus:ring-2 ${
              isDark
                ? 'border-emerald-400/20 bg-[#0E1713] text-[#ECFDF5] placeholder:text-emerald-200/45 focus:border-emerald-400 focus:ring-emerald-400/20'
                : 'border-[#1B6B46]/20 bg-white text-[#18261F] placeholder:text-[#52635A]/75 focus:border-[#1B6B46] focus:ring-[#1B6B46]/15'
            }`}
          />
          <button
            type="submit"
            aria-label="Send load message"
            className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl transition-colors disabled:opacity-40 ${
              isDark
                ? 'bg-emerald-500 text-[#0B1712] hover:bg-emerald-400'
                : 'bg-[#18261F] text-[#FAF8F4] hover:bg-[#1B6B46]'
            }`}
            disabled={!inputText.trim()}
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );

  if (isMobileLayout) {
    return innerContent;
  }

  return (
    <aside
      className={`relative z-20 flex h-full w-full flex-col p-2.5 sm:p-3 lg:p-3.5 transition-colors ${
        isDark ? 'bg-[#0A110E]' : 'bg-[#FAF8F4]'
      }`}
      aria-label="Farmer WhatsApp and Voice Simulator"
    >
      {innerContent}
    </aside>
  );
}
