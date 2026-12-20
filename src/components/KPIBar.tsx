import { useEffect, useRef, useState } from 'react';
import { PackageCheck, Percent, Route } from 'lucide-react';
import type { CorridorKPIs } from '../utils/matchingEngine';

interface KPIBarProps {
  kpis: CorridorKPIs;
  compact?: boolean;
}

function useAnimatedValue(target: number, durationMs = 450, decimals = 0): number {
  const [display, setDisplay] = useState(target);
  const fromRef = useRef(target);

  useEffect(() => {
    const startVal = fromRef.current;
    const diff = target - startVal;
    if (Math.abs(diff) < 0.001) {
      setDisplay(target);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = startVal + diff * eased;
      const rounded =
        decimals > 0
          ? Number(current.toFixed(decimals))
          : Math.round(current);
      setDisplay(rounded);

      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        fromRef.current = target;
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, durationMs, decimals]);

  return display;
}

export function KPIBar({ kpis, compact = false }: KPIBarProps) {
  const animatedWeight = useAnimatedValue(kpis.totalPooledWeightKg, 480, 0);
  const animatedSavedPct = useAnimatedValue(kpis.avgCostSavedPercent, 520, 0);
  const animatedKmSaved = useAnimatedValue(kpis.emptyBackhaulKmSaved, 520, 1);

  const isActive = kpis.totalLoadsCount > 0;

  if (compact) {
    return (
      <div
        className="pointer-events-auto absolute bottom-2.5 left-1/2 z-[1000] -translate-x-1/2 w-[calc(100%-20px)] max-w-[400px]"
        aria-label="Live Corridor Economics"
      >
        <div className="grid grid-cols-3 divide-x divide-[#1B6B46]/15 rounded-2xl border border-[#1B6B46]/22 bg-[#FAF8F4]/92 px-2 py-2 shadow-[0_10px_28px_rgba(24,38,31,0.18)] backdrop-blur-md">
          <div className="px-1.5 text-center">
            <div className="text-[9px] font-bold uppercase tracking-wide text-[#52635A]">
              Pooled Wt
            </div>
            <div className="font-mono-num text-[14px] font-extrabold text-[#18261F]">
              {animatedWeight} <span className="text-[10px] font-semibold">kg</span>
            </div>
          </div>
          <div className="px-1.5 text-center">
            <div className="text-[9px] font-bold uppercase tracking-wide text-[#52635A]">
              Cost Saved
            </div>
            <div
              className={`font-mono-num text-[14px] font-extrabold ${
                isActive ? 'text-[#1B6B46]' : 'text-[#18261F]'
              }`}
            >
              {animatedSavedPct}%
            </div>
          </div>
          <div className="px-1.5 text-center">
            <div className="text-[9px] font-bold uppercase tracking-wide text-[#52635A]">
              Empty Km
            </div>
            <div className="font-mono-num text-[14px] font-extrabold text-[#18261F]">
              {animatedKmSaved.toFixed(1)}{' '}
              <span className="text-[10px] font-semibold">km</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="pointer-events-auto absolute bottom-3.5 left-1/2 z-[1000] -translate-x-1/2 w-[min(92%,650px)]"
      aria-label="Live Corridor Economics"
    >
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#1B6B46]/22 bg-[#FAF8F4]/90 px-4 py-2.5 shadow-[0_12px_32px_rgba(24,38,31,0.16)] backdrop-blur-md">
        {/* Metric 1: Pooled Weight */}
        <div className="flex flex-1 items-center gap-2.5 min-w-0">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors duration-300 ${
              isActive
                ? 'bg-[#1B6B46] text-[#FAF8F4]'
                : 'bg-[#1B6B46]/10 text-[#1B6B46]'
            }`}
          >
            <PackageCheck className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#52635A] truncate">
              Pooled Weight
            </div>
            <div className="flex items-baseline gap-1">
              <span className="font-mono-num text-lg font-extrabold leading-tight text-[#18261F]">
                {animatedWeight}
              </span>
              <span className="text-xs font-semibold text-[#52635A]">kg</span>
            </div>
          </div>
        </div>

        <div className="h-8 w-px shrink-0 bg-[#1B6B46]/12" />

        {/* Metric 2: Avg Cost Saved */}
        <div className="flex flex-1 items-center gap-2.5 min-w-0">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors duration-300 ${
              isActive
                ? 'bg-[#D97706] text-white'
                : 'bg-[#D97706]/12 text-[#B45309]'
            }`}
          >
            <Percent className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#52635A] truncate">
              Avg. Cost Saved
            </div>
            <div className="flex items-baseline gap-1">
              <span
                className={`font-mono-num text-lg font-extrabold leading-tight ${
                  isActive ? 'text-[#1B6B46]' : 'text-[#18261F]'
                }`}
              >
                {animatedSavedPct}%
              </span>
              {isActive && (
                <span className="hidden sm:inline-block rounded-full bg-[#1B6B46]/12 px-1.5 py-0.5 text-[10px] font-bold text-[#1B6B46]">
                  vs auto
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="h-8 w-px shrink-0 bg-[#1B6B46]/12" />

        {/* Metric 3: Empty Backhaul Km Saved */}
        <div className="flex flex-1 items-center gap-2.5 min-w-0">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors duration-300 ${
              isActive
                ? 'bg-[#1B6B46]/15 text-[#1B6B46]'
                : 'bg-[#18261F]/8 text-[#52635A]'
            }`}
          >
            <Route className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#52635A] truncate">
              Empty Km Saved
            </div>
            <div className="flex items-baseline gap-1">
              <span className="font-mono-num text-lg font-extrabold leading-tight text-[#18261F]">
                {animatedKmSaved.toFixed(1)}
              </span>
              <span className="text-xs font-semibold text-[#52635A]">km</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
