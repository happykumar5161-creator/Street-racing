import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCw } from 'lucide-react';
import { RacingEngine } from './game/RacingEngine';
import {
  CAR_ROSTER,
  CarSpec,
  GamePhase,
  GameSettings,
  HudTelemetry,
  PAINT_OPTIONS,
  PaintOption,
} from './types/game';
import { GarageScreen } from './components/GarageScreen';
import { RaceHUD } from './components/RaceHUD';
import { PauseModal } from './components/PauseModal';
import { GameOverModal } from './components/GameOverModal';

const STORAGE_BEST_KEY = 'isr_best_score_v1';

function getInitialSettings(): GameSettings {
  const isNarrowMobile = typeof window !== 'undefined' && window.innerWidth < 900;
  return {
    graphics: isNarrowMobile ? 'medium' : 'high',
    weather: 'golden_hour',
    audioEnabled: true,
    motionBlur: true,
    showTouchControls: 'auto',
  };
}

const INITIAL_HUD: HudTelemetry = {
  speedKmh: 0,
  rpm: 900,
  gear: 'N',
  nitro: 100,
  isNitroActive: false,
  distanceKm: 0,
  score: 0,
  nearMissCount: 0,
  comboMultiplier: 1,
  lastEventText: null,
  lastEventPoints: 0,
  health: 100,
  topSpeedReached: 0,
  cameraMode: 'chase',
  fps: 60,
  isHeadlightsOn: false,
};

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class GameErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(err: Error): ErrorBoundaryState {
    return { hasError: true, message: err?.message || 'Unexpected rendering error.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 flex items-center justify-center bg-neutral-950 p-6 text-center">
          <div className="max-w-md space-y-3 bg-neutral-900 border border-white/15 rounded-2xl p-6">
            <h2 className="font-display text-xl font-bold text-white">Unable to Start 3D Engine</h2>
            <p className="text-xs text-neutral-400">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-lg bg-amber-500 text-neutral-950 font-semibold text-sm cursor-pointer"
            >
              Reload Game
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function StreetRacingApp() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RacingEngine | null>(null);

  const [phase, setPhase] = useState<GamePhase>('garage');
  const phaseRef = useRef<GamePhase>('garage');
  const [selectedCar, setSelectedCar] = useState<CarSpec>(CAR_ROSTER[0]);
  const [selectedPaint, setSelectedPaint] = useState<PaintOption>(PAINT_OPTIONS[0]);
  const [settings, setSettings] = useState<GameSettings>(getInitialSettings);
  const [hud, setHud] = useState<HudTelemetry>(INITIAL_HUD);
  const [bestScore, setBestScore] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(STORAGE_BEST_KEY) || 0);
    } catch {
      return 0;
    }
  });
  const [initError, setInitError] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [dismissPortraitHint, setDismissPortraitHint] = useState(false);
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  // Orientation check for 16:9 widescreen Android recommendation
  useEffect(() => {
    const checkOrientation = () => {
      setIsPortraitMobile(window.innerWidth < 640 && window.innerHeight > window.innerWidth);
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    return () => window.removeEventListener('resize', checkOrientation);
  }, []);

  // Initialize Three.js RacingEngine once inside dedicated container
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const initialSettings = getInitialSettings();
    let engine: RacingEngine | null = null;

    try {
      engine = new RacingEngine(
        container,
        initialSettings,
        (nextHud) => {
          setHud(nextHud);
        },
        (finalHud) => {
          setPhase('gameover');
          setBestScore((prev) => {
            const nextBest = Math.max(prev, finalHud.score);
            try {
              localStorage.setItem(STORAGE_BEST_KEY, String(nextBest));
            } catch {
              // ignore storage errors
            }
            return nextBest;
          });
        },
        () => {
          setContextLost(true);
        },
      );
      engineRef.current = engine;
    } catch (err) {
      setInitError(
        err instanceof Error
          ? err.message
          : 'WebGL 3D graphics could not be initialized on this browser.',
      );
    }

    return () => {
      engine?.dispose();
      engineRef.current = null;
    };
  }, []);

  // Keyboard controls
  useEffect(() => {
    const handleKey = (isDown: boolean) => (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;

      const code = e.code;
      if (
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'Space'
      ) {
        e.preventDefault();
      }

      if (code === 'KeyW' || code === 'ArrowUp') {
        engine.setInput({ throttle: isDown });
      } else if (code === 'KeyS' || code === 'ArrowDown' || code === 'Space') {
        engine.setInput({ brake: isDown });
      } else if (code === 'KeyA' || code === 'ArrowLeft') {
        engine.setInput({ steerLeft: isDown });
      } else if (code === 'KeyD' || code === 'ArrowRight') {
        engine.setInput({ steerRight: isDown });
      } else if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyN') {
        engine.setInput({ nitro: isDown });
      } else if (code === 'KeyH') {
        engine.setInput({ horn: isDown });
      } else if (isDown && code === 'KeyC' && phaseRef.current === 'racing') {
        engine.cycleCamera();
      } else if (isDown && (code === 'Escape' || code === 'KeyP')) {
        if (phaseRef.current === 'racing') {
          engine.setPhase('paused');
          setPhase('paused');
        } else if (phaseRef.current === 'paused') {
          engine.setPhase('racing');
          setPhase('racing');
        }
      }
    };

    const onKeyDown = handleKey(true);
    const onKeyUp = handleKey(false);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const handleSelectCar = useCallback(
    (car: CarSpec) => {
      setSelectedCar(car);
      engineRef.current?.setCarAndPaint(car, selectedPaint);
    },
    [selectedPaint],
  );

  const handleSelectPaint = useCallback(
    (paint: PaintOption) => {
      setSelectedPaint(paint);
      engineRef.current?.setCarAndPaint(selectedCar, paint);
    },
    [selectedCar],
  );

  const handleUpdateSettings = useCallback((partial: Partial<GameSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...partial };
      engineRef.current?.updateSettings(next);
      return next;
    });
  }, []);

  const handleStartRace = useCallback(() => {
    try {
      const docEl = document.documentElement;
      if (docEl.requestFullscreen && window.innerWidth < 1024 && !document.fullscreenElement) {
        void docEl.requestFullscreen().catch(() => {});
      }
    } catch {
      // ignore fullscreen denial
    }
    engineRef.current?.startRace();
    setPhase('racing');
  }, []);

  const handlePause = useCallback(() => {
    engineRef.current?.setPhase('paused');
    setPhase('paused');
  }, []);

  const handleResume = useCallback(() => {
    engineRef.current?.unlockAudio();
    engineRef.current?.setPhase('racing');
    setPhase('racing');
  }, []);

  const handleExitGarage = useCallback(() => {
    engineRef.current?.setPhase('garage');
    setPhase('garage');
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden bg-neutral-950">
      {/* Isolated WebGL Viewport */}
      <div ref={canvasMountRef} className="fixed inset-0 w-full h-full" />

      {/* WebGL Error / Context Lost Fallback */}
      {(contextLost || initError) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950 p-6 text-center">
          <div className="max-w-sm space-y-3 bg-neutral-900 border border-white/15 rounded-2xl p-6">
            <h2 className="font-display text-xl font-bold text-white">
              {initError ? 'WebGL Graphics Unavailable' : 'Graphics Context Interrupted'}
            </h2>
            <p className="text-sm text-neutral-400">
              {initError ||
                'Your device temporarily suspended WebGL rendering. Reload to resume driving.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-lg bg-amber-500 text-neutral-950 font-semibold text-sm cursor-pointer"
            >
              Reload Game
            </button>
          </div>
        </div>
      )}

      {/* Garage & Car Selection */}
      {phase === 'garage' && !initError && (
        <GarageScreen
          selectedCar={selectedCar}
          selectedPaint={selectedPaint}
          settings={settings}
          bestScore={bestScore}
          onSelectCar={handleSelectCar}
          onSelectPaint={handleSelectPaint}
          onUpdateSettings={handleUpdateSettings}
          onStartRace={handleStartRace}
        />
      )}

      {/* Active Racing HUD */}
      {phase === 'racing' && !initError && (
        <RaceHUD
          hud={hud}
          settings={settings}
          onInput={(partial) => {
            engineRef.current?.unlockAudio();
            engineRef.current?.setInput(partial);
          }}
          onCycleCamera={() => engineRef.current?.cycleCamera()}
          onPause={handlePause}
          onToggleAudio={() => handleUpdateSettings({ audioEnabled: !settings.audioEnabled })}
        />
      )}

      {/* Pause Menu */}
      {phase === 'paused' && (
        <PauseModal
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onResume={handleResume}
          onRestart={handleStartRace}
          onExitGarage={handleExitGarage}
        />
      )}

      {/* Post-Run Game Over Summary */}
      {phase === 'gameover' && (
        <GameOverModal
          hud={hud}
          bestScore={bestScore}
          onRestart={handleStartRace}
          onExitGarage={handleExitGarage}
        />
      )}

      {/* Landscape Recommendation Toast on Portrait Phones */}
      {isPortraitMobile && !dismissPortraitHint && (
        <div className="fixed bottom-4 left-4 right-4 z-40 bg-neutral-950/95 border border-amber-500/40 rounded-xl p-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-neutral-200">
            <RotateCw className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Rotate to 16:9 landscape for the best Android racing view.</span>
          </div>
          <button
            type="button"
            onClick={() => setDismissPortraitHint(true)}
            className="text-xs font-semibold text-amber-400 px-2 py-1 shrink-0"
          >
            OK
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <GameErrorBoundary>
      <StreetRacingApp />
    </GameErrorBoundary>
  );
}
