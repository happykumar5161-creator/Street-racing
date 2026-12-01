export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';

export type WeatherPreset = 'golden_hour' | 'noon_sun' | 'monsoon' | 'night';

export type CameraMode = 'chase' | 'far' | 'cockpit' | 'bumper';

export type GamePhase = 'garage' | 'racing' | 'paused' | 'gameover';

export interface PaintOption {
  id: string;
  name: string;
  hex: string;
  metalness: number;
  roughness: number;
  clearcoat: number;
}

export interface CarSpec {
  id: string;
  name: string;
  subtitle: string;
  bodyStyle: 'hatchback' | 'sedan' | 'suv';
  topSpeedKmh: number;
  accelForce: number;
  brakeForce: number;
  handling: number;
  nitroPower: number;
  mass: number;
  dimensions: {
    width: number;
    height: number;
    length: number;
    wheelRadius: number;
    wheelWidth: number;
    wheelBase: number;
    trackWidth: number;
  };
  stats: {
    speed: number;
    acceleration: number;
    handling: number;
    braking: number;
  };
}

export interface GameSettings {
  graphics: GraphicsQuality;
  weather: WeatherPreset;
  audioEnabled: boolean;
  motionBlur: boolean;
  showTouchControls: 'auto' | 'always' | 'off';
}

export interface HudTelemetry {
  speedKmh: number;
  rpm: number;
  gear: string;
  nitro: number; // 0..100
  isNitroActive: boolean;
  distanceKm: number;
  score: number;
  nearMissCount: number;
  comboMultiplier: number;
  lastEventText: string | null;
  lastEventPoints: number;
  health: number; // 0..100
  topSpeedReached: number;
  cameraMode: CameraMode;
  fps: number;
  isHeadlightsOn: boolean;
}

export interface InputState {
  throttle: boolean;
  brake: boolean;
  steerLeft: boolean;
  steerRight: boolean;
  nitro: boolean;
  horn: boolean;
}

export const PAINT_OPTIONS: PaintOption[] = [
  {
    id: 'saffron',
    name: 'Saffron Sunset',
    hex: '#EA580C',
    metalness: 0.78,
    roughness: 0.22,
    clearcoat: 1.0,
  },
  {
    id: 'pearl_white',
    name: 'Himalayan Pearl',
    hex: '#F1F5F9',
    metalness: 0.35,
    roughness: 0.18,
    clearcoat: 1.0,
  },
  {
    id: 'racing_red',
    name: 'Sindoor Red',
    hex: '#DC2626',
    metalness: 0.72,
    roughness: 0.2,
    clearcoat: 1.0,
  },
  {
    id: 'electric_blue',
    name: 'Monsoon Blue',
    hex: '#1D4ED8',
    metalness: 0.85,
    roughness: 0.18,
    clearcoat: 1.0,
  },
  {
    id: 'emerald',
    name: 'Deccan Emerald',
    hex: '#047857',
    metalness: 0.82,
    roughness: 0.2,
    clearcoat: 1.0,
  },
  {
    id: 'obsidian',
    name: 'Midnight Obsidian',
    hex: '#18181B',
    metalness: 0.9,
    roughness: 0.16,
    clearcoat: 1.0,
  },
];

