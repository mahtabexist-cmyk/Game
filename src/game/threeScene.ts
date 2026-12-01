import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  createAsphaltTexture,
  createTongSignboardTexture,
  createRickshawHoodTexture,
  createTinRoofTexture,
  createWoodPlankTexture,
  createNeonSignTexture,
  createSmokeParticleTexture,
} from './textures';
import { createProceduralAvatar, AvatarController } from './avatarBuilder';
import {
  AvatarCustomization,
  CharacterId,
  HangoutZone,
  HeldProp,
  PlayerAction,
  TimeOfDay,
  WeatherType,
} from '../types/game';

export interface SceneManager {
  domElement: HTMLCanvasElement;
  setWeather: (weather: WeatherType) => void;
  setTimeOfDay: (timeOfDay: TimeOfDay) => void;
  setZone: (zone: HangoutZone) => void;
  spawnLocalAvatar: (characterId: CharacterId, name: string, custom?: AvatarCustomization) => AvatarController;
  setLocalCustomization: (custom: AvatarCustomization) => void;
  addRemoteAvatar: (
    playerId: string,
    characterId: CharacterId,
    name: string,
    custom?: AvatarCustomization
  ) => AvatarController;
  updateRemoteCustomization: (playerId: string, custom: AvatarCustomization) => void;
  updateCrewCustomization: (characterId: CharacterId, custom: AvatarCustomization) => void;
  removeRemoteAvatar: (playerId: string) => void;
  clearSessionAvatars: () => void;
  syncCrewOccupancy: (occupiedIds: CharacterId[]) => void;
  updateLocalTransform: (
    x: number,
    y: number,
    z: number,
    yaw: number,
    dt: number,
    action: PlayerAction,
    speed: number,
    isSpeaking: boolean,
    isGrounded?: boolean,
    turnRate?: number
  ) => void;
  updateRemoteTransform: (
    playerId: string,
    x: number,
    y: number,
    z: number,
    yaw: number,
    dt: number,
    action: PlayerAction,
    speed: number,
    isSpeaking: boolean,
    heldProp?: HeldProp,
    zone?: HangoutZone
  ) => void;
  setFrameCallback: (cb: ((dt: number, now: number) => void) | null) => void;
  triggerRemoteSmokeRing: (playerId: string) => void;
  setLocalAction: (action: PlayerAction, heldProp?: HeldProp) => void;
  getLocalPosition: () => { x: number; y: number; z: number; yaw: number };
  getCameraYaw: () => number;
  setCameraMode: (mode: 'title' | 'playing') => void;
  triggerSmokeRing: () => void;
  handleResize: (width: number, height: number) => void;
  dispose: () => void;
}

