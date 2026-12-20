import { useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCheck,
  Clock,
  Coins,
  MapPin,
  Mic,
  Play,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  TrendingDown,
  Truck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  CROP_CATALOG,
  RURAL_VILLAGES,
  type BackhaulTruck,
  type LanguageCode,
  type PooledLoad,
} from '../utils/matchingEngine';
import {
  HOLD_TO_SPEAK_SAMPLES,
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
  loadId: string;
  truckId: string;
  transcript: string;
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

interface PhoneSimulatorProps {
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  chatTurns: ChatTurn[];
  trucks: BackhaulTruck[];
  onSubmitPreset: (preset: VoicePreset) => void;
  onSubmitText: (text: string, meta?: VoiceSubmissionMeta) => void;
  selectedTruckId: string | null;
  onSelectTruck: (truckId: string) => void;
  isDark?: boolean;
  isMobileLayout?: boolean;
  onViewMapForTruck?: (truckId: string) => void;
  autoSpeakSolution: boolean;
  onToggleAutoSpeak: () => void;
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
  onSubmitPreset,
  onSubmitText,
  selectedTruckId,
  onSelectTruck,
  isDark = false,
  isMobileLayout = false,
  onViewMapForTruck,
  autoSpeakSolution,
  onToggleAutoSpeak,
}: PhoneSimulatorProps) {
  const [inputText, setInputText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [voiceSampleIdx, setVoiceSampleIdx] = useState(0);
  const [playingKey, setPlayingKey] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);

  // Real microphone & speech recognition refs
  const isHoldingRef = useRef(false);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const spokenFinalRef = useRef('');
  const spokenInterimRef = useRef('');
  const recordStartTimeRef = useRef(0);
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

  // Auto-speak the solution voice when a brand-new receipt arrives (if enabled)
  useEffect(() => {
    if (!autoSpeakSolution || chatTurns.length === 0) return;
    const latestTurn = chatTurns[chatTurns.length - 1];
    if (lastAutoSpokenTurnRef.current === latestTurn.id) return;
    lastAutoSpokenTurnRef.current = latestTurn.id;

    const truck = trucks.find((tr) => tr.id === latestTurn.truckId);
    const load = truck?.pooledLoads.find((l) => l.id === latestTurn.loadId);
    if (!truck || !load) return;

    const village =
      RURAL_VILLAGES.find((v) => v.id === load.villageId) ?? RURAL_VILLAGES[0];
    const script = buildSolutionVoiceScript(
      load,
      truck,
      village.localName[language],
      language
    );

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
      cleanupMicHardware();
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

  const cleanupMicHardware = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
  };

  const findLoadAndTruck = (
    loadId: string,
    truckId: string
  ): { load?: PooledLoad; truck?: BackhaulTruck } => {
    const truck = trucks.find((tr) => tr.id === truckId);
    const load = truck?.pooledLoads.find((l) => l.id === loadId);
    return { load, truck };
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed) return;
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
        // Fallback to TTS if audio playback is blocked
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

  const playSolutionVoice = (turn: ChatTurn, load: PooledLoad, truck: BackhaulTruck) => {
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

  const startHoldToSpeak = async () => {
    if (isHoldingRef.current) return;
    stopAnyPlayback();

    isHoldingRef.current = true;
    setIsRecording(true);
    setLiveTranscript('');
    spokenFinalRef.current = '';
    spokenInterimRef.current = '';
    audioChunksRef.current = [];
    recordStartTimeRef.current = Date.now();

    // 1. Start live browser SpeechRecognition (real speech-to-text)
    const SpeechRecCtor = getSpeechRecognitionConstructor();
    if (SpeechRecCtor) {
      try {
        const rec = new SpeechRecCtor();
        rec.lang = getRecognitionLocale(language);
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
          setLiveTranscript(`${finalStr}${interimStr}`.trim());
        };
        rec.onerror = () => {
          // Graceful handling — MediaRecorder or fallback handles completion
        };
        recognitionRef.current = rec;
        rec.start();
      } catch {
        recognitionRef.current = null;
      }
    }

    // 2. Start real microphone audio capture via MediaRecorder (so user can hear their own voice!)
    if (
      typeof navigator !== 'undefined' &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function'
    ) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (!isHoldingRef.current) {
          // User already released while mic permission dialog was open
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        mediaStreamRef.current = stream;

        const mimeType =
          typeof MediaRecorder !== 'undefined' &&
          MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
            ? 'audio/webm;codecs=opus'
            : typeof MediaRecorder !== 'undefined' &&
              MediaRecorder.isTypeSupported('audio/webm')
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
        // Mic denied or unavailable; SpeechRecognition or fallback sample will still work gracefully
        mediaStreamRef.current = null;
        mediaRecorderRef.current = null;
      }
    }
  };

  const endHoldToSpeak = () => {
    if (!isHoldingRef.current) return;
    isHoldingRef.current = false;
    setIsRecording(false);

    const elapsedMs = Date.now() - recordStartTimeRef.current;
    const duration = formatDurationSeconds(elapsedMs);

    // Stop speech recognition gracefully so final buffered words flush
    const rec = recognitionRef.current;
    recognitionRef.current = null;
    if (rec) {
      try {
        rec.stop();
      } catch {
        // ignore
      }
    }

    const recorder = mediaRecorderRef.current;
    const stream = mediaStreamRef.current;
    mediaRecorderRef.current = null;
    mediaStreamRef.current = null;

    const finalizeSubmission = (audioUrl?: string, fromRealMic = false) => {
      // Allow a brief tick for final speech recognition event to flush
      window.setTimeout(() => {
        const capturedText = `${spokenFinalRef.current} ${spokenInterimRef.current}`.trim();
        setLiveTranscript('');

        if (capturedText.length >= 2) {
          onSubmitText(capturedText, {
            isVoiceNote: true,
            fromRealMic,
            audioUrl,
            duration,
          });
          return;
        }

        // If user recorded real audio or tapped quickly without detectable words, use a localized fallback transcript while STILL preserving their real recorded voice playback!
        const samples = HOLD_TO_SPEAK_SAMPLES[language];
        const fallbackSample = samples[voiceSampleIdx % samples.length];
        setVoiceSampleIdx((prev) => prev + 1);

        onSubmitText(fallbackSample, {
          isVoiceNote: true,
          fromRealMic,
          audioUrl,
          duration,
          micNotice: audioUrl
            ? 'Voice recorded! Tap ▶ on your bubble to hear it (sample text used as no words were recognized).'
            : 'Mic unavailable or no speech detected — matched sample voice note.',
        });
      }, 260);
    };

    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = () => {
        stream?.getTracks().forEach((tr) => tr.stop());
        const blobType = recorder.mimeType || 'audio/webm';
        const blob =
          audioChunksRef.current.length > 0
            ? new Blob(audioChunksRef.current, { type: blobType })
            : null;
        const audioUrl =
          blob && blob.size > 0 ? URL.createObjectURL(blob) : undefined;
        finalizeSubmission(audioUrl, Boolean(audioUrl));
      };
      try {
        recorder.stop();
      } catch {
        stream?.getTracks().forEach((tr) => tr.stop());
        finalizeSubmission(undefined, false);
      }
    } else {
      stream?.getTracks().forEach((tr) => tr.stop());
      finalizeSubmission(undefined, false);
    }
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
              <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FAF8F4] text-[#1B6B46] shadow-sm">
                <Truck className="h-4.5 w-4.5 stroke-[2.4]" />
                <span className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#1B6B46] bg-emerald-400" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h1 className="font-display text-[15px] font-extrabold tracking-tight leading-none text-white">
                    BackhaulPool
                  </h1>
                  <span className="rounded-full bg-white/18 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-emerald-100">
                    WhatsApp
                  </span>
                </div>
                <p className="mt-0.5 truncate text-[11px] font-medium text-emerald-100/90">
                  {t.botSubtitle}
                </p>
              </div>
            </div>

            {/* Auto-Speak Solution Voice Toggle */}
            <button
              type="button"
              onClick={onToggleAutoSpeak}
              title={
                autoSpeakSolution
                  ? 'Auto-speak solution voice: ON'
                  : 'Auto-speak solution voice: OFF'
              }
              className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-2 py-1 text-[10px] font-extrabold transition-all ${
                autoSpeakSolution
                  ? 'bg-emerald-400/25 text-white ring-1 ring-emerald-300/50'
                  : 'bg-black/20 text-emerald-100/70 hover:text-white'
              }`}
            >
              {autoSpeakSolution ? (
                <Volume2 className="h-3.5 w-3.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
              <span>Voice</span>
            </button>
          </div>
        )}

        {/* Multilingual Toggle Pills: English / Hindi / Odia (+ compact Auto-Speak on mobile) */}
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
            <button
              type="button"
              onClick={onToggleAutoSpeak}
              title="Toggle Auto-Speak Solution Voice"
              className={`flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors ${
                autoSpeakSolution
                  ? 'bg-emerald-400/25 text-white ring-1 ring-emerald-300/45'
                  : 'bg-black/25 text-emerald-100/70'
              }`}
            >
              {autoSpeakSolution ? (
                <Volume2 className="h-3.5 w-3.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
            </button>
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

        {/* Dynamic Farmer Voice Notes + Instant Visual Receipt Cards */}
        {chatTurns.map((turn) => {
          const { load, truck } = findLoadAndTruck(turn.loadId, turn.truckId);
          if (!load || !truck) return null;

          const crop = CROP_CATALOG[load.cropId];
          const village =
            RURAL_VILLAGES.find((v) => v.id === load.villageId) ?? RURAL_VILLAGES[0];
          const isSelected = selectedTruckId === truck.id;
          const hasPoolDrop = load.fareDropFromInitial > 0;
          const isPlayingUser = playingKey === `user-${turn.id}`;
          const isPlayingSolution = playingKey === `solution-${turn.id}`;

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
                        aria-label={
                          isPlayingUser ? t.stopAudio : t.playMyVoice
                        }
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

              {/* Scannable Visual Receipt Card + Hear Solution Voice Button */}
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
                          {crop.names[language]}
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
                      </div>
                      <div
                        className={`mt-0.5 truncate text-[11px] font-semibold ${
                          isDark ? 'text-emerald-200/70' : 'text-[#52635A]'
                        }`}
                      >
                        {village.localName[language]} → {truck.destinationName}
                      </div>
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
            </div>
          );
        })}
      </div>

      {/* Sticky Bottom Controls: 3 Quick-Voice Presets + Real Mic Hold-to-Speak + Text Input */}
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
                onClick={() => onSubmitPreset(preset)}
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

        {/* Live Transcript Pill while Holding Mic */}
        {isRecording && liveTranscript && (
          <div className="mb-1.5 rounded-xl bg-[#D97706]/15 px-2.5 py-1 text-[11px] font-bold text-[#D97706] truncate">
            🎙️ “{liveTranscript}”
          </div>
        )}

        {/* Prominent Real Microphone Hold-to-Speak Button */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            void startHoldToSpeak();
          }}
          onPointerUp={() => endHoldToSpeak()}
          onPointerCancel={() => endHoldToSpeak()}
          onContextMenu={(e) => e.preventDefault()}
          className={`mb-2 flex w-full cursor-pointer select-none touch-none items-center justify-center gap-2 rounded-2xl py-2.5 text-[13px] font-extrabold tracking-tight shadow-sm transition-all active:scale-[0.985] ${
            isRecording
              ? 'bg-[#D97706] text-white shadow-[0_0_0_4px_rgba(217,119,6,0.28)]'
              : 'bg-[#1B6B46] text-[#FAF8F4] hover:bg-[#155739]'
          }`}
        >
          <Mic className={`h-4 w-4 ${isRecording ? 'animate-bounce' : ''}`} />
          {isRecording ? (
            <span className="flex items-center gap-2">
              <span>{t.listening}</span>
              <span className="flex items-center gap-0.5">
                {[0, 1, 2, 3, 4].map((idx) => (
                  <span
                    key={idx}
                    className="voice-bar h-3.5 w-1 rounded-full bg-white"
                    style={{ animationDelay: `${idx * 0.1}s` }}
                  />
                ))}
              </span>
            </span>
          ) : (
            <span>{t.holdToSpeak}</span>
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
