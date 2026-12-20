import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Map as MapIcon,
  MessageSquare,
  Monitor,
  Moon,
  RotateCcw,
  Sprout,
  Sun,
  Truck,
} from 'lucide-react';
import {
  computeCorridorKPIs,
  createCustomDriverTruck,
  createInitialTrucks,
  matchLoadToBackhaul,
  parseFarmerMessage,
  resetLoadCounter,
  resetParserState,
  type BackhaulTruck,
  type CustomDriverInput,
  type FarmerLoadInput,
  type LanguageCode,
  type SellerProfile,
} from './utils/matchingEngine';
import { VOICE_PRESETS, type VoicePreset } from './data/translations';
import {
  PhoneSimulator,
  type ChatTurn,
  type VoiceSubmissionMeta,
} from './components/PhoneSimulator';
import { DriverConsole } from './components/DriverConsole';
import { LoadingScreen } from './components/LoadingScreen';
import { RoleSelectScreen, type UserRole } from './components/RoleSelectScreen';
import {
  CorridorMap,
  type MapStyleId,
  type ViewMode,
} from './components/CorridorMap';
import { stopSpeaking } from './utils/voiceAudio';

const MOBILE_BREAKPOINT = 860;
const THEME_STORAGE_KEY = 'backhaulpool-theme';

