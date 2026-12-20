import { useEffect, useState } from 'react';

interface LoadingScreenProps {
  onComplete: () => void;
  durationMs?: number;
}

export function LoadingScreen({
  onComplete,
  durationMs = 1750,
}: LoadingScreenProps) {
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => {
      setFadingOut(true);
    }, Math.max(400, durationMs - 320));

    const doneTimer = window.setTimeout(() => {
      onComplete();
    }, durationMs);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [durationMs, onComplete]);

  return (
    <div
      onClick={onComplete}
      role="status"
      aria-label="Loading BackhaulPool"
      className={`fixed inset-0 z-[9999] flex h-[100dvh] w-screen cursor-pointer items-center justify-center bg-[#F9F8F3] transition-opacity duration-300 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <img
        src="/loading-screen.jpg"
        alt="BackhaulPool Loading"
        className="h-full max-h-[100dvh] w-auto max-w-full object-contain select-none"
      />
    </div>
  );
}
