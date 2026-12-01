import React from 'react';
import { Home, Play, RotateCcw } from 'lucide-react';
import {
  GameSettings,
  GraphicsQuality,
  WEATHER_CONFIGS,
  WeatherPreset,
} from '../types/game';

interface PauseModalProps {
  settings: GameSettings;
  onUpdateSettings: (next: Partial<GameSettings>) => void;
  onResume: () => void;
  onRestart: () => void;
  onExitGarage: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  settings,
  onUpdateSettings,
  onResume,
  onRestart,
  onExitGarage,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-md bg-neutral-950 border border-white/15 rounded-2xl p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="font-display text-2xl font-bold text-white">Race Paused</h2>
            <p className="text-xs text-neutral-400">Adjust graphics, weather, or controls</p>
          </div>
        </div>

        <div className="space-y-4 mb-6">
          <div>
            <div className="text-xs text-neutral-400 mb-1.5">Graphics Preset</div>
            <div className="grid grid-cols-4 gap-1 bg-neutral-900 p-1 rounded-lg">
              {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onUpdateSettings({ graphics: q })}
                  className={`py-2 rounded-md text-xs font-medium capitalize transition-colors cursor-pointer ${
                    settings.graphics === q
                      ? 'bg-amber-500 text-neutral-950'
                      : 'text-neutral-300 hover:text-white'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-xs text-neutral-400 mb-1.5">Weather & Lighting</div>
            <div className="grid grid-cols-2 gap-1.5 bg-neutral-900 p-1 rounded-lg">
              {(Object.keys(WEATHER_CONFIGS) as WeatherPreset[]).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => onUpdateSettings({ weather: w })}
                  className={`py-2 px-3 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    settings.weather === w
                      ? 'bg-amber-500 text-neutral-950'
                      : 'text-neutral-300 hover:text-white'
                  }`}
                >
                  {WEATHER_CONFIGS[w].label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={() => onUpdateSettings({ motionBlur: !settings.motionBlur })}
              className="min-h-[44px] px-3 rounded-lg bg-neutral-900 border border-white/10 text-xs font-medium text-neutral-200 flex items-center justify-between cursor-pointer"
            >
              <span>Motion Blur</span>
              <span className={settings.motionBlur ? 'text-amber-400' : 'text-neutral-500'}>
                {settings.motionBlur ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onUpdateSettings({ audioEnabled: !settings.audioEnabled })}
              className="min-h-[44px] px-3 rounded-lg bg-neutral-900 border border-white/10 text-xs font-medium text-neutral-200 flex items-center justify-between cursor-pointer"
            >
              <span>Sound FX</span>
              <span className={settings.audioEnabled ? 'text-amber-400' : 'text-neutral-500'}>
                {settings.audioEnabled ? 'On' : 'Off'}
              </span>
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="min-h-[46px] w-full rounded-lg bg-amber-500 hover:bg-amber-400 text-neutral-950 font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Resume Race</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onRestart}
              className="min-h-[44px] rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-white/15 text-neutral-100 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Restart</span>
            </button>

            <button
              type="button"
              onClick={onExitGarage}
              className="min-h-[44px] rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-white/15 text-neutral-100 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Home className="w-4 h-4" />
              <span>Garage</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
