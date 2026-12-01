import React, { useState } from 'react';
import {
  Play,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  ChevronDown,
  ChevronUp,
  Sun,
  CloudRain,
  Moon,
  Sunset,
} from 'lucide-react';
import {
  CAR_ROSTER,
  CarSpec,
  GameSettings,
  GraphicsQuality,
  PAINT_OPTIONS,
  PaintOption,
  WEATHER_CONFIGS,
  WeatherPreset,
} from '../types/game';
import { PWAInstallButton } from './PWAInstallButton';

interface GarageScreenProps {
  selectedCar: CarSpec;
  selectedPaint: PaintOption;
  settings: GameSettings;
  bestScore: number;
  onSelectCar: (car: CarSpec) => void;
  onSelectPaint: (paint: PaintOption) => void;
  onUpdateSettings: (next: Partial<GameSettings>) => void;
  onStartRace: () => void;
}

const WEATHER_ICONS: Record<WeatherPreset, React.ReactNode> = {
  golden_hour: <Sunset className="w-4 h-4" />,
  noon_sun: <Sun className="w-4 h-4" />,
  monsoon: <CloudRain className="w-4 h-4" />,
  night: <Moon className="w-4 h-4" />,
};

export const GarageScreen: React.FC<GarageScreenProps> = ({
  selectedCar,
  selectedPaint,
  settings,
  bestScore,
  onSelectCar,
  onSelectPaint,
  onUpdateSettings,
  onStartRace,
}) => {
  const [showSettings, setShowSettings] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4 sm:p-6">
      {/* Top Bar: Clean 3-Zone Header */}
      <header className="pointer-events-auto flex items-center justify-between gap-6">
        <div className="flex flex-col">
          <h1 className="font-display text-xl sm:text-3xl font-bold tracking-tight text-white whitespace-nowrap">
            INDIAN STREET RACING
          </h1>
          <div className="flex items-center gap-2 text-xs text-neutral-300">
            <span>NH-48 Expressway</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">Best {bestScore.toLocaleString()}</span>
          </div>
        </div>

        {/* Weather Quick Selector */}
        <div className="hidden md:flex items-center gap-1 bg-neutral-950/85 border border-white/15 rounded-lg p-1">
          {(Object.keys(WEATHER_CONFIGS) as WeatherPreset[]).map((key) => {
            const active = settings.weather === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onUpdateSettings({ weather: key })}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-amber-500 text-neutral-950'
                    : 'text-neutral-300 hover:text-white hover:bg-white/10'
                }`}
              >
                {WEATHER_ICONS[key]}
                <span>{WEATHER_CONFIGS[key].label}</span>
              </button>
            );
          })}
        </div>

        {/* Utility Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton />
          <button
            type="button"
            onClick={() => onUpdateSettings({ audioEnabled: !settings.audioEnabled })}
            aria-label={settings.audioEnabled ? 'Mute sound' : 'Unmute sound'}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg bg-neutral-950/85 border border-white/15 text-neutral-200 hover:text-white hover:bg-neutral-900 transition-colors cursor-pointer"
          >
            {settings.audioEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
          </button>
          <button
            type="button"
            onClick={() => setShowSettings((prev) => !prev)}
            className="min-h-[44px] px-4 flex items-center gap-2 rounded-lg bg-neutral-950/85 border border-white/15 text-xs sm:text-sm font-medium text-neutral-200 hover:text-white hover:bg-neutral-900 transition-colors whitespace-nowrap cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Graphics</span>
          </button>
        </div>
      </header>

      {/* Compact Graphics & Weather Settings Drawer */}
      {showSettings && (
        <div className="pointer-events-auto self-end mt-2 w-full max-w-sm bg-neutral-950/95 border border-white/15 rounded-xl p-4 shadow-2xl">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-sm font-semibold text-white">Display & Performance</h2>
            <button
              type="button"
              onClick={() => setShowSettings(false)}
              className="text-xs text-neutral-400 hover:text-white px-2 py-1 cursor-pointer"
            >
              Close
            </button>
          </div>

          <div className="space-y-3">
            <div>
              <div className="text-xs text-neutral-400 mb-1.5">Graphics Quality</div>
              <div className="grid grid-cols-4 gap-1 bg-neutral-900 p-1 rounded-lg">
                {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => onUpdateSettings({ graphics: q })}
                    className={`py-1.5 rounded-md text-xs font-medium capitalize transition-colors cursor-pointer ${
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

            <div className="md:hidden">
              <div className="text-xs text-neutral-400 mb-1.5">Highway Weather</div>
              <div className="grid grid-cols-2 gap-1 bg-neutral-900 p-1 rounded-lg">
                {(Object.keys(WEATHER_CONFIGS) as WeatherPreset[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onUpdateSettings({ weather: key })}
                    className={`py-1.5 px-2 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      settings.weather === key
                        ? 'bg-amber-500 text-neutral-950'
                        : 'text-neutral-300 hover:text-white'
                    }`}
                  >
                    {WEATHER_ICONS[key]}
                    <span>{WEATHER_CONFIGS[key].label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-xs text-neutral-300">High-Speed Motion Blur</span>
              <button
                type="button"
                onClick={() => onUpdateSettings({ motionBlur: !settings.motionBlur })}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  settings.motionBlur
                    ? 'bg-amber-500 text-neutral-950'
                    : 'bg-neutral-800 text-neutral-300'
                }`}
              >
                {settings.motionBlur ? 'Enabled' : 'Off'}
              </button>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-xs text-neutral-300">On-Screen Touch Controls</span>
              <div className="flex gap-1 bg-neutral-900 p-1 rounded-lg">
                {(['auto', 'always', 'off'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onUpdateSettings({ showTouchControls: mode })}
                    className={`px-2.5 py-1 rounded text-xs font-medium capitalize cursor-pointer ${
                      settings.showTouchControls === mode
                        ? 'bg-amber-500 text-neutral-950'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Unified Collapsible Bottom Garage Dock */}
      <div className="pointer-events-auto flex flex-col items-center w-full mt-auto">
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className="mb-1.5 px-3 py-1 rounded-t-lg bg-neutral-950/85 border border-b-0 border-white/15 text-xs font-medium text-neutral-300 hover:text-white flex items-center gap-1.5 cursor-pointer"
        >
          {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>{dockCollapsed ? 'Show Garage' : 'Hide Garage'}</span>
        </button>

        {!dockCollapsed && (
          <div className="w-full max-w-5xl bg-neutral-950/90 border border-white/15 rounded-xl p-3 sm:p-4 shadow-2xl">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              {/* Car Roster Selector */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {CAR_ROSTER.map((car) => {
                    const active = car.id === selectedCar.id;
                    return (
                      <button
                        key={car.id}
                        type="button"
                        onClick={() => onSelectCar(car)}
                        className={`px-3.5 py-2 rounded-lg text-left transition-colors shrink-0 cursor-pointer border ${
                          active
                            ? 'bg-white/12 border-amber-500 text-white'
                            : 'bg-neutral-900/70 border-white/10 text-neutral-400 hover:text-white hover:border-white/25'
                        }`}
                      >
                        <div className="font-display text-sm font-semibold whitespace-nowrap">
                          {car.name}
                        </div>
                        <div className="text-[11px] text-neutral-400 whitespace-nowrap">
                          {car.topSpeedKmh} km/h · {car.bodyStyle.toUpperCase()}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Paint Finishes */}
                <div className="flex items-center gap-2.5 mt-2.5 flex-wrap">
                  <span className="text-xs text-neutral-400">{selectedPaint.name}</span>
                  <div className="flex items-center gap-2">
                    {PAINT_OPTIONS.map((paint) => {
                      const active = paint.id === selectedPaint.id;
                      return (
                        <button
                          key={paint.id}
                          type="button"
                          aria-label={paint.name}
                          onClick={() => onSelectPaint(paint)}
                          style={{ backgroundColor: paint.hex }}
                          className={`w-7 h-7 rounded-full transition-transform cursor-pointer border-2 ${
                            active
                              ? 'border-white scale-110'
                              : 'border-white/25 hover:scale-105'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Car Telemetry Specs */}
              <div className="grid grid-cols-4 gap-3 lg:w-72 shrink-0 border-t lg:border-t-0 lg:border-l border-white/10 pt-2.5 lg:pt-0 lg:pl-4">
                {(
                  [
                    ['Speed', selectedCar.stats.speed],
                    ['Accel', selectedCar.stats.acceleration],
                    ['Grip', selectedCar.stats.handling],
                    ['Brake', selectedCar.stats.braking],
                  ] as const
                ).map(([label, val]) => (
                  <div key={label} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-[11px] text-neutral-400">
                      <span>{label}</span>
                      <span className="font-mono-tabular text-neutral-200">{val}</span>
                    </div>
                    <div className="h-1.5 bg-neutral-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-amber-500 rounded-full"
                        style={{ width: `${val}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Primary CTA */}
              <div className="flex items-center justify-end shrink-0">
                <button
                  type="button"
                  onClick={onStartRace}
                  className="w-full lg:w-auto min-h-[48px] px-7 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-neutral-950 font-display font-bold text-base tracking-wide flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Play className="w-5 h-5 fill-current" />
                  <span>START RACE</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
