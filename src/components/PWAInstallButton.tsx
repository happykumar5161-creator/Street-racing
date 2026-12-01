import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="min-h-[44px] px-3.5 flex items-center gap-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-4 h-4" />
        <span>Install App</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="min-h-[44px] px-3.5 flex items-center gap-2 rounded-lg bg-neutral-950/85 border border-white/15 text-neutral-200 hover:text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-4 h-4 text-emerald-400" />
        <span className="hidden sm:inline">Mobile App</span>
        <span className="sm:hidden">Install</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-neutral-950 border border-white/15 p-5 shadow-2xl">
            <h3 className="font-display text-lg font-bold text-white">
              {isIOS ? 'Install on iPhone / iPad' : 'Install on Android Phone'}
            </h3>
            {isIOS ? (
              <p className="mt-2 text-xs text-neutral-300 leading-relaxed">
                1. Open this game in <strong>Safari</strong>.
                <br />
                2. Tap the <strong>Share</strong> button and choose{' '}
                <strong>Add to Home Screen</strong> to play fullscreen.
              </p>
            ) : (
              <p className="mt-2 text-xs text-neutral-300 leading-relaxed">
                1. Open this game directly in <strong>Google Chrome</strong> (if you are inside a
                preview frame, open the shared link in a full Chrome tab).
                <br />
                2. Tap Chrome&apos;s menu (<strong>⋮</strong>) and choose{' '}
                <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                <br />
                3. It installs onto your Android phone as a fullscreen landscape app and caches for
                offline play.
              </p>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-4 w-full min-h-[44px] rounded-lg bg-amber-500 text-neutral-950 text-xs font-bold cursor-pointer"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};
