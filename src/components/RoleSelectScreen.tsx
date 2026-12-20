import {
  ArrowRight,
  Database,
  Lock,
  Mic,
  Moon,
  Route,
  Sprout,
  Sun,
  Truck,
} from 'lucide-react';

export type UserRole = 'seller' | 'driver';

interface RoleSelectScreenProps {
  isDark: boolean;
  onToggleDark: () => void;
  onSelectRole: (role: UserRole) => void;
  isAdmin: boolean;
  onOpenAdminLogin: () => void;
  onOpenDatabase: () => void;
}

export function RoleSelectScreen({
  isDark,
  onToggleDark,
  onSelectRole,
  isAdmin,
  onOpenAdminLogin,
  onOpenDatabase,
}: RoleSelectScreenProps) {
  return (
    <div
      className={`${
        isDark ? 'dark-theme bg-[#0A110E] text-[#ECFDF5]' : 'bg-[#FAF8F4] text-[#18261F]'
      } page-scroller relative h-[100dvh] w-screen overflow-y-scroll overflow-x-hidden transition-colors`}
    >
      {/* Subtle Sunlit / Night Radial Backdrop */}
      <div
        className="pointer-events-none fixed inset-0 opacity-60"
        style={{
          background: isDark
            ? 'radial-gradient(circle at 20% 20%, rgba(27,107,70,0.22), transparent 48%), radial-gradient(circle at 80% 80%, rgba(217,119,6,0.14), transparent 46%)'
            : 'radial-gradient(circle at 20% 20%, rgba(27,107,70,0.09), transparent 48%), radial-gradient(circle at 80% 80%, rgba(217,119,6,0.10), transparent 46%)',
        }}
      />

      {/* Sticky Safe-Area Top Controls: Admin Login + Dark Mode */}
      <div className="sticky top-0 z-20 flex w-full items-center justify-end gap-2 px-4 safe-top pb-2 backdrop-blur-xs">
        {isAdmin ? (
          <button
            type="button"
            onClick={onOpenDatabase}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#1B6B46] bg-[#1B6B46] px-3 py-2 text-xs font-extrabold text-white shadow-sm transition-all hover:bg-[#145335] active:scale-95"
          >
            <Database className="h-3.5 w-3.5 text-amber-300" />
            <span>Admin Database</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenAdminLogin}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-extrabold shadow-sm backdrop-blur-md transition-all active:scale-95 ${
              isDark
                ? 'border-emerald-400/20 bg-[#121E18]/90 text-[#ECFDF5] hover:border-amber-400'
                : 'border-[#1B6B46]/20 bg-white/90 text-[#18261F] hover:border-[#1B6B46]'
            }`}
          >
            <Lock className="h-3.5 w-3.5 text-[#D97706]" />
            <span>Admin Login</span>
          </button>
        )}

        <button
          type="button"
          onClick={onToggleDark}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-extrabold shadow-sm backdrop-blur-md transition-all active:scale-95 ${
            isDark
              ? 'border-emerald-400/20 bg-[#121E18]/90 text-[#ECFDF5] hover:border-emerald-400'
              : 'border-[#1B6B46]/20 bg-white/90 text-[#18261F] hover:border-[#1B6B46]'
          }`}
        >
          {isDark ? (
            <>
              <Sun className="h-3.5 w-3.5 text-amber-300" />
              <span>Light Mode</span>
            </>
          ) : (
            <>
              <Moon className="h-3.5 w-3.5 text-[#1B6B46]" />
              <span>Dark Mode</span>
            </>
          )}
        </button>
      </div>

      {/* Main Scrollable Centered Gate Content */}
      <div className="relative z-10 mx-auto flex min-h-[calc(100dvh-64px)] w-full max-w-[780px] flex-col justify-center px-4 pt-2 pb-12 safe-bottom animate-card-pop">
        {/* Brand Header */}
        <div className="mb-7 text-center">
          <div className="mx-auto mb-3 inline-flex items-center gap-2 rounded-full border border-[#1B6B46]/20 bg-[#1B6B46]/10 px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#1B6B46] dark:text-emerald-300">
            <span className="h-2 w-2 rounded-full bg-[#1B6B46] animate-pulse" />
            <span className={isDark ? 'text-emerald-300' : 'text-[#1B6B46]'}>
              Bhubaneswar – Khordha Corridor · Odisha
            </span>
          </div>

          <div className="flex items-center justify-center gap-3">
            <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl border border-[#1B6B46]/20 bg-white p-1.5 shadow-md">
              <img
                src="/logo.png"
                alt="BackhaulPool Logo"
                className="h-full w-full object-contain"
              />
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight">
              BackhaulPool
            </h1>
          </div>

          <p
            className={`mx-auto mt-2.5 max-w-[540px] text-sm sm:text-[15px] font-medium leading-relaxed ${
              isDark ? 'text-emerald-100/75' : 'text-[#52635A]'
            }`}
          >
            WhatsApp-first rural micro-freight pooling. Choose how you want to
            enter the live corridor:
          </p>
        </div>

        {/* Two High-Contrast Role Cards: Seller vs Driver */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Seller / Farmer Card */}
          <button
            type="button"
            onClick={() => onSelectRole('seller')}
            className={`group flex cursor-pointer flex-col justify-between rounded-[26px] border-2 p-6 text-left transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.99] ${
              isDark
                ? 'border-emerald-400/25 bg-[#121E18] hover:border-emerald-400 shadow-[0_14px_36px_rgba(0,0,0,0.35)]'
                : 'border-[#1B6B46]/22 bg-white hover:border-[#1B6B46] shadow-[0_14px_36px_rgba(24,38,31,0.08)]'
            }`}
          >
            <div>
              <div className="mb-4 flex items-center justify-between">
                <div className="flex h-13 w-13 items-center justify-center rounded-2xl bg-[#1B6B46]/12 text-[#1B6B46]">
                  <Sprout className="h-7 w-7 stroke-[2.2]" />
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wider ${
                    isDark
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-[#1B6B46]/10 text-[#1B6B46]'
                  }`}
                >
                  Farmer / Seller
                </span>
              </div>

              <h2 className="font-display text-xl font-extrabold tracking-tight">
                I am a Seller
              </h2>
              <p
                className={`mt-1.5 text-[13px] leading-relaxed ${
                  isDark ? 'text-emerald-100/75' : 'text-[#52635A]'
                }`}
              >
                Speak in English, Hindi, or Odia using your mic to pool produce
                onto an empty returning mini-truck and cut fare by 50–70%.
              </p>

              <div className="mt-4 flex flex-wrap gap-1.5">
                <span
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold ${
                    isDark
                      ? 'bg-white/8 text-emerald-200'
                      : 'bg-[#FAF8F4] text-[#18261F] border border-[#1B6B46]/12'
                  }`}
                >
                  <Mic className="h-3 w-3 text-[#1B6B46]" />
                  Voice + Playback
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold ${
                    isDark
                      ? 'bg-white/8 text-emerald-200'
                      : 'bg-[#FAF8F4] text-[#18261F] border border-[#1B6B46]/12'
                  }`}
                >
                  Dynamic Split Fare
                </span>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between rounded-2xl bg-[#1B6B46] px-4 py-3 text-[13.5px] font-extrabold text-[#FAF8F4] transition-colors group-hover:bg-[#145335]">
              <span>Continue as Seller</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </div>
          </button>

          {/* Driver Card */}
          <button
            type="button"
            onClick={() => onSelectRole('driver')}
            className={`group flex cursor-pointer flex-col justify-between rounded-[26px] border-2 p-6 text-left transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.99] ${
              isDark
                ? 'border-amber-400/25 bg-[#121E18] hover:border-amber-400 shadow-[0_14px_36px_rgba(0,0,0,0.35)]'
                : 'border-[#D97706]/25 bg-white hover:border-[#D97706] shadow-[0_14px_36px_rgba(24,38,31,0.08)]'
            }`}
          >
            <div>
              <div className="mb-4 flex items-center justify-between">
                <div className="flex h-13 w-13 items-center justify-center rounded-2xl bg-[#D97706]/14 text-[#D97706]">
                  <Truck className="h-7 w-7 stroke-[2.2]" />
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wider ${
                    isDark
                      ? 'bg-amber-500/20 text-amber-300'
                      : 'bg-[#D97706]/12 text-[#B45309]'
                  }`}
                >
                  Mini-Truck Driver
                </span>
              </div>

              <h2 className="font-display text-xl font-extrabold tracking-tight">
                I am a Driver
              </h2>
              <p
                className={`mt-1.5 text-[13px] leading-relaxed ${
                  isDark ? 'text-emerald-100/75' : 'text-[#52635A]'
                }`}
              >
                Turn empty return trips into bonus cash. View road-snapped
                detours, perishable priority stops, and confirm pickups in one
                tap.
              </p>

              <div className="mt-4 flex flex-wrap gap-1.5">
                <span
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold ${
                    isDark
                      ? 'bg-white/8 text-amber-200'
                      : 'bg-[#FAF8F4] text-[#18261F] border border-[#D97706]/18'
                  }`}
                >
                  <Route className="h-3 w-3 text-[#D97706]" />
                  Real Road Detours
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold ${
                    isDark
                      ? 'bg-white/8 text-amber-200'
                      : 'bg-[#FAF8F4] text-[#18261F] border border-[#D97706]/18'
                  }`}
                >
                  One-Tap +₹ Bonus
                </span>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between rounded-2xl bg-[#D97706] px-4 py-3 text-[13.5px] font-extrabold text-white transition-colors group-hover:bg-[#B45309]">
              <span>Continue as Driver</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </div>
          </button>
        </div>

        <p
          className={`mt-5 text-center text-[11.5px] font-semibold ${
            isDark ? 'text-emerald-200/55' : 'text-[#52635A]'
          }`}
        >
          You can switch between Seller and Driver anytime from the top bar.
        </p>
      </div>
    </div>
  );
}
