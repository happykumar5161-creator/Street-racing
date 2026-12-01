import * as THREE from 'three';
import { GraphicsQuality } from '../types/game';

export interface TextureBundle {
  roadAlbedo: THREE.CanvasTexture;
  roadRoughness: THREE.CanvasTexture;
  medianTexture: THREE.CanvasTexture;
  farmlandAlbedo: THREE.CanvasTexture;
  gantryTexture: THREE.CanvasTexture;
  tollBannerTexture: THREE.CanvasTexture;
  truckArtTextures: THREE.CanvasTexture[];
  shopTextures: THREE.CanvasTexture[];
  petrolCanopyTexture: THREE.CanvasTexture;
  milestoneTextures: THREE.CanvasTexture[];
  dashboardTexture: THREE.CanvasTexture;
  contactShadowTexture: THREE.CanvasTexture;
  nitroFlameTexture: THREE.CanvasTexture;
  dispose: () => void;
}

function getResolutionForQuality(quality: GraphicsQuality, maxTex: number): number {
  const desired =
    quality === 'ultra' ? 2048 : quality === 'high' ? 1024 : quality === 'medium' ? 512 : 512;
  return Math.min(desired, maxTex);
}

function configureColorTex(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function configureDataTex(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = anisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createHighwayTextures(
  quality: GraphicsQuality,
  maxAnisotropy: number,
  maxTextureSize: number,
): TextureBundle {
  const allTextures: THREE.Texture[] = [];
  const track = <T extends THREE.Texture>(t: T): T => {
    allTextures.push(t);
    return t;
  };

  const baseRes = getResolutionForQuality(quality, maxTextureSize);
  const roadW = baseRes;
  const roadH = baseRes;

  // 1. Road Albedo (3-lane carriageway with shoulder, yellow edge, dashed white dividers, tire tracks)
  const [roadCanvas, rCtx] = makeCanvas(roadW, roadH);
  rCtx.fillStyle = '#23262b';
  rCtx.fillRect(0, 0, roadW, roadH);

  // Subtle asphalt aggregate noise
  const grainCount = quality === 'ultra' ? 45000 : quality === 'high' ? 25000 : 12000;
  for (let i = 0; i < grainCount; i++) {
    const x = Math.random() * roadW;
    const y = Math.random() * roadH;
    const v = 24 + Math.floor(Math.random() * 34);
    rCtx.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
    rCtx.fillRect(x, y, 2, 2);
  }

  // Darker tire-wear tracks in each of the 3 lanes
  // Carriageway layout across U (0..1):
  // 0.00 - 0.08: Left paved shoulder
  // 0.08 - 0.38: Lane 1 (Slow/Truck lane)
  // 0.38 - 0.68: Lane 2 (Middle lane)
  // 0.68 - 0.96: Lane 3 (Fast overtaking lane)
  // 0.96 - 1.00: Median edge
  const laneCenters = [0.23, 0.53, 0.82];
  laneCenters.forEach((cx) => {
    const tireOffset = 0.075;
    [-tireOffset, tireOffset].forEach((off) => {
      const grad = rCtx.createLinearGradient(
        (cx + off - 0.04) * roadW,
        0,
        (cx + off + 0.04) * roadW,
        0,
      );
      grad.addColorStop(0, 'rgba(12,14,18,0)');
      grad.addColorStop(0.5, 'rgba(12,14,18,0.42)');
      grad.addColorStop(1, 'rgba(12,14,18,0)');
      rCtx.fillStyle = grad;
      rCtx.fillRect((cx + off - 0.04) * roadW, 0, 0.08 * roadW, roadH);
    });
  });

  // Shoulder rumble strip / subtle concrete edge
  rCtx.fillStyle = '#2d3138';
  rCtx.fillRect(0, 0, roadW * 0.075, roadH);

  // Left solid white edge line
  rCtx.fillStyle = '#e2e8f0';
  rCtx.fillRect(roadW * 0.08, 0, roadW * 0.016, roadH);

  // Right solid yellow median line (NHAI standard)
  rCtx.fillStyle = '#f59e0b';
  rCtx.fillRect(roadW * 0.955, 0, roadW * 0.018, roadH);

  // Dashed white lane dividers at 0.38 and 0.68
  rCtx.fillStyle = '#f1f5f9';
  const dashes = 4;
  for (let d = 0; d < dashes; d++) {
    const yStart = (d / dashes) * roadH + roadH * 0.04;
    const dashLen = (roadH / dashes) * 0.45;
    rCtx.fillRect(roadW * 0.375, yStart, roadW * 0.014, dashLen);
    rCtx.fillRect(roadW * 0.675, yStart, roadW * 0.014, dashLen);
  }

  // Rumble notches on shoulder
  rCtx.fillStyle = '#181a1f';
  for (let r = 0; r < 24; r++) {
    rCtx.fillRect(roadW * 0.04, (r / 24) * roadH, roadW * 0.025, roadH / 48);
  }

  const roadAlbedo = track(configureColorTex(roadCanvas, maxAnisotropy, 1, 8));

  // 2. Road Roughness Map (for glossy wet puddles & worn tire tracks)
  const [roughCanvas, rgCtx] = makeCanvas(512, 512);
  rgCtx.fillStyle = '#c8c8c8'; // rough dry asphalt (~0.78)
  rgCtx.fillRect(0, 0, 512, 512);
  // Smoother tire tracks
  laneCenters.forEach((cx) => {
    rgCtx.fillStyle = '#888888';
    rgCtx.fillRect((cx - 0.09) * 512, 0, 32, 512);
    rgCtx.fillRect((cx + 0.03) * 512, 0, 32, 512);
  });
  // Organic puddle patches for monsoon mode
  for (let p = 0; p < 14; p++) {
    const px = Math.random() * 512;
    const py = Math.random() * 512;
    const pr = 25 + Math.random() * 55;
    const g = rgCtx.createRadialGradient(px, py, 4, px, py, pr);
    g.addColorStop(0, '#181818');
    g.addColorStop(1, 'rgba(180,180,180,0)');
    rgCtx.fillStyle = g;
    rgCtx.beginPath();
    rgCtx.arc(px, py, pr, 0, Math.PI * 2);
    rgCtx.fill();
  }
  const roadRoughness = track(configureDataTex(roughCanvas, maxAnisotropy, 1, 8));

  // 3. Median Barrier Hazard Chevron Texture
  const [medCanvas, mCtx] = makeCanvas(512, 128);
  mCtx.fillStyle = '#cbd5e1';
  mCtx.fillRect(0, 0, 512, 128);
  mCtx.fillStyle = '#18181b';
  for (let x = 0; x < 512; x += 64) {
    mCtx.fillRect(x, 82, 32, 46);
    mCtx.fillStyle = '#facc15';
    mCtx.fillRect(x + 32, 82, 32, 46);
    mCtx.fillStyle = '#18181b';
  }
  const medianTexture = track(configureColorTex(medCanvas, maxAnisotropy, 12, 1));

  // 4. Farmland Albedo
  const [farmCanvas, fCtx] = makeCanvas(512, 512);
  fCtx.fillStyle = '#3f6212';
  fCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 64; i++) {
    fCtx.fillStyle = i % 2 === 0 ? '#4d7c0f' : '#365314';
    fCtx.fillRect(0, i * 8, 512, 4);
  }
  // Soil bunds
  fCtx.fillStyle = '#5c4033';
  fCtx.fillRect(0, 0, 512, 10);
  fCtx.fillRect(0, 250, 512, 10);
  fCtx.fillRect(0, 0, 10, 512);
  const farmlandAlbedo = track(configureColorTex(farmCanvas, maxAnisotropy, 4, 8));

  // 5. NHAI Overhead Gantry Signboard
  const [ganCanvas, gCtx] = makeCanvas(1024, 256);
  gCtx.fillStyle = '#065f46'; // NHAI Highway Green
  gCtx.fillRect(0, 0, 1024, 256);
  gCtx.strokeStyle = '#ffffff';
  gCtx.lineWidth = 10;
  gCtx.strokeRect(12, 12, 1000, 232);

  // NH 48 Shield
  gCtx.fillStyle = '#facc15';
  gCtx.fillRect(42, 46, 150, 80);
  gCtx.fillStyle = '#052e16';
  gCtx.fillRect(42, 126, 150, 80);
  gCtx.fillStyle = '#111827';
  gCtx.font = 'bold 42px sans-serif';
  gCtx.textAlign = 'center';
  gCtx.fillText('NH', 117, 102);
  gCtx.fillStyle = '#ffffff';
  gCtx.fillText('48', 117, 182);

  // Destinations
  gCtx.textAlign = 'left';
  gCtx.fillStyle = '#ffffff';
  gCtx.font = 'bold 54px sans-serif';
  gCtx.fillText('MUMBAI   86 km', 240, 104);
  gCtx.fillText('PUNE     42 km', 240, 182);

  // Downward lane arrows
  gCtx.fillStyle = '#facc15';
  gCtx.font = 'bold 56px sans-serif';
  gCtx.fillText('↓  FAST LANE', 690, 106);
  gCtx.fillStyle = '#e2e8f0';
  gCtx.font = 'bold 40px sans-serif';
  gCtx.fillText('SPEED LIMIT 100', 690, 178);
  const gantryTexture = track(configureColorTex(ganCanvas, maxAnisotropy));

  // 6. FASTag Toll Plaza Banner
  const [tollCanvas, tCtx] = makeCanvas(1024, 256);
  tCtx.fillStyle = '#1e3a8a';
  tCtx.fillRect(0, 0, 1024, 256);
  tCtx.fillStyle = '#f97316';
  tCtx.fillRect(0, 0, 1024, 34);
  tCtx.fillStyle = '#16a34a';
  tCtx.fillRect(0, 222, 1024, 34);
  tCtx.fillStyle = '#ffffff';
  tCtx.textAlign = 'center';
  tCtx.font = 'bold 34px sans-serif';
  tCtx.fillText('NATIONAL HIGHWAYS AUTHORITY OF INDIA', 512, 84);
  tCtx.fillStyle = '#facc15';
  tCtx.font = 'bold 68px sans-serif';
  tCtx.fillText('FASTag   TOLL PLAZA', 512, 160);
  tCtx.fillStyle = '#e2e8f0';
  tCtx.font = 'bold 28px sans-serif';
  tCtx.fillText('KEEP MOVING · VIP EXPRESS LANE OPEN', 512, 204);
  const tollBannerTexture = track(configureColorTex(tollCanvas, maxAnisotropy));

  // 7. Indian Truck Art Tailgate Textures
  const truckPalettes = [
    { bg: '#b91c1c', trim: '#facc15', banner: '#0ea5e9', slogan: 'HORN OK PLEASE' },
    { bg: '#047857', trim: '#fb923c', banner: '#fde047', slogan: 'BLOW HORN · TATA' },
    { bg: '#c2410c', trim: '#fef08a', banner: '#1d4ed8', slogan: 'MERA BHARAT MAHAAN' },
  ];
  const truckArtTextures = truckPalettes.map((pal) => {
    const [tc, tx] = makeCanvas(512, 512);
    tx.fillStyle = pal.bg;
    tx.fillRect(0, 0, 512, 512);

    // Ornate border
    tx.strokeStyle = pal.trim;
    tx.lineWidth = 18;
    tx.strokeRect(18, 18, 476, 476);

    // Decorative lotus/sunburst triangles
    for (let i = 0; i < 12; i++) {
      tx.fillStyle = i % 2 === 0 ? '#facc15' : '#22d3ee';
      tx.beginPath();
      tx.moveTo(40 + i * 36, 46);
      tx.lineTo(58 + i * 36, 82);
      tx.lineTo(22 + i * 36, 82);
      tx.closePath();
      tx.fill();
    }

    // Center banner
    tx.fillStyle = pal.banner;
    tx.fillRect(42, 160, 428, 130);
    tx.strokeStyle = '#ffffff';
    tx.lineWidth = 6;
    tx.strokeRect(42, 160, 428, 130);

    tx.fillStyle = '#ffffff';
    tx.textAlign = 'center';
    tx.font = 'bold 38px sans-serif';
    tx.fillText(pal.slogan, 256, 238);

    // Big OK / reflectors
    tx.fillStyle = '#fde047';
    tx.font = 'bold 64px sans-serif';
    tx.fillText('OK', 256, 390);
    tx.fillStyle = '#ef4444';
    tx.fillRect(50, 420, 90, 32);
    tx.fillRect(372, 420, 90, 32);
    tx.fillStyle = '#ffffff';
    tx.font = 'bold 20px sans-serif';
    tx.fillText('STOP', 95, 443);
    tx.fillText('STOP', 417, 443);

    return track(configureColorTex(tc, maxAnisotropy));
  });

  // 8. Roadside Dhaba & Village Shop Facades
  const shopConfigs = [
    { wall: '#fef3c7', signBg: '#b91c1c', title: 'SHER-E-PUNJAB DHABA', sub: 'CHAI · PARATHA · LASSI' },
    { wall: '#e0f2fe', signBg: '#0369a1', title: 'NH-48 HIGHWAY CHAI', sub: 'COLD DRINKS · SNACKS · TYRE' },
    { wall: '#fce7f3', signBg: '#7e22ce', title: 'MAHARASHTRA MOTORS', sub: 'PUNCTURE · OIL · SPARES' },
  ];
  const shopTextures = shopConfigs.map((cfg) => {
    const [sc, sx] = makeCanvas(512, 256);
    sx.fillStyle = cfg.wall;
    sx.fillRect(0, 0, 512, 256);
    // Painted signboard
    sx.fillStyle = cfg.signBg;
    sx.fillRect(16, 16, 480, 82);
    sx.fillStyle = '#ffffff';
    sx.textAlign = 'center';
    sx.font = 'bold 30px sans-serif';
    sx.fillText(cfg.title, 256, 56);
    sx.fillStyle = '#fde047';
    sx.font = 'bold 18px sans-serif';
    sx.fillText(cfg.sub, 256, 84);
    // Shutters / doorway
    sx.fillStyle = '#334155';
    sx.fillRect(44, 118, 180, 138);
    sx.fillRect(288, 118, 180, 138);
    sx.strokeStyle = '#64748b';
    sx.lineWidth = 3;
    for (let y = 132; y < 256; y += 16) {
      sx.beginPath();
      sx.moveTo(44, y);
      sx.lineTo(224, y);
      sx.moveTo(288, y);
      sx.lineTo(468, y);
      sx.stroke();
    }
    return track(configureColorTex(sc, maxAnisotropy));
  });

  // 9. Petrol Pump Canopy
  const [petCanvas, pCtx] = makeCanvas(512, 128);
  pCtx.fillStyle = '#ea580c';
  pCtx.fillRect(0, 0, 512, 74);
  pCtx.fillStyle = '#1e3a8a';
  pCtx.fillRect(0, 74, 512, 54);
  pCtx.fillStyle = '#ffffff';
  pCtx.textAlign = 'center';
  pCtx.font = 'bold 38px sans-serif';
  pCtx.fillText('BHARAT PETROLEUM', 256, 52);
  pCtx.fillStyle = '#facc15';
  pCtx.font = 'bold 24px sans-serif';
  pCtx.fillText('PETROL · SPEED · DIESEL · CNG', 256, 108);
  const petrolCanopyTexture = track(configureColorTex(petCanvas, maxAnisotropy));

  // 10. Indian Highway Milestone Stones
  const milestoneLabels = ['PUNE 42', 'MUMBAI 86', 'NASHIK 110'];
  const milestoneTextures = milestoneLabels.map((lbl) => {
    const [mc, mx] = makeCanvas(128, 256);
    mx.fillStyle = '#facc15';
    mx.fillRect(0, 0, 128, 86);
    mx.fillStyle = '#f8fafc';
    mx.fillRect(0, 86, 128, 170);
    mx.fillStyle = '#111827';
    mx.textAlign = 'center';
    mx.font = 'bold 28px sans-serif';
    mx.fillText('NH 48', 64, 56);
    const [city, dist] = lbl.split(' ');
    mx.font = 'bold 22px sans-serif';
    mx.fillText(city, 64, 145);
    mx.font = 'bold 36px sans-serif';
    mx.fillText(dist, 64, 198);
    mx.font = 'bold 16px sans-serif';
    mx.fillText('KM', 64, 224);
    return track(configureColorTex(mc, maxAnisotropy));
  });

  // 11. Cockpit Dashboard Cluster
  const [dashCanvas, dCtx] = makeCanvas(512, 192);
  dCtx.fillStyle = '#090d16';
  dCtx.fillRect(0, 0, 512, 192);
  // Left RPM dial
  dCtx.strokeStyle = '#38bdf8';
  dCtx.lineWidth = 6;
  dCtx.beginPath();
  dCtx.arc(140, 104, 64, Math.PI * 0.75, Math.PI * 2.1);
  dCtx.stroke();
  dCtx.strokeStyle = '#ef4444';
  dCtx.beginPath();
  dCtx.arc(140, 104, 64, Math.PI * 1.85, Math.PI * 2.25);
  dCtx.stroke();
  // Right Speedo dial
  dCtx.strokeStyle = '#f59e0b';
  dCtx.lineWidth = 6;
  dCtx.beginPath();
  dCtx.arc(372, 104, 64, Math.PI * 0.75, Math.PI * 2.25);
  dCtx.stroke();
  // Center infotainment map screen
  dCtx.fillStyle = '#0f172a';
  dCtx.fillRect(216, 42, 80, 108);
  dCtx.strokeStyle = '#22c55e';
  dCtx.lineWidth = 2;
  dCtx.strokeRect(216, 42, 80, 108);
  dCtx.fillStyle = '#22c55e';
  dCtx.font = 'bold 14px monospace';
  dCtx.textAlign = 'center';
  dCtx.fillText('NH-48', 256, 86);
  dCtx.fillStyle = '#38bdf8';
  dCtx.fillText('GPS OK', 256, 114);
  const dashboardTexture = track(configureColorTex(dashCanvas, maxAnisotropy));

  // 12. Radial Contact Shadow
  const [csCanvas, csCtx] = makeCanvas(128, 128);
  const csGrad = csCtx.createRadialGradient(64, 64, 12, 64, 64, 62);
  csGrad.addColorStop(0, 'rgba(0,0,0,0.85)');
  csGrad.addColorStop(0.65, 'rgba(0,0,0,0.42)');
  csGrad.addColorStop(1, 'rgba(0,0,0,0)');
  csCtx.fillStyle = csGrad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadowTexture = track(configureColorTex(csCanvas, 1));

  // 13. Nitro Exhaust Flame Sprite
  const [nfCanvas, nfCtx] = makeCanvas(128, 128);
  const nfGrad = nfCtx.createRadialGradient(64, 64, 4, 64, 64, 60);
  nfGrad.addColorStop(0, 'rgba(255,255,255,1)');
  nfGrad.addColorStop(0.25, 'rgba(56,189,248,0.95)');
  nfGrad.addColorStop(0.6, 'rgba(249,115,22,0.65)');
  nfGrad.addColorStop(1, 'rgba(249,115,22,0)');
  nfCtx.fillStyle = nfGrad;
  nfCtx.fillRect(0, 0, 128, 128);
  const nitroFlameTexture = track(configureColorTex(nfCanvas, 1));

  return {
    roadAlbedo,
    roadRoughness,
    medianTexture,
    farmlandAlbedo,
    gantryTexture,
    tollBannerTexture,
    truckArtTextures,
    shopTextures,
    petrolCanopyTexture,
    milestoneTextures,
    dashboardTexture,
    contactShadowTexture,
    nitroFlameTexture,
    dispose: () => {
      allTextures.forEach((t) => t.dispose());
    },
  };
}
