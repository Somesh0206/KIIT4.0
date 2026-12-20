import { useState } from 'react';
import { Database, LogOut, RefreshCw, Sprout, Truck, X } from 'lucide-react';
import type {
  DbStorageMode,
  DriverDatasetRecord,
  SellerDatasetRecord,
} from '../utils/dbClient';

interface DatabaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLogoutAdmin: () => void;
  onRefresh: () => void;
  isLoading?: boolean;
  isDark: boolean;
  storageMode: DbStorageMode;
  sellers: SellerDatasetRecord[];
  drivers: DriverDatasetRecord[];
}

export function DatabaseModal({
  isOpen,
  onClose,
  onLogoutAdmin,
  onRefresh,
  isLoading = false,
  isDark,
  storageMode,
  sellers,
  drivers,
}: DatabaseModalProps) {
  const [activeCollection, setActiveCollection] = useState<'sellers' | 'drivers'>(
    'sellers'
  );

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/55 p-3 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="MongoDB Datasets Viewer"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`animate-card-pop flex max-h-[84dvh] w-full max-w-[760px] flex-col overflow-hidden rounded-3xl border shadow-2xl ${
          isDark
            ? 'border-emerald-400/25 bg-[#121E18] text-[#ECFDF5]'
            : 'border-[#1B6B46]/25 bg-[#FAF8F4] text-[#18261F]'
        }`}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between gap-3 border-b px-5 py-3.5 ${
            isDark ? 'border-emerald-400/15 bg-[#0D2B1D]' : 'border-[#1B6B46]/15 bg-[#1B6B46] text-white'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Database className="h-5 w-5 text-amber-300" />
            <div>
              <h2 className="font-display text-[15px] font-extrabold leading-tight">
                BackhaulPool Database — 2 Live Datasets
              </h2>
              <p className="text-[11px] opacity-85">
                {storageMode === 'mongodb'
                  ? 'Connected to MongoDB Atlas (collections: sellers & drivers)'
                  : 'MongoDB API Ready (/api/sellers & /api/drivers · local sync active until MONGODB_URI is set)'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onRefresh}
              title="Refresh Database"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onLogoutAdmin}
              title="Logout Admin & Lock Database"
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl bg-red-500/80 px-2.5 text-[11px] font-extrabold text-white hover:bg-red-600"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Logout</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Collection Tabs: Dataset 1 (sellers) vs Dataset 2 (drivers) */}
        <div
          className={`flex items-center gap-2 border-b px-5 py-2.5 ${
            isDark ? 'border-emerald-400/15 bg-[#0E1713]' : 'border-[#1B6B46]/12 bg-white'
          }`}
        >
          <button
            type="button"
            onClick={() => setActiveCollection('sellers')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-[12px] font-extrabold transition-all ${
              activeCollection === 'sellers'
                ? 'bg-[#1B6B46] text-white shadow-xs'
                : isDark
                ? 'bg-white/8 text-emerald-100 hover:bg-white/15'
                : 'bg-[#FAF8F4] text-[#52635A] hover:text-[#18261F]'
            }`}
          >
            <Sprout className="h-3.5 w-3.5" />
            <span>Dataset 1: sellers</span>
            <span className="font-mono-num rounded-full bg-black/20 px-1.5 py-0.5 text-[10px]">
              {sellers.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveCollection('drivers')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-[12px] font-extrabold transition-all ${
              activeCollection === 'drivers'
                ? 'bg-[#D97706] text-white shadow-xs'
                : isDark
                ? 'bg-white/8 text-emerald-100 hover:bg-white/15'
                : 'bg-[#FAF8F4] text-[#52635A] hover:text-[#18261F]'
            }`}
          >
            <Truck className="h-3.5 w-3.5" />
            <span>Dataset 2: drivers</span>
            <span className="font-mono-num rounded-full bg-black/20 px-1.5 py-0.5 text-[10px]">
              {drivers.length}
            </span>
          </button>
        </div>

        {/* Dataset Table Body */}
        <div className="chat-scroller flex-1 overflow-auto p-4">
          {activeCollection === 'sellers' ? (
            sellers.length === 0 ? (
              <div className="py-10 text-center text-sm opacity-70">
                No seller bookings stored yet. Book produce via voice, chat, or the
                <strong> + Store </strong> form to insert into the <code>sellers</code> collection!
              </div>
            ) : (
              <div className="space-y-2">
                {sellers.map((s) => (
                  <div
                    key={s.id}
                    className={`rounded-2xl border p-3 text-[12px] ${
                      isDark
                        ? 'border-emerald-400/18 bg-[#15241D]'
                        : 'border-[#1B6B46]/15 bg-white'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-extrabold">
                        {s.sellerName} ·{' '}
                        <span className="text-[#1B6B46] dark:text-emerald-300">
                          {s.farmOrStoreName}
                        </span>
                      </div>
                      <span className="rounded-full bg-[#1B6B46]/12 px-2 py-0.5 text-[10px] font-extrabold uppercase text-[#1B6B46] dark:text-emerald-300">
                        {s.category}
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] opacity-80">
                      Produce: <strong>{s.weightKg} kg {s.itemName}</strong> · Address:{' '}
                      {s.address} ({s.villageName}) · Pickup: {s.pickupWindow}
                    </div>
                    {typeof s.splitFare === 'number' && (
                      <div className="mt-1 font-mono-num text-[11px] font-bold text-[#1B6B46] dark:text-emerald-300">
                        Matched: {s.truckName ?? s.truckId} · Split Fare ₹{s.splitFare}{' '}
                        {s.soloAutoFare ? `(vs Solo ₹${s.soloAutoFare})` : ''}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )
          ) : (
            <div className="space-y-2">
              {drivers.map((d) => (
                <div
                  key={d.id}
                  className={`rounded-2xl border p-3 text-[12px] ${
                    isDark
                      ? 'border-amber-400/20 bg-[#15241D]'
                      : 'border-[#D97706]/20 bg-white'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-extrabold">
                      {d.driverName} ·{' '}
                      <span className="text-[#B45309] dark:text-amber-300">
                        {d.vehicleModel}
                      </span>
                    </div>
                    <span className="font-mono-num rounded-lg bg-[#18261F] px-2 py-0.5 text-[10.5px] font-bold text-[#FAF8F4]">
                      {d.plateNumber}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] opacity-80">
                    Timings: <strong>{d.departureWindow}</strong> · Capacity:{' '}
                    <span className="font-mono-num">{d.maxCapacityKg} kg</span> · Corridor:{' '}
                    <code>{d.corridorId}</code>
                  </div>
                  <div className="mt-1 font-mono-num text-[11px] font-bold text-[#1B6B46] dark:text-emerald-300">
                    Status: {d.driverAccepted ? 'Accepted ✓' : 'Available'} · Return Bonus: +₹
                    {d.driverExtraEarnings}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
