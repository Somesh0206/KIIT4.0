import { useCallback, useMemo, useRef, useState } from 'react';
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
import { PhoneSimulator, type ChatTurn } from './components/PhoneSimulator';
import { CorridorMap } from './components/CorridorMap';

export function App() {
  const [language, setLanguage] = useState<LanguageCode>('en');
  const [trucks, setTrucks] = useState<BackhaulTruck[]>(() => createInitialTrucks());
  const trucksRef = useRef<BackhaulTruck[]>(trucks);
  trucksRef.current = trucks;

  const [chatTurns, setChatTurns] = useState<ChatTurn[]>([]);
  const [selectedTruckId, setSelectedTruckId] = useState<string | null>(null);
  const [toastNotice, setToastNotice] = useState<string | null>(null);

  const kpis = useMemo(() => computeCorridorKPIs(trucks), [trucks]);

  const showNotice = useCallback((msg: string) => {
    setToastNotice(msg);
    window.setTimeout(() => {
      setToastNotice((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const dispatchLoad = useCallback(
    (input: FarmerLoadInput, transcript: string, isVoiceNote: boolean, duration?: string) => {
      const result = matchLoadToBackhaul(input, trucksRef.current);
      if (!result.matched || !result.matchedLoad || !result.matchedTruck) {
        showNotice(
          result.reason ?? 'All nearby returning trucks are full. Tap Reset Demo to replay.'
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
          isVoiceNote,
          duration: duration ?? '0:04',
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
        true,
        preset.duration
      );
    },
    [dispatchLoad, language]
  );

  const handleSubmitText = useCallback(
    (text: string, isVoiceNote = false) => {
      const parsed = parseFarmerMessage(text, language);
      dispatchLoad(parsed, text, isVoiceNote, '0:05');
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
    resetLoadCounter();
    resetParserState();
    setTrucks(createInitialTrucks());
    setChatTurns([]);
    setSelectedTruckId(null);
    setToastNotice(null);
  }, []);

  return (
    <div className="relative flex h-screen w-screen overflow-hidden bg-[#FAF8F4] text-[#18261F]">
      {/* Left 32% Field Surface — Slim Floating Phone Simulator */}
      <div className="h-full w-[32%] min-w-[355px] max-w-[445px] shrink-0 border-r border-[#1B6B46]/12">
        <PhoneSimulator
          language={language}
          onLanguageChange={setLanguage}
          chatTurns={chatTurns}
          trucks={trucks}
          onSubmitPreset={handleSubmitPreset}
          onSubmitText={handleSubmitText}
          selectedTruckId={selectedTruckId}
          onSelectTruck={setSelectedTruckId}
        />
      </div>

      {/* Right 68% Dispatch Surface — Full-Bleed Interactive Leaflet Corridor Map */}
      <div className="relative h-full flex-1 min-w-0">
        <CorridorMap
          trucks={trucks}
          kpis={kpis}
          language={language}
          selectedTruckId={selectedTruckId}
          onSelectTruck={setSelectedTruckId}
          onToggleDriverAccept={handleToggleDriverAccept}
          onResetDemo={handleResetDemo}
        />

        {/* Subtle Pool-Drop / Capacity Toast */}
        {toastNotice && (
          <div className="pointer-events-none absolute top-16 left-1/2 z-[1100] -translate-x-1/2 animate-card-pop">
            <div className="rounded-full border border-[#1B6B46]/25 bg-[#18261F]/92 px-4 py-1.5 text-[12px] font-bold text-[#FAF8F4] shadow-lg backdrop-blur-md">
              {toastNotice}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