export function App() {
  const [showSplash, setShowSplash] = useState<boolean>(true);
  // Null on initial site load so user chooses Seller or Driver first!
  const [role, setRole] = useState<UserRole | null>(null);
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
  const [mobileTab, setMobileTab] = useState<'primary' | 'map'>('primary');

  const [trucks, setTrucks] = useState<BackhaulTruck[]>(() => createInitialTrucks());
  const trucksRef = useRef<BackhaulTruck[]>(trucks);
  trucksRef.current = trucks;

  const [chatTurns, setChatTurns] = useState<ChatTurn[]>([]);
  const [sellerProfile, setSellerProfile] = useState<SellerProfile | null>(null);
  const [selectedTruckId, setSelectedTruckId] = useState<string | null>(null);
  const [toastNotice, setToastNotice] = useState<string | null>(null);
  const simulatedPresetIndexRef = useRef(0);

  const kpis = useMemo(() => computeCorridorKPIs(trucks), [trucks]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    }
  }, [isDark]);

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
            'All nearby returning trucks are full. Tap Reset to replay.'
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
          farmerName: sellerProfile?.sellerName,
          storeAddress: sellerProfile
            ? `${sellerProfile.farmOrStoreName}, ${sellerProfile.address}`
            : undefined,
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
    [dispatchLoad, language, sellerProfile]
  );

  const handleSubmitText = useCallback(
    (text: string, meta?: VoiceSubmissionMeta) => {
      const parsed = parseFarmerMessage(text, language);
      dispatchLoad(
        {
          ...parsed,
          farmerName: parsed.farmerName ?? sellerProfile?.sellerName,
          storeAddress:
            parsed.storeAddress ??
            (sellerProfile
              ? `${sellerProfile.farmOrStoreName}, ${sellerProfile.address}`
              : undefined),
        },
        text,
        meta ?? { isVoiceNote: false }
      );
    },
    [dispatchLoad, language, sellerProfile]
  );

  const handleSubmitSellerListing = useCallback(
    (input: FarmerLoadInput, transcript: string, profile: SellerProfile) => {
      setSellerProfile(profile);
      dispatchLoad(input, transcript, { isVoiceNote: false });
    },
    [dispatchLoad]
  );

  const handleAddDriverTruck = useCallback(
    (input: CustomDriverInput) => {
      const newTruck = createCustomDriverTruck(input);
      const updated = [newTruck, ...trucksRef.current];
      trucksRef.current = updated;
      setTrucks(updated);
      setSelectedTruckId(newTruck.id);
      showNotice(
        `Registered ${newTruck.driverName} (${newTruck.vehicleModel} · ${newTruck.plateNumber}) on live corridor!`
      );
    },
    [showNotice]
  );

  const handleSimulateIncomingFarmerLoad = useCallback(() => {
    const preset =
      VOICE_PRESETS[simulatedPresetIndexRef.current % VOICE_PRESETS.length];
    simulatedPresetIndexRef.current += 1;
    handleSubmitPreset(preset);
  }, [handleSubmitPreset]);

  const handleSelectInitialRole = useCallback(
    (chosenRole: UserRole) => {
      setRole(chosenRole);
      setMobileTab('primary');
      // If entering as Driver when no loads exist yet, seed 1 incoming request so Driver sees a live match immediately!
      if (chosenRole === 'driver' && trucksRef.current.every((t) => t.pooledLoads.length === 0)) {
        const firstPreset = VOICE_PRESETS[0];
        simulatedPresetIndexRef.current = 1;
        handleSubmitPreset(firstPreset);
      }
    },
    [handleSubmitPreset]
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
    setChatTurns((prev) => {
      prev.forEach((turn) => {
        if (turn.audioUrl) URL.revokeObjectURL(turn.audioUrl);
      });
      return [];
    });
    simulatedPresetIndexRef.current = 0;
    resetLoadCounter();
    resetParserState();
    const fresh = createInitialTrucks();
    trucksRef.current = fresh;
    setTrucks(fresh);
    setSellerProfile(null);
    setSelectedTruckId(null);
    setToastNotice(null);
  }, []);

  const handleViewMapForTruck = useCallback((truckId: string) => {
    setSelectedTruckId(truckId);
    setMobileTab('map');
  }, []);

  const handleSplashComplete = useCallback(() => {
    setShowSplash(false);
  }, []);

  // ─── INITIAL SITE LOAD: SPLASH LOADING SCREEN ───
  if (showSplash) {
    return <LoadingScreen onComplete={handleSplashComplete} />;
  }

  // ─── ROLE SELECTION: SELLER vs. DRIVER ───
  if (role === null) {
    return (
      <RoleSelectScreen
        isDark={isDark}
        onToggleDark={handleToggleDark}
        onSelectRole={handleSelectInitialRole}
      />
    );
  }

  const themeClass = isDark ? 'dark-theme' : '';

  const renderPrimaryPanel = (isMobileLayout: boolean) =>
    role === 'seller' ? (
      <PhoneSimulator
        language={language}
        onLanguageChange={setLanguage}
        chatTurns={chatTurns}
        trucks={trucks}
        sellerProfile={sellerProfile}
        onSaveSellerProfile={setSellerProfile}
        onSubmitSellerListing={handleSubmitSellerListing}
        onSubmitPreset={handleSubmitPreset}
        onSubmitText={handleSubmitText}
        selectedTruckId={selectedTruckId}
        onSelectTruck={setSelectedTruckId}
        isDark={isDark}
        isMobileLayout={isMobileLayout}
        onViewMapForTruck={isMobileLayout ? handleViewMapForTruck : undefined}
        autoSpeakSolution={autoSpeakSolution}
        onToggleAutoSpeak={() => setAutoSpeakSolution((p) => !p)}
      />
    ) : (
      <DriverConsole
        trucks={trucks}
        language={language}
        onLanguageChange={setLanguage}
        selectedTruckId={selectedTruckId}
        onSelectTruck={setSelectedTruckId}
        onToggleDriverAccept={handleToggleDriverAccept}
        onAddDriverTruck={handleAddDriverTruck}
        onSimulateIncomingFarmerLoad={handleSimulateIncomingFarmerLoad}
        isDark={isDark}
        isMobileLayout={isMobileLayout}
        onViewMapForTruck={isMobileLayout ? handleViewMapForTruck : undefined}
      />
    );

  // ─── MOBILE MODE (Edge-to-Edge on Phones, Sleek Phone Frame on Desktop) ───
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
          {/* Slim Mobile Header: Role Toggle + Dark Mode + Desktop/Mobile + Reset */}
          <div
            className={`flex shrink-0 items-center justify-between gap-1.5 px-2.5 py-2 text-[#FAF8F4] ${
              role === 'driver'
                ? isDark
                  ? 'bg-[#632A0B]'
                  : 'bg-[#92400E]'
                : isDark
                ? 'bg-[#0D2B1D]'
                : 'bg-[#134E33]'
            }`}
          >
            {/* Logo + 1-Tap Seller / Driver Switcher */}
            <div className="flex items-center gap-1.5">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-0.5 shadow-xs">
                <img
                  src="/logo.png"
                  alt="BackhaulPool"
                  className="h-full w-full object-contain"
                />
              </div>
              <div
                className="inline-flex items-center rounded-lg bg-black/25 p-0.5"
                role="group"
                aria-label="Switch user role"
              >
                <button
                  type="button"
                  onClick={() => setRole('seller')}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[10px] font-extrabold transition-all ${
                    role === 'seller'
                      ? 'bg-[#FAF8F4] text-[#1B6B46]'
                      : 'text-white/80 hover:text-white'
                  }`}
                >
                  <Sprout className="h-3 w-3" />
                  <span>Seller</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRole('driver')}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[10px] font-extrabold transition-all ${
                    role === 'driver'
                      ? 'bg-[#FAF8F4] text-[#B45309]'
                      : 'text-white/80 hover:text-white'
                  }`}
                >
                  <Truck className="h-3 w-3" />
                  <span>Driver</span>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleToggleDark}
                aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg bg-white/14 text-white hover:bg-white/25"
              >
                {isDark ? (
                  <Sun className="h-3.5 w-3.5 text-amber-300" />
                ) : (
                  <Moon className="h-3.5 w-3.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => handleViewModeChange('desktop')}
                title="Switch to Desktop Mode"
                className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg bg-white/14 px-2 text-[10px] font-extrabold text-white hover:bg-white/25"
              >
                <Monitor className="h-3 w-3" />
                <span>Desktop</span>
              </button>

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

          {/* Mobile Active Surface */}
          <div className="relative flex-1 min-h-0 overflow-hidden">
            {mobileTab === 'primary' ? (
              renderPrimaryPanel(true)
            ) : (
              <CorridorMap
                trucks={trucks}
                kpis={kpis}
                language={language}
                mapStyle={mapStyle}
                onMapStyleChange={setMapStyle}
                viewMode={viewMode}
                onViewModeChange={handleViewModeChange}
                role={role}
                onRoleChange={setRole}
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
              onClick={() => setMobileTab('primary')}
              className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2 text-[12px] font-extrabold transition-all ${
                mobileTab === 'primary'
                  ? role === 'driver'
                    ? 'bg-[#D97706] text-white shadow-xs'
                    : 'bg-[#1B6B46] text-[#FAF8F4] shadow-xs'
                  : isDark
                  ? 'text-emerald-200/70 hover:text-white'
                  : 'text-[#52635A] hover:text-[#18261F]'
              }`}
            >
              {role === 'driver' ? (
                <>
                  <Truck className="h-4 w-4" />
                  <span>Driver Trips</span>
                </>
              ) : (
                <>
                  <MessageSquare className="h-4 w-4" />
                  <span>WhatsApp Voice</span>
                </>
              )}
              {chatTurns.length > 0 && (
                <span
                  className={`font-mono-num rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                    mobileTab === 'primary'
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

  // ─── DESKTOP MODE (Signature 32% Role Panel + 68% Full-Bleed Map) ───
  return (
    <div
      className={`${themeClass} relative flex h-[100dvh] w-screen overflow-x-auto overflow-y-hidden transition-colors ${
        isDark ? 'bg-[#0A110E] text-[#ECFDF5]' : 'bg-[#FAF8F4] text-[#18261F]'
      }`}
    >
      {/* Left 32% Field Surface — Seller WhatsApp Simulator OR Driver Dispatch Console */}
      <div
        className={`h-full w-[32%] min-w-[355px] max-w-[445px] shrink-0 border-r ${
          isDark ? 'border-emerald-400/12' : 'border-[#1B6B46]/12'
        }`}
      >
        {renderPrimaryPanel(false)}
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
          role={role}
          onRoleChange={setRole}
          isDark={isDark}
          onToggleDark={handleToggleDark}
          selectedTruckId={selectedTruckId}
          onSelectTruck={setSelectedTruckId}
          onToggleDriverAccept={handleToggleDriverAccept}
          onResetDemo={handleResetDemo}
        />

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
