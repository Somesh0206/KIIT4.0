import { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  PlusCircle,
  Square,
  UserPlus,
  Volume2,
  X,
} from 'lucide-react';
import {
  CROP_CATALOG,
  RURAL_VILLAGES,
  type BackhaulTruck,
  type CustomDriverInput,
  type LanguageCode,
} from '../utils/matchingEngine';
import {
  buildDriverDispatchVoiceScript,
  speakText,
  stopSpeaking,
} from '../utils/voiceAudio';

interface DriverConsoleProps {
  trucks: BackhaulTruck[];
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  selectedTruckId: string | null;
  onSelectTruck: (truckId: string) => void;
  onToggleDriverAccept: (truckId: string) => void;
  onAddDriverTruck: (input: CustomDriverInput) => void;
  onSimulateIncomingFarmerLoad: () => void;
  isDark?: boolean;
  isMobileLayout?: boolean;
  onViewMapForTruck?: (truckId: string) => void;
}

const LANGUAGES: { code: LanguageCode; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'or', label: 'ଓଡ଼ିଆ' },
];

const VEHICLE_OPTIONS = [
  { model: 'Tata Ace Gold', capacityKg: 500 },
  { model: 'Mahindra Bolero Pik-Up', capacityKg: 750 },
  { model: 'Ashok Leyland Dost+', capacityKg: 650 },
  { model: 'Mahindra Jeeto', capacityKg: 600 },
  { model: 'Piaggio Ape Xtra', capacityKg: 400 },
];

const TIMING_CHIPS = [
  '5:30 – 6:30 AM',
  '6:00 – 7:00 AM',
  '7:00 – 8:30 AM',
];

