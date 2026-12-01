import React, { useEffect, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Flame,
  Megaphone,
  Pause,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CameraMode, GameSettings, HudTelemetry, InputState } from '../types/game';

interface RaceHUDProps {
  hud: HudTelemetry;
  settings: GameSettings;
  onInput: (partial: Partial<InputState>) => void;
  onCycleCamera: () => void;
  onPause: () => void;
  onToggleAudio: () => void;
}

const CAMERA_LABELS: Record<CameraMode, string> = {
  chase: 'Chase',
  far: 'Far Cam',
  cockpit: 'Cockpit',
  bumper: 'Bumper',
};

export const RaceHUD: React.FC<RaceHUDProps> = ({
  hud,
  settings,
  onInput,
  onCycleCamera,
  onPause,
  onToggleAudio,
}) => {
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  useEffect(() => {
    const hasTouch =
      'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 1024;
    setIsTouchDevice(hasTouch);
  }, []);

  const showTouch =
    settings.showTouchControls === 'always' ||
    (settings.showTouchControls === 'auto' && isTouchDevice);

  const rpmPercent = Math.min(100, Math.max(8, ((hud.rpm - 900) / 6700) * 100));

  const bindHoldButton = (key: keyof InputState) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      onInput({ [key]: true });
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      onInput({ [key]: false });
    },
    onPointerCancel: () => onInput({ [key]: false }),
    onLostPointerCapture: () => onInput({ [key]: false }),
  });

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-5">
      {/* Top HUD Bar */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Score, Distance, Integrity */}
        <div className="pointer-events-auto bg-neutral-950/80 border border-white/15 rounded-xl px-3.5 py-2 flex items-center gap-4 sm:gap-5">
          <div>
            <div className="text-[10px] text-neutral-400 font-medium">SCORE</div>
            <div className="font-display font-bold text-lg sm:text-xl text-white font-mono-tabular leading-tight">
              {hud.score.toLocaleString()}
            </div>
          </div>
          <div className="h-7 w-px bg-white/10" />
          <div>
            <div className="text-[10px] text-neutral-400 font-medium">DISTANCE</div>
            <div className="font-display font-semibold text-base sm:text-lg text-neutral-100 font-mono-tabular leading-tight">
              {hud.distanceKm.toFixed(2)} <span className="text-xs text-neutral-400">km</span>
            </div>
          </div>
          <div className="hidden sm:block h-7 w-px bg-white/10" />
          <div className="hidden sm:block">
            <div className="text-[10px] text-neutral-400 font-medium">NEAR MISS</div>
            <div className="font-display font-semibold text-base sm:text-lg text-amber-400 font-mono-tabular leading-tight">
              {hud.nearMissCount}
              {hud.comboMultiplier > 1 && (
                <span className="text-xs text-white ml-1.5">{hud.comboMultiplier}x</span>
              )}
            </div>
          </div>
          <div className="h-7 w-px bg-white/10" />
          <div className="w-20 sm:w-24">
            <div className="flex items-center justify-between text-[10px] text-neutral-400 mb-1">
              <span>HULL</span>
              <span className="font-mono-tabular text-neutral-200">{hud.health}%</span>
            </div>
            <div className="h-1.5 bg-neutral-800 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-150 ${
                  hud.health > 50
                    ? 'bg-emerald-500'
                    : hud.health > 25
                      ? 'bg-amber-500'
                      : 'bg-red-500'
                }`}
                style={{ width: `${hud.health}%` }}
              />
            </div>
          </div>
        </div>

        {/* Center Near-Miss / Event Callout */}
        {hud.lastEventText && (
          <div className="hidden md:flex flex-col items-center bg-neutral-950/85 border border-amber-500/50 rounded-lg px-4 py-1.5">
            <span className="font-display font-bold text-sm text-amber-400 tracking-wide">
              {hud.lastEventText}
            </span>
            {hud.lastEventPoints > 0 && (
              <span className="font-mono-tabular text-xs text-white">
                +{hud.lastEventPoints} PTS · +14% NITRO
              </span>
            )}
          </div>
        )}

        {/* Top-Right: Camera, Sound, Pause */}
        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onCycleCamera}
            className="min-h-[44px] px-3.5 flex items-center gap-2 rounded-lg bg-neutral-950/80 border border-white/15 text-xs font-medium text-neutral-100 hover:bg-neutral-900 active:bg-neutral-800 transition-colors cursor-pointer"
          >
            <Camera className="w-4 h-4 text-amber-400" />
            <span className="hidden sm:inline whitespace-nowrap">
              {CAMERA_LABELS[hud.cameraMode]}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleAudio}
            aria-label={settings.audioEnabled ? 'Mute sound' : 'Unmute sound'}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg bg-neutral-950/80 border border-white/15 text-neutral-100 hover:bg-neutral-900 transition-colors cursor-pointer"
          >
            {settings.audioEnabled ? (
              <Volume2 className="w-4 h-4" />
            ) : (
              <VolumeX className="w-4 h-4 text-neutral-400" />
            )}
          </button>

          <button
            type="button"
            onClick={onPause}
            aria-label="Pause race"
            className="min-w-[44px] min-h-[44px] px-3 flex items-center justify-center gap-1.5 rounded-lg bg-neutral-950/80 border border-white/15 text-xs font-medium text-neutral-100 hover:bg-neutral-900 transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4" />
            <span className="hidden sm:inline">Pause</span>
          </button>
        </div>
      </div>

      {/* Mobile Event Banner */}
      {hud.lastEventText && (
        <div className="md:hidden self-center bg-neutral-950/85 border border-amber-500/50 rounded-lg px-3.5 py-1 text-center">
          <span className="font-display font-bold text-xs text-amber-400">
            {hud.lastEventText}
            {hud.lastEventPoints > 0 ? ` +${hud.lastEventPoints}` : ''}
          </span>
        </div>
      )}

      {/* Bottom Zone: Touch Controls + Digital Speedometer Cluster */}
      <div className="flex items-end justify-between gap-4 mt-auto">
        {/* Left Touch Steering + Horn */}
        {showTouch ? (
          <div className="pointer-events-auto flex items-end gap-2.5">
            <button
              type="button"
              aria-label="Steer left"
              {...bindHoldButton('steerLeft')}
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-neutral-950/80 border border-white/20 active:bg-amber-500 active:text-neutral-950 flex items-center justify-center text-white transition-colors"
            >
              <ChevronLeft className="w-9 h-9" />
            </button>
            <button
              type="button"
              aria-label="Steer right"
              {...bindHoldButton('steerRight')}
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-neutral-950/80 border border-white/20 active:bg-amber-500 active:text-neutral-950 flex items-center justify-center text-white transition-colors"
            >
              <ChevronRight className="w-9 h-9" />
            </button>
            <button
              type="button"
              aria-label="Horn"
              {...bindHoldButton('horn')}
              className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-neutral-950/80 border border-white/20 active:bg-amber-400 active:text-neutral-950 flex items-center justify-center text-amber-400 transition-colors"
            >
              <Megaphone className="w-5 h-5" />
            </button>
          </div>
        ) : (
          <div className="hidden lg:flex items-center gap-3 bg-neutral-950/75 border border-white/10 rounded-lg px-3 py-2 text-[11px] text-neutral-300">
            <span>WASD / Arrows: Drive</span>
            <span aria-hidden="true">·</span>
            <span>Shift: Nitro</span>
            <span aria-hidden="true">·</span>
            <span>C: Camera</span>
            <span aria-hidden="true">·</span>
            <span>H: Horn</span>
          </div>
        )}

        {/* Center/Bottom Speedometer & Nitro Cluster */}
        <div className="mx-auto sm:mx-0 bg-neutral-950/85 border border-white/15 rounded-xl px-4 py-2.5 flex items-center gap-4 min-w-[215px]">
          <div className="flex items-baseline gap-1.5">
            <span className="font-display font-bold text-3xl sm:text-4xl text-white font-mono-tabular leading-none">
              {hud.speedKmh}
            </span>
            <span className="text-[11px] text-neutral-400 font-medium">KM/H</span>
          </div>

          <div className="flex flex-col items-center justify-center w-9 h-9 rounded-lg bg-neutral-900 border border-white/15">
            <span className="text-[9px] text-neutral-400 leading-none">GEAR</span>
            <span className="font-display font-bold text-base text-amber-400 leading-tight">
              {hud.gear}
            </span>
          </div>

          <div className="flex-1 min-w-[80px] space-y-1.5">
            <div>
              <div className="flex justify-between text-[10px] text-neutral-400 mb-0.5">
                <span>RPM</span>
                <span className="font-mono-tabular">{hud.rpm}</span>
              </div>
              <div className="h-1.5 bg-neutral-800 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-75 ${
                    rpmPercent > 85 ? 'bg-red-500' : 'bg-amber-400'
                  }`}
                  style={{ width: `${rpmPercent}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-[10px] text-neutral-400 mb-0.5">
                <span>NITRO</span>
                <span className="font-mono-tabular text-sky-400">{hud.nitro}%</span>
              </div>
              <div className="h-1.5 bg-neutral-800 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-75 ${
                    hud.isNitroActive ? 'bg-cyan-300' : 'bg-sky-500'
                  }`}
                  style={{ width: `${hud.nitro}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Touch Pedals + Nitro */}
        {showTouch && (
          <div className="pointer-events-auto flex items-end gap-2.5">
            <button
              type="button"
              aria-label="Nitro boost"
              {...bindHoldButton('nitro')}
              className={`w-14 h-14 sm:w-16 sm:h-16 rounded-xl border flex flex-col items-center justify-center gap-0.5 font-display font-bold text-[11px] transition-colors ${
                hud.isNitroActive
                  ? 'bg-sky-400 border-white text-neutral-950'
                  : 'bg-neutral-950/80 border-sky-500/45 text-sky-400 active:bg-sky-400 active:text-neutral-950'
              }`}
            >
              <Flame className="w-5 h-5" />
              <span>NOS</span>
            </button>

            <button
              type="button"
              aria-label="Brake"
              {...bindHoldButton('brake')}
              className="w-14 h-16 sm:w-16 sm:h-20 rounded-xl bg-neutral-950/80 border border-red-500/45 active:bg-red-500 active:text-white flex items-center justify-center font-display font-bold text-xs text-red-400 transition-colors"
            >
              BRAKE
            </button>

            <button
              type="button"
              aria-label="Accelerate"
              {...bindHoldButton('throttle')}
              className="w-16 h-20 sm:w-20 sm:h-24 rounded-xl bg-neutral-950/80 border border-emerald-500/50 active:bg-emerald-500 active:text-neutral-950 flex items-center justify-center font-display font-bold text-sm text-emerald-400 transition-colors"
            >
              GAS
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
