import * as THREE from 'three';
import { CarSpec, PaintOption } from '../types/game';
import { TextureBundle } from './textures';

export interface BuiltPlayerCar {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  frontLeftSteer: THREE.Group;
  frontRightSteer: THREE.Group;
  wheels: THREE.Group[];
  steeringWheel: THREE.Group;
  paintMaterial: THREE.MeshPhysicalMaterial;
  brakeLightMaterial: THREE.MeshStandardMaterial;
  headlightMaterial: THREE.MeshStandardMaterial;
  headlightSpotLeft: THREE.SpotLight;
  headlightSpotRight: THREE.SpotLight;
  headlightBeams: THREE.Group;
  nitroFlames: THREE.Mesh[];
  setPaint: (paint: PaintOption) => void;
  setHeadlights: (on: boolean) => void;
  setBraking: (braking: boolean) => void;
  setNitro: (active: boolean, time: number) => void;
  dispose: () => void;
}

function createSideProfileShape(spec: CarSpec): THREE.Shape {
  const { length, height } = spec.dimensions;
  const halfL = length / 2;
  const s = new THREE.Shape();

  // Base floor clearance
  const floorY = 0.22;

  if (spec.bodyStyle === 'hatchback') {
    s.moveTo(-halfL + 0.12, floorY);
    s.lineTo(halfL - 0.1, floorY);
    // Front bumper & hood
    s.lineTo(halfL, floorY + 0.28);
    s.lineTo(halfL - 0.08, floorY + 0.56);
    s.lineTo(halfL - 0.95, floorY + 0.68);
    // Windshield rake
    s.lineTo(0.28, height - 0.04);
    // Roofline
    s.lineTo(-1.18, height - 0.03);
    // Hatch rear angle
    s.lineTo(-halfL + 0.08, floorY + 0.66);
    s.lineTo(-halfL, floorY + 0.34);
    s.closePath();
  } else if (spec.bodyStyle === 'sedan') {
    s.moveTo(-halfL + 0.14, floorY);
    s.lineTo(halfL - 0.12, floorY);
    // Front splitter & sleek hood
    s.lineTo(halfL, floorY + 0.24);
    s.lineTo(halfL - 0.1, floorY + 0.54);
    s.lineTo(halfL - 1.25, floorY + 0.66);
    // Steep windshield
    s.lineTo(0.2, height - 0.02);
    // Coupe roofline
    s.lineTo(-0.85, height - 0.02);
    // Rear window & trunk deck
    s.lineTo(-1.55, floorY + 0.72);
    s.lineTo(-halfL + 0.06, floorY + 0.68);
    s.lineTo(-halfL, floorY + 0.3);
    s.closePath();
  } else {
    // SUV
    s.moveTo(-halfL + 0.14, floorY);
    s.lineTo(halfL - 0.12, floorY);
    s.lineTo(halfL, floorY + 0.32);
    s.lineTo(halfL - 0.08, floorY + 0.72);
    s.lineTo(halfL - 1.15, floorY + 0.8);
    s.lineTo(0.35, height);
    s.lineTo(-1.7, height - 0.02);
    s.lineTo(-halfL + 0.1, floorY + 0.82);
    s.lineTo(-halfL, floorY + 0.36);
    s.closePath();
  }

  return s;
}

function createWheelAssembly(
  radius: number,
  width: number,
  isLeft: boolean,
  tireMat: THREE.Material,
  alloyMat: THREE.Material,
  caliperMat: THREE.Material,
  discMat: THREE.Material,
): THREE.Group {
  const wheelGroup = new THREE.Group();

  // Rubber tire
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 28);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  tire.receiveShadow = true;
  wheelGroup.add(tire);

  // Inner alloy barrel
  const rimRadius = radius * 0.66;
  const rimGeo = new THREE.CylinderGeometry(rimRadius, rimRadius, width + 0.01, 24);
  rimGeo.rotateZ(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, alloyMat);
  wheelGroup.add(rim);

  // 5-double-spoke pattern on outer face
  const sideSign = isLeft ? -1 : 1;
  const spokeGeo = new THREE.BoxGeometry(0.025, rimRadius * 1.85, 0.035);
  for (let i = 0; i < 5; i++) {
    const spoke = new THREE.Mesh(spokeGeo, alloyMat);
    spoke.position.x = sideSign * (width * 0.48);
    spoke.rotation.x = (i / 5) * Math.PI;
    wheelGroup.add(spoke);
  }

  // Center hub cap
  const hubGeo = new THREE.CylinderGeometry(radius * 0.16, radius * 0.16, 0.03, 16);
  hubGeo.rotateZ(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, caliperMat);
  hub.position.x = sideSign * (width * 0.5);
  wheelGroup.add(hub);

  // Brake disc (slightly inset)
  const discGeo = new THREE.CylinderGeometry(radius * 0.52, radius * 0.52, 0.02, 20);
  discGeo.rotateZ(Math.PI / 2);
  const disc = new THREE.Mesh(discGeo, discMat);
  disc.position.x = -sideSign * 0.02;
  wheelGroup.add(disc);

  return wheelGroup;
}

