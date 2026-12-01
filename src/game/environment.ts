import * as THREE from 'three';
import { TextureBundle } from './textures';

export const CHUNK_LENGTH = 120;
export const CHUNK_COUNT = 10;

// Player carriageway (Left side of divided Indian highway)
export const PLAYER_LANES = [-10.6, -6.9, -3.3] as const;
// Oncoming carriageway (Right side)
export const ONCOMING_LANES = [3.3, 6.9, 10.6] as const;

export const ROAD_MIN_X = -13.0;
export const ROAD_MAX_X = -1.5;

export interface HighwayEnvironment {
  group: THREE.Group;
  roadMaterial: THREE.MeshStandardMaterial;
  streetLampGlowMat: THREE.MeshStandardMaterial;
  update: (playerZ: number) => void;
  setWeatherMode: (wetRoad: boolean, nightLights: boolean) => void;
  dispose: () => void;
}

type ChunkVariant = 'farmland' | 'village' | 'petrol' | 'gantry' | 'toll';

interface HighwayChunk {
  group: THREE.Group;
  zCenter: number;
  index: number;
  gantryGroup: THREE.Group;
  villageGroup: THREE.Group;
  petrolGroup: THREE.Group;
  tollGroup: THREE.Group;
}

export function createHighwayEnvironment(
  textures: TextureBundle,
  enableShadows: boolean,
): HighwayEnvironment {
  const disposables: Array<{ dispose: () => void }> = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const group = new THREE.Group();

  // Shared materials
  const roadMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.roadAlbedo,
      roughnessMap: textures.roadRoughness,
      roughness: 0.82,
      metalness: 0.08,
    }),
  );

  const groundMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.farmlandAlbedo,
      roughness: 0.95,
      metalness: 0.0,
    }),
  );

  const dirtShoulderMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6b5843,
      roughness: 0.95,
    }),
  );

  const medianMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.medianTexture,
      roughness: 0.85,
    }),
  );

  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.78,
      roughness: 0.35,
    }),
  );

  const trunkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4a3525,
      roughness: 0.92,
    }),
  );

  const foliageNeemMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2f5e1e,
      roughness: 0.85,
    }),
  );

  const foliagePalmMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b7a24,
      roughness: 0.82,
    }),
  );

  const shrubMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e4d18,
      roughness: 0.9,
    }),
  );

  const bougainvilleaMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdb2777,
      roughness: 0.75,
    }),
  );

  const hillMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2b3c2c,
      roughness: 0.96,
    }),
  );

  const streetLampGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.2,
      roughness: 0.2,
    }),
  );

  const houseWallMats = [0xfef3c7, 0xe2e8f0, 0xfecdd3, 0xdbeafe].map((c) =>
    trackMat(new THREE.MeshStandardMaterial({ color: c, roughness: 0.88 })),
  );
  const tinRoofMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.55, roughness: 0.5 }),
  );
  const waterTankMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.6 }),
  );

  // Shared Geometries
  const roadPlaneGeo = trackGeo(new THREE.PlaneGeometry(12.5, CHUNK_LENGTH));
  roadPlaneGeo.rotateX(-Math.PI / 2);

  const groundPlaneGeo = trackGeo(new THREE.PlaneGeometry(360, CHUNK_LENGTH));
  groundPlaneGeo.rotateX(-Math.PI / 2);

  const shoulderGeo = trackGeo(new THREE.PlaneGeometry(6.5, CHUNK_LENGTH));
  shoulderGeo.rotateX(-Math.PI / 2);

  const medianGeo = trackGeo(new THREE.BoxGeometry(1.6, 0.75, CHUNK_LENGTH));
  const guardrailGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.34, CHUNK_LENGTH));
  const postGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.8, 0.12));

  const poleGeo = trackGeo(new THREE.CylinderGeometry(0.1, 0.14, 8.5, 8));
  const armGeo = trackGeo(new THREE.BoxGeometry(3.4, 0.12, 0.12));
  const lampHeadGeo = trackGeo(new THREE.BoxGeometry(0.55, 0.14, 0.28));

  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.38, 4.2, 8));
  const canopyGeo = trackGeo(new THREE.DodecahedronGeometry(2.6, 1));
  const palmTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.26, 8.5, 8));
  const palmLeafGeo = trackGeo(new THREE.ConeGeometry(2.2, 1.4, 6));

  function buildNeemTree(): THREE.Group {
    const g = new THREE.Group();
    const t = new THREE.Mesh(trunkGeo, trunkMat);
    t.position.y = 2.1;
    t.castShadow = enableShadows;
    g.add(t);

    const c1 = new THREE.Mesh(canopyGeo, foliageNeemMat);
    c1.position.set(0, 5.1, 0);
    c1.scale.set(1.15, 0.85, 1.15);
    c1.castShadow = enableShadows;
    g.add(c1);

    const c2 = new THREE.Mesh(canopyGeo, foliageNeemMat);
    c2.position.set(1.1, 4.5, 0.6);
    c2.scale.set(0.75, 0.65, 0.75);
    g.add(c2);
    return g;
  }

  function buildPalmTree(): THREE.Group {
    const g = new THREE.Group();
    const t = new THREE.Mesh(palmTrunkGeo, trunkMat);
    t.position.y = 4.25;
    t.castShadow = enableShadows;
    g.add(t);

    const crown = new THREE.Mesh(palmLeafGeo, foliagePalmMat);
    crown.position.y = 8.4;
    crown.rotation.x = Math.PI;
    g.add(crown);
    return g;
  }

  function buildGantry(): THREE.Group {
    const g = new THREE.Group();
    const legGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.28, 7.6, 8));
    [-14.2, -0.8].forEach((lx) => {
      const leg = new THREE.Mesh(legGeo, steelMat);
      leg.position.set(lx, 3.8, 0);
      leg.castShadow = enableShadows;
      g.add(leg);
    });
    const beam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(14.2, 0.55, 0.45)), steelMat);
    beam.position.set(-7.5, 7.4, 0);
    g.add(beam);

    const signMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.gantryTexture,
        roughness: 0.35,
      }),
    );
    const sign = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.8, 2.7, 0.16)), signMat);
    sign.position.set(-7.3, 6.7, 0.32);
    g.add(sign);
    return g;
  }

  function buildVillageAndDhabas(chunkIdx: number): THREE.Group {
    const g = new THREE.Group();
    // Roadside Dhaba / Shop on Left Side
    const shopTex = textures.shopTextures[chunkIdx % textures.shopTextures.length];
    const shopFrontMat = trackMat(new THREE.MeshStandardMaterial({ map: shopTex, roughness: 0.8 }));
    const shop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.5, 3.8, 7.2)), [
      houseWallMats[0],
      shopFrontMat, // +X faces the highway? Wait: shop is at X = -22, so +X faces road!
      tinRoofMat,
      houseWallMats[0],
      houseWallMats[0],
      houseWallMats[0],
    ]);
    // BoxGeometry material index 0 is +X, 1 is -X, 2 is +Y, 3 is -Y, 4 is +Z, 5 is -Z
    // Put shopFrontMat on index 0 (+X) and index 4 (+Z facing oncoming player!)
    shop.material = [
      shopFrontMat,
      houseWallMats[0],
      tinRoofMat,
      houseWallMats[0],
      shopFrontMat,
      houseWallMats[0],
    ];
    shop.position.set(-22.5, 1.9, -15);
    shop.castShadow = enableShadows;
    shop.receiveShadow = enableShadows;
    g.add(shop);

    // Corrugated tin awning
    const awning = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.12, 7.8)), tinRoofMat);
    awning.position.set(-17.4, 3.1, -15);
    awning.rotation.z = -0.22;
    g.add(awning);

    // Village concrete houses further along chunk
    for (let i = 0; i < 3; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const hx = side * (25 + (i % 2) * 8);
      const hz = -38 + i * 32;
      const hw = 7 + (i % 2) * 3;
      const hh = 3.8 + (i % 2) * 2.6;
      const hd = 6.5;

      const house = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(hw, hh, hd)),
        houseWallMats[(chunkIdx + i) % houseWallMats.length],
      );
      house.position.set(hx, hh / 2, hz);
      house.castShadow = enableShadows;
      house.receiveShadow = enableShadows;
      g.add(house);

      // Indian flat roof parapet + plastic black water tank!
      const tank = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.65, 0.65, 1.2, 10)),
        waterTankMat,
      );
      tank.position.set(hx + 1.2, hh + 0.6, hz);
      g.add(tank);
    }

    return g;
  }

  function buildPetrolPump(): THREE.Group {
    const g = new THREE.Group();
    const canopyMat = trackMat(
      new THREE.MeshStandardMaterial({ map: textures.petrolCanopyTexture, roughness: 0.4 }),
    );
    const orangeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.4 }));
    const blueMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4 }));

    // Paved forecourt
    const pad = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(16, 28)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 })),
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(-23.5, 0.04, 0);
    g.add(pad);

    // Canopy roof
    const canopy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11, 1.35, 18)), canopyMat);
    canopy.position.set(-23.5, 5.6, 0);
    canopy.castShadow = enableShadows;
    g.add(canopy);

    // 4 Canopy columns
    [
      [-19.5, -6.5],
      [-27.5, -6.5],
      [-19.5, 6.5],
      [-27.5, 6.5],
    ].forEach(([cx, cz]) => {
      const col = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.5, 5.4, 0.5)), blueMat);
      col.position.set(cx, 2.7, cz);
      g.add(col);
    });

    // Fuel dispenser islands
    [-3.5, 3.5].forEach((fz) => {
      const pump = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 1.85, 0.7)), orangeMat);
      pump.position.set(-22.5, 0.92, fz);
      g.add(pump);
    });

    // Tall price totem sign
    const totem = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 6.2, 0.5)), orangeMat);
    totem.position.set(-16.5, 3.1, 10);
    g.add(totem);

    return g;
  }

  function buildTollPlaza(): THREE.Group {
    const g = new THREE.Group();
    const bannerMat = trackMat(
      new THREE.MeshStandardMaterial({ map: textures.tollBannerTexture, roughness: 0.35 }),
    );
    const boothMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 }));
    const yellowMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 }));

    // Wide canopy across entire highway
    const canopy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(30, 2.2, 8.5)), bannerMat);
    canopy.position.set(0, 6.4, 0);
    canopy.castShadow = enableShadows;
    g.add(canopy);

    // Toll islands between lanes (placed cleanly BETWEEN lane centers so player never hits invisible stuff when in-lane!)
    // Player lanes are -10.6, -6.9, -3.3 -> islands at -12.6, -8.75, -5.1, -1.0
    // Wait: keep islands narrow (0.75m wide) so player has generous 2.85m clearance in every lane!
    const islandXs = [-12.7, -8.75, -5.1, 1.0, 5.1, 8.75, 12.7];
    islandXs.forEach((ix) => {
      const island = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, 0.85, 7.5)), yellowMat);
      island.position.set(ix, 0.42, 0);
      g.add(island);

      const booth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 2.6, 3.2)), boothMat);
      booth.position.set(ix, 2.1, 0);
      g.add(booth);

      const pillar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 6.0, 8)), steelMat);
      pillar.position.set(ix, 3.0, -3.1);
      g.add(pillar);
    });

    return g;
  }

  function applyChunkVariant(chunk: HighwayChunk, chunkIdx: number) {
    chunk.index = chunkIdx;
    // Deterministic pattern along the highway
    let variant: ChunkVariant = 'farmland';
    if (chunkIdx > 0 && chunkIdx % 10 === 0) {
      variant = 'toll';
    } else if (chunkIdx % 4 === 1) {
      variant = 'gantry';
    } else if (chunkIdx % 4 === 2) {
      variant = 'village';
    } else if (chunkIdx % 5 === 3) {
      variant = 'petrol';
    }

    chunk.gantryGroup.visible = variant === 'gantry';
    chunk.villageGroup.visible = variant === 'village';
    chunk.petrolGroup.visible = variant === 'petrol';
    chunk.tollGroup.visible = variant === 'toll';
  }

  // Create CHUNK_COUNT recyclable chunks extending forward from Z = +60 into -Z
  const chunks: HighwayChunk[] = [];
  for (let i = 0; i < CHUNK_COUNT; i++) {
    const cg = new THREE.Group();

    // Ground terrain
    const ground = new THREE.Mesh(groundPlaneGeo, groundMat);
    ground.position.y = -0.05;
    ground.receiveShadow = enableShadows;
    cg.add(ground);

    // Dirt shoulders
    const leftSh = new THREE.Mesh(shoulderGeo, dirtShoulderMat);
    leftSh.position.set(-16.5, -0.01, 0);
    leftSh.receiveShadow = enableShadows;
    cg.add(leftSh);

    const rightSh = new THREE.Mesh(shoulderGeo, dirtShoulderMat);
    rightSh.position.set(16.5, -0.01, 0);
    rightSh.receiveShadow = enableShadows;
    cg.add(rightSh);

    // Left Carriageway (Player direction -Z)
    const leftRoad = new THREE.Mesh(roadPlaneGeo, roadMaterial);
    leftRoad.position.set(-7.25, 0.0, 0);
    leftRoad.receiveShadow = enableShadows;
    cg.add(leftRoad);

    // Right Carriageway (Oncoming direction +Z, rotated 180° around Y so yellow median edge sits at X=+1.0)
    const rightRoad = new THREE.Mesh(roadPlaneGeo, roadMaterial);
    rightRoad.position.set(7.25, 0.0, 0);
    rightRoad.rotation.y = Math.PI;
    rightRoad.receiveShadow = enableShadows;
    cg.add(rightRoad);

    // Central Concrete Median Barrier
    const median = new THREE.Mesh(medianGeo, medianMat);
    median.position.set(0, 0.38, 0);
    median.castShadow = enableShadows;
    median.receiveShadow = enableShadows;
    cg.add(median);

    // Bougainvillea shrubs along the median
    for (let s = -45; s <= 45; s += 15) {
      const shrub = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.65, 0)), shrubMat);
      shrub.position.set(0, 0.95, s);
      shrub.scale.set(1.1, 0.75, 1.8);
      cg.add(shrub);

      const flower = new THREE.Mesh(
        trackGeo(new THREE.DodecahedronGeometry(0.42, 0)),
        bougainvilleaMat,
      );
      flower.position.set((s % 30 === 0 ? 1 : -1) * 0.25, 1.15, s + 1.2);
      cg.add(flower);
    }

    // Dual-arm highway streetlamps every 40m on the median
    for (let lz = -40; lz <= 40; lz += 40) {
      const pole = new THREE.Mesh(poleGeo, steelMat);
      pole.position.set(0, 4.25, lz);
      cg.add(pole);

      const arm = new THREE.Mesh(armGeo, steelMat);
      arm.position.set(0, 8.4, lz);
      cg.add(arm);

      [-1.55, 1.55].forEach((lx) => {
        const lamp = new THREE.Mesh(lampHeadGeo, streetLampGlowMat);
        lamp.position.set(lx, 8.3, lz);
        cg.add(lamp);
      });
    }

    // Outer Steel W-beam Guardrails
    [-13.9, 13.9].forEach((gx) => {
      const rail = new THREE.Mesh(guardrailGeo, steelMat);
      rail.position.set(gx, 0.62, 0);
      cg.add(rail);
      for (let pz = -54; pz <= 54; pz += 12) {
        const post = new THREE.Mesh(postGeo, steelMat);
        post.position.set(gx, 0.4, pz);
        cg.add(post);
      }
    });

    // Yellow-and-white NH-48 Milestone stone on left shoulder
    const msTex = textures.milestoneTextures[i % textures.milestoneTextures.length];
    const milestone = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.55, 1.05, 0.24)),
      trackMat(new THREE.MeshStandardMaterial({ map: msTex, roughness: 0.7 })),
    );
    milestone.position.set(-14.9, 0.52, -25);
    milestone.rotation.y = 0.25;
    cg.add(milestone);

    // Roadside Neem & Palm trees on both sides
    for (let t = -50; t <= 50; t += 25) {
      const leftTree = (i + Math.abs(t)) % 3 === 0 ? buildPalmTree() : buildNeemTree();
      leftTree.position.set(-18.5 - ((i * 7 + Math.abs(t)) % 14), 0, t);
      const sc = 0.85 + (((i + Math.abs(t)) % 5) * 0.08);
      leftTree.scale.setScalar(sc);
      cg.add(leftTree);

      const rightTree = (i + Math.abs(t) + 1) % 3 === 0 ? buildPalmTree() : buildNeemTree();
      rightTree.position.set(18.5 + ((i * 5 + Math.abs(t)) % 16), 0, t + 8);
      rightTree.scale.setScalar(0.85 + (((i + 2) % 5) * 0.08));
      cg.add(rightTree);
    }

    // Distant Western Ghats Hills on outer horizons
    [-125, 125].forEach((hx, hIdx) => {
      const hill = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(42 + (i % 3) * 12, 22 + ((i + hIdx) % 3) * 10, 7)),
        hillMat,
      );
      hill.position.set(hx, 8, (hIdx === 0 ? -15 : 20));
      hill.scale.set(1.2, 1, 1.8);
      cg.add(hill);
    });

    // Landmark variants (toggled dynamically on chunk recycle!)
    const gantryGroup = buildGantry();
    const villageGroup = buildVillageAndDhabas(i);
    const petrolGroup = buildPetrolPump();
    const tollGroup = buildTollPlaza();
    cg.add(gantryGroup, villageGroup, petrolGroup, tollGroup);

    const zCenter = -i * CHUNK_LENGTH;
    cg.position.z = zCenter;
    group.add(cg);

    const chunkObj: HighwayChunk = {
      group: cg,
      zCenter,
      index: i,
      gantryGroup,
      villageGroup,
      petrolGroup,
      tollGroup,
    };
    applyChunkVariant(chunkObj, i);
    chunks.push(chunkObj);
  }

  let nextFrontIndex = CHUNK_COUNT;

  function update(playerZ: number) {
    // Player moves in -Z direction. If a chunk falls > CHUNK_LENGTH * 1.3 behind playerZ,
    // recycle it to the front of the highway!
    for (let i = 0; i < chunks.length; i++) {
      const ch = chunks[i];
      if (ch.zCenter > playerZ + CHUNK_LENGTH * 1.4) {
        ch.zCenter = -nextFrontIndex * CHUNK_LENGTH;
        ch.group.position.z = ch.zCenter;
        applyChunkVariant(ch, nextFrontIndex);
        nextFrontIndex++;
      }
    }
  }

  function setWeatherMode(wetRoad: boolean, nightLights: boolean) {
    roadMaterial.roughness = wetRoad ? 0.24 : 0.84;
    roadMaterial.metalness = wetRoad ? 0.28 : 0.08;
    streetLampGlowMat.emissiveIntensity = nightLights ? 3.5 : 0.15;
  }

  return {
    group,
    roadMaterial,
    streetLampGlowMat,
    update,
    setWeatherMode,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