export function DriverConsole({
  trucks,
  language,
  onLanguageChange,
  selectedTruckId,
  onSelectTruck,
  onToggleDriverAccept,
  onAddDriverTruck,
  onSimulateIncomingFarmerLoad,
  isDark = false,
  isMobileLayout = false,
  onViewMapForTruck,
}: DriverConsoleProps) {
  const [speakingTruckId, setSpeakingTruckId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  // Driver details form state
  const [driverName, setDriverName] = useState('');
  const [vehicleModel, setVehicleModel] = useState(VEHICLE_OPTIONS[0].model);
  const [plateNumber, setPlateNumber] = useState('');
  const [departureWindow, setDepartureWindow] = useState('6:00 – 7:00 AM');
  const [corridorId, setCorridorId] =
    useState<CustomDriverInput['corridorId']>('pipili-bbsr');

  const handleCreateDriver = (e: React.FormEvent) => {
    e.preventDefault();
    if (!driverName.trim() || !plateNumber.trim()) return;
    const selectedVehicle =
      VEHICLE_OPTIONS.find((v) => v.model === vehicleModel) ?? VEHICLE_OPTIONS[0];

    onAddDriverTruck({
      driverName: driverName.trim(),
      vehicleModel: selectedVehicle.model,
      plateNumber: plateNumber.trim().toUpperCase(),
      departureWindow: departureWindow.trim() || '6:00 – 7:00 AM',
      corridorId,
      maxCapacityKg: selectedVehicle.capacityKg,
    });

    setDriverName('');
    setPlateNumber('');
    setShowAddForm(false);
  };

  const handleSpeakDispatch = (truck: BackhaulTruck) => {
    if (speakingTruckId === truck.id) {
      stopSpeaking();
      setSpeakingTruckId(null);
      return;
    }

    const villageNames = Array.from(
      new Set(
        truck.pooledLoads.map((l) => {
          const v = RURAL_VILLAGES.find((rv) => rv.id === l.villageId);
          return v ? v.localName[language] : 'Pipili';
        })
      )
    );

    const script = buildDriverDispatchVoiceScript(truck, villageNames, language);
    speakText(script, language, {
      onStart: () => setSpeakingTruckId(truck.id),
      onEnd: () =>
        setSpeakingTruckId((prev) => (prev === truck.id ? null : prev)),
    });
  };

  const totalExtraIncome = trucks.reduce(
    (sum, t) => sum + t.driverExtraEarnings,
    0
  );

  const inputClass = isDark
    ? 'w-full rounded-xl border border-amber-400/25 bg-[#0E1713] px-2.5 py-1.5 text-[12px] font-medium text-[#ECFDF5] placeholder:text-emerald-200/45 focus:border-amber-400 focus:outline-none'
    : 'w-full rounded-xl border border-[#1B6B46]/20 bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#18261F] placeholder:text-[#52635A]/70 focus:border-[#D97706] focus:outline-none';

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
      {/* Driver Console Header */}
      <header
        className={`shrink-0 px-3.5 pt-2.5 pb-2.5 text-white ${
          isDark ? 'bg-[#78350F]' : 'bg-[#B45309]'
        }`}
      >
        {!isMobileLayout && (
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-1 shadow-sm">
                <img
                  src="/logo.png"
                  alt="BackhaulPool"
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h1 className="font-display text-[15px] font-extrabold tracking-tight leading-none">
                    Driver Dispatch
                  </h1>
                  <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider">
                    Return Legs
                  </span>
                </div>
                <p className="mt-0.5 truncate text-[11px] font-medium text-amber-100/95">
                  Bonus Available: +₹{totalExtraIncome} across corridor
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-[12px] font-extrabold shadow-sm transition-all active:scale-95 ${
                showAddForm
                  ? 'bg-[#18261F] text-white'
                  : 'bg-[#FAF8F4] text-[#B45309] hover:bg-white'
              }`}
            >
              {showAddForm ? (
                <>
                  <X className="h-3.5 w-3.5" />
                  <span>Close</span>
                </>
              ) : (
                <>
                  <UserPlus className="h-4 w-4" />
                  <span>+ Add Details</span>
                </>
              )}
            </button>
          </div>
        )}

        {/* Language Toggle Pills (+ Add Driver Details button in Mobile Mode) */}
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
                      ? 'bg-[#FAF8F4] text-[#B45309] shadow-xs'
                      : 'text-amber-100/85 hover:text-white'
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
              onClick={() => setShowAddForm((prev) => !prev)}
              className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-[11.5px] font-extrabold shadow-xs ${
                showAddForm
                  ? 'bg-[#18261F] text-white'
                  : 'bg-[#FAF8F4] text-[#B45309]'
              }`}
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>{showAddForm ? 'Close' : '+ Add Details'}</span>
            </button>
          )}
        </div>
      </header>

      {/* Scrollable Content: Optional Add Driver Form + Returning Trucks List */}
      <div
        className={`chat-scroller flex-1 space-y-2.5 overflow-y-auto px-3 py-3 ${
          isDark ? 'wa-paper-bg-dark' : 'wa-paper-bg'
        }`}
      >
        {/* Collapsible Driver Registration Form */}
        {showAddForm && (
          <form
            onSubmit={handleCreateDriver}
            className={`animate-card-pop space-y-2 rounded-2xl border-2 p-3 shadow-md ${
              isDark
                ? 'border-amber-400/40 bg-[#15241D]'
                : 'border-[#D97706]/40 bg-white'
            }`}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[13px] font-extrabold">
                Register Your Truck & Timings
              </h2>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="cursor-pointer rounded-lg p-0.5 opacity-70 hover:opacity-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="mb-0.5 block text-[10.5px] font-bold opacity-80">
                Driver Name *
              </label>
              <input
                type="text"
                required
                value={driverName}
                onChange={(e) => setDriverName(e.target.value)}
                placeholder="e.g. Sujit Patra"
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-0.5 block text-[10.5px] font-bold opacity-80">
                  Vehicle Type *
                </label>
                <select
                  value={vehicleModel}
                  onChange={(e) => setVehicleModel(e.target.value)}
                  className={inputClass}
                >
                  {VEHICLE_OPTIONS.map((v) => (
                    <option key={v.model} value={v.model}>
                      {v.model} ({v.capacityKg}kg)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-0.5 block text-[10.5px] font-bold opacity-80">
                  Number Plate *
                </label>
                <input
                  type="text"
                  required
                  value={plateNumber}
                  onChange={(e) => setPlateNumber(e.target.value.toUpperCase())}
                  placeholder="OD-02-AB-1234"
                  className={`${inputClass} font-mono-num uppercase`}
                />
              </div>
            </div>

            <div>
              <label className="mb-0.5 block text-[10.5px] font-bold opacity-80">
                Return Timings *
              </label>
              <input
                type="text"
                required
                value={departureWindow}
                onChange={(e) => setDepartureWindow(e.target.value)}
                placeholder="e.g. 6:00 – 7:00 AM"
                className={inputClass}
              />
              <div className="mt-1 flex flex-wrap gap-1">
                {TIMING_CHIPS.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setDepartureWindow(slot)}
                    className={`cursor-pointer rounded-md px-1.5 py-0.5 text-[9.5px] font-bold transition-colors ${
                      departureWindow === slot
                        ? 'bg-[#D97706] text-white'
                        : isDark
                        ? 'bg-white/10 text-emerald-100'
                        : 'bg-[#FAF8F4] text-[#52635A] border border-[#1B6B46]/15'
                    }`}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-0.5 block text-[10.5px] font-bold opacity-80">
                Empty Return Corridor
              </label>
              <select
                value={corridorId}
                onChange={(e) =>
                  setCorridorId(e.target.value as CustomDriverInput['corridorId'])
                }
                className={inputClass}
              >
                <option value="pipili-bbsr">Sakhigopal / Pipili → BBSR Mandi</option>
                <option value="khordha-bbsr">Khordha / Jatni → BBSR Mandi</option>
                <option value="bbsr-khordha">BBSR / Mendhasal → Khordha Cold Hub</option>
              </select>
            </div>

            <button
              type="submit"
              className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#D97706] py-2 text-[12px] font-extrabold text-white shadow-xs transition-colors hover:bg-[#B45309]"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Save & Add Truck to Live Corridor</span>
            </button>
          </form>
        )}

        {trucks.map((truck) => {
          const isMatched = truck.pooledLoads.length > 0;
          const isSelected = selectedTruckId === truck.id;
          const isSpeaking = speakingTruckId === truck.id;
          const [destLat, destLng] = truck.destinationCoords;
          const gMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${destLat},${destLng}`;
          const aMapsUrl = `https://maps.apple.com/?daddr=${destLat},${destLng}`;

          return (
            <div
              key={truck.id}
              onClick={() => onSelectTruck(truck.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') onSelectTruck(truck.id);
              }}
              className={`rounded-2xl border p-3 transition-all cursor-pointer ${
                isDark
                  ? isSelected
                    ? 'border-amber-400 bg-[#15241D] ring-2 ring-amber-400/20'
                    : 'border-emerald-400/18 bg-[#15241D] hover:border-amber-400/50'
                  : isSelected
                  ? 'border-[#D97706] bg-white ring-2 ring-[#D97706]/20'
                  : 'border-[#1B6B46]/18 bg-white hover:border-[#D97706]/50'
              }`}
            >
              {/* Truck Top Row */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-display text-[13.5px] font-extrabold truncate">
                      {truck.name}
                    </span>
                    {truck.isCustomDriver && (
                      <span className="rounded-md bg-[#D97706] px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-white">
                        Your Truck
                      </span>
                    )}
                    <span
                      className={`font-mono-num rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                        isMatched
                          ? 'bg-[#1B6B46] text-white'
                          : isDark
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {isMatched ? `${truck.fillPercent}% full` : 'EMPTY'}
                    </span>
                  </div>
                  <div
                    className={`mt-0.5 text-[11px] font-semibold ${
                      isDark ? 'text-emerald-200/70' : 'text-[#52635A]'
                    }`}
                  >
                    {truck.driverName} · {truck.vehicleModel} ·{' '}
                    <span className="font-mono-num">{truck.plateNumber}</span>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div
                    className={`font-mono-num text-[14px] font-extrabold ${
                      isMatched
                        ? isDark
                          ? 'text-emerald-400'
                          : 'text-[#1B6B46]'
                        : isDark
                        ? 'text-emerald-200/45'
                        : 'text-[#52635A]'
                    }`}
                  >
                    +₹{truck.driverExtraEarnings}
                  </div>
                  <div
                    className={`font-mono-num text-[10px] font-semibold ${
                      isDark ? 'text-emerald-200/60' : 'text-[#52635A]'
                    }`}
                  >
                    {truck.detourKm > 0
                      ? `+${truck.detourKm} km detour`
                      : `${truck.baseEmptyKm} km empty`}
                  </div>
                </div>
              </div>

              {/* Capacity Progress Bar */}
              <div className="mt-2">
                <div
                  className={`h-2 w-full overflow-hidden rounded-full ${
                    isDark ? 'bg-white/10' : 'bg-[#18261F]/10'
                  }`}
                >
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isMatched ? 'bg-[#1B6B46]' : 'bg-[#D97706]/50'
                    }`}
                    style={{ width: `${Math.max(4, truck.fillPercent)}%` }}
                  />
                </div>
                <div
                  className={`mt-1 flex items-center justify-between text-[10px] font-semibold ${
                    isDark ? 'text-emerald-200/65' : 'text-[#52635A]'
                  }`}
                >
                  <span>
                    {truck.currentLoadKg} / {truck.maxCapacityKg} kg
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-2.5 w-2.5" />
                    {truck.departureWindow}
                  </span>
                </div>
              </div>

              {/* Pooled Farm-Gate Stops List */}
              {isMatched ? (
                <div className="mt-2.5 space-y-1.5">
                  {truck.pooledLoads.map((load) => {
                    const crop = CROP_CATALOG[load.cropId];
                    const village =
                      RURAL_VILLAGES.find((v) => v.id === load.villageId) ??
                      RURAL_VILLAGES[0];
                    const itemDisplay =
                      load.customItemName ?? crop.names[language];
                    return (
                      <div
                        key={load.id}
                        className={`rounded-xl border px-2.5 py-1.5 text-[11px] ${
                          isDark
                            ? 'border-emerald-400/15 bg-[#0E1713]'
                            : 'border-[#1B6B46]/12 bg-[#FAF8F4]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 min-w-0 font-bold">
                            <span className="text-base leading-none">
                              {crop.emoji}
                            </span>
                            <span className="truncate">
                              {load.weightKg} kg {itemDisplay} ·{' '}
                              {village.localName[language]}
                            </span>
                          </span>
                          <span className="font-mono-num shrink-0 font-extrabold text-[#1B6B46] dark:text-emerald-300">
                            {load.pickupWindow}
                          </span>
                        </div>
                        {(load.storeAddress || load.farmerName) && (
                          <div
                            className={`mt-0.5 truncate text-[10px] font-medium ${
                              isDark ? 'text-emerald-200/60' : 'text-[#52635A]'
                            }`}
                          >
                            Seller: {load.farmerName}
                            {load.storeAddress ? ` · ${load.storeAddress}` : ''}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* Driver Action Buttons */}
                  <div className="mt-2 flex flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleDriverAccept(truck.id);
                      }}
                      className={`flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2 text-[12px] font-extrabold transition-all active:scale-[0.98] ${
                        truck.driverAccepted
                          ? 'bg-[#1B6B46] text-[#FAF8F4]'
                          : 'bg-[#D97706] text-white hover:bg-[#B45309]'
                      }`}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      {truck.driverAccepted ? (
                        <span>
                          Accepted · +₹{truck.driverExtraEarnings} Locked ✓
                        </span>
                      ) : (
                        <span>
                          Accept +₹{truck.driverExtraEarnings} extra on return
                          trip
                        </span>
                      )}
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSpeakDispatch(truck);
                        }}
                        className={`flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-extrabold ${
                          isSpeaking
                            ? 'bg-[#D97706] text-white'
                            : isDark
                            ? 'bg-emerald-500/18 text-emerald-300'
                            : 'bg-[#1B6B46]/10 text-[#1B6B46]'
                        }`}
                      >
                        {isSpeaking ? (
                          <>
                            <Square className="h-3 w-3 fill-current" />
                            <span>Stop Audio</span>
                          </>
                        ) : (
                          <>
                            <Volume2 className="h-3.5 w-3.5" />
                            <span>Hear Route Voice</span>
                          </>
                        )}
                      </button>

                      <a
                        href={gMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[10.5px] font-extrabold ${
                          isDark
                            ? 'bg-white/10 text-emerald-100 hover:bg-white/18'
                            : 'bg-[#18261F]/8 text-[#18261F] hover:bg-[#18261F]/15'
                        }`}
                      >
                        <span>Google</span>
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>

                      <a
                        href={aMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[10.5px] font-extrabold ${
                          isDark
                            ? 'bg-white/10 text-amber-200 hover:bg-white/18'
                            : 'bg-amber-100/80 text-amber-900 hover:bg-amber-200/80'
                        }`}
                      >
                        <span>Apple</span>
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  className={`mt-2 rounded-xl border border-dashed px-2.5 py-1.5 text-[11px] font-medium ${
                    isDark
                      ? 'border-amber-400/25 text-amber-200/75'
                      : 'border-amber-400/50 text-amber-900/80'
                  }`}
                >
                  Returning empty ({truck.originName} → {truck.destinationName}).
                  Waiting for farm-gate voice match.
                </div>
              )}

              {isMobileLayout && onViewMapForTruck && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onViewMapForTruck(truck.id);
                  }}
                  className={`mt-2 flex w-full cursor-pointer items-center justify-center gap-1 rounded-lg py-1 text-[11px] font-bold ${
                    isDark
                      ? 'bg-emerald-500/12 text-emerald-300'
                      : 'bg-[#1B6B46]/8 text-[#1B6B46]'
                  }`}
                >
                  <MapPin className="h-3 w-3" />
                  <span>View real road track on map</span>
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Bottom Quick Actions for Driver */}
      <div
        className={`shrink-0 border-t px-3 py-2.5 space-y-1.5 ${
          isDark
            ? 'border-emerald-400/15 bg-[#121E18]'
            : 'border-[#1B6B46]/12 bg-[#FAF8F4]'
        }`}
      >
        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className={`flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 py-3 text-[13.5px] font-extrabold shadow-sm transition-all active:scale-[0.985] ${
            isDark
              ? 'border-amber-400/50 bg-[#D97706] text-white hover:bg-[#B45309]'
              : 'border-[#D97706] bg-[#D97706] text-white hover:bg-[#B45309]'
          }`}
        >
          <UserPlus className="h-4.5 w-4.5" />
          <span>
            {showAddForm
              ? 'Hide Driver Details Form'
              : '+ Add My Driver & Vehicle Details'}
          </span>
        </button>

        <button
          type="button"
          onClick={onSimulateIncomingFarmerLoad}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#1B6B46] py-2 text-[12px] font-extrabold text-[#FAF8F4] shadow-sm transition-all hover:bg-[#145335] active:scale-[0.985]"
        >
          <PlusCircle className="h-4 w-4" />
          <span>Simulate Incoming Farmer Pickup Request</span>
        </button>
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
      aria-label="Driver Return-Trip Dispatch Console"
    >
      {innerContent}
    </aside>
  );
}
