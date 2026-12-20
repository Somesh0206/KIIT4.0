import { useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCheck,
  Clock,
  Coins,
  Mic,
  Send,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  Truck,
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

export interface ChatTurn {
  id: string;
  loadId: string;
  truckId: string;
  transcript: string;
  isVoiceNote: boolean;
  duration?: string;
  language: LanguageCode;
  timestamp: string;
}

interface PhoneSimulatorProps {
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  chatTurns: ChatTurn[];
  trucks: BackhaulTruck[];
  onSubmitPreset: (preset: VoicePreset) => void;
  onSubmitText: (text: string, isVoiceNote?: boolean) => void;
  selectedTruckId: string | null;
  onSelectTruck: (truckId: string) => void;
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
}: PhoneSimulatorProps) {
  const [inputText, setInputText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [voiceSampleIdx, setVoiceSampleIdx] = useState(0);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const holdStartRef = useRef<number>(0);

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

  useEffect(() => {
    return () => {
      if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
    };
  }, []);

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
    onSubmitText(trimmed, false);
    setInputText('');
  };

  const dispatchSimulatedVoice = () => {
    const samples = HOLD_TO_SPEAK_SAMPLES[language];
    const sample = samples[voiceSampleIdx % samples.length];
    setVoiceSampleIdx((prev) => prev + 1);
    setIsRecording(false);
    onSubmitText(sample, true);
  };

  const startHoldToSpeak = () => {
    if (isRecording) return;
    setIsRecording(true);
    holdStartRef.current = Date.now();
    // Auto-complete after 1.35s if user keeps holding or tapped once
    holdTimerRef.current = window.setTimeout(() => {
      dispatchSimulatedVoice();
    }, 1150);
  };

  const endHoldToSpeak = () => {
    if (!isRecording) return;
    const heldMs = Date.now() - holdStartRef.current;
    // If user held >= 380ms, release immediately dispatches; if quick tap, let the 1.15s listening animation finish
    if (heldMs >= 380) {
      if (holdTimerRef.current) {
        window.clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
      dispatchSimulatedVoice();
    }
  };

  const urgencyBadgeStyles = (
    urgency: 'critical' | 'moderate' | 'low',
    driverAccepted: boolean
  ) => {
    if (driverAccepted) {
      return 'bg-[#1B6B46]/12 text-[#1B6B46] border-[#1B6B46]/25';
    }
    if (urgency === 'critical') {
      return 'bg-red-50 text-red-700 border-red-200';
    }
    if (urgency === 'moderate') {
      return 'bg-amber-50 text-amber-800 border-amber-200';
    }
    return 'bg-slate-100 text-slate-700 border-slate-200';
  };

  const urgencyDotColor = (urgency: 'critical' | 'moderate' | 'low') => {
    if (urgency === 'critical') return 'bg-red-500';
    if (urgency === 'moderate') return 'bg-[#D97706]';
    return 'bg-slate-500';
  };

  return (
    <aside
      className="relative z-20 flex h-full w-full flex-col bg-[#FAF8F4] p-2.5 sm:p-3 lg:p-3.5"
      aria-label="Farmer WhatsApp and Voice Simulator"
    >
      {/* Slim Floating Sunlit Phone Frame */}
      <div className="flex h-full w-full flex-col overflow-hidden rounded-[28px] border-[5px] border-[#1F2D25] bg-[#FAF8F4] shadow-[0_18px_45px_rgba(24,38,31,0.16)]">
        {/* Top WhatsApp / BackhaulPool Brand Header */}
        <header className="shrink-0 bg-[#1B6B46] px-3.5 pt-2.5 pb-2.5 text-[#FAF8F4]">
          <div className="flex items-center justify-between gap-2">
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
          </div>

          {/* Multilingual Toggle Pills: English / Hindi / Odia */}
          <div
            className="mt-2 flex items-center gap-1 rounded-full bg-[#134E33]/85 p-0.5"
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
        </header>

        {/* Scrollable WhatsApp Chat Feed */}
        <div
          ref={scrollRef}
          className="chat-scroller wa-paper-bg flex-1 space-y-2.5 overflow-y-auto px-3 py-3"
        >
          {/* Compact Welcome Assistant Bubble */}
          <div className="max-w-[92%] rounded-2xl rounded-tl-sm border border-[#1B6B46]/12 bg-white/95 px-3 py-2 shadow-xs">
            <p className="text-[12.5px] font-semibold leading-snug text-[#18261F]">
              {t.welcomeTitle}
            </p>
            <p className="mt-1 text-[11px] text-[#52635A]">{t.welcomeHint}</p>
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

            return (
              <div key={turn.id} className="space-y-2 animate-card-pop">
                {/* Outgoing Farmer Voice / Text Bubble */}
                <div className="flex justify-end">
                  <div className="max-w-[88%] rounded-2xl rounded-tr-sm bg-[#DCF5E7] px-3 py-2 text-[#143022] shadow-xs border border-[#1B6B46]/15">
                    {turn.isVoiceNote && (
                      <div className="mb-1 flex items-center gap-2">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#1B6B46] text-white">
                          <Mic className="h-3 w-3" />
                        </span>
                        <div className="flex items-center gap-0.5">
                          {[8, 14, 10, 16, 12, 18, 9, 14, 11, 7, 13, 8].map((h, i) => (
                            <span
                              key={i}
                              className="w-0.5 rounded-full bg-[#1B6B46]/70"
                              style={{ height: `${h}px` }}
                            />
                          ))}
                        </div>
                        <span className="font-mono-num text-[10px] font-semibold text-[#1B6B46]">
                          {turn.duration ?? '0:04'}
                        </span>
                      </div>
                    )}
                    <p className="text-[12px] font-medium leading-snug">
                      “{turn.transcript}”
                    </p>
                    <div className="mt-0.5 flex items-center justify-end gap-1 text-[10px] text-[#1B6B46]/75">
                      <span>{turn.timestamp}</span>
                      <CheckCheck className="h-3 w-3" />
                    </div>
                  </div>
                </div>

                {/* Scannable Visual Receipt Card (Zero Paragraphs!) */}
                <div
                  onClick={() => onSelectTruck(truck.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') onSelectTruck(truck.id);
                  }}
                  className={`w-full cursor-pointer rounded-2xl rounded-tl-sm border bg-white p-2.5 shadow-sm transition-all ${
                    isSelected
                      ? 'border-[#1B6B46] ring-2 ring-[#1B6B46]/15'
                      : 'border-[#1B6B46]/18 hover:border-[#1B6B46]/45'
                  }`}
                >
                  {/* Top Row: Large Crop Icon + Weight Badge + Urgency Badge */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FAF8F4] text-2xl border border-[#1B6B46]/10">
                        {crop.emoji}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-display text-[13.5px] font-extrabold text-[#18261F] leading-tight">
                            {crop.names[language]}
                          </span>
                          <span className="font-mono-num rounded-md bg-[#18261F] px-1.5 py-0.5 text-[11px] font-bold text-[#FAF8F4]">
                            {load.weightKg} kg
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] font-semibold text-[#52635A] truncate">
                          {village.localName[language]} → {truck.destinationName}
                        </div>
                      </div>
                    </div>

                    {/* Color-coded Spoilage Urgency / Confirmed Badge */}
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
                  <div className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-[#FAF8F4] px-2.5 py-1.5 border border-[#1B6B46]/10">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Truck className="h-3.5 w-3.5 shrink-0 text-[#1B6B46]" />
                      <div className="min-w-0">
                        <div className="truncate text-[11.5px] font-bold text-[#18261F]">
                          {truck.name}
                        </div>
                        <div className="font-mono-num text-[10px] font-semibold text-[#52635A]">
                          +{truck.detourKm} km {t.detourLabel} · {truck.fillPercent}%{' '}
                          {t.fullLabel}
                        </div>
                      </div>
                    </div>

                    <div
                      className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-extrabold font-mono-num ${
                        load.urgency === 'critical'
                          ? 'bg-red-100 text-red-800'
                          : load.urgency === 'moderate'
                          ? 'bg-amber-100 text-amber-900'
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
                        <div className="text-[9.5px] font-bold uppercase tracking-wide text-[#52635A]">
                          {t.soloAutoLabel}
                        </div>
                        <div className="font-mono-num text-[11.5px] font-bold text-[#52635A] line-through decoration-red-500/70">
                          ₹{load.soloAutoFare}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-0.5">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#D97706]/14 px-2 py-0.5 font-mono-num text-[10.5px] font-extrabold text-[#B45309]">
                        <Check className="h-3 w-3 stroke-[3]" />
                        {load.savingsPercent}% {t.savedLabel}
                      </span>

                      {hasPoolDrop && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-1.5 py-0.5 font-mono-num text-[9.5px] font-extrabold text-[#1B6B46]">
                          <TrendingDown className="h-2.5 w-2.5" />
                          {t.poolDropLabel} {t.wasLabel} ₹{load.initialSplitFare}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Sticky Bottom Controls: 3 Quick-Voice Presets + Hold-to-Speak + Text Input */}
        <div className="shrink-0 border-t border-[#1B6B46]/12 bg-[#FAF8F4] px-2.5 pt-2 pb-2.5">
          {/* Quick Voice Presets */}
          <div className="mb-1.5 flex items-center justify-between px-0.5">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#52635A]">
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
                  className="group flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-[#1B6B46]/15 bg-white px-2.5 py-1.5 text-left transition-all hover:border-[#1B6B46] hover:bg-[#1B6B46]/[0.04] active:scale-[0.99]"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="text-base leading-none">{crop.emoji}</span>
                    <span className="truncate text-[11.5px] font-bold text-[#18261F]">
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

          {/* Prominent Hold-to-Speak Mic Button */}
          <button
            type="button"
            onMouseDown={startHoldToSpeak}
            onMouseUp={endHoldToSpeak}
            onMouseLeave={() => {
              if (isRecording) endHoldToSpeak();
            }}
            onTouchStart={(e) => {
              e.preventDefault();
              startHoldToSpeak();
            }}
            onTouchEnd={(e) => {
              e.preventDefault();
              endHoldToSpeak();
            }}
            className={`mb-2 flex w-full cursor-pointer select-none items-center justify-center gap-2 rounded-2xl py-2.5 text-[13px] font-extrabold tracking-tight shadow-sm transition-all active:scale-[0.985] ${
              isRecording
                ? 'bg-[#D97706] text-white shadow-[0_0_0_4px_rgba(217,119,6,0.22)]'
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
              className="h-9 flex-1 rounded-xl border border-[#1B6B46]/20 bg-white px-3 text-[12px] font-medium text-[#18261F] placeholder:text-[#52635A]/75 focus:border-[#1B6B46] focus:outline-none focus:ring-2 focus:ring-[#1B6B46]/15"
            />
            <button
              type="submit"
              aria-label="Send load message"
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-[#18261F] text-[#FAF8F4] transition-colors hover:bg-[#1B6B46] disabled:opacity-40"
              disabled={!inputText.trim()}
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </aside>
  );
}
