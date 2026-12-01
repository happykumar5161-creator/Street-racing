import React from 'react';
import { Home, RotateCcw } from 'lucide-react';
import { HudTelemetry } from '../types/game';

interface GameOverModalProps {
  hud: HudTelemetry;
  bestScore: number;
  onRestart: () => void;
  onExitGarage: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  hud,
  bestScore,
  onRestart,
  onExitGarage,
}) => {
  const isNewRecord = hud.score >= bestScore && hud.score > 0;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-md bg-neutral-950 border border-white/15 rounded-2xl p-6 shadow-2xl">
        <div className="mb-5">
          <div className="text-xs font-medium text-red-400 mb-1">
            Vehicle Disabled · Run Complete
          </div>
          <h2 className="font-display text-3xl font-bold text-white">NH-48 Run Summary</h2>
          {isNewRecord && (
            <div className="mt-1 text-xs font-semibold text-amber-400">
              New Personal Best Score
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 mb-6">
          <div className="bg-neutral-900 border border-white/10 rounded-xl p-3">
            <div className="text-[11px] text-neutral-400">Final Score</div>
            <div className="font-display text-2xl font-bold text-amber-400 font-mono-tabular">
              {hud.score.toLocaleString()}
            </div>
          </div>
          <div className="bg-neutral-900 border border-white/10 rounded-xl p-3">
            <div className="text-[11px] text-neutral-400">Distance Driven</div>
            <div className="font-display text-2xl font-bold text-white font-mono-tabular">
              {hud.distanceKm.toFixed(2)} km
            </div>
          </div>
          <div className="bg-neutral-900 border border-white/10 rounded-xl p-3">
            <div className="text-[11px] text-neutral-400">Top Speed</div>
            <div className="font-display text-xl font-bold text-white font-mono-tabular">
              {hud.topSpeedReached} km/h
            </div>
          </div>
          <div className="bg-neutral-900 border border-white/10 rounded-xl p-3">
            <div className="text-[11px] text-neutral-400">Near Misses</div>
            <div className="font-display text-xl font-bold text-white font-mono-tabular">
              {hud.nearMissCount}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onExitGarage}
            className="min-h-[46px] rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-white/15 text-neutral-100 font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Garage</span>
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="min-h-[46px] rounded-lg bg-amber-500 hover:bg-amber-400 text-neutral-950 font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Race Again</span>
          </button>
        </div>
      </div>
    </div>
  );
};
