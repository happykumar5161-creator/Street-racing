import * as THREE from 'three';
import { TextureBundle } from './textures';

export type TrafficKind = 'truck' | 'bus' | 'car' | 'auto';

export interface TrafficInstance {
  id: number;
  kind: TrafficKind;
  group: THREE.Group;
  wheels: THREE.Mesh[];
  brakeMat: THREE.MeshStandardMaterial;
  headMat: THREE.MeshStandardMaterial;
  halfWidth: number;
  halfLength: number;
  lane: number; // 0, 1, 2 (player carriageway) or 3, 4, 5 (oncoming)
  direction: 1 | -1; // 1 = moving forward (-Z), -1 = oncoming (+Z)
  speedMs: number;
  targetSpeedMs: number;
  isBraking: boolean;
  nearMissed: boolean;
  targetX: number;
}

export interface TrafficAssetPool {
  createVehicle: (kind: TrafficKind, id: number, enableShadows: boolean) => TrafficInstance;
  dispose: () => void;
}

export function createTrafficFactory(textures: TextureBundle): TrafficAssetPool {
  const sharedGeos: THREE.BufferGeometry[] = [];
  const sharedMats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    sharedGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    sharedMats.push(m);
    return m;
  };

  const tireMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x171717, roughness: 0.88 }));
  const rimMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.8, roughness: 0.3 }));
  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      metalness: 0.2,
      roughness: 0.08,
      clearcoat: 1.0,
    }),
  );
  const darkMetal = trackMat(new THREE.MeshStandardMaterial({ color: 0x27272a, metalness: 0.5, roughness: 0.5 }));
  const chromeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.18 }));

  const wheelGeoSmall = trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.18, 16));
  wheelGeoSmall.rotateZ(Math.PI / 2);

  const wheelGeoCar = trackGeo(new THREE.CylinderGeometry(0.33, 0.33, 0.22, 16));
  wheelGeoCar.rotateZ(Math.PI / 2);

  const wheelGeoHeavy = trackGeo(new THREE.CylinderGeometry(0.48, 0.48, 0.28, 18));
  wheelGeoHeavy.rotateZ(Math.PI / 2);

  const truckCabColors = [0xea580c, 0x0284c7, 0x15803d, 0xd97706];
  const busColors = [
    { body: 0xb91c1c, stripe: 0xfef3c7 }, // MSRTC Lal Pari Red & Cream
    { body: 0x1d4ed8, stripe: 0xe2e8f0 }, // Express Blue & Silver
    { body: 0x047857, stripe: 0xfde047 }, // State Green & Yellow
  ];
  const carColors = [0xf8fafc, 0x94a3b8, 0x1e293b, 0x2563eb, 0xdc2626, 0xca8a04];

  function createVehicle(kind: TrafficKind, id: number, enableShadows: boolean): TrafficInstance {
    const group = new THREE.Group();
    const wheels: THREE.Mesh[] = [];

    const brakeMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: 0xff1111,
      emissiveIntensity: 0.7,
      roughness: 0.25,
    });
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xfef08a,
      emissiveIntensity: 1.6,
      roughness: 0.15,
    });

    // Contact shadow
    const shadow = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(2.6, 5.2)),
      trackMat(
        new THREE.MeshBasicMaterial({
          map: textures.contactShadowTexture,
          transparent: true,
          depthWrite: false,
          opacity: 0.65,
        }),
      ),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    group.add(shadow);

    let halfWidth = 1.0;
    let halfLength = 2.2;

    if (kind === 'truck') {
      halfWidth = 1.24;
      halfLength = 3.85;
      shadow.scale.set(1.2, 1.6, 1);

      const cabColor = truckCabColors[id % truckCabColors.length];
      const cabMat = trackMat(
        new THREE.MeshPhysicalMaterial({ color: cabColor, roughness: 0.35, clearcoat: 0.6 }),
      );
      const artTex = textures.truckArtTextures[id % textures.truckArtTextures.length];
      const cargoMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 }));
      const artMat = trackMat(new THREE.MeshStandardMaterial({ map: artTex, roughness: 0.55 }));

      // Chassis rail
      const chassis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.15, 0.32, 7.3)), darkMetal);
      chassis.position.set(0, 0.62, 0);
      group.add(chassis);

      // Cab (front is -Z)
      const cab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.28, 1.85, 2.0)), cabMat);
      cab.position.set(0, 1.65, -2.55);
      cab.castShadow = enableShadows;
      group.add(cab);

      // Cab decorative crown / carrier
      const crown = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.25, 1.6)), chromeMat);
      crown.position.set(0, 2.7, -2.5);
      group.add(crown);

      // Cab windshield
      const windshield = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.04, 0.72)), glassMat);
      windshield.position.set(0, 1.95, -3.56);
      windshield.rotation.y = Math.PI;
      group.add(windshield);

      // Cargo box
      const cargo = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.38, 2.25, 5.1)), cargoMat);
      cargo.position.set(0, 1.95, 1.05);
      cargo.castShadow = enableShadows;
      cargo.receiveShadow = enableShadows;
      group.add(cargo);

      // Iconic "HORN OK PLEASE" painted tailgate
      const tailgate = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.34, 2.2)), artMat);
      tailgate.position.set(0, 1.95, 3.61);
      group.add(tailgate);

      // Headlights & Taillights
      [-0.85, 0.85].forEach((lx) => {
        const hl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.16, 0.06)), headMat);
        hl.position.set(lx, 0.92, -3.56);
        group.add(hl);

        const tl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.14, 0.06)), brakeMat);
        tl.position.set(lx, 0.66, 3.66);
        group.add(tl);
      });

      // 6 Heavy Wheels (Front + Dual Rear)
      const wheelPositions: Array<[number, number]> = [
        [-1.08, -2.4],
        [1.08, -2.4],
        [-1.08, 1.3],
        [1.08, 1.3],
        [-1.08, 2.5],
        [1.08, 2.5],
      ];
      wheelPositions.forEach(([wx, wz]) => {
        const w = new THREE.Mesh(wheelGeoHeavy, tireMat);
        w.position.set(wx, 0.48, wz);
        group.add(w);
        wheels.push(w);
      });
    } else if (kind === 'bus') {
      halfWidth = 1.25;
      halfLength = 4.55;
      shadow.scale.set(1.25, 1.85, 1);

      const scheme = busColors[id % busColors.length];
      const bodyMat = trackMat(
        new THREE.MeshPhysicalMaterial({ color: scheme.body, roughness: 0.32, clearcoat: 0.7 }),
      );
      const stripeMat = trackMat(new THREE.MeshStandardMaterial({ color: scheme.stripe, roughness: 0.4 }));

      // Main coach shell
      const hull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.42, 2.45, 8.9)), bodyMat);
      hull.position.set(0, 1.65, 0);
      hull.castShadow = enableShadows;
      hull.receiveShadow = enableShadows;
      group.add(hull);

      // Accent stripe
      const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.45, 0.45, 8.92)), stripeMat);
      stripe.position.set(0, 1.15, 0);
      group.add(stripe);

      // Continuous side window band
      const sideGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.46, 0.85, 7.9)), glassMat);
      sideGlass.position.set(0, 2.15, 0.15);
      group.add(sideGlass);

      // Front windshield
      const frontGlass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.22, 1.05)), glassMat);
      frontGlass.position.set(0, 2.05, -4.46);
      frontGlass.rotation.y = Math.PI;
      group.add(frontGlass);

      // Roof AC / luggage rack
      const roofUnit = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 0.25, 5.2)), chromeMat);
      roofUnit.position.set(0, 2.98, 0.3);
      group.add(roofUnit);

      // Lights
      [-0.88, 0.88].forEach((lx) => {
        const hl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.16, 0.06)), headMat);
        hl.position.set(lx, 0.88, -4.46);
        group.add(hl);

        const tl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.4, 0.18, 0.06)), brakeMat);
        tl.position.set(lx, 0.92, 4.46);
        group.add(tl);
      });

      [
        [-1.12, -2.7],
        [1.12, -2.7],
        [-1.12, 2.4],
        [1.12, 2.4],
      ].forEach(([wx, wz]) => {
        const w = new THREE.Mesh(wheelGeoHeavy, tireMat);
        w.position.set(wx, 0.48, wz);
        group.add(w);
        wheels.push(w);
      });
    } else if (kind === 'auto') {
      // Iconic Indian Auto-Rickshaw (3-wheeler)
      halfWidth = 0.72;
      halfLength = 1.35;
      shadow.scale.set(0.7, 0.65, 1);

      const blackMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.4 }));
      const yellowMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 }));
      const greenMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.38 }));
      const topMat = id % 2 === 0 ? yellowMat : greenMat;

      // Lower tub
      const lower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.28, 0.65, 2.35)), blackMat);
      lower.position.set(0, 0.58, 0.1);
      lower.castShadow = enableShadows;
      group.add(lower);

      // Yellow/Green cowl & rear hood
      const hood = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.24, 0.82, 1.25)), topMat);
      hood.position.set(0, 1.25, 0.6);
      hood.castShadow = enableShadows;
      group.add(hood);

      // Canopy roof
      const canopy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.26, 0.14, 2.1)), blackMat);
      canopy.position.set(0, 1.72, 0.15);
      group.add(canopy);

      // Front shield + windshield
      const frontCowl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, 0.78, 0.45)), topMat);
      frontCowl.position.set(0, 0.72, -1.0);
      group.add(frontCowl);
      const ws = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.84, 0.55)), glassMat);
      ws.position.set(0, 1.32, -0.82);
      ws.rotation.x = 0.25;
      ws.rotation.y = Math.PI;
      group.add(ws);

      // Single center headlight + twin taillights
      const hl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 12)), headMat);
      hl.rotation.x = Math.PI / 2;
      hl.position.set(0, 0.75, -1.24);
      group.add(hl);

      [-0.45, 0.45].forEach((tx) => {
        const tl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.1, 0.05)), brakeMat);
        tl.position.set(tx, 0.68, 1.28);
        group.add(tl);
      });

      // 3 wheels
      const fw = new THREE.Mesh(wheelGeoSmall, tireMat);
      fw.position.set(0, 0.28, -0.95);
      group.add(fw);
      wheels.push(fw);

      [-0.58, 0.58].forEach((wx) => {
        const rw = new THREE.Mesh(wheelGeoSmall, tireMat);
        rw.position.set(wx, 0.28, 0.85);
        group.add(rw);
        wheels.push(rw);
      });
    } else {
      // Indian Commuter Car (Hatch/Sedan)
      halfWidth = 0.94;
      halfLength = 2.1;
      shadow.scale.set(0.92, 0.92, 1);

      const color = carColors[id % carColors.length];
      const paintMat = trackMat(
        new THREE.MeshPhysicalMaterial({
          color,
          metalness: 0.7,
          roughness: 0.25,
          clearcoat: 1.0,
          clearcoatRoughness: 0.08,
        }),
      );

      const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.78, 0.58, 4.1)), paintMat);
      body.position.set(0, 0.58, 0);
      body.castShadow = enableShadows;
      body.receiveShadow = enableShadows;
      group.add(body);

      const cabin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.52, 0.52, 2.05)), paintMat);
      cabin.position.set(0, 1.1, 0.22);
      cabin.castShadow = enableShadows;
      group.add(cabin);

      const glassBand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.55, 0.4, 1.92)), glassMat);
      glassBand.position.set(0, 1.08, 0.22);
      group.add(glassBand);

      [-0.62, 0.62].forEach((lx) => {
        const hl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.1, 0.06)), headMat);
        hl.position.set(lx, 0.62, -2.06);
        group.add(hl);

        const tl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.3, 0.1, 0.06)), brakeMat);
        tl.position.set(lx, 0.66, 2.06);
        group.add(tl);
      });

      [
        [-0.82, -1.25],
        [0.82, -1.25],
        [-0.82, 1.25],
        [0.82, 1.25],
      ].forEach(([wx, wz]) => {
        const w = new THREE.Mesh(wheelGeoCar, tireMat);
        w.position.set(wx, 0.33, wz);
        const rim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.21, 0.21, 0.23, 12)), rimMat);
        rim.rotation.z = Math.PI / 2;
        w.add(rim);
        group.add(w);
        wheels.push(w);
      });
    }

    return {
      id,
      kind,
      group,
      wheels,
      brakeMat,
      headMat,
      halfWidth,
      halfLength,
      lane: 0,
      direction: 1,
      speedMs: 18,
      targetSpeedMs: 18,
      isBraking: false,
      nearMissed: false,
      targetX: 0,
    };
  }

  return {
    createVehicle,
    dispose: () => {
      sharedGeos.forEach((g) => g.dispose());
      sharedMats.forEach((m) => m.dispose());
    },
  };
}
