import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Map as MapIcon,
  MessageSquare,
  Monitor,
  Moon,
  RotateCcw,
  Smartphone,
  Sun,
  Truck,
} from 'lucide-react';
import {
  computeCorridorKPIs,
  createInitialTrucks,
  matchLoadToBackhaul,
  parseFarmerMessage,
  resetLoadCounter,
  resetParserState,
  type BackhaulTruck,
  type FarmerLoadInput,
  type LanguageCode,
} from './utils/matchingEngine';
import type { VoicePreset } from './data/translations';
import {
  PhoneSimulator,
  type ChatTurn,
  type VoiceSubmissionMeta,
} from './components/PhoneSimulator';
import {
  CorridorMap,
  type MapStyleId,
  type ViewMode,
} from './components/CorridorMap';
import { stopSpeaking } from './utils/voiceAudio';

const MOBILE_BREAKPOINT = 860;
const THEME_STORAGE_KEY = 'backhaulpool-theme';

export function App() {
  const [language, setLanguage] = useState<LanguageCode>('en');
  const [mapStyle, setMapStyle] = useState<MapStyleId>('google');
  const [autoSpeakSolution, setAutoSpeakSolution] = useState<boolean>(true);
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
  });

  const [isSmallScreen, setIsSmallScreen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < MOBILE_BREAKPOINT : false
  );
  const [viewMode, setViewMode] = useState<ViewMode>(() =>
    typeof window !== 'undefined' && window.innerWidth < MOBILE_BREAKPOINT
      ? 'mobile'
      : 'desktop'
  );
  const userChoseModeRef = useRef(false);
  const [mobileTab, setMobileTab] = useState<'chat' | 'map'>('chat');

  const [trucks, setTrucks] = useState<BackhaulTruck[]>(() => createInitialTrucks());
  const trucksRef = useRef<BackhaulTruck[]>(trucks);
  trucksRef.current = trucks;

  const [chatTurns, setChatTurns] = useState<ChatTurn[]>([]);
  const [selectedTruckId, setSelectedTruckId] = useState<string | null>(null);
  const [toastNotice, setToastNotice] = useState<string | null>(null);

  const kpis = useMemo(() => computeCorridorKPIs(trucks), [trucks]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    }
  }, [isDark]);

  // Auto-adapt when resizing unless user manually toggled Desktop/Mobile mode
  useEffect(() => {
    const onResize = () => {
      const small = window.innerWidth < MOBILE_BREAKPOINT;
      setIsSmallScreen(small);
      if (!userChoseModeRef.current) {
        setViewMode(small ? 'mobile' : 'desktop');
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const handleViewModeChange = useCallback((mode: ViewMode) => {
    userChoseModeRef.current = true;
    setViewMode(mode);
  }, []);

  const handleToggleDark = useCallback(() => {
    setIsDark((prev) => !prev);
  }, []);

  const showNotice = useCallback((msg: string) => {
    setToastNotice(msg);
    window.setTimeout(() => {
      setToastNotice((prev) => (prev === msg ? null : prev));
    }, 3600);
  }, []);

  const dispatchLoad = useCallback(
    (input: FarmerLoadInput, transcript: string, meta?: VoiceSubmissionMeta) => {
      const result = matchLoadToBackhaul(input, trucksRef.current);
      if (!result.matched || !result.matchedLoad || !result.matchedTruck) {
        showNotice(
          result.reason ??
            'All nearby returning trucks are full. Tap Reset Demo to replay.'
        );
        return;
      }

      const matchedLoad = result.matchedLoad;
      const matchedTruck = result.matchedTruck;

      trucksRef.current = result.updatedTrucks;
      setTrucks(result.updatedTrucks);

      setChatTurns((prev) => [
        ...prev,
        {
          id: `turn-${matchedLoad.id}-${Date.now()}`,
          loadId: matchedLoad.id,
          truckId: matchedTruck.id,
          transcript,
          isVoiceNote: meta?.isVoiceNote ?? false,
          fromRealMic: meta?.fromRealMic ?? false,
          audioUrl: meta?.audioUrl,
          duration: meta?.duration ?? '0:04',
          language: input.language ?? language,
          timestamp: matchedLoad.timestamp,
        },
      ]);

      setSelectedTruckId(matchedTruck.id);

      const updatedIds = Object.keys(result.fareUpdates);
      if (updatedIds.length > 0) {
        const firstDrop = result.fareUpdates[updatedIds[0]];
        showNotice(
          `Pool synergy! Earlier farmer's fare dropped ₹${firstDrop.previousFare} → ₹${firstDrop.newFare}`
        );
      } else if (meta?.micNotice) {
        showNotice(meta.micNotice);
      }
    },
    [language, showNotice]
  );

  const handleSubmitPreset = useCallback(
    (preset: VoicePreset) => {
      const transcript = preset.transcript[language];
      dispatchLoad(
        {
          cropId: preset.cropId,
          weightKg: preset.weightKg,
          villageId: preset.villageId,
          pickupWindow: preset.pickupWindow,
          rawTranscript: transcript,
          language,
        },
        transcript,
        { isVoiceNote: true, duration: preset.duration }
      );
    },
    [dispatchLoad, language]
  );

  const handleSubmitText = useCallback(
    (text: string, meta?: VoiceSubmissionMeta) => {
      const parsed = parseFarmerMessage(text, language);
      dispatchLoad(parsed, text, meta ?? { isVoiceNote: false });
    },
    [dispatchLoad, language]
  );

  const handleToggleDriverAccept = useCallback((truckId: string) => {
    setTrucks((prev) =>
      prev.map((truck) =>
        truck.id === truckId
          ? { ...truck, driverAccepted: !truck.driverAccepted }
          : truck
      )
    );
  }, []);

  const handleResetDemo = useCallback(() => {
    stopSpeaking();
    // Revoke any recorded microphone blob URLs to prevent memory leaks
    setChatTurns((prev) => {
      prev.forEach((turn) => {
        if (turn.audioUrl) URL.revokeObjectURL(turn.audioUrl);
      });
      return [];
    });
    resetLoadCounter();
    resetParserState();
    const fresh = createInitialTrucks();
    trucksRef.current = fresh;
    setTrucks(fresh);
    setSelectedTruckId(null);
    setToastNotice(null);
  }, []);

  const handleViewMapForTruck = useCallback((truckId: string) => {
    setSelectedTruckId(truckId);
    setMobileTab('map');
  }, []);

  const themeClass = isDark ? 'dark-theme' : '';

  // ─── MOBILE MODE (Native Edge-to-Edge on Phones, Sleek Phone Preview on Desktop) ───
  if (viewMode === 'mobile') {
    return (
      <div
        className={`${themeClass} relative flex h-[100dvh] w-screen items-center justify-center overflow-hidden transition-colors ${
          isDark ? 'bg-[#070D0A] text-[#ECFDF5]' : 'bg-[#EFECE3] text-[#18261F]'
        } ${isSmallScreen ? 'p-0' : 'p-3'}`}
      >
        <div
          className={
            isSmallScreen
              ? `flex h-full w-full flex-col overflow-hidden ${
                  isDark ? 'bg-[#0E1713]' : 'bg-[#FAF8F4]'
                }`
              : `flex h-[min(860px,calc(100dvh-24px))] w-full max-w-[430px] flex-col overflow-hidden rounded-[32px] border-[5px] shadow-[0_24px_60px_rgba(0,0,0,0.28)] ${
                  isDark
                    ? 'border-[#253B30] bg-[#0E1713]'
                    : 'border-[#1F2D25] bg-[#FAF8F4]'
                }`
          }
        >
          {/* Slim Mobile App Header with Dark Mode + Desktop/Mobile Toggle + Reset */}
          <div
            className={`flex shrink-0 items-center justify-between gap-2 px-3 py-2 text-[#FAF8F4] ${
              isDark ? 'bg-[#0D2B1D]' : 'bg-[#134E33]'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#FAF8F4] text-[#1B6B46]">
                <Truck className="h-4 w-4 stroke-[2.4]" />
              </div>
              <div className="min-w-0">
                <div className="font-display text-[13.5px] font-extrabold leading-none">
                  BackhaulPool
                </div>
                <div className="mt-0.5 font-mono-num text-[10px] font-semibold text-emerald-200 truncate">
                  {kpis.totalPooledWeightKg} kg · {kpis.avgCostSavedPercent}% saved
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1">
              {/* Dark / Light Mode Toggle */}
              <button
                type="button"
                onClick={handleToggleDark}
                aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                title={isDark ? 'Light Mode' : 'Dark Mode'}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg bg-white/14 text-white hover:bg-white/25"
              >
                {isDark ? (
                  <Sun className="h-3.5 w-3.5 text-amber-300" />
                ) : (
                  <Moon className="h-3.5 w-3.5" />
                )}
              </button>

              {/* Desktop / Mobile Switcher */}
              <div
                className="inline-flex items-center rounded-lg bg-black/25 p-0.5"
                role="group"
                aria-label="Switch layout mode"
              >
                <button
                  type="button"
                  onClick={() => handleViewModeChange('desktop')}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-1 text-[10px] font-bold text-emerald-100/85 hover:text-white"
                  title="Switch to Desktop Mode"
                >
                  <Monitor className="h-3 w-3" />
                  <span>Desktop</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleViewModeChange('mobile')}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-[#FAF8F4] px-1.5 py-1 text-[10px] font-extrabold text-[#1B6B46]"
                  title="Mobile Mode Active"
                >
                  <Smartphone className="h-3 w-3" />
                  <span>Mobile</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleResetDemo}
                aria-label="Reset Demo"
                title="Reset Demo"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg bg-white/14 text-white hover:bg-white/25"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Mobile Active Surface (WhatsApp Voice Tab or Live Map Tab) */}
          <div className="relative flex-1 min-h-0 overflow-hidden">
            {mobileTab === 'chat' ? (
              <PhoneSimulator
                language={language}
                onLanguageChange={setLanguage}
                chatTurns={chatTurns}
                trucks={trucks}
                onSubmitPreset={handleSubmitPreset}
                onSubmitText={handleSubmitText}
                selectedTruckId={selectedTruckId}
                onSelectTruck={setSelectedTruckId}
                isDark={isDark}
                isMobileLayout={true}
                onViewMapForTruck={handleViewMapForTruck}
                autoSpeakSolution={autoSpeakSolution}
                onToggleAutoSpeak={() => setAutoSpeakSolution((p) => !p)}
              />
            ) : (
              <CorridorMap
                trucks={trucks}
                kpis={kpis}
                language={language}
                mapStyle={mapStyle}
                onMapStyleChange={setMapStyle}
                viewMode={viewMode}
                onViewModeChange={handleViewModeChange}
                isDark={isDark}
                onToggleDark={handleToggleDark}
                selectedTruckId={selectedTruckId}
                onSelectTruck={setSelectedTruckId}
                onToggleDriverAccept={handleToggleDriverAccept}
                onResetDemo={handleResetDemo}
                isMobileLayout={true}
              />
            )}

            {toastNotice && (
              <div className="pointer-events-none absolute top-3 left-1/2 z-[1200] w-[90%] -translate-x-1/2 animate-card-pop">
                <div className="rounded-xl border border-emerald-400/25 bg-[#18261F]/94 px-3 py-1.5 text-center text-[11.5px] font-bold text-[#FAF8F4] shadow-lg backdrop-blur-md">
                  {toastNotice}
                </div>
              </div>
            )}
          </div>

          {/* Bottom Mobile Navigation Bar */}
          <nav
            className={`grid shrink-0 grid-cols-2 border-t px-2 py-1.5 ${
              isDark
                ? 'border-emerald-400/15 bg-[#121E18]'
                : 'border-[#1B6B46]/15 bg-[#FAF8F4]'
            }`}
            aria-label="Mobile Navigation"
          >
            <button
              type="button"
              onClick={() => setMobileTab('chat')}
              className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2 text-[12px] font-extrabold transition-all ${
                mobileTab === 'chat'
                  ? 'bg-[#1B6B46] text-[#FAF8F4] shadow-xs'
                  : isDark
                  ? 'text-emerald-200/70 hover:text-white'
                  : 'text-[#52635A] hover:text-[#18261F]'
              }`}
            >
              <MessageSquare className="h-4 w-4" />
              <span>WhatsApp Voice</span>
              {chatTurns.length > 0 && (
                <span
                  className={`font-mono-num rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                    mobileTab === 'chat'
                      ? 'bg-white/20 text-white'
                      : isDark
                      ? 'bg-emerald-400/18 text-emerald-300'
                      : 'bg-[#1B6B46]/14 text-[#1B6B46]'
                  }`}
                >
                  {chatTurns.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileTab('map')}
              className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2 text-[12px] font-extrabold transition-all ${
                mobileTab === 'map'
                  ? 'bg-[#1B6B46] text-[#FAF8F4] shadow-xs'
                  : isDark
                  ? 'text-emerald-200/70 hover:text-white'
                  : 'text-[#52635A] hover:text-[#18261F]'
              }`}
            >
              <MapIcon className="h-4 w-4" />
              <span>Live Corridor Map</span>
              {kpis.activeTrucksCount > 0 && (
                <span
                  className={`font-mono-num rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                    mobileTab === 'map'
                      ? 'bg-amber-300 text-[#18261F]'
                      : 'bg-[#D97706] text-white'
                  }`}
                >
                  {kpis.activeTrucksCount}
                </span>
              )}
            </button>
          </nav>
        </div>
      </div>
    );
  }

  // ─── DESKTOP MODE (Signature 32% Phone Simulator + 68% Full-Bleed Map) ───
  return (
    <div
      className={`${themeClass} relative flex h-[100dvh] w-screen overflow-x-auto overflow-y-hidden transition-colors ${
        isDark ? 'bg-[#0A110E] text-[#ECFDF5]' : 'bg-[#FAF8F4] text-[#18261F]'
      }`}
    >
      {/* Left 32% Field Surface — Slim Floating Phone Simulator */}
      <div
        className={`h-full w-[32%] min-w-[355px] max-w-[445px] shrink-0 border-r ${
          isDark ? 'border-emerald-400/12' : 'border-[#1B6B46]/12'
        }`}
      >
        <PhoneSimulator
          language={language}
          onLanguageChange={setLanguage}
          chatTurns={chatTurns}
          trucks={trucks}
          onSubmitPreset={handleSubmitPreset}
          onSubmitText={handleSubmitText}
          selectedTruckId={selectedTruckId}
          onSelectTruck={setSelectedTruckId}
          isDark={isDark}
          autoSpeakSolution={autoSpeakSolution}
          onToggleAutoSpeak={() => setAutoSpeakSolution((p) => !p)}
        />
      </div>

      {/* Right 68% Dispatch Surface — Full-Bleed Interactive Corridor Map */}
      <div className="relative h-full flex-1 min-w-[540px]">
        <CorridorMap
          trucks={trucks}
          kpis={kpis}
          language={language}
          mapStyle={mapStyle}
          onMapStyleChange={setMapStyle}
          viewMode={viewMode}
          onViewModeChange={handleViewModeChange}
          isDark={isDark}
          onToggleDark={handleToggleDark}
          selectedTruckId={selectedTruckId}
          onSelectTruck={setSelectedTruckId}
          onToggleDriverAccept={handleToggleDriverAccept}
          onResetDemo={handleResetDemo}
        />

        {/* Subtle Pool-Drop / Mic Notice Toast */}
        {toastNotice && (
          <div className="pointer-events-none absolute top-16 left-1/2 z-[1100] -translate-x-1/2 animate-card-pop">
            <div className="rounded-full border border-emerald-400/25 bg-[#18261F]/94 px-4 py-1.5 text-[12px] font-bold text-[#FAF8F4] shadow-lg backdrop-blur-md">
              {toastNotice}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
