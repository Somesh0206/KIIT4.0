import { useState } from 'react';
import { Eye, EyeOff, Lock, ShieldCheck, X } from 'lucide-react';
import { loginAdmin } from '../utils/dbClient';

interface AdminLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  isDark: boolean;
  onLoginSuccess: (token: string) => void;
}

export function AdminLoginModal({
  isOpen,
  onClose,
  isDark,
  onLoginSuccess,
}: AdminLoginModalProps) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    const res = await loginAdmin(username, password);
    setSubmitting(false);

    if (res.ok && res.token) {
      setPassword('');
      onLoginSuccess(res.token);
      onClose();
      return;
    }

    setError(res.error ?? 'Invalid admin credentials.');
  };

  const inputClass = isDark
    ? 'w-full rounded-xl border border-emerald-400/25 bg-[#0E1713] px-3 py-2 text-sm font-medium text-[#ECFDF5] placeholder:text-emerald-200/40 focus:border-emerald-400 focus:outline-none'
    : 'w-full rounded-xl border border-[#1B6B46]/25 bg-white px-3 py-2 text-sm font-medium text-[#18261F] placeholder:text-[#52635A]/65 focus:border-[#1B6B46] focus:outline-none';

  return (
    <div
      className="fixed inset-0 z-[2100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Admin Login"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`animate-card-pop w-full max-w-[390px] overflow-hidden rounded-3xl border shadow-2xl ${
          isDark
            ? 'border-emerald-400/25 bg-[#121E18] text-[#ECFDF5]'
            : 'border-[#1B6B46]/25 bg-[#FAF8F4] text-[#18261F]'
        }`}
      >
        <div
          className={`flex items-center justify-between px-5 py-3.5 text-white ${
            isDark ? 'bg-[#0D2B1D]' : 'bg-[#18261F]'
          }`}
        >
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-amber-300" />
            <div>
              <h2 className="font-display text-[15px] font-extrabold leading-tight">
                Admin Login
              </h2>
              <p className="text-[11px] opacity-80">
                Restricted Database Access (Sellers & Drivers)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3 p-5">
          <div>
            <label className="mb-1 block text-xs font-bold opacity-85">
              Admin Username
            </label>
            <input
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="admin"
              className={inputClass}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold opacity-85">
              Admin Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
                className={`${inputClass} pr-10`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((p) => !p)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer opacity-70 hover:opacity-100"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-red-400/35 bg-red-500/12 px-3 py-2 text-xs font-bold text-red-600 dark:text-red-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || !password}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#1B6B46] py-2.5 text-sm font-extrabold text-[#FAF8F4] shadow-sm transition-colors hover:bg-[#145335] disabled:opacity-50"
          >
            <Lock className="h-4 w-4" />
            <span>{submitting ? 'Verifying…' : 'Unlock Admin Database'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