export function buildPlayerCar(
  spec: CarSpec,
  paint: PaintOption,
  textures: TextureBundle,
  enableShadows: boolean,
): BuiltPlayerCar {
  const disposables: Array<{ dispose: () => void }> = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const { width, height, length, wheelRadius, wheelWidth, wheelBase, trackWidth } = spec.dimensions;

  // Materials
  const paintMaterial = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(paint.hex),
      metalness: paint.metalness,
      roughness: paint.roughness,
      clearcoat: paint.clearcoat,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.5,
    }),
  );

  const carbonTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x16181d,
      metalness: 0.35,
      roughness: 0.45,
    }),
  );

  const interiorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e2128,
      metalness: 0.1,
      roughness: 0.78,
    }),
  );

  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0b1420,
      metalness: 0.15,
      roughness: 0.05,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
    }),
  );

  const tireMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x15171a,
      metalness: 0.05,
      roughness: 0.85,
    }),
  );

  const alloyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd4d4d8,
      metalness: 0.92,
      roughness: 0.2,
    }),
  );

  const caliperMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      metalness: 0.5,
      roughness: 0.3,
    }),
  );

  const discMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.85,
      roughness: 0.32,
    }),
  );

  const headlightMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xe0f2fe,
      emissiveIntensity: 1.4,
      roughness: 0.1,
    }),
  );

  const brakeLightMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: 0xff1e1e,
      emissiveIntensity: 0.8,
      roughness: 0.2,
    }),
  );

  // Car faces -Z in Three.js world (forward = -Z)
  // Shape was authored in X = front (+halfL) to rear (-halfL), Y = up.
  // Rotating Y by +PI/2 maps +X -> -Z (forward)!
  const profileShape = createSideProfileShape(spec);
  const bodyWidth = width - 0.14;
  const extrudeGeo = trackGeo(
    new THREE.ExtrudeGeometry(profileShape, {
      depth: bodyWidth,
      bevelEnabled: true,
      bevelThickness: 0.07,
      bevelSize: 0.05,
      bevelSegments: 3,
    }),
  );
  extrudeGeo.translate(0, 0, -bodyWidth / 2);
  extrudeGeo.rotateY(Math.PI / 2);

  // Sculpt main lower chassis & upper greenhouse separately so cockpit is open inside!
  // Lower sculpted body shell
  const lowerHullGeo = trackGeo(new THREE.BoxGeometry(width - 0.04, 0.52, length - 0.12));
  const lowerHull = new THREE.Mesh(lowerHullGeo, paintMaterial);
  lowerHull.position.set(0, 0.5, 0);
  lowerHull.castShadow = enableShadows;
  lowerHull.receiveShadow = enableShadows;
  bodyGroup.add(lowerHull);

  // Sculpted hood & upper aero contour
  const hoodGeo = trackGeo(new THREE.BoxGeometry(width - 0.12, 0.14, length * 0.34));
  const hoodMesh = new THREE.Mesh(hoodGeo, paintMaterial);
  hoodMesh.position.set(0, 0.78, -length * 0.28);
  hoodMesh.rotation.x = 0.09;
  hoodMesh.castShadow = enableShadows;
  bodyGroup.add(hoodMesh);

  // Roof cap
  const roofLen = spec.bodyStyle === 'suv' ? length * 0.44 : length * 0.34;
  const roofZ = spec.bodyStyle === 'hatchback' ? 0.38 : 0.24;
  const roofGeo = trackGeo(new THREE.BoxGeometry(width - 0.34, 0.09, roofLen));
  const roofMesh = new THREE.Mesh(roofGeo, paintMaterial);
  roofMesh.position.set(0, height - 0.04, roofZ);
  roofMesh.castShadow = enableShadows;
  bodyGroup.add(roofMesh);

  // A, B, C Pillars (thin realistic framing around cabin so Cockpit View feels authentic!)
  const pillarGeo = trackGeo(new THREE.BoxGeometry(0.07, 0.58, 0.08));
  const cabinTopY = height - 0.06;
  const cabinMidY = cabinTopY - 0.26;
  [-1, 1].forEach((side) => {
    const px = side * (width / 2 - 0.18);
    // A-pillar (sloped windshield frame)
    const aPillar = new THREE.Mesh(pillarGeo, carbonTrimMat);
    aPillar.position.set(px, cabinMidY, -0.48);
    aPillar.rotation.x = -0.68;
    aPillar.rotation.z = side * 0.14;
    bodyGroup.add(aPillar);

    // B-pillar
    const bPillar = new THREE.Mesh(pillarGeo, carbonTrimMat);
    bPillar.position.set(px, cabinMidY, 0.25);
    bPillar.rotation.z = side * 0.12;
    bodyGroup.add(bPillar);

    // C-pillar
    const cPillar = new THREE.Mesh(pillarGeo, paintMaterial);
    cPillar.position.set(px, cabinMidY, spec.bodyStyle === 'suv' ? 1.45 : 1.05);
    cPillar.rotation.x = spec.bodyStyle === 'suv' ? 0.18 : 0.56;
    cPillar.rotation.z = side * 0.14;
    bodyGroup.add(cPillar);

    // Side wing mirrors
    const mirrorArm = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.16, 0.06, 0.08)),
      carbonTrimMat,
    );
    mirrorArm.position.set(side * (width / 2 + 0.02), 0.92, -0.58);
    bodyGroup.add(mirrorArm);
    const mirrorCap = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.14, 0.1, 0.12)),
      paintMaterial,
    );
    mirrorCap.position.set(side * (width / 2 + 0.08), 0.94, -0.56);
    bodyGroup.add(mirrorCap);

    // Flared wheel arch fenders
    [-wheelBase / 2, wheelBase / 2].forEach((wz) => {
      const archGeo = trackGeo(
        new THREE.TorusGeometry(wheelRadius + 0.08, 0.055, 8, 16, Math.PI),
      );
      archGeo.rotateY(Math.PI / 2);
      const arch = new THREE.Mesh(archGeo, carbonTrimMat);
      arch.position.set(side * (width / 2 - 0.02), wheelRadius + 0.02, wz);
      bodyGroup.add(arch);
    });
  });

  // Trunk / Rear deck
  if (spec.bodyStyle === 'sedan') {
    const trunk = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(width - 0.12, 0.18, 0.85)),
      paintMaterial,
    );
    trunk.position.set(0, 0.82, length / 2 - 0.45);
    trunk.castShadow = enableShadows;
    bodyGroup.add(trunk);
  }

  // Rear sporty spoiler
  const spoilerWing = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(width - 0.22, 0.04, 0.22)),
    carbonTrimMat,
  );
  const spoilerY = spec.bodyStyle === 'sedan' ? 0.96 : height + 0.02;
  const spoilerZ = spec.bodyStyle === 'sedan' ? length / 2 - 0.18 : length / 2 - 0.35;
  spoilerWing.position.set(0, spoilerY, spoilerZ);
  bodyGroup.add(spoilerWing);

  // Windshields & Side Glass (layered after interior with renderOrder = 2)
  const frontGlass = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(width - 0.36, 0.72)),
    glassMat,
  );
  frontGlass.position.set(0, cabinMidY + 0.02, -0.5);
  frontGlass.rotation.x = -Math.PI / 2 + 0.68;
  frontGlass.material.side = THREE.DoubleSide;
  frontGlass.renderOrder = 2;
  bodyGroup.add(frontGlass);

  const rearGlass = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(width - 0.38, 0.65)),
    glassMat,
  );
  rearGlass.position.set(0, cabinMidY + 0.02, spec.bodyStyle === 'suv' ? 1.55 : 1.1);
  rearGlass.rotation.x = Math.PI / 2 - (spec.bodyStyle === 'suv' ? 0.22 : 0.62);
  rearGlass.material.side = THREE.DoubleSide;
  rearGlass.renderOrder = 2;
  bodyGroup.add(rearGlass);

  // Front grille, splitter, Indian license plate
  const grille = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(width * 0.56, 0.24, 0.06)),
    carbonTrimMat,
  );
  grille.position.set(0, 0.46, -length / 2 + 0.03);
  bodyGroup.add(grille);

  const splitter = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(width - 0.06, 0.05, 0.18)),
    carbonTrimMat,
  );
  splitter.position.set(0, 0.24, -length / 2 + 0.04);
  bodyGroup.add(splitter);

  const diffuser = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(width - 0.14, 0.16, 0.14)),
    carbonTrimMat,
  );
  diffuser.position.set(0, 0.28, length / 2 - 0.04);
  bodyGroup.add(diffuser);

  // Twin exhaust tips
  const exhaustGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.05, 0.16, 14));
  exhaustGeo.rotateX(Math.PI / 2);
  [-0.45, 0.45].forEach((ex) => {
    const tip = new THREE.Mesh(exhaustGeo, alloyMat);
    tip.position.set(ex, 0.24, length / 2 + 0.02);
    bodyGroup.add(tip);
  });

  // Indian Number Plate (Rear)
  const plateMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }),
  );
  const rearPlate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.48, 0.11, 0.02)), plateMat);
  rearPlate.position.set(0, 0.48, length / 2 - 0.01);
  bodyGroup.add(rearPlate);

  // Headlight housings
  const hlGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.1, 0.08));
  [-width * 0.34, width * 0.34].forEach((hx) => {
    const hl = new THREE.Mesh(hlGeo, headlightMaterial);
    hl.position.set(hx, 0.58, -length / 2 + 0.03);
    bodyGroup.add(hl);
  });

  // Tail/Brake lights
  const tlGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.1, 0.06));
  [-width * 0.33, width * 0.33].forEach((tx) => {
    const tl = new THREE.Mesh(tlGeo, brakeLightMaterial);
    tl.position.set(tx, 0.64, length / 2 - 0.02);
    bodyGroup.add(tl);
  });
  // Center LED lightbar accent
  const centerBar = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(width * 0.42, 0.03, 0.04)),
    brakeLightMaterial,
  );
  centerBar.position.set(0, 0.64, length / 2 - 0.02);
  bodyGroup.add(centerBar);

  // Interior Cockpit (Dashboard, Gauges, Right-Hand Drive Steering Wheel for INDIA!, Seats)
  // Note: India is Right-Hand Drive (RHD), so driver sits on +X side!
  const dashBase = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(width - 0.28, 0.24, 0.44)),
    interiorMat,
  );
  dashBase.position.set(0, 0.78, -0.58);
  bodyGroup.add(dashBase);

  const clusterScreen = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.46, 0.16)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: textures.dashboardTexture,
      }),
    ),
  );
  clusterScreen.position.set(0.36, 0.87, -0.35);
  clusterScreen.rotation.x = -0.15;
  bodyGroup.add(clusterScreen);

  // Steering wheel (on Right side for authentic Indian RHD!)
  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(0.36, 0.86, -0.25);
  steeringWheel.rotation.x = -0.35;
  const swRim = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.155, 0.018, 10, 24)),
    carbonTrimMat,
  );
  steeringWheel.add(swRim);
  const swHub = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 14)),
    interiorMat,
  );
  swHub.rotation.x = Math.PI / 2;
  steeringWheel.add(swHub);
  const swSpokeH = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.28, 0.028, 0.02)),
    alloyMat,
  );
  steeringWheel.add(swSpokeH);
  const swSpokeV = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.03, 0.14, 0.02)),
    alloyMat,
  );
  swSpokeV.position.y = -0.07;
  steeringWheel.add(swSpokeV);
  bodyGroup.add(steeringWheel);

  // Seats
  const seatBackGeo = trackGeo(new THREE.BoxGeometry(0.44, 0.56, 0.12));
  [-0.36, 0.36].forEach((sx) => {
    const seat = new THREE.Mesh(seatBackGeo, interiorMat);
    seat.position.set(sx, 0.68, 0.28);
    seat.rotation.x = 0.18;
    bodyGroup.add(seat);
  });

  // Wheels + Steering Pivots (mounted to root so suspension body roll doesn't lift tires off road)
  const frontLeftSteer = new THREE.Group();
  const frontRightSteer = new THREE.Group();
  const frontZ = -wheelBase / 2;
  const rearZ = wheelBase / 2;
  const halfTrack = trackWidth / 2;

  frontLeftSteer.position.set(-halfTrack, wheelRadius, frontZ);
  frontRightSteer.position.set(halfTrack, wheelRadius, frontZ);
  root.add(frontLeftSteer, frontRightSteer);

  const flWheel = createWheelAssembly(
    wheelRadius,
    wheelWidth,
    true,
    tireMat,
    alloyMat,
    caliperMat,
    discMat,
  );
  const frWheel = createWheelAssembly(
    wheelRadius,
    wheelWidth,
    false,
    tireMat,
    alloyMat,
    caliperMat,
    discMat,
  );
  frontLeftSteer.add(flWheel);
  frontRightSteer.add(frWheel);

  const rlWheel = createWheelAssembly(
    wheelRadius,
    wheelWidth,
    true,
    tireMat,
    alloyMat,
    caliperMat,
    discMat,
  );
  rlWheel.position.set(-halfTrack, wheelRadius, rearZ);
  const rrWheel = createWheelAssembly(
    wheelRadius,
    wheelWidth,
    false,
    tireMat,
    alloyMat,
    caliperMat,
    discMat,
  );
  rrWheel.position.set(halfTrack, wheelRadius, rearZ);
  root.add(rlWheel, rrWheel);

  const wheels = [flWheel, frWheel, rlWheel, rrWheel];

  // Grounded radial contact shadow
  const shadowPlane = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(width + 0.85, length + 0.95)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: textures.contactShadowTexture,
        transparent: true,
        depthWrite: false,
        opacity: 0.72,
      }),
    ),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.025;
  root.add(shadowPlane);

  // Headlight SpotLights + Volumetric Light Beams
  const headlightSpotLeft = new THREE.SpotLight(0xfff4d6, 0, 65, Math.PI / 5, 0.55, 1.4);
  headlightSpotLeft.position.set(-width * 0.34, 0.62, -length / 2);
  headlightSpotLeft.target.position.set(-width * 0.34, 0.1, -length / 2 - 22);
  bodyGroup.add(headlightSpotLeft, headlightSpotLeft.target);

  const headlightSpotRight = new THREE.SpotLight(0xfff4d6, 0, 65, Math.PI / 5, 0.55, 1.4);
  headlightSpotRight.position.set(width * 0.34, 0.62, -length / 2);
  headlightSpotRight.target.position.set(width * 0.34, 0.1, -length / 2 - 22);
  bodyGroup.add(headlightSpotRight, headlightSpotRight.target);

  const headlightBeams = new THREE.Group();
  const beamGeo = trackGeo(new THREE.ConeGeometry(2.4, 14, 16, 1, true));
  beamGeo.translate(0, -7, 0);
  beamGeo.rotateX(Math.PI / 2);
  const beamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0.085,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }),
  );
  [-width * 0.34, width * 0.34].forEach((bx) => {
    const b = new THREE.Mesh(beamGeo, beamMat);
    b.position.set(bx, 0.58, -length / 2 - 0.1);
    headlightBeams.add(b);
  });
  headlightBeams.visible = false;
  bodyGroup.add(headlightBeams);

  // Nitro Exhaust Flames
  const flameGeo = trackGeo(new THREE.ConeGeometry(0.11, 0.85, 10));
  flameGeo.rotateX(-Math.PI / 2);
  flameGeo.translate(0, 0, 0.42);
  const flameMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: textures.nitroFlameTexture,
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const nitroFlames: THREE.Mesh[] = [];
  [-0.45, 0.45].forEach((ex) => {
    const f = new THREE.Mesh(flameGeo, flameMat);
    f.position.set(ex, 0.24, length / 2 + 0.06);
    f.visible = false;
    bodyGroup.add(f);
    nitroFlames.push(f);
  });

  // Note: ignore unused extrudeGeo warning by keeping or adding subtle side rocker accents
  // Actually let's use the extrudeGeo inside a subtle inner silhouette or dispose if unused:
  // Wait — let's mount extrudeGeo as an aerodynamic side body shell scaled to fit cleanly!
  // Let's keep our crisp modular chassis + cockpit because it gives clean open cabin windows for 1st-person view!
  extrudeGeo.dispose();

  return {
    root,
    bodyGroup,
    frontLeftSteer,
    frontRightSteer,
    wheels,
    steeringWheel,
    paintMaterial,
    brakeLightMaterial,
    headlightMaterial,
    headlightSpotLeft,
    headlightSpotRight,
    headlightBeams,
    nitroFlames,
    setPaint: (nextPaint: PaintOption) => {
      paintMaterial.color.set(nextPaint.hex);
      paintMaterial.metalness = nextPaint.metalness;
      paintMaterial.roughness = nextPaint.roughness;
      paintMaterial.clearcoat = nextPaint.clearcoat;
    },
    setHeadlights: (on: boolean) => {
      headlightMaterial.emissiveIntensity = on ? 3.2 : 1.1;
      headlightSpotLeft.intensity = on ? 32 : 0;
      headlightSpotRight.intensity = on ? 32 : 0;
      headlightBeams.visible = on;
    },
    setBraking: (braking: boolean) => {
      brakeLightMaterial.emissiveIntensity = braking ? 4.2 : 0.75;
    },
    setNitro: (active: boolean, time: number) => {
      nitroFlames.forEach((f, idx) => {
        f.visible = active;
        if (active) {
          const flicker = 0.85 + Math.sin(time * 48 + idx * 2.1) * 0.35;
          f.scale.set(0.95, 0.95, flicker * 1.45);
        }
      });
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