export function initThreeGameScene(container: HTMLElement): SceneManager {
  const isSoftwareGl = (() => {
    try {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  })();

  const isMobileViewport =
    window.innerWidth <= 900 || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#090d16');
  scene.fog = new THREE.FogExp2('#090d16', 0.028);

  const initW = container.clientWidth || window.innerWidth || 1280;
  const initH = container.clientHeight || window.innerHeight || 720;

  const camera = new THREE.PerspectiveCamera(60, initW / initH, 0.1, 180);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl && !isMobileViewport,
    powerPreference: 'high-performance',
    alpha: false,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.setPixelRatio(
    isSoftwareGl
      ? 1
      : isMobileViewport
      ? Math.min(window.devicePixelRatio || 1, 1.5)
      : Math.min(window.devicePixelRatio || 1, 2)
  );
  renderer.shadowMap.enabled = !isSoftwareGl && !isMobileViewport;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setSize(initW, initH);
  container.appendChild(renderer.domElement);

  const onContextLost = (e: Event) => {
    e.preventDefault();
  };
  renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);

  const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmremGenerator.dispose();

  // Sky Dome (Upgrades asynchronously with 2K panoramic Chattogram sky textures)
  const skyDomeGeo = new THREE.SphereGeometry(85, 24, 16);
  const skyDomeMat = new THREE.MeshBasicMaterial({
    color: '#1e293b',
    side: THREE.BackSide,
    depthWrite: false,
  });
  const skyDome = new THREE.Mesh(skyDomeGeo, skyDomeMat);
  scene.add(skyDome);

  // Lighting Rig
  const hemiLight = new THREE.HemisphereLight('#60a5fa', '#0f172a', 0.7);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight('#fdba74', 0.9);
  dirLight.position.set(-15, 22, -15);
  if (!isSoftwareGl && !isMobileViewport) {
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 1024;
    dirLight.shadow.mapSize.height = 1024;
    dirLight.shadow.camera.near = 0.5;
    dirLight.shadow.camera.far = 50;
    dirLight.shadow.camera.left = -18;
    dirLight.shadow.camera.right = 18;
    dirLight.shadow.camera.top = 18;
    dirLight.shadow.camera.bottom = -18;
    dirLight.shadow.bias = -0.0005;
    dirLight.shadow.normalBias = 0.02;
  }
  scene.add(dirLight);

  const zoneAccentLight = new THREE.PointLight('#f59e0b', 4.5, 22, 1.1);
  zoneAccentLight.position.set(0, 2.5, -0.2);
  scene.add(zoneAccentLight);

  const streetLight = new THREE.PointLight('#38bdf8', 1.4, 16, 1.2);
  streetLight.position.set(-6, 3.8, 3);
  scene.add(streetLight);

  // ----------------------------------------------------
  // SHARED BASE TEXTURES
  // ----------------------------------------------------
  const asphaltTex = createAsphaltTexture();
  asphaltTex.repeat.set(8, 12);
  asphaltTex.anisotropy = maxAniso;

  const woodTex = createWoodPlankTexture();
  woodTex.repeat.set(4, 4);
  woodTex.anisotropy = maxAniso;

  const tinTex = createTinRoofTexture();
  tinTex.repeat.set(6, 4);
  tinTex.anisotropy = maxAniso;

  const signTex = createTongSignboardTexture();
  signTex.anisotropy = maxAniso;

  const hoodTex = createRickshawHoodTexture();
  hoodTex.anisotropy = maxAniso;

  const neon1Tex = createNeonSignTexture('চাটগাঁইয়া নাইট • CHATGAIYA NIGHT', '#ec4899');
  neon1Tex.anisotropy = maxAniso;
  const neon2Tex = createNeonSignTexture('CHATGAIYA BOND • 5 CREW', '#06b6d4');
  neon2Tex.anisotropy = maxAniso;
  const marketArchTex = createNeonSignTexture('চাটগাঁইয়া নিয়ন বাজার • NIGHT BAZAAR', '#f59e0b');
  marketArchTex.anisotropy = maxAniso;

  // ----------------------------------------------------
  // ZONE 1: TONG STREET (Roadside Tea Stall & Rainy Street)
  // ----------------------------------------------------
  const tongStreetGroup = new THREE.Group();
  tongStreetGroup.name = 'zone_tong_street';
  scene.add(tongStreetGroup);

  const roadMat = new THREE.MeshStandardMaterial({
    map: asphaltTex,
    roughness: 0.55,
    metalness: 0.08,
  });
  const roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), roadMat);
  roadMesh.rotation.x = -Math.PI / 2;
  roadMesh.receiveShadow = true;
  tongStreetGroup.add(roadMesh);

  const curbMesh = new THREE.Mesh(
    new THREE.BoxGeometry(30, 0.2, 1.2),
    new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.85 })
  );
  curbMesh.position.set(0, 0.1, 1.8);
  curbMesh.receiveShadow = true;
  tongStreetGroup.add(curbMesh);

  const sidewalkMesh = new THREE.Mesh(
    new THREE.BoxGeometry(30, 0.22, 10),
    new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.9 })
  );
  sidewalkMesh.position.set(0, 0.11, -3.8);
  sidewalkMesh.receiveShadow = true;
  tongStreetGroup.add(sidewalkMesh);

  const tongGroup = new THREE.Group();
  tongGroup.position.set(0, 0.22, -1.8);
  tongStreetGroup.add(tongGroup);

  const postGeo = new THREE.CylinderGeometry(0.06, 0.07, 2.6, 8);
  const postMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.9 });
  [
    [-2.2, 1.3, -1.8],
    [2.2, 1.3, -1.8],
    [-2.2, 1.3, 1.2],
    [2.2, 1.3, 1.2],
  ].forEach(([px, py, pz]) => {
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(px, py, pz);
    post.castShadow = true;
    tongGroup.add(post);
  });

  const tinRoofMat = new THREE.MeshStandardMaterial({
    map: tinTex,
    roughness: 0.5,
    metalness: 0.4,
  });
  const roofMesh = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.08, 3.8), tinRoofMat);
  roofMesh.position.set(0, 2.7, -0.3);
  roofMesh.rotation.x = 0.12;
  roofMesh.castShadow = true;
  tongGroup.add(roofMesh);

  const signMesh = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.9, 0.08),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 })
  );
  signMesh.position.set(0, 2.3, 1.25);
  signMesh.castShadow = true;
  tongGroup.add(signMesh);

  const counterMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.7 });
  const counterMesh = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.85, 0.9), counterMat);
  counterMesh.position.set(0, 0.425, 0.1);
  counterMesh.castShadow = true;
  counterMesh.receiveShadow = true;
  tongGroup.add(counterMesh);

  const benchMat = new THREE.MeshStandardMaterial({ color: '#573012', roughness: 0.85 });
  const benchMesh = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.42, 0.45), benchMat);
  benchMesh.position.set(0, 0.21, 1.8);
  benchMesh.castShadow = true;
  benchMesh.receiveShadow = true;
  tongGroup.add(benchMesh);

  const stoolGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.35, 12);
  [-2.2, 2.2].forEach((sx) => {
    const stool = new THREE.Mesh(stoolGeo, benchMat);
    stool.position.set(sx, 0.175, 1.6);
    stool.castShadow = true;
    tongGroup.add(stool);
  });

  const cord = new THREE.Mesh(
    new THREE.CylinderGeometry(0.01, 0.01, 0.4, 6),
    new THREE.MeshBasicMaterial({ color: '#0f172a' })
  );
  cord.position.set(0, 2.55, 0);
  tongGroup.add(cord);

  const bulbMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 12, 12),
    new THREE.MeshBasicMaterial({ color: '#fef08a' })
  );
  bulbMesh.position.set(0, 2.35, 0);
  tongGroup.add(bulbMesh);

  const kettleMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    metalness: 0.85,
    roughness: 0.25,
  });
  const kettleMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.32, 14), kettleMat);
  kettleMesh.position.set(-0.8, 0.98, 0.1);
  kettleMesh.castShadow = true;
  tongGroup.add(kettleMesh);

  const spoutMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.22, 8), kettleMat);
  spoutMesh.rotation.z = -Math.PI / 4;
  spoutMesh.position.set(-0.95, 1.05, 0.1);
  tongGroup.add(spoutMesh);

  const flameMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.16, 0.04, 12),
    new THREE.MeshBasicMaterial({ color: '#38bdf8' })
  );
  flameMesh.position.set(-0.8, 0.86, 0.1);
  tongGroup.add(flameMesh);

  const jarGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.32, 12);
  const jarMat = new THREE.MeshStandardMaterial({
    color: '#e2e8f0',
    transparent: true,
    opacity: 0.55,
    roughness: 0.15,
    metalness: 0.15,
  });
  [-0.1, 0.35, 0.8].forEach((jx, idx) => {
    const jar = new THREE.Mesh(jarGeo, jarMat);
    jar.position.set(jx, 1.0, 0.1);
    tongGroup.add(jar);

    const biscuitMat = new THREE.MeshStandardMaterial({
      color: idx === 0 ? '#b45309' : idx === 1 ? '#d97706' : '#78350f',
      roughness: 0.9,
    });
    for (let k = 0; k < 4; k++) {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 10), biscuitMat);
      disc.position.set(jx, 0.88 + k * 0.05, 0.1);
      tongGroup.add(disc);
    }
  });

  const bananaGroup = new THREE.Group();
  bananaGroup.position.set(1.6, 2.1, 0.6);
  for (let b = 0; b < 6; b++) {
    const banana = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.035, 0.22, 6),
      new THREE.MeshStandardMaterial({ color: b % 2 === 0 ? '#eab308' : '#84cc16', roughness: 0.6 })
    );
    banana.rotation.z = 0.3 + b * 0.2;
    banana.position.set((b - 3) * 0.04, -0.1, 0);
    bananaGroup.add(banana);
  }
  tongGroup.add(bananaGroup);

  const radioMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.24, 0.18),
    new THREE.MeshStandardMaterial({ color: '#451a03', roughness: 0.6 })
  );
  radioMesh.position.set(1.4, 0.98, 0.1);
  radioMesh.castShadow = true;
  tongGroup.add(radioMesh);

  // Kettle Steam
  const steamCount = 35;
  const steamGeo = new THREE.BufferGeometry();
  const steamPos = new Float32Array(steamCount * 3);
  for (let s = 0; s < steamCount; s++) {
    steamPos[s * 3] = -0.8 + (Math.random() - 0.5) * 0.08;
    steamPos[s * 3 + 1] = 1.15 + (s / steamCount) * 0.6;
    steamPos[s * 3 + 2] = 0.1 + (Math.random() - 0.5) * 0.08;
  }
  steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPos, 3));
  const steamTexture = createSmokeParticleTexture();
  const steamMat = new THREE.PointsMaterial({
    map: steamTexture,
    size: 0.28,
    transparent: true,
    opacity: 0.45,
    color: '#f8fafc',
    depthWrite: false,
  });
  const steamParticles = new THREE.Points(steamGeo, steamMat);
  tongGroup.add(steamParticles);

  // Rickshaw
  const rickshawGroup = new THREE.Group();
  rickshawGroup.position.set(5.5, 0.15, 2.8);
  rickshawGroup.rotation.y = -0.4;
  tongStreetGroup.add(rickshawGroup);

  const frameMat = new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.4, metalness: 0.5 });
  const baseFrame = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 1.8), frameMat);
  baseFrame.position.y = 0.5;
  baseFrame.castShadow = true;
  rickshawGroup.add(baseFrame);

  const wheelGeo = new THREE.TorusGeometry(0.42, 0.04, 8, 24);
  const tireMat = new THREE.MeshStandardMaterial({ color: '#171717', roughness: 0.9 });
  const spokeMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.8, roughness: 0.2 });

  const createWheel = () => {
    const wGroup = new THREE.Group();
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    tire.castShadow = true;
    wGroup.add(tire);
    for (let s = 0; s < 8; s++) {
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.8, 4), spokeMat);
      spoke.rotation.z = (s * Math.PI) / 4;
      wGroup.add(spoke);
    }
    return wGroup;
  };

  const wheelLeft = createWheel();
  wheelLeft.rotation.y = Math.PI / 2;
  wheelLeft.position.set(-0.55, 0.42, 0.5);
  const wheelRight = createWheel();
  wheelRight.rotation.y = Math.PI / 2;
  wheelRight.position.set(0.55, 0.42, 0.5);
  const wheelFront = createWheel();
  wheelFront.rotation.y = Math.PI / 2;
  wheelFront.position.set(0, 0.42, -1.0);
  rickshawGroup.add(wheelLeft, wheelRight, wheelFront);

  const seat = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 0.35, 0.6),
    new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.5 })
  );
  seat.position.set(0, 0.75, 0.4);
  seat.castShadow = true;
  rickshawGroup.add(seat);

  const hoodMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.48, 0.48, 0.85, 16, 1, false, 0, Math.PI),
    new THREE.MeshStandardMaterial({ map: hoodTex, roughness: 0.35 })
  );
  hoodMesh.rotation.z = Math.PI / 2;
  hoodMesh.rotation.y = Math.PI / 2;
  hoodMesh.position.set(0, 1.25, 0.35);
  hoodMesh.castShadow = true;
  rickshawGroup.add(hoodMesh);

  const handleMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 8), spokeMat);
  handleMesh.rotation.z = Math.PI / 2;
  handleMesh.position.set(0, 0.95, -0.7);
  rickshawGroup.add(handleMesh);

  const bellMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.045, 8, 8),
    new THREE.MeshStandardMaterial({ color: '#fbbf24', metalness: 0.8, roughness: 0.2 })
  );
  bellMesh.position.set(-0.15, 0.98, -0.7);
  rickshawGroup.add(bellMesh);

  // Skyline (shared across street & rooftop)
  const skylineGroup = new THREE.Group();
  skylineGroup.position.set(0, 0, -18);
  scene.add(skylineGroup);

  const bldgMat = new THREE.MeshStandardMaterial({ color: '#131b2e', roughness: 0.8 });
  [
    [-18, 12, 10, 24],
    [-8, 16, 8, 32],
    [3, 10, 9, 20],
    [14, 15, 12, 30],
    [24, 11, 8, 22],
  ].forEach(([bx, bh, bw, bd]) => {
    const bldg = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), bldgMat);
    bldg.position.set(bx, bh / 2, 0);
    skylineGroup.add(bldg);

    const tank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.8, 0.8, 1.4, 12),
      new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.5 })
    );
    tank.position.set(bx + (Math.random() - 0.5) * (bw / 2), bh + 0.7, 0);
    skylineGroup.add(tank);

    for (let wy = 2; wy < bh - 2; wy += 3) {
      for (let wx = -bw / 2 + 1.5; wx < bw / 2 - 1; wx += 2.2) {
        if (Math.random() > 0.4) {
          const win = new THREE.Mesh(
            new THREE.PlaneGeometry(0.8, 1.2),
            new THREE.MeshBasicMaterial({ color: Math.random() > 0.5 ? '#fef08a' : '#38bdf8' })
          );
          win.position.set(bx + wx, wy, bd / 2 + 0.05);
          skylineGroup.add(win);
        }
      }
    }
  });

  const neon1 = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 1.3),
    new THREE.MeshBasicMaterial({ map: neon1Tex, side: THREE.DoubleSide })
  );
  neon1.position.set(-8, 16.5, 4.1);
  skylineGroup.add(neon1);

  const neon2 = new THREE.Mesh(
    new THREE.PlaneGeometry(5.0, 1.2),
    new THREE.MeshBasicMaterial({ map: neon2Tex, side: THREE.DoubleSide })
  );
  neon2.position.set(14, 15.5, 6.1);
  skylineGroup.add(neon2);

  // Fairy lights
  const fairyLightColors = ['#f43f5e', '#3b82f6', '#eab308', '#10b981', '#a855f7'];
  for (let s = 0; s < 24; s++) {
    const t = s / 24;
    const fx = -9 + t * 18;
    const fy = 4.2 - Math.sin(t * Math.PI) * 1.1;
    const fz = -0.5 + Math.cos(t * Math.PI * 2) * 1.5;
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 6, 6),
      new THREE.MeshBasicMaterial({ color: fairyLightColors[s % fairyLightColors.length] })
    );
    bulb.position.set(fx, fy, fz);
    scene.add(bulb);
  }

  // ----------------------------------------------------
  // ZONE 2: CHHAD ROOFTOP ADDA
  // ----------------------------------------------------
  const rooftopGroup = new THREE.Group();
  rooftopGroup.name = 'zone_rooftop';
  rooftopGroup.visible = false;
  scene.add(rooftopGroup);

  const rooftopFloorMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.85 });
  const rooftopFloor = new THREE.Mesh(new THREE.BoxGeometry(28, 0.3, 24), rooftopFloorMat);
  rooftopFloor.position.set(0, -0.15, 2);
  rooftopFloor.receiveShadow = true;
  rooftopGroup.add(rooftopFloor);

  const parapetMat = new THREE.MeshStandardMaterial({ color: '#7c2d12', roughness: 0.85 });
  [
    [0, 0.55, -9.8, 28, 1.1, 0.45],
    [0, 0.55, 13.8, 28, 1.1, 0.45],
    [-13.8, 0.55, 2, 0.45, 1.1, 24],
    [13.8, 0.55, 2, 0.45, 1.1, 24],
  ].forEach(([px, py, pz, w, h, d]) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), parapetMat);
    wall.position.set(px, py, pz);
    wall.castShadow = true;
    wall.receiveShadow = true;
    rooftopGroup.add(wall);
  });

  // Overhead Water Tank (classic Bangladeshi roof)
  const gaziTank = new THREE.Mesh(
    new THREE.CylinderGeometry(1.3, 1.3, 2.6, 16),
    new THREE.MeshStandardMaterial({ color: '#0369a1', roughness: 0.4 })
  );
  gaziTank.position.set(-7.5, 1.3, -5.5);
  gaziTank.castShadow = true;
  rooftopGroup.add(gaziTank);

  // Rooftop Carpet Mat & Cushions
  const matMesh = new THREE.Mesh(
    new THREE.BoxGeometry(5.5, 0.08, 4.0),
    new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.9 })
  );
  matMesh.position.set(0, 0.04, -1.2);
  matMesh.receiveShadow = true;
  rooftopGroup.add(matMesh);

  const lowTable = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.4, 1.2), counterMat);
  lowTable.position.set(0, 0.24, -1.2);
  lowTable.castShadow = true;
  rooftopGroup.add(lowTable);

  // Tea flask & ashtray on low rooftop table
  const flask = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.45, 12), kettleMat);
  flask.position.set(-0.4, 0.66, -1.2);
  rooftopGroup.add(flask);

  const speakerMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 1.4, 0.7),
    new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.5 })
  );
  speakerMesh.position.set(4.5, 0.7, -3.5);
  speakerMesh.castShadow = true;
  rooftopGroup.add(speakerMesh);

  // ----------------------------------------------------
  // ZONE 3: NEON NIGHT MARKET (Bazaar)
  // ----------------------------------------------------
  const marketGroup = new THREE.Group();
  marketGroup.name = 'zone_night_market';
  marketGroup.visible = false;
  scene.add(marketGroup);

  const marketFloorMat = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.65 });
  const marketFloor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), marketFloorMat);
  marketFloor.rotation.x = -Math.PI / 2;
  marketFloor.receiveShadow = true;
  marketGroup.add(marketFloor);

  // Neon Bazaar Entrance Arch
  const archLeft = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.2, 0.45), postMat);
  archLeft.position.set(-4.5, 2.1, -3.5);
  const archRight = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.2, 0.45), postMat);
  archRight.position.set(4.5, 2.1, -3.5);
  const archSign = new THREE.Mesh(
    new THREE.BoxGeometry(9.6, 1.4, 0.2),
    new THREE.MeshBasicMaterial({ map: marketArchTex })
  );
  archSign.position.set(0, 4.1, -3.5);
  marketGroup.add(archLeft, archRight, archSign);

  // Fuchka & Jhalmuri Street Carts
  const createFoodCart = (cx: number, cz: number, color: string) => {
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 1.0, 1.3),
      new THREE.MeshStandardMaterial({ color, roughness: 0.6 })
    );
    body.position.y = 0.7;
    body.castShadow = true;
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.1, 1.8),
      new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.5 })
    );
    canopy.position.y = 2.4;
    const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.7, 6), spokeMat);
    p1.position.set(-1.3, 1.55, 0.6);
    const p2 = p1.clone();
    p2.position.set(1.3, 1.55, 0.6);
    g.add(body, canopy, p1, p2);
    return g;
  };
  marketGroup.add(createFoodCart(-4.8, -0.5, '#b91c1c'));
  marketGroup.add(createFoodCart(4.8, -0.5, '#0f766e'));

  // Hanging Market Paper Lanterns
  for (let l = -4; l <= 4; l++) {
    const lantern = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 10, 10),
      new THREE.MeshBasicMaterial({ color: l % 2 === 0 ? '#fb7185' : '#fbbf24' })
    );
    lantern.position.set(l * 1.4, 3.1 + Math.abs(l) * 0.08, -1.5);
    marketGroup.add(lantern);
  }

  // ----------------------------------------------------
  // ZONE 4: KARNAPHULI RIVERBANK & SAMPAN PIER
  // ----------------------------------------------------
  const riverGroup = new THREE.Group();
  riverGroup.name = 'zone_riverbank';
  riverGroup.visible = false;
  scene.add(riverGroup);

  const riverWaterMat = new THREE.MeshStandardMaterial({
    color: '#0c4a6e',
    roughness: 0.18,
    metalness: 0.55,
  });
  const riverWater = new THREE.Mesh(new THREE.PlaneGeometry(90, 60), riverWaterMat);
  riverWater.rotation.x = -Math.PI / 2;
  riverWater.position.set(0, -0.35, -24);
  riverGroup.add(riverWater);

  // Wooden Pier Deck & Shoreline
  const pierDeckMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.75 });
  const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(28, 0.35, 14), pierDeckMat);
  pierDeck.position.set(0, -0.05, 3);
  pierDeck.receiveShadow = true;
  riverGroup.add(pierDeck);

  // Pier Posts & Rope Railing facing river (z = -3.8)
  for (let rx = -12; rx <= 12; rx += 3) {
    const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.1, 8), postMat);
    bollard.position.set(rx, 0.55, -3.7);
    bollard.castShadow = true;
    riverGroup.add(bollard);
  }
  const railBar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 24.4, 8), postMat);
  railBar.rotation.z = Math.PI / 2;
  railBar.position.set(0, 0.95, -3.7);
  riverGroup.add(railBar);

  // Traditional Moored Sampan Wooden Boat rocking on the river!
  const sampanGroup = new THREE.Group();
  sampanGroup.position.set(2.5, -0.18, -7.2);
  riverGroup.add(sampanGroup);

  const hull = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.5, 1.5),
    new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.85 })
  );
  const canopyArc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.75, 0.75, 1.8, 12, 1, false, 0, Math.PI),
    new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.7 })
  );
  canopyArc.rotation.z = Math.PI / 2;
  canopyArc.position.set(0, 0.4, 0);
  const boatLantern = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 8, 8),
    new THREE.MeshBasicMaterial({ color: '#fde047' })
  );
  boatLantern.position.set(-1.8, 0.75, 0);
  sampanGroup.add(hull, canopyArc, boatLantern);

  // ----------------------------------------------------
  // LAZY PER-ZONE HIGH-RES TEXTURE UPGRADE (Mobile-Safe)
  // ----------------------------------------------------
  const texLoader = new THREE.TextureLoader();
  const texturePromises = new Map<string, Promise<THREE.Texture | null>>();
  const hdLoadedTextures: THREE.Texture[] = [];
  let isDisposed = false;

  const loadHDTexture = (url: string, repeatX: number, repeatY: number, isSRGB = true) => {
    const existing = texturePromises.get(url);
    if (existing) return existing;
    const p = new Promise<THREE.Texture | null>((resolve) => {
      texLoader.load(
        url,
        (tex) => {
          if (isDisposed) {
            tex.dispose();
            resolve(null);
            return;
          }
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.RepeatWrapping;
          tex.repeat.set(repeatX, repeatY);
          tex.anisotropy = maxAniso;
          if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
          hdLoadedTextures.push(tex);
          resolve(tex);
        },
        undefined,
        () => resolve(null)
      );
    });
    texturePromises.set(url, p);
    return p;
  };

  let hdNightSkyTex: THREE.Texture | null = null;
  let hdSunsetSkyTex: THREE.Texture | null = null;

  const ensureSkyTextureForTime = async (tod: TimeOfDay) => {
    if (tod === 'sunset' || tod === 'dawn') {
      if (!hdSunsetSkyTex) {
        hdSunsetSkyTex = await loadHDTexture('./assets/textures/skybox_sunset_chattogram.png', 1, 1, true);
      }
      if (hdSunsetSkyTex && (currentTimeOfDay === 'sunset' || currentTimeOfDay === 'dawn')) {
        skyDomeMat.map = hdSunsetSkyTex;
        skyDomeMat.color.set(tod === 'dawn' ? '#e0f2fe' : '#ffffff');
        skyDomeMat.needsUpdate = true;
      }
    } else {
      if (!hdNightSkyTex) {
        hdNightSkyTex = await loadHDTexture('./assets/textures/skybox_night_chattogram.png', 1, 1, true);
      }
      if (hdNightSkyTex && (currentTimeOfDay === 'night' || currentTimeOfDay === 'midnight')) {
        skyDomeMat.map = hdNightSkyTex;
        skyDomeMat.color.set(tod === 'midnight' ? '#cbd5e1' : '#ffffff');
        skyDomeMat.needsUpdate = true;
      }
    }
  };

  const ensureZoneTextures = async (zone: HangoutZone) => {
    if (zone === 'tong_street') {
      const albedo = await loadHDTexture('./assets/textures/asphalt_wet_albedo.png', 8, 12, true);
      if (albedo && !isDisposed) {
        roadMat.map = albedo;
        roadMat.needsUpdate = true;
      }
      const normal = await loadHDTexture('./assets/textures/asphalt_wet_normal.png', 8, 12, false);
      if (normal && !isDisposed) {
        roadMat.normalMap = normal;
        roadMat.normalScale.set(0.65, 0.65);
        roadMat.needsUpdate = true;
      }
      const tin = await loadHDTexture('./assets/textures/tin_roof_pbr.png', 4, 3, true);
      if (tin && !isDisposed) {
        tinRoofMat.map = tin;
        tinRoofMat.needsUpdate = true;
      }
    } else if (zone === 'rooftop') {
      const concrete = await loadHDTexture('./assets/textures/rooftop_concrete_albedo.png', 4, 4, true);
      if (concrete && !isDisposed) {
        rooftopFloorMat.map = concrete;
        rooftopFloorMat.needsUpdate = true;
      }
    } else if (zone === 'night_market') {
      const tile = await loadHDTexture('./assets/textures/market_tile_albedo.png', 10, 10, true);
      if (tile && !isDisposed) {
        marketFloorMat.map = tile;
        marketFloorMat.needsUpdate = true;
      }
    } else if (zone === 'riverbank') {
      const water = await loadHDTexture('./assets/textures/river_water_albedo.png', 6, 4, true);
      if (water && !isDisposed) {
        riverWaterMat.map = water;
        riverWaterMat.needsUpdate = true;
      }
    }
    if (!isDisposed) {
      renderer.render(scene, camera);
    }
  };

  // Load initial zone & night sky sequentially right after mount
  void ensureZoneTextures('tong_street').then(() => ensureSkyTextureForTime('night'));

  // ----------------------------------------------------
  // MONSOON RAIN SYSTEM
  // ----------------------------------------------------
  const rainCount = isMobileViewport || isSoftwareGl ? 550 : 1000;
  const rainGeo = new THREE.BufferGeometry();
  const rainPositions = new Float32Array(rainCount * 3);
  const rainVels = new Float32Array(rainCount);

  for (let i = 0; i < rainCount; i++) {
    rainPositions[i * 3] = (Math.random() - 0.5) * 45;
    rainPositions[i * 3 + 1] = Math.random() * 22;
    rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 45;
    rainVels[i] = 16 + Math.random() * 8;
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));

  const rainMat = new THREE.PointsMaterial({
    color: '#93c5fd',
    size: 0.12,
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const rainParticles = new THREE.Points(rainGeo, rainMat);
  scene.add(rainParticles);

  const ripples: { mesh: THREE.Mesh; scale: number; maxScale: number }[] = [];
  const rippleGeo = new THREE.RingGeometry(0.04, 0.08, 16);
  const rippleMat = new THREE.MeshBasicMaterial({
    color: '#bae6fd',
    transparent: true,
    opacity: 0.5,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  for (let r = 0; r < 12; r++) {
    const rip = new THREE.Mesh(rippleGeo, rippleMat.clone());
    rip.rotation.x = -Math.PI / 2;
    rip.position.set((Math.random() - 0.5) * 18, 0.02, (Math.random() - 0.5) * 18);
    scene.add(rip);
    ripples.push({ mesh: rip, scale: Math.random() * 2, maxScale: 3 + Math.random() * 2 });
  }

  // ----------------------------------------------------
  // AVATARS & MULTIPLAYER ROSTER
  // ----------------------------------------------------
  let localAvatar: AvatarController | null = null;
  const remoteAvatars: Map<string, AvatarController> = new Map();
  const idleCrewMembers: Map<CharacterId, AvatarController> = new Map();

  const foundingCrewSetup: {
    id: CharacterId;
    pos: [number, number, number];
    yaw: number;
    action: PlayerAction;
    prop: HeldProp;
  }[] = [
    { id: 'avro', pos: [-2.4, 0, 1.8], yaw: 0.65, action: 'idle', prop: 'cha_glass' },
    { id: 'ismail', pos: [-0.8, 0, 0.0], yaw: Math.PI, action: 'sit_bench', prop: 'cha_glass' },
    { id: 'rafit', pos: [3.8, 0, 2.65], yaw: -0.6, action: 'idle', prop: 'cha_glass' },
    { id: 'tahib', pos: [1.6, 0, -0.6], yaw: -Math.PI / 2, action: 'idle', prop: 'jhalmuri' },
    { id: 'tokey', pos: [1.1, 0, 0.0], yaw: Math.PI, action: 'sit_bench', prop: 'biscuit' },
  ];

  foundingCrewSetup.forEach((cfg) => {
    const crewAvatar = createProceduralAvatar(cfg.id, cfg.id.toUpperCase());
    crewAvatar.root.position.set(...cfg.pos);
    crewAvatar.root.rotation.y = cfg.yaw;
    crewAvatar.setHeldProp(cfg.prop);
    scene.add(crewAvatar.root);
    idleCrewMembers.set(cfg.id, crewAvatar);
  });

  const syncCrewOccupancy = (occupiedIds: CharacterId[]) => {
    const occupiedSet = new Set(occupiedIds);
    idleCrewMembers.forEach((member, cId) => {
      member.root.visible = !occupiedSet.has(cId);
    });
  };

  const spawnLocalAvatar = (
    characterId: CharacterId,
    name: string,
    custom?: AvatarCustomization
  ): AvatarController => {
    if (localAvatar) {
      scene.remove(localAvatar.root);
      localAvatar.dispose();
    }
    localAvatar = createProceduralAvatar(characterId, name, custom);
    localAvatar.root.position.set(0, 0, 2.6);
    localAvatar.root.rotation.y = Math.PI;
    scene.add(localAvatar.root);
    syncCrewOccupancy([characterId]);
    return localAvatar;
  };

  const setLocalCustomization = (custom: AvatarCustomization) => {
    localAvatar?.applyCustomization(custom);
  };

  const addRemoteAvatar = (
    playerId: string,
    characterId: CharacterId,
    name: string,
    custom?: AvatarCustomization
  ): AvatarController => {
    const existing = remoteAvatars.get(playerId);
    if (existing) {
      scene.remove(existing.root);
      existing.dispose();
    }
    const avatar = createProceduralAvatar(characterId, name, custom);
    avatar.root.position.set(2, 0, 3.5);
    scene.add(avatar.root);
    remoteAvatars.set(playerId, avatar);
    return avatar;
  };

  const updateRemoteCustomization = (playerId: string, custom: AvatarCustomization) => {
    remoteAvatars.get(playerId)?.applyCustomization(custom);
  };

  const updateCrewCustomization = (characterId: CharacterId, custom: AvatarCustomization) => {
    idleCrewMembers.get(characterId)?.applyCustomization(custom);
  };

  const removeRemoteAvatar = (playerId: string) => {
    const avatar = remoteAvatars.get(playerId);
    if (avatar) {
      scene.remove(avatar.root);
      avatar.dispose();
      remoteAvatars.delete(playerId);
    }
  };

  const clearSessionAvatars = () => {
    if (localAvatar) {
      scene.remove(localAvatar.root);
      localAvatar.dispose();
      localAvatar = null;
    }
    remoteAvatars.forEach((avatar) => {
      scene.remove(avatar.root);
      avatar.dispose();
    });
    remoteAvatars.clear();
  };

  const lerpAngleRad = (cur: number, tgt: number, alpha: number) => {
    let diff = ((tgt - cur + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return cur + diff * alpha;
  };

  let frameCallback: ((dt: number, now: number) => void) | null = null;
  const setFrameCallback = (cb: ((dt: number, now: number) => void) | null) => {
    frameCallback = cb;
  };

  const updateLocalTransform = (
    x: number,
    y: number,
    z: number,
    yaw: number,
    dt: number,
    action: PlayerAction,
    speed: number,
    isSpeaking: boolean,
    isGrounded: boolean = true,
    turnRate: number = 0
  ) => {
    if (localAvatar) {
      localAvatar.root.position.set(x, y, z);
      localAvatar.root.rotation.y = yaw;
      localAvatar.update(dt, action, speed, isSpeaking, isGrounded, turnRate);
    }
  };

  const updateRemoteTransform = (
    playerId: string,
    x: number,
    y: number,
    z: number,
    yaw: number,
    dt: number,
    action: PlayerAction,
    speed: number,
    isSpeaking: boolean,
    heldProp?: HeldProp,
    zone?: HangoutZone
  ) => {
    const avatar = remoteAvatars.get(playerId);
    if (avatar) {
      const sameZone = !zone || zone === currentZone;
      avatar.root.visible = sameZone;
      if (!sameZone) return;
      const lerpAlpha = 1 - Math.exp(-14 * dt);
      avatar.root.position.x = THREE.MathUtils.lerp(avatar.root.position.x, x, lerpAlpha);
      avatar.root.position.y = THREE.MathUtils.lerp(avatar.root.position.y, y, lerpAlpha);
      avatar.root.position.z = THREE.MathUtils.lerp(avatar.root.position.z, z, lerpAlpha);
      avatar.root.rotation.y = lerpAngleRad(avatar.root.rotation.y, yaw, lerpAlpha);
      if (heldProp !== undefined) {
        avatar.setHeldProp(heldProp);
      }
      avatar.update(dt, action, speed, isSpeaking, y <= 0.05, 0);
    }
  };

  const triggerRemoteSmokeRing = (playerId: string) => {
    remoteAvatars.get(playerId)?.emitSmokeRing(2);
  };

  // ----------------------------------------------------
  // ZONE, WEATHER, TIME OF DAY & CAMERA STATE
  // ----------------------------------------------------
  let currentZone: HangoutZone = 'tong_street';
  let currentTimeOfDay: TimeOfDay = 'night';
  let cameraMode: 'title' | 'playing' = 'title';
  let titleOrbitAngle = 0;
  let camOrbitAngle = 0;
  let targetCamOrbitAngle = 0;

  const setZone = (zone: HangoutZone) => {
    currentZone = zone;
    tongStreetGroup.visible = zone === 'tong_street';
    rooftopGroup.visible = zone === 'rooftop';
    marketGroup.visible = zone === 'night_market';
    riverGroup.visible = zone === 'riverbank';
    skylineGroup.visible = zone === 'tong_street' || zone === 'rooftop';
    void ensureZoneTextures(zone);

    if (zone === 'night_market') {
      zoneAccentLight.color.set('#ec4899');
      zoneAccentLight.intensity = 5.2;
    } else if (zone === 'riverbank') {
      zoneAccentLight.color.set('#38bdf8');
      zoneAccentLight.intensity = 3.8;
    } else if (zone === 'rooftop') {
      zoneAccentLight.color.set('#fbbf24');
      zoneAccentLight.intensity = 4.2;
    } else {
      zoneAccentLight.color.set('#f59e0b');
      zoneAccentLight.intensity = 4.5;
    }
    if (!isDisposed) {
      renderer.render(scene, camera);
    }
  };

  const setTimeOfDay = (tod: TimeOfDay) => {
    currentTimeOfDay = tod;
    const fog = scene.fog as THREE.FogExp2;
    if (tod === 'sunset') {
      scene.background = new THREE.Color('#2d1626');
      fog.color.set('#2d1626');
      hemiLight.color.set('#fb923c');
      hemiLight.intensity = 0.95;
      dirLight.color.set('#f97316');
      dirLight.intensity = 1.25;
      if (hdSunsetSkyTex) {
        skyDomeMat.map = hdSunsetSkyTex;
        skyDomeMat.color.set('#ffffff');
        skyDomeMat.needsUpdate = true;
      } else {
        skyDomeMat.color.set('#431407');
      }
    } else if (tod === 'dawn') {
      scene.background = new THREE.Color('#1e293b');
      fog.color.set('#1e293b');
      hemiLight.color.set('#93c5fd');
      hemiLight.intensity = 1.05;
      dirLight.color.set('#fde68a');
      dirLight.intensity = 1.15;
      if (hdSunsetSkyTex) {
        skyDomeMat.map = hdSunsetSkyTex;
        skyDomeMat.color.set('#e0f2fe');
        skyDomeMat.needsUpdate = true;
      } else {
        skyDomeMat.color.set('#334155');
      }
    } else if (tod === 'midnight') {
      scene.background = new THREE.Color('#030712');
      fog.color.set('#030712');
      hemiLight.color.set('#38bdf8');
      hemiLight.intensity = 0.45;
      dirLight.color.set('#93c5fd');
      dirLight.intensity = 0.55;
      if (hdNightSkyTex) {
        skyDomeMat.map = hdNightSkyTex;
        skyDomeMat.color.set('#cbd5e1');
        skyDomeMat.needsUpdate = true;
      } else {
        skyDomeMat.color.set('#020617');
      }
    } else {
      scene.background = new THREE.Color('#090d16');
      fog.color.set('#090d16');
      hemiLight.color.set('#60a5fa');
      hemiLight.intensity = 0.7;
      dirLight.color.set('#fdba74');
      dirLight.intensity = 0.9;
      if (hdNightSkyTex) {
        skyDomeMat.map = hdNightSkyTex;
        skyDomeMat.color.set('#ffffff');
        skyDomeMat.needsUpdate = true;
      } else {
        skyDomeMat.color.set('#0f172a');
      }
    }
    void ensureSkyTextureForTime(tod);
    if (!isDisposed) {
      renderer.render(scene, camera);
    }
  };

  const setWeather = (weather: WeatherType) => {
    const isRain = weather === 'rain';
    const isMist = weather === 'night_mist';
    rainParticles.visible = isRain;
    ripples.forEach((r) => (r.mesh.visible = isRain && currentZone !== 'riverbank'));
    roadMat.roughness = isRain ? 0.18 : 0.48;
    const fog = scene.fog as THREE.FogExp2;
    fog.density = isMist ? 0.055 : isRain ? 0.032 : 0.022;
    if (!isDisposed) {
      renderer.render(scene, camera);
    }
  };

  const setCameraMode = (mode: 'title' | 'playing') => {
    cameraMode = mode;
    if (mode === 'playing') {
      camOrbitAngle = 0;
      targetCamOrbitAngle = 0;
    }
  };

  const setLocalAction = (_action: PlayerAction, heldProp?: HeldProp) => {
    if (localAvatar && heldProp !== undefined) {
      localAvatar.setHeldProp(heldProp);
    }
  };

  const getLocalPosition = () => {
    if (!localAvatar) return { x: 0, y: 0, z: 2.6, yaw: Math.PI };
    return {
      x: localAvatar.root.position.x,
      y: localAvatar.root.position.y,
      z: localAvatar.root.position.z,
      yaw: localAvatar.root.rotation.y,
    };
  };

  const getCameraYaw = () => camOrbitAngle;

  const triggerSmokeRing = () => {
    localAvatar?.emitSmokeRing(2);
  };

  // Interactive Pointer Orbit
  let isDraggingCam = false;
  let activePointerId: number | null = null;
  let lastPointerX = 0;

  const onPointerDown = (e: PointerEvent) => {
    if (cameraMode !== 'playing') return;
    isDraggingCam = true;
    activePointerId = e.pointerId;
    lastPointerX = e.clientX;
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!isDraggingCam || activePointerId !== e.pointerId) return;
    const dx = e.clientX - lastPointerX;
    lastPointerX = e.clientX;
    targetCamOrbitAngle -= dx * 0.0065;
  };

  const onPointerUp = (e: PointerEvent) => {
    if (activePointerId === e.pointerId) {
      isDraggingCam = false;
      activePointerId = null;
    }
  };

  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  let frameId = 0;
  let lastTime = performance.now();

  function afterDraw(cb: () => void) {
    try {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function' || gl.SYNC_GPU_COMMANDS_COMPLETE === undefined) {
        frameId = window.setTimeout(cb, 30);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        frameId = window.setTimeout(cb, 30);
        return;
      }
      gl.flush();
      const poll = () => {
        if (isDisposed) return;
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 30);
        }
      };
      frameId = window.setTimeout(poll, 5);
    } catch {
      frameId = window.setTimeout(cb, 30);
    }
  }

  const cameraTarget = new THREE.Vector3(0, 1.2, 0);
  const desiredCamPos = new THREE.Vector3();

  function tick() {
    const now = performance.now();
    const rawDt = (now - lastTime) / 1000;
    const dt = Math.min(rawDt, 0.05);
    lastTime = now;

    // Smooth camera orbit before gameplay callback reads camYaw
    camOrbitAngle = THREE.MathUtils.lerp(camOrbitAngle, targetCamOrbitAngle, 1 - Math.exp(-16 * dt));

    if (frameCallback) {
      frameCallback(dt, now);
    }

    idleCrewMembers.forEach((member, cId) => {
      if (!member.root.visible) return;
      const cfg = foundingCrewSetup.find((c) => c.id === cId);
      const actionToUse = currentZone === 'tong_street' && cfg ? cfg.action : 'idle';
      member.update(dt, actionToUse, 0, false, true, 0);
    });

    if (riverGroup.visible) {
      sampanGroup.position.y = -0.18 + Math.sin(now * 0.0018) * 0.08;
      sampanGroup.rotation.z = Math.sin(now * 0.0014) * 0.045;
      if (riverWaterMat.map) {
        riverWaterMat.map.offset.x = (now * 0.00003) % 1;
      }
    }

    if (rainParticles.visible) {
      const posAttr = rainGeo.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < rainCount; i++) {
        arr[i * 3 + 1] -= rainVels[i] * dt;
        if (arr[i * 3 + 1] < 0) {
          arr[i * 3 + 1] = 20;
          arr[i * 3] = (Math.random() - 0.5) * 40;
          arr[i * 3 + 2] = (Math.random() - 0.5) * 40;
        }
      }
      posAttr.needsUpdate = true;

      ripples.forEach((r) => {
        if (!r.mesh.visible) return;
        r.scale += dt * 3.5;
        if (r.scale > r.maxScale) {
          r.scale = 0.1;
          r.mesh.position.x = (Math.random() - 0.5) * 20;
          r.mesh.position.z = (Math.random() - 0.5) * 20;
        }
        r.mesh.scale.setScalar(r.scale);
        (r.mesh.material as THREE.MeshBasicMaterial).opacity = 0.6 * (1 - r.scale / r.maxScale);
      });
    }

    if (tongStreetGroup.visible) {
      const steamPosAttr = steamGeo.attributes.position as THREE.BufferAttribute;
      const steamArr = steamPosAttr.array as Float32Array;
      for (let s = 0; s < steamCount; s++) {
        steamArr[s * 3 + 1] += dt * 0.4;
        steamArr[s * 3] += Math.sin(now * 0.003 + s) * dt * 0.03;
        if (steamArr[s * 3 + 1] > 1.85) {
          steamArr[s * 3 + 1] = 1.15;
          steamArr[s * 3] = -0.8 + (Math.random() - 0.5) * 0.05;
        }
      }
      steamPosAttr.needsUpdate = true;
    }

    if (cameraMode === 'title') {
      titleOrbitAngle += dt * 0.22;
      const camDist = 9.5;
      camera.position.x = Math.sin(titleOrbitAngle) * camDist;
      camera.position.z = Math.cos(titleOrbitAngle) * camDist + 1;
      camera.position.y = 2.6 + Math.sin(titleOrbitAngle * 0.5) * 0.6;
      camera.lookAt(0, 1.2, -0.5);
    } else if (localAvatar) {
      const yaw = camOrbitAngle;
      const behindDist = 4.1;
      const sideOffset = -0.58;
      const height = 2.02;

      desiredCamPos.set(
        localAvatar.root.position.x + Math.sin(yaw) * behindDist + Math.cos(yaw) * sideOffset,
        localAvatar.root.position.y + height,
        localAvatar.root.position.z + Math.cos(yaw) * behindDist - Math.sin(yaw) * sideOffset
      );

      const dampFactor = 1 - Math.exp(-12 * dt);
      camera.position.lerp(desiredCamPos, dampFactor);

      cameraTarget.set(
        localAvatar.root.position.x - Math.sin(yaw) * 1.5,
        localAvatar.root.position.y + 1.32,
        localAvatar.root.position.z - Math.cos(yaw) * 1.5
      );
      camera.lookAt(cameraTarget);
    }

    renderer.render(scene, camera);

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  }

  tick();

  const handleResize = (width: number, height: number) => {
    if (width <= 0 || height <= 0) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
    renderer.render(scene, camera);
  };

  const dispose = () => {
    isDisposed = true;
    cancelAnimationFrame(frameId);
    clearTimeout(frameId);
    renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
    renderer.domElement.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);

    localAvatar?.dispose();
    remoteAvatars.forEach((a) => a.dispose());
    idleCrewMembers.forEach((a) => a.dispose());

    renderer.dispose();
    if (renderer.domElement.parentElement) {
      renderer.domElement.parentElement.removeChild(renderer.domElement);
    }
    envTex.dispose();
    asphaltTex.dispose();
    tinTex.dispose();
    woodTex.dispose();
    signTex.dispose();
    hoodTex.dispose();
    neon1Tex.dispose();
    neon2Tex.dispose();
    marketArchTex.dispose();
    steamTexture.dispose();
    skyDomeGeo.dispose();
    skyDomeMat.dispose();
    hdLoadedTextures.forEach((t) => t.dispose());
  };

  return {
    domElement: renderer.domElement,
    setWeather,
    setTimeOfDay,
    setZone,
    spawnLocalAvatar,
    setLocalCustomization,
    addRemoteAvatar,
    updateRemoteCustomization,
    updateCrewCustomization,
    removeRemoteAvatar,
    clearSessionAvatars,
    syncCrewOccupancy,
    updateLocalTransform,
    updateRemoteTransform,
    setFrameCallback,
    triggerRemoteSmokeRing,
    setLocalAction,
    getLocalPosition,
    getCameraYaw,
    setCameraMode,
    triggerSmokeRing,
    handleResize,
    dispose,
  };
}
