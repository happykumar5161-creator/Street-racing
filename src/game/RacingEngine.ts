import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  CAR_ROSTER,
  CameraMode,
  CarSpec,
  GamePhase,
  GameSettings,
  HudTelemetry,
  InputState,
  PAINT_OPTIONS,
  PaintOption,
  WEATHER_CONFIGS,
  WeatherPreset,
} from '../types/game';
import { createHighwayTextures, TextureBundle } from './textures';
import { buildPlayerCar, BuiltPlayerCar } from './carBuilder';
import {
  createHighwayEnvironment,
  HighwayEnvironment,
  ONCOMING_LANES,
  PLAYER_LANES,
  ROAD_MAX_X,
  ROAD_MIN_X,
} from './environment';
import { createTrafficFactory, TrafficAssetPool, TrafficInstance, TrafficKind } from './trafficBuilder';
import { RadialMotionBlurShader } from './MotionBlurShader';
import { RacingAudioEngine } from './audio';

const CAMERA_MODES: CameraMode[] = ['chase', 'far', 'cockpit', 'bumper'];

// Pre-allocated scratch math helpers (zero GC in render loop)
const _camTargetPos = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class RacingEngine {
  private container: HTMLElement;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private motionBlurPass: ShaderPass | null = null;
  private pmremEnv: THREE.Texture | null = null;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private skyDomeMat: THREE.ShaderMaterial;
  private skyDome: THREE.Mesh;

  private textures: TextureBundle;
  private environment: HighwayEnvironment;
  private trafficPool: TrafficAssetPool;
  private playerCar: BuiltPlayerCar;
  private audio = new RacingAudioEngine();

  private rainPoints: THREE.Points | null = null;
  private rainPositions: Float32Array | null = null;

  // Game state
  private phase: GamePhase = 'garage';
  private settings: GameSettings;
  private selectedCar: CarSpec = CAR_ROSTER[0];
  private selectedPaint: PaintOption = PAINT_OPTIONS[0];
  private cameraMode: CameraMode = 'chase';
  private input: InputState = {
    throttle: false,
    brake: false,
    steerLeft: false,
    steerRight: false,
    nitro: false,
    horn: false,
  };

  // Physics & telemetry state
  private carX: number = PLAYER_LANES[1];
  private carZ = 0;
  private speedMs = 0; // forward speed m/s (moves in -Z)
  private lateralVel = 0;
  private steerAngle = 0;
  private carYaw = 0;
  private wheelSpin = 0;
  private bodyPitch = 0;
  private bodyRoll = 0;
  private cameraShake = 0;
  private nitro = 100;
  private score = 0;
  private distanceMeters = 0;
  private nearMissCount = 0;
  private comboMultiplier = 1;
  private comboTimer = 0;
  private health = 100;
  private topSpeedReached = 0;
  private lastEventText: string | null = null;
  private lastEventPoints = 0;
  private eventBannerTimer = 0;
  private garageOrbitAngle = 0.55;
  private collisionCooldown = 0;

  // Traffic state
  private traffic: TrafficInstance[] = [];
  private nextTrafficId = 1;

  // Loop & callbacks
  private frameId = 0;
  private lastTime = performance.now();
  private elapsed = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private currentFps = 60;
  private hudEmitAccum = 0;
  private disposed = false;

  private onHudUpdate: (hud: HudTelemetry) => void;
  private onGameOver: (finalHud: HudTelemetry) => void;
  private onContextLost?: () => void;

  constructor(
    container: HTMLElement,
    initialSettings: GameSettings,
    onHudUpdate: (hud: HudTelemetry) => void,
    onGameOver: (finalHud: HudTelemetry) => void,
    onContextLost?: () => void,
  ) {
    this.container = container;
    this.settings = { ...initialSettings };
    this.onHudUpdate = onHudUpdate;
    this.onGameOver = onGameOver;
    this.onContextLost = onContextLost;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 180);

    // Renderer with safe fallback if high-performance/antialias context creation fails
    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl && initialSettings.graphics !== 'low',
        powerPreference: 'high-performance',
      });
    } catch {
      renderer = new THREE.WebGLRenderer({ antialias: false });
    }
    this.renderer = renderer;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && initialSettings.graphics !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.applyResolutionScale(width, height);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);

    // Scene & Camera
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.15, 750);

    // Studio RoomEnvironment IBL
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.pmremEnv = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      this.scene.environment = this.pmremEnv;
      pmrem.dispose();
    } catch {
      this.pmremEnv = null;
    }

    // Sky Dome Gradient Shader
    this.skyDomeMat = new THREE.ShaderMaterial({
      uniforms: {
        uTopColor: { value: new THREE.Color(0x1e3a5f) },
        uHorizonColor: { value: new THREE.Color(0xf4a261) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        varying vec3 vWorldPos;
        void main() {
          float h = normalize(vWorldPos).y;
          float t = pow(clamp(h, 0.0, 1.0), 0.55);
          gl_FragColor = vec4(mix(uHorizonColor, uTopColor, t), 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: false,
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(520, 24, 16), this.skyDomeMat);
    this.scene.add(this.skyDome);

    // Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0xffd6a5, 0x3b2d23, 1.15);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffb36b, 3.0);
    this.sunLight.castShadow = this.renderer.shadowMap.enabled;
    this.sunLight.shadow.mapSize.set(
      initialSettings.graphics === 'ultra' ? 2048 : 1024,
      initialSettings.graphics === 'ultra' ? 2048 : 1024,
    );
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 220;
    const d = 48;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight, this.sunLight.target);

    // Procedural Assets
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const maxTexSize = this.renderer.capabilities.maxTextureSize;
    this.textures = createHighwayTextures(initialSettings.graphics, maxAniso, maxTexSize);
    this.environment = createHighwayEnvironment(this.textures, this.renderer.shadowMap.enabled);
    this.scene.add(this.environment.group);

    this.trafficPool = createTrafficFactory(this.textures);

    // Player Car
    this.playerCar = buildPlayerCar(
      this.selectedCar,
      this.selectedPaint,
      this.textures,
      this.renderer.shadowMap.enabled,
    );
    this.playerCar.root.position.set(this.carX, 0, this.carZ);
    this.scene.add(this.playerCar.root);

    // Monsoon Rain Particle System
    this.initRainSystem();

    // Post-Processing (GPU only when not software WebGL)
    if (!this.isSoftwareGl) {
      try {
        this.setupPostProcessing(width, height);
      } catch {
        this.composer = null;
        this.bloomPass = null;
        this.motionBlurPass = null;
      }
    }

    // Apply Weather & Audio
    this.applyWeather(initialSettings.weather);
    this.audio.setEnabled(initialSettings.audioEnabled);

    // Spawn initial highway traffic so even Garage background feels alive
    this.resetTraffic();

    if (!this.isSoftwareGl) {
      try {
        this.renderer.compile(this.scene, this.camera);
      } catch {
        // Proceed even if pre-warm compile hits a driver quirk
      }
    }

    window.addEventListener('resize', this.handleResize);
    this.startLoop();
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.onContextLost?.();
  };

  private applyResolutionScale(width: number, height: number) {
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
    } else {
      const cap =
        this.settings.graphics === 'ultra'
          ? 2.0
          : this.settings.graphics === 'high'
            ? 1.5
            : this.settings.graphics === 'medium'
              ? 1.15
              : 0.85;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
    }
    this.renderer.setSize(width, height, false);
  }

  private setupPostProcessing(width: number, height: number) {
    this.composer = new EffectComposer(this.renderer);
    const renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(renderPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.floor(width / 2), Math.floor(height / 2)),
      0.32,
      0.45,
      0.9,
    );
    this.bloomPass.enabled =
      this.settings.graphics === 'high' || this.settings.graphics === 'ultra';
    this.composer.addPass(this.bloomPass);

    this.motionBlurPass = new ShaderPass(RadialMotionBlurShader);
    this.motionBlurPass.enabled =
      this.settings.motionBlur && this.settings.graphics !== 'low';
    this.composer.addPass(this.motionBlurPass);

    this.composer.addPass(new OutputPass());
    this.composer.setSize(width, height);
  }

  private initRainSystem() {
    const maxRain = 1200;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(maxRain * 3);
    for (let i = 0; i < maxRain; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 44;
      pos[i * 3 + 1] = Math.random() * 18;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 60;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xcbd5e1,
      size: 0.14,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    this.rainPositions = pos;
    this.rainPoints = new THREE.Points(geo, mat);
    this.rainPoints.frustumCulled = false;
    this.rainPoints.visible = false;
    this.scene.add(this.rainPoints);
  }

  public applyWeather(preset: WeatherPreset) {
    this.settings.weather = preset;
    const cfg = WEATHER_CONFIGS[preset];

    this.skyDomeMat.uniforms.uTopColor.value.setHex(cfg.skyTop);
    this.skyDomeMat.uniforms.uHorizonColor.value.setHex(cfg.skyHorizon);
    this.scene.background = new THREE.Color(cfg.fogColor);
    this.scene.fog = new THREE.FogExp2(cfg.fogColor, cfg.fogDensity);

    this.sunLight.color.setHex(cfg.sunColor);
    this.sunLight.intensity = cfg.sunIntensity;
    this.hemiLight.color.setHex(cfg.hemiSky);
    this.hemiLight.groundColor.setHex(cfg.hemiGround);
    this.hemiLight.intensity = cfg.hemiIntensity;
    this.renderer.toneMappingExposure = cfg.exposure;

    this.environment.setWeatherMode(cfg.wetRoad, cfg.headlightsOn);
    this.playerCar.setHeadlights(cfg.headlightsOn);

    if (this.rainPoints) {
      this.rainPoints.visible = cfg.rainCount > 0 && this.settings.graphics !== 'low';
    }
  }

  public updateSettings(next: Partial<GameSettings>) {
    this.settings = { ...this.settings, ...next };
    const w = Math.max(this.container.clientWidth, 320);
    const h = Math.max(this.container.clientHeight, 180);
    this.applyResolutionScale(w, h);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.settings.graphics !== 'low';
    this.sunLight.castShadow = this.renderer.shadowMap.enabled;

    if (this.bloomPass) {
      this.bloomPass.enabled =
        this.settings.graphics === 'high' || this.settings.graphics === 'ultra';
    }
    if (this.motionBlurPass) {
      this.motionBlurPass.enabled =
        this.settings.motionBlur && this.settings.graphics !== 'low';
    }
    this.audio.setEnabled(this.settings.audioEnabled);
    if (next.weather) {
      this.applyWeather(next.weather);
    } else {
      this.applyWeather(this.settings.weather);
    }
  }

  public setCarAndPaint(car: CarSpec, paint: PaintOption) {
    const modelChanged = car.id !== this.selectedCar.id;
    this.selectedCar = car;
    this.selectedPaint = paint;

    if (modelChanged) {
      this.scene.remove(this.playerCar.root);
      this.playerCar.dispose();
      this.playerCar = buildPlayerCar(
        car,
        paint,
        this.textures,
        this.renderer.shadowMap.enabled,
      );
      this.playerCar.root.position.set(this.carX, 0, this.carZ);
      this.scene.add(this.playerCar.root);
      const cfg = WEATHER_CONFIGS[this.settings.weather];
      this.playerCar.setHeadlights(cfg.headlightsOn);
    } else {
      this.playerCar.setPaint(paint);
    }
  }

  public setInput(partial: Partial<InputState>) {
    Object.assign(this.input, partial);
  }

  public unlockAudio() {
    this.audio.unlock();
  }

  public cycleCamera(): CameraMode {
    const idx = CAMERA_MODES.indexOf(this.cameraMode);
    this.cameraMode = CAMERA_MODES[(idx + 1) % CAMERA_MODES.length];
    this.emitHud();
    return this.cameraMode;
  }

  public startRace() {
    this.audio.unlock();
    this.phase = 'racing';
    this.carX = PLAYER_LANES[1];
    this.carZ = 0;
    this.speedMs = 14; // Rolling highway entry at ~50 km/h!
    this.lateralVel = 0;
    this.steerAngle = 0;
    this.carYaw = 0;
    this.bodyPitch = 0;
    this.bodyRoll = 0;
    this.nitro = 100;
    this.score = 0;
    this.distanceMeters = 0;
    this.nearMissCount = 0;
    this.comboMultiplier = 1;
    this.comboTimer = 0;
    this.health = 100;
    this.topSpeedReached = 50;
    this.lastEventText = 'NH-48 EXPRESSWAY · GO!';
    this.lastEventPoints = 0;
    this.eventBannerTimer = 2.2;
    this.collisionCooldown = 0;

    this.playerCar.root.position.set(this.carX, 0, this.carZ);
    this.playerCar.root.rotation.set(0, 0, 0);
    this.resetTraffic();
    this.emitHud();
  }

  public setPhase(phase: GamePhase) {
    this.phase = phase;
    if (phase === 'garage') {
      this.speedMs = 0;
      this.carX = PLAYER_LANES[1];
      this.carZ = 0;
      this.carYaw = 0;
      this.playerCar.root.position.set(this.carX, 0, this.carZ);
      this.playerCar.root.rotation.set(0, 0, 0);
      this.playerCar.bodyGroup.rotation.set(0, 0, 0);
      this.playerCar.setBraking(false);
      this.playerCar.setNitro(false, 0);
      this.resetTraffic();
    }
    if (phase !== 'racing') {
      this.audio.updateTelemetry(0, false, false, false);
    }
    this.emitHud();
  }

  private resetTraffic() {
    this.traffic.forEach((v) => this.scene.remove(v.group));
    this.traffic = [];

    // Spawn 14 vehicles ahead on player carriageway + 8 oncoming on opposite carriageway
    for (let i = 0; i < 14; i++) {
      const z = this.carZ - 55 - i * 38 - Math.random() * 14;
      this.spawnTrafficVehicle(1, z);
    }
    for (let i = 0; i < 8; i++) {
      const z = this.carZ - 80 - i * 65 - Math.random() * 20;
      this.spawnTrafficVehicle(-1, z);
    }
  }

  private spawnTrafficVehicle(direction: 1 | -1, zPos: number) {
    const roll = Math.random();
    const kind: TrafficKind =
      roll < 0.28 ? 'truck' : roll < 0.44 ? 'bus' : roll < 0.6 ? 'auto' : 'car';

    const v = this.trafficPool.createVehicle(
      kind,
      this.nextTrafficId++,
      this.renderer.shadowMap.enabled,
    );
    v.direction = direction;

    if (direction === 1) {
      // Slow vehicles (trucks/autos) favor left slow lanes (0,1); cars use all lanes
      const laneIdx =
        kind === 'truck' || kind === 'auto'
          ? Math.random() < 0.72
            ? 0
            : 1
          : Math.floor(Math.random() * 3);
      v.lane = laneIdx;
      v.targetX = PLAYER_LANES[laneIdx];
      v.group.position.set(v.targetX, 0, zPos);
      v.group.rotation.y = 0;
      const baseKmh =
        kind === 'auto'
          ? 52 + Math.random() * 14
          : kind === 'truck'
            ? 64 + Math.random() * 18
            : kind === 'bus'
              ? 76 + Math.random() * 18
              : 88 + Math.random() * 28;
      v.targetSpeedMs = baseKmh / 3.6;
      v.speedMs = v.targetSpeedMs;
    } else {
      const laneIdx = Math.floor(Math.random() * 3);
      v.lane = laneIdx;
      v.targetX = ONCOMING_LANES[laneIdx];
      v.group.position.set(v.targetX, 0, zPos);
      v.group.rotation.y = Math.PI;
      const baseKmh = kind === 'truck' ? 68 : kind === 'bus' ? 82 : 95;
      v.targetSpeedMs = baseKmh / 3.6;
      v.speedMs = v.targetSpeedMs;
    }

    this.scene.add(v.group);
    this.traffic.push(v);
  }

  private handleResize = () => {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 320);
    const height = Math.max(this.container.clientHeight, 180);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.applyResolutionScale(width, height);
    if (this.composer) {
      this.composer.setSize(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(Math.floor(width / 2), Math.floor(height / 2));
    }
  };

  private startLoop() {
    this.lastTime = performance.now();
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(rawDt, 0.05);

      this.update(dt);

      if (this.isSoftwareGl || !this.composer) {
        this.renderer.render(this.scene, this.camera);
      } else {
        try {
          this.composer.render();
        } catch {
          this.composer.dispose();
          this.composer = null;
          this.motionBlurPass = null;
          this.bloomPass = null;
          this.renderer.render(this.scene, this.camera);
        }
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.frameId = requestAnimationFrame(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private update(dt: number) {
    this.elapsed += dt;

    // FPS tracking
    this.fpsAccum += dt;
    this.fpsFrames++;
    if (this.fpsAccum >= 0.5) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    if (this.phase === 'garage') {
      this.updateGarageCamera(dt);
      this.updateTraffic(dt, false);
    } else if (this.phase === 'racing') {
      this.updatePlayerPhysics(dt);
      this.updateTraffic(dt, true);
      this.updateRaceCamera(dt);
      this.updateRain(dt);
      this.environment.update(this.carZ);
    } else {
      // Paused or GameOver
      this.updateRaceCamera(dt * 0.25);
    }

    // Keep sky dome & sun centered on player
    this.skyDome.position.set(this.carX, 0, this.carZ);
    const sunCfg = WEATHER_CONFIGS[this.settings.weather];
    this.sunLight.position.set(
      this.carX + sunCfg.sunPos[0],
      sunCfg.sunPos[1],
      this.carZ + sunCfg.sunPos[2],
    );
    this.sunLight.target.position.set(this.carX, 0, this.carZ - 24);
    this.sunLight.target.updateMatrixWorld();

    // Update motion blur intensity
    if (this.motionBlurPass) {
      const speedNorm = THREE.MathUtils.clamp((this.speedMs * 3.6 - 95) / 170, 0, 1);
      const isNitro = this.input.nitro && this.nitro > 1 && this.speedMs > 8 && this.phase === 'racing';
      const targetBlur = this.phase === 'racing' ? speedNorm * (isNitro ? 1.0 : 0.65) : 0;
      this.motionBlurPass.uniforms.uIntensity.value = THREE.MathUtils.damp(
        this.motionBlurPass.uniforms.uIntensity.value,
        targetBlur,
        8,
        dt,
      );
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.05) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private updateGarageCamera(dt: number) {
    this.garageOrbitAngle += dt * 0.26;
    const radius = 5.4;
    const cx = this.carX + Math.sin(this.garageOrbitAngle) * radius;
    const cz = this.carZ + Math.cos(this.garageOrbitAngle) * radius;
    this.camera.position.set(cx, 1.85, cz);
    this.camera.lookAt(this.carX, 0.72, this.carZ);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 48, 6, dt);
    this.camera.updateProjectionMatrix();
  }

  private updatePlayerPhysics(dt: number) {
    const spec = this.selectedCar;
    const canNitro = this.input.nitro && this.nitro > 1 && this.speedMs > 6;

    if (canNitro) {
      this.nitro = Math.max(0, this.nitro - dt * 24);
    } else {
      // Passive slow trickle regen at speed
      this.nitro = Math.min(100, this.nitro + dt * 2.4);
    }

    const maxSpeedMs = (spec.topSpeedKmh / 3.6) * (canNitro ? 1.24 : 1.0);
    let forwardAccel = 0;

    if (this.input.throttle || canNitro) {
      const ratio = THREE.MathUtils.clamp(this.speedMs / maxSpeedMs, 0, 1);
      // Strong low-end pull tapering smoothly toward top speed
      const torqueCurve = 1.15 - ratio * 0.78;
      forwardAccel += spec.accelForce * torqueCurve * (canNitro ? spec.nitroPower : 1.0);
    }

    if (this.input.brake) {
      if (this.speedMs > 0.5) {
        forwardAccel -= spec.brakeForce;
      } else {
        // Gentle reverse up to -25 km/h
        forwardAccel -= 12;
      }
    }

    // Natural rolling resistance & aero drag
    if (!this.input.throttle && !canNitro && !this.input.brake) {
      forwardAccel -= this.speedMs * 0.35 + 1.8;
    } else {
      forwardAccel -= 0.0022 * this.speedMs * this.speedMs;
    }

    this.speedMs = THREE.MathUtils.clamp(this.speedMs + forwardAccel * dt, -7, maxSpeedMs);

    // Steering physics
    const steerInput = (this.input.steerLeft ? -1 : 0) + (this.input.steerRight ? 1 : 0);
    const speedFactor = THREE.MathUtils.clamp(Math.abs(this.speedMs) / 14, 0.15, 1.0);
    const highSpeedStability = 1.0 - THREE.MathUtils.clamp((this.speedMs - 30) / 70, 0, 0.42);
    const targetSteer = steerInput * 0.42 * spec.handling * highSpeedStability;
    this.steerAngle = THREE.MathUtils.damp(this.steerAngle, targetSteer, 11, dt);

    const targetLatVel = this.steerAngle * Math.max(Math.abs(this.speedMs), 8) * 0.72 * speedFactor;
    this.lateralVel = THREE.MathUtils.damp(this.lateralVel, targetLatVel, 9, dt);

    this.carX += this.lateralVel * dt;
    this.carZ -= this.speedMs * dt;

    // Guardrail / Median boundary enforcement with spark bounce
    if (this.carX < ROAD_MIN_X + spec.dimensions.width * 0.5) {
      this.carX = ROAD_MIN_X + spec.dimensions.width * 0.5;
      if (this.lateralVel < -2) {
        this.lateralVel = Math.abs(this.lateralVel) * 0.35;
        this.speedMs *= 0.92;
        this.cameraShake = Math.max(this.cameraShake, 0.25);
        this.audio.playCollision();
      } else {
        this.lateralVel = 0;
      }
    } else if (this.carX > ROAD_MAX_X - spec.dimensions.width * 0.5) {
      this.carX = ROAD_MAX_X - spec.dimensions.width * 0.5;
      if (this.lateralVel > 2) {
        this.lateralVel = -Math.abs(this.lateralVel) * 0.35;
        this.speedMs *= 0.92;
        this.cameraShake = Math.max(this.cameraShake, 0.25);
        this.audio.playCollision();
      } else {
        this.lateralVel = 0;
      }
    }

    // Visual yaw, suspension pitch & roll
    const targetYaw = -this.lateralVel * 0.022;
    this.carYaw = THREE.MathUtils.damp(this.carYaw, targetYaw, 10, dt);

    const targetPitch =
      this.input.brake && this.speedMs > 2
        ? -0.045
        : canNitro
          ? 0.04
          : this.input.throttle
            ? 0.022
            : 0;
    this.bodyPitch = THREE.MathUtils.damp(this.bodyPitch, targetPitch, 8, dt);

    const targetRoll = -this.lateralVel * 0.012;
    this.bodyRoll = THREE.MathUtils.damp(this.bodyRoll, targetRoll, 9, dt);

    // Apply transforms to player car
    this.playerCar.root.position.set(this.carX, 0, this.carZ);
    this.playerCar.root.rotation.y = this.carYaw;
    this.playerCar.bodyGroup.rotation.x = this.bodyPitch;
    this.playerCar.bodyGroup.rotation.z = this.bodyRoll;

    // Spin wheels & steer front knuckles + cockpit steering wheel
    this.wheelSpin -= (this.speedMs * dt) / spec.dimensions.wheelRadius;
    this.playerCar.wheels.forEach((w) => {
      w.rotation.x = this.wheelSpin;
    });
    this.playerCar.frontLeftSteer.rotation.y = -this.steerAngle * 0.7;
    this.playerCar.frontRightSteer.rotation.y = -this.steerAngle * 0.7;
    this.playerCar.steeringWheel.rotation.z = -this.steerAngle * 2.1;

    this.playerCar.setBraking(this.input.brake);
    this.playerCar.setNitro(canNitro, this.elapsed);

    // Score & Distance
    if (this.speedMs > 0) {
      const distStep = this.speedMs * dt;
      this.distanceMeters += distStep;
      const kmh = this.speedMs * 3.6;
      if (kmh > this.topSpeedReached) this.topSpeedReached = kmh;
      if (kmh > 60) {
        this.score += distStep * (kmh / 65) * this.comboMultiplier * 0.5;
      }
    }

    // Combo & banner timers
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.comboMultiplier = 1;
      }
    }
    if (this.eventBannerTimer > 0) {
      this.eventBannerTimer -= dt;
      if (this.eventBannerTimer <= 0) {
        this.lastEventText = null;
      }
    }
    if (this.collisionCooldown > 0) {
      this.collisionCooldown -= dt;
    }
    this.cameraShake = THREE.MathUtils.damp(this.cameraShake, 0, 9, dt);

    // Audio synthesis update
    const rpmNorm = this.computeRpmNorm();
    this.audio.updateTelemetry(rpmNorm, true, canNitro, this.input.horn);
  }

  private updateTraffic(dt: number, checkGameplay: boolean) {
    const playerHalfW = this.selectedCar.dimensions.width * 0.45;
    const playerHalfL = this.selectedCar.dimensions.length * 0.47;

    for (let i = 0; i < this.traffic.length; i++) {
      const v = this.traffic[i];

      if (v.direction === 1) {
        // Check ahead in same lane to brake smoothly behind slower vehicles
        let desiredSpeed = v.targetSpeedMs;
        let shouldBrake = false;
        const vz = v.group.position.z;

        for (let j = 0; j < this.traffic.length; j++) {
          if (i === j) continue;
          const other = this.traffic[j];
          if (other.direction !== 1) continue;
          if (Math.abs(other.group.position.x - v.group.position.x) < 1.8) {
            const gap = vz - other.group.position.z; // positive means 'other' is ahead (-Z)
            if (gap > 0 && gap < 22 + v.halfLength + other.halfLength) {
              desiredSpeed = Math.min(desiredSpeed, other.speedMs * 0.92);
              if (gap < 15) shouldBrake = true;
            }
          }
        }

        // If player honks directly behind within 28m, slow car attempts to yield lane!
        if (
          checkGameplay &&
          this.input.horn &&
          Math.abs(v.group.position.x - this.carX) < 1.9 &&
          this.carZ - vz > 4 &&
          this.carZ - vz < 30
        ) {
          if (v.lane > 0) {
            v.lane = v.lane - 1;
            v.targetX = PLAYER_LANES[v.lane];
          } else if (v.lane < 2) {
            v.lane = v.lane + 1;
            v.targetX = PLAYER_LANES[v.lane];
          }
        }

        v.isBraking = shouldBrake;
        v.brakeMat.emissiveIntensity = shouldBrake ? 3.8 : 0.7;
        v.speedMs = THREE.MathUtils.damp(v.speedMs, desiredSpeed, 4, dt);
        v.group.position.z -= v.speedMs * dt;
        v.group.position.x = THREE.MathUtils.damp(v.group.position.x, v.targetX, 3.5, dt);

        // Recycle vehicles far behind or way too far ahead
        if (v.group.position.z > this.carZ + 42) {
          v.group.position.z = this.carZ - 340 - Math.random() * 140;
          v.nearMissed = false;
          v.lane = Math.floor(Math.random() * 3);
          v.targetX = PLAYER_LANES[v.lane];
          v.group.position.x = v.targetX;
        }
      } else {
        // Oncoming traffic moves +Z
        v.group.position.z += v.speedMs * dt;
        if (v.group.position.z > this.carZ + 45) {
          v.group.position.z = this.carZ - 420 - Math.random() * 160;
        }
      }

      // Spin traffic wheels
      for (let w = 0; w < v.wheels.length; w++) {
        v.wheels[w].rotation.x -= v.speedMs * dt * 2.2;
      }

      if (!checkGameplay) continue;

      // Collision & Near-Miss Overtake Detection (player carriageway only)
      if (v.direction === 1) {
        const dx = Math.abs(this.carX - v.group.position.x);
        const dz = Math.abs(this.carZ - v.group.position.z);
        const sumW = playerHalfW + v.halfWidth;
        const sumL = playerHalfL + v.halfLength;

        if (dx < sumW && dz < sumL) {
          if (this.collisionCooldown <= 0) {
            this.handleCollision(v);
          }
        } else if (
          !v.nearMissed &&
          this.speedMs * 3.6 >= 85 &&
          dz < sumL + 1.2 &&
          dx < sumW + 1.45 &&
          this.carZ <= v.group.position.z + 1.5
        ) {
          v.nearMissed = true;
          this.registerNearMiss();
        }
      }
    }
  }

  private registerNearMiss() {
    this.nearMissCount++;
    this.comboMultiplier = Math.min(5, this.comboMultiplier + 1);
    this.comboTimer = 4.2;
    const pts = 250 * this.comboMultiplier;
    this.score += pts;
    this.nitro = Math.min(100, this.nitro + 14);
    this.lastEventText = `NEAR MISS · ${this.comboMultiplier}X COMBO`;
    this.lastEventPoints = pts;
    this.eventBannerTimer = 1.6;
    this.audio.playNearMiss();
  }

  private handleCollision(v: TrafficInstance) {
    this.collisionCooldown = 0.65;
    this.cameraShake = 0.65;
    this.audio.playCollision();

    const relSpeedKmh = Math.max(20, Math.abs(this.speedMs - v.speedMs) * 3.6);
    const damage = THREE.MathUtils.clamp(relSpeedKmh * 0.28, 12, 42);
    this.health = Math.max(0, Math.round(this.health - damage));

    // Bounce player away laterally & scrub speed
    const pushDir = this.carX <= v.group.position.x ? -1 : 1;
    this.lateralVel = pushDir * 7.5;
    this.carX += pushDir * 0.55;
    this.speedMs = Math.max(8, this.speedMs * 0.42);
    this.comboMultiplier = 1;
    this.lastEventText = 'IMPACT · CAR DAMAGED';
    this.lastEventPoints = 0;
    this.eventBannerTimer = 1.5;

    if (this.health <= 0) {
      this.phase = 'gameover';
      this.audio.updateTelemetry(0, false, false, false);
      const finalHud = this.buildHudSnapshot();
      this.onHudUpdate(finalHud);
      this.onGameOver(finalHud);
    }
  }

  private updateRaceCamera(dt: number) {
    const canNitro = this.input.nitro && this.nitro > 1 && this.speedMs > 6;
    const speedRatio = THREE.MathUtils.clamp((this.speedMs * 3.6) / 260, 0, 1);

    let targetFov = 62 + speedRatio * 14 + (canNitro ? 7 : 0);

    if (this.cameraMode === 'chase') {
      _camTargetPos.set(
        this.carX - this.lateralVel * 0.04,
        2.15 + speedRatio * 0.12,
        this.carZ + 5.7 + (canNitro ? 0.45 : 0),
      );
      _camLookAt.set(this.carX, 0.95, this.carZ - 14);
    } else if (this.cameraMode === 'far') {
      _camTargetPos.set(this.carX - this.lateralVel * 0.05, 3.25, this.carZ + 8.6);
      _camLookAt.set(this.carX, 1.0, this.carZ - 18);
      targetFov = 60 + speedRatio * 12;
    } else if (this.cameraMode === 'cockpit') {
      // Indian RHD Driver Eye Position inside cabin (+X side)
      _camTargetPos.set(this.carX + 0.36, 1.18, this.carZ - 0.02);
      _camLookAt.set(this.carX + 0.36 + this.carYaw * -10, 1.08, this.carZ - 26);
      targetFov = 68 + speedRatio * 9;
    } else {
      // Hood / Bumper Cam
      _camTargetPos.set(this.carX, 0.92, this.carZ - 1.35);
      _camLookAt.set(this.carX + this.carYaw * -12, 0.85, this.carZ - 28);
      targetFov = 72 + speedRatio * 10;
    }

    if (this.cameraMode === 'cockpit' || this.cameraMode === 'bumper') {
      this.camera.position.copy(_camTargetPos);
    } else {
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, 12, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, 10, dt);
      this.camera.position.z = _camTargetPos.z;
    }

    if (this.cameraShake > 0.01) {
      this.camera.position.x += (Math.random() - 0.5) * this.cameraShake * 0.38;
      this.camera.position.y += (Math.random() - 0.5) * this.cameraShake * 0.28;
    }

    this.camera.lookAt(_camLookAt);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
    this.camera.updateProjectionMatrix();
  }

  private updateRain(dt: number) {
    if (!this.rainPoints || !this.rainPoints.visible || !this.rainPositions) return;
    const pos = this.rainPositions;
    const count = pos.length / 3;
    const fallSpeed = 24;
    for (let i = 0; i < count; i++) {
      const idx = i * 3;
      pos[idx + 1] -= fallSpeed * dt;
      pos[idx + 2] += this.speedMs * dt * 0.45;
      if (pos[idx + 1] < 0 || pos[idx + 2] > this.carZ + 12) {
        pos[idx] = this.carX + (Math.random() - 0.5) * 44;
        pos[idx + 1] = 12 + Math.random() * 8;
        pos[idx + 2] = this.carZ - Math.random() * 65;
      }
    }
    this.rainPoints.geometry.attributes.position.needsUpdate = true;
  }

  private computeRpmNorm(): number {
    const kmh = Math.max(0, this.speedMs * 3.6);
    const gearThresholds = [0, 42, 85, 130, 178, 225, 340];
    for (let g = 0; g < 6; g++) {
      if (kmh <= gearThresholds[g + 1]) {
        const span = gearThresholds[g + 1] - gearThresholds[g];
        const norm = (kmh - gearThresholds[g]) / span;
        return THREE.MathUtils.clamp(0.28 + norm * 0.7, 0.15, 0.99);
      }
    }
    return 0.95;
  }

  private computeGearLabel(): string {
    if (this.speedMs < -0.5) return 'R';
    if (this.speedMs < 1.5) return 'N';
    const kmh = this.speedMs * 3.6;
    if (kmh < 42) return '1';
    if (kmh < 85) return '2';
    if (kmh < 130) return '3';
    if (kmh < 178) return '4';
    if (kmh < 225) return '5';
    return '6';
  }

  private buildHudSnapshot(): HudTelemetry {
    const kmh = Math.max(0, Math.round(Math.abs(this.speedMs) * 3.6));
    const rpmNorm = this.computeRpmNorm();
    const isNitroActive =
      this.phase === 'racing' && this.input.nitro && this.nitro > 1 && this.speedMs > 6;

    return {
      speedKmh: kmh,
      rpm: Math.round(900 + rpmNorm * 6700),
      gear: this.computeGearLabel(),
      nitro: Math.round(this.nitro),
      isNitroActive,
      distanceKm: Number((this.distanceMeters / 1000).toFixed(2)),
      score: Math.round(this.score),
      nearMissCount: this.nearMissCount,
      comboMultiplier: this.comboMultiplier,
      lastEventText: this.lastEventText,
      lastEventPoints: this.lastEventPoints,
      health: this.health,
      topSpeedReached: Math.round(this.topSpeedReached),
      cameraMode: this.cameraMode,
      fps: this.currentFps,
      isHeadlightsOn: WEATHER_CONFIGS[this.settings.weather].headlightsOn,
    };
  }

  private emitHud() {
    this.onHudUpdate(this.buildHudSnapshot());
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);

    this.audio.dispose();
    this.playerCar.dispose();
    this.environment.dispose();
    this.trafficPool.dispose();
    this.textures.dispose();
    this.pmremEnv?.dispose();
    this.skyDome.geometry.dispose();
    this.skyDomeMat.dispose();
    this.rainPoints?.geometry.dispose();
    (this.rainPoints?.material as THREE.Material | undefined)?.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