export const CAR_ROSTER: CarSpec[] = [
  {
    id: 'vayu_rs',
    name: 'Vayu Swift RS',
    subtitle: '1.4L Boosterjet Street Hatch',
    bodyStyle: 'hatchback',
    topSpeedKmh: 245,
    accelForce: 34,
    brakeForce: 54,
    handling: 1.15,
    nitroPower: 1.45,
    mass: 1080,
    dimensions: {
      width: 1.84,
      height: 1.44,
      length: 4.05,
      wheelRadius: 0.34,
      wheelWidth: 0.24,
      wheelBase: 2.52,
      trackWidth: 1.62,
    },
    stats: {
      speed: 82,
      acceleration: 88,
      handling: 94,
      braking: 90,
    },
  },
  {
    id: 'deccan_gt',
    name: 'Deccan Verna GT',
    subtitle: '2.0L Turbo Expressway Sedan',
    bodyStyle: 'sedan',
    topSpeedKmh: 278,
    accelForce: 37,
    brakeForce: 50,
    handling: 1.02,
    nitroPower: 1.52,
    mass: 1290,
    dimensions: {
      width: 1.88,
      height: 1.42,
      length: 4.58,
      wheelRadius: 0.35,
      wheelWidth: 0.25,
      wheelBase: 2.75,
      trackWidth: 1.66,
    },
    stats: {
      speed: 95,
      acceleration: 91,
      handling: 84,
      braking: 85,
    },
  },
  {
    id: 'sahara_x',
    name: 'Sahyadri XUV-R',
    subtitle: '2.2L Twin-Turbo Highway SUV',
    bodyStyle: 'suv',
    topSpeedKmh: 255,
    accelForce: 35,
    brakeForce: 48,
    handling: 0.94,
    nitroPower: 1.5,
    mass: 1740,
    dimensions: {
      width: 1.98,
      height: 1.68,
      length: 4.68,
      wheelRadius: 0.4,
      wheelWidth: 0.27,
      wheelBase: 2.8,
      trackWidth: 1.74,
    },
    stats: {
      speed: 86,
      acceleration: 84,
      handling: 78,
      braking: 82,
    },
  },
];

export const WEATHER_CONFIGS: Record<
  WeatherPreset,
  {
    label: string;
    skyTop: number;
    skyHorizon: number;
    fogColor: number;
    fogDensity: number;
    sunColor: number;
    sunIntensity: number;
    sunPos: [number, number, number];
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    exposure: number;
    headlightsOn: boolean;
    wetRoad: boolean;
    rainCount: number;
  }
> = {
  golden_hour: {
    label: 'Golden Hour',
    skyTop: 0x1e3a5f,
    skyHorizon: 0xf4a261,
    fogColor: 0xe69f6c,
    fogDensity: 0.0026,
    sunColor: 0xffb36b,
    sunIntensity: 3.1,
    sunPos: [60, 26, -80],
    hemiSky: 0xffd6a5,
    hemiGround: 0x3b2d23,
    hemiIntensity: 1.15,
    exposure: 1.12,
    headlightsOn: false,
    wetRoad: false,
    rainCount: 0,
  },
  noon_sun: {
    label: 'Afternoon Sun',
    skyTop: 0x2563eb,
    skyHorizon: 0xbae6fd,
    fogColor: 0xcbe4f4,
    fogDensity: 0.002,
    sunColor: 0xfff7e6,
    sunIntensity: 3.5,
    sunPos: [35, 95, -40],
    hemiSky: 0x93c5fd,
    hemiGround: 0x57534e,
    hemiIntensity: 1.3,
    exposure: 1.08,
    headlightsOn: false,
    wetRoad: false,
    rainCount: 0,
  },
  monsoon: {
    label: 'Monsoon Rain',
    skyTop: 0x334155,
    skyHorizon: 0x64748b,
    fogColor: 0x5c6b7c,
    fogDensity: 0.0046,
    sunColor: 0xcbd5e1,
    sunIntensity: 1.7,
    sunPos: [20, 60, -30],
    hemiSky: 0x94a3b8,
    hemiGround: 0x1e293b,
    hemiIntensity: 1.15,
    exposure: 0.98,
    headlightsOn: true,
    wetRoad: true,
    rainCount: 1100,
  },
  night: {
    label: 'Highway Night',
    skyTop: 0x040711,
    skyHorizon: 0x111a2e,
    fogColor: 0x0b1222,
    fogDensity: 0.0038,
    sunColor: 0x8ea8d8,
    sunIntensity: 0.55,
    sunPos: [-40, 65, -60],
    hemiSky: 0x1e293b,
    hemiGround: 0x090b10,
    hemiIntensity: 0.65,
    exposure: 1.05,
    headlightsOn: true,
    wetRoad: false,
    rainCount: 0,
  },
};
