import { useEffect, useRef, useState } from 'react';
import { PackageCheck, Percent, Route } from 'lucide-react';
import type { CorridorKPIs } from '../utils/matchingEngine';

interface KPIBarProps {
  kpis: CorridorKPIs;
  compact?: boolean;
  isDark?: boolean;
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

export function KPIBar({ kpis, compact = false, isDark = false }: KPIBarProps) {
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
        <div
          className={`grid grid-cols-3 divide-x rounded-2xl border px-2 py-2 shadow-[0_10px_28px_rgba(0,0,0,0.22)] backdrop-blur-md transition-colors ${
            isDark
              ? 'divide-emerald-400/15 border-emerald-400/20 bg-[#121E18]/92 text-[#ECFDF5]'
              : 'divide-[#1B6B46]/15 border-[#1B6B46]/22 bg-[#FAF8F4]/92 text-[#18261F]'
          }`}
        >
          <div className="px-1.5 text-center">
            <div
              className={`text-[9px] font-bold uppercase tracking-wide ${
                isDark ? 'text-emerald-200/70' : 'text-[#52635A]'
              }`}
            >
              Pooled Wt
            </div>
            <div className="font-mono-num text-[14px] font-extrabold">
              {animatedWeight} <span className="text-[10px] font-semibold">kg</span>
            </div>
          </div>
          <div className="px-1.5 text-center">
            <div
              className={`text-[9px] font-bold uppercase tracking-wide ${
                isDark ? 'text-emerald-200/70' : 'text-[#52635A]'
              }`}
            >
              Cost Saved
            </div>
            <div
              className={`font-mono-num text-[14px] font-extrabold ${
                isActive
                  ? isDark
                    ? 'text-emerald-400'
                    : 'text-[#1B6B46]'
                  : ''
              }`}
            >
              {animatedSavedPct}%
            </div>
          </div>
          <div className="px-1.5 text-center">
            <div
              className={`text-[9px] font-bold uppercase tracking-wide ${
                isDark ? 'text-emerald-200/70' : 'text-[#52635A]'
              }`}
            >
              Empty Km
            </div>
            <div className="font-mono-num text-[14px] font-extrabold">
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
      <div
        className={`flex items-center justify-between gap-2 rounded-2xl border px-4 py-2.5 shadow-[0_12px_32px_rgba(0,0,0,0.2)] backdrop-blur-md transition-colors ${
          isDark
            ? 'border-emerald-400/20 bg-[#121E18]/90 text-[#ECFDF5]'
            : 'border-[#1B6B46]/22 bg-[#FAF8F4]/90 text-[#18261F]'
        }`}
      >
        {/* Metric 1: Pooled Weight */}
        <div className="flex flex-1 items-center gap-2.5 min-w-0">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors duration-300 ${
              isActive
                ? 'bg-[#1B6B46] text-[#FAF8F4]'
                : isDark
                ? 'bg-emerald-400/12 text-emerald-300'
                : 'bg-[#1B6B46]/10 text-[#1B6B46]'
            }`}
          >
            <PackageCheck className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <div
              className={`text-[10px] font-bold uppercase tracking-wider truncate ${
                isDark ? 'text-emerald-200/70' : 'text-[#52635A]'
              }`}
            >
              Pooled Weight
            </div>
            <div className="flex items-baseline gap-1">
              <span className="font-mono-num text-lg font-extrabold leading-tight">
                {animatedWeight}
              </span>
              <span
                className={`text-xs font-semibold ${
                  isDark ? 'text-emerald-200/70' : 'text-[#52635A]'
                }`}
              >
                kg
              </span>
            </div>
          </div>
        </div>

        <div
          className={`h-8 w-px shrink-0 ${
            isDark ? 'bg-emerald-400/15' : 'bg-[#1B6B46]/12'
          }`}
        />

        {/* Metric 2: Avg Cost Saved */}
        <div className="flex flex-1 items-center gap-2.5 min-w-0">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors duration-300 ${
              isActive
                ? 'bg-[#D97706] text-white'
                : isDark
                ? 'bg-amber-400/12 text-amber-300'
                : 'bg-[#D97706]/12 text-[#B45309]'
            }`}
          >
            <Percent className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <div
              className={`text-[10px] font-bold uppercase tracking-wider truncate ${
                isDark ? 'text-emerald-200/70' : 'text-[#52635A]'
              }`}
            >
              Avg. Cost Saved
            </div>
            <div className="flex items-baseline gap-1">
              <span
                className={`font-mono-num text-lg font-extrabold leading-tight ${
                  isActive
                    ? isDark
                      ? 'text-emerald-400'
                      : 'text-[#1B6B46]'
                    : ''
                }`}
              >
                {animatedSavedPct}%
              </span>
              {isActive && (
                <span
                  className={`hidden sm:inline-block rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    isDark
                      ? 'bg-emerald-400/15 text-emerald-300'
                      : 'bg-[#1B6B46]/12 text-[#1B6B46]'
                  }`}
                >
                  vs auto
                </span>
              )}
            </div>
          </div>
        </div>

        <div
          className={`h-8 w-px shrink-0 ${
            isDark ? 'bg-emerald-400/15' : 'bg-[#1B6B46]/12'
          }`}
        />

        {/* Metric 3: Empty Backhaul Km Saved */}
        <div className="flex flex-1 items-center gap-2.5 min-w-0">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors duration-300 ${
              isActive
                ? isDark
                  ? 'bg-emerald-400/20 text-emerald-300'
                  : 'bg-[#1B6B46]/15 text-[#1B6B46]'
                : isDark
                ? 'bg-white/8 text-emerald-200/70'
                : 'bg-[#18261F]/8 text-[#52635A]'
            }`}
          >
            <Route className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <div
              className={`text-[10px] font-bold uppercase tracking-wider truncate ${
                isDark ? 'text-emerald-200/70' : 'text-[#52635A]'
              }`}
            >
              Empty Km Saved
            </div>
            <div className="flex items-baseline gap-1">
              <span className="font-mono-num text-lg font-extrabold leading-tight">
                {animatedKmSaved.toFixed(1)}
              </span>
              <span
                className={`text-xs font-semibold ${
                  isDark ? 'text-emerald-200/70' : 'text-[#52635A]'
                }`}
              >
                km
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
