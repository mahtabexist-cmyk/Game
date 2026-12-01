import * as THREE from 'three';
import {
  AvatarCustomization,
  CharacterId,
  FOUNDING_CHARACTERS,
  getDefaultCustomization,
  HeldProp,
  PlayerAction,
} from '../types/game';
import { createSmokeParticleTexture } from './textures';

export interface AvatarController {
  root: THREE.Group;
  characterId: CharacterId;
  update: (
    dt: number,
    action: PlayerAction,
    speed: number,
    isSpeaking: boolean,
    isGrounded?: boolean,
    turnRate?: number
  ) => void;
  setHeldProp: (prop: HeldProp) => void;
  applyCustomization: (custom: AvatarCustomization) => void;
  emitSmokeRing: (count?: number) => void;
  dispose: () => void;
}

const _emberWorld = new THREE.Vector3();

// ----------------------------------------------------
// SHARED READ-ONLY GEOMETRIES & SMOKE TEXTURE (Zero per-avatar bloat)
// ----------------------------------------------------
let sharedSmokeTexture: THREE.Texture | null = null;
function getSharedSmokeTexture(): THREE.Texture {
  if (!sharedSmokeTexture) {
    sharedSmokeTexture = createSmokeParticleTexture();
  }
  return sharedSmokeTexture;
}

const SHARED_GEO = {
  torsoMain: new THREE.CapsuleGeometry(0.22, 0.26, 6, 14),
  pelvisHip: new THREE.CapsuleGeometry(0.145, 0.2, 4, 12),
  tunicSkirt: new THREE.CylinderGeometry(0.24, 0.27, 0.38, 14),
  pouch: new THREE.BoxGeometry(0.32, 0.19, 0.09),
  hoodCollar: new THREE.TorusGeometry(0.15, 0.05, 8, 16),
  neck: new THREE.CapsuleGeometry(0.065, 0.06, 4, 10),
  head: new THREE.SphereGeometry(0.21, 18, 14),
  jaw: new THREE.CapsuleGeometry(0.14, 0.06, 4, 12),
  ear: new THREE.SphereGeometry(0.045, 8, 8),
  hairCap: new THREE.SphereGeometry(0.218, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
  hairWave: new THREE.CapsuleGeometry(0.06, 0.16, 4, 10),
  eye: new THREE.SphereGeometry(0.028, 10, 8),
  brow: new THREE.BoxGeometry(0.075, 0.022, 0.025),
  shadesBridge: new THREE.BoxGeometry(0.28, 0.022, 0.03),
  shadesLens: new THREE.BoxGeometry(0.115, 0.068, 0.035),
  capCrown: new THREE.SphereGeometry(0.225, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
  capVisor: new THREE.CylinderGeometry(0.21, 0.22, 0.022, 14, 1, false, -0.75, 1.5),
  band: new THREE.TorusGeometry(0.23, 0.024, 8, 22, Math.PI),
  earcup: new THREE.CylinderGeometry(0.078, 0.078, 0.055, 12),
  shoulderCap: new THREE.SphereGeometry(0.082, 10, 8),
  elbowCap: new THREE.SphereGeometry(0.06, 10, 8),
  upperArm: new THREE.CapsuleGeometry(0.066, 0.15, 5, 10),
  forearm: new THREE.CapsuleGeometry(0.056, 0.15, 5, 10),
  hand: new THREE.SphereGeometry(0.062, 10, 8),
  thigh: new THREE.CapsuleGeometry(0.088, 0.21, 5, 10),
  kneeCap: new THREE.SphereGeometry(0.08, 10, 8),
  shin: new THREE.CapsuleGeometry(0.076, 0.21, 5, 10),
  shoe: new THREE.BoxGeometry(0.155, 0.085, 0.24),
  shoeSole: new THREE.BoxGeometry(0.162, 0.03, 0.25),
  cigFilter: new THREE.CylinderGeometry(0.015, 0.015, 0.055, 8),
  cigPaper: new THREE.CylinderGeometry(0.014, 0.014, 0.14, 8),
  cigAsh: new THREE.CylinderGeometry(0.0145, 0.0145, 0.028, 8),
  cigEmber: new THREE.SphereGeometry(0.019, 8, 8),
  glass: new THREE.CylinderGeometry(0.078, 0.058, 0.16, 12),
  liquid: new THREE.CylinderGeometry(0.068, 0.052, 0.115, 12),
  biscuit: new THREE.BoxGeometry(0.11, 0.16, 0.035),
  jhalmuriCone: new THREE.ConeGeometry(0.095, 0.22, 12, 1, true),
  jhalmuriTop: new THREE.SphereGeometry(0.08, 8, 8),
  shadow: new THREE.CircleGeometry(0.46, 18),
  voiceHalo: new THREE.RingGeometry(0.28, 0.36, 24),
  smokeTorus: new THREE.TorusGeometry(0.13, 0.038, 8, 18),
};

interface SmokeWisp {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  active: boolean;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  baseScale: number;
}

interface SmokeRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

export function createProceduralAvatar(
  characterId: CharacterId,
  displayName: string,
  initialCustom?: AvatarCustomization
): AvatarController {
  const profile = FOUNDING_CHARACTERS[characterId] || FOUNDING_CHARACTERS.avro;
  const custom = initialCustom || getDefaultCustomization(characterId);

  const root = new THREE.Group();
  root.name = `avatar_${characterId}`;

  const skinMat = new THREE.MeshStandardMaterial({
    color: profile.skinTone,
    roughness: 0.58,
    metalness: 0.04,
  });

  const outfitMat = new THREE.MeshStandardMaterial({
    color: custom.outfitColor,
    roughness: 0.72,
    metalness: 0.08,
  });

  const hoodieMat = new THREE.MeshStandardMaterial({
    color: custom.hoodieColor,
    roughness: 0.78,
    metalness: 0.06,
  });

  const pantsMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    roughness: 0.86,
    metalness: 0.05,
  });

  const shoesMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    roughness: 0.42,
    metalness: 0.15,
  });

  const shoeSoleMat = new THREE.MeshStandardMaterial({
    color: '#e2e8f0',
    roughness: 0.65,
    metalness: 0.05,
  });

  const darkGlassMat = new THREE.MeshStandardMaterial({
    color: '#111827',
    roughness: 0.12,
    metalness: 0.78,
  });

  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: '#fbbf24',
    roughness: 0.3,
    metalness: 0.6,
  });

  const hairMat = new THREE.MeshStandardMaterial({
    color: '#171717',
    roughness: 0.82,
    metalness: 0.05,
  });

  const eyeMat = new THREE.MeshBasicMaterial({ color: '#0f172a' });

  // Base Pelvis Pivot + Hip Bridge
  const pelvis = new THREE.Group();
  pelvis.position.y = 0.82;
  root.add(pelvis);

  const pelvisHipMesh = new THREE.Mesh(SHARED_GEO.pelvisHip, pantsMat);
  pelvisHipMesh.rotation.z = Math.PI / 2;
  pelvisHipMesh.scale.set(1.0, 1.0, 0.88);
  pelvisHipMesh.position.y = 0.02;
  pelvis.add(pelvisHipMesh);

  const torsoGroup = new THREE.Group();
  pelvis.add(torsoGroup);

  const torsoMesh = new THREE.Mesh(SHARED_GEO.torsoMain, outfitMat);
  torsoMesh.castShadow = true;
  torsoMesh.scale.set(1.12, 1.0, 0.78);
  torsoMesh.position.y = 0.31;
  torsoGroup.add(torsoMesh);

  const collarMesh = new THREE.Mesh(SHARED_GEO.hoodCollar, hoodieMat);
  collarMesh.rotation.x = Math.PI / 2 - 0.18;
  collarMesh.position.set(0, 0.59, -0.02);
  torsoGroup.add(collarMesh);

  if (characterId === 'ismail') {
    const tunicMesh = new THREE.Mesh(SHARED_GEO.tunicSkirt, outfitMat);
    tunicMesh.scale.set(1.0, 1.0, 0.78);
    tunicMesh.position.y = -0.06;
    torsoGroup.add(tunicMesh);
  } else {
    const pouchMesh = new THREE.Mesh(SHARED_GEO.pouch, hoodieMat);
    pouchMesh.position.set(0, 0.2, 0.145);
    torsoGroup.add(pouchMesh);
  }

  const neckMesh = new THREE.Mesh(SHARED_GEO.neck, skinMat);
  neckMesh.position.y = 0.66;
  torsoGroup.add(neckMesh);

  // Smooth Stylized Head
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.73;
  torsoGroup.add(headGroup);

  const headMesh = new THREE.Mesh(SHARED_GEO.head, skinMat);
  headMesh.castShadow = true;
  headMesh.scale.set(0.95, 1.05, 0.94);
  headMesh.position.y = 0.21;
  headGroup.add(headMesh);

  const jawMesh = new THREE.Mesh(SHARED_GEO.jaw, skinMat);
  jawMesh.scale.set(0.92, 0.9, 0.85);
  jawMesh.position.set(0, 0.11, 0.03);
  headGroup.add(jawMesh);

  const earLMesh = new THREE.Mesh(SHARED_GEO.ear, skinMat);
  earLMesh.position.set(-0.2, 0.2, 0);
  const earRMesh = new THREE.Mesh(SHARED_GEO.ear, skinMat);
  earRMesh.position.set(0.2, 0.2, 0);
  headGroup.add(earLMesh, earRMesh);

  const hairMesh = new THREE.Mesh(SHARED_GEO.hairCap, hairMat);
  hairMesh.scale.set(0.98, 1.02, 0.98);
  hairMesh.position.set(0, 0.24, -0.01);
  headGroup.add(hairMesh);

  const hairFront = new THREE.Mesh(SHARED_GEO.hairWave, hairMat);
  hairFront.rotation.z = Math.PI / 2 - 0.15;
  hairFront.position.set(0.02, 0.37, 0.12);
  headGroup.add(hairFront);

  const leftEye = new THREE.Mesh(SHARED_GEO.eye, eyeMat);
  leftEye.position.set(-0.075, 0.22, 0.18);
  const rightEye = new THREE.Mesh(SHARED_GEO.eye, eyeMat);
  rightEye.position.set(0.075, 0.22, 0.18);

  const leftBrow = new THREE.Mesh(SHARED_GEO.brow, hairMat);
  leftBrow.position.set(-0.075, 0.265, 0.18);
  leftBrow.rotation.z = 0.06;
  const rightBrow = new THREE.Mesh(SHARED_GEO.brow, hairMat);
  rightBrow.position.set(0.075, 0.265, 0.18);
  rightBrow.rotation.z = -0.06;
  headGroup.add(leftEye, rightEye, leftBrow, rightBrow);

  // Accessories
  const shadesGroup = new THREE.Group();
  const shadesBridge = new THREE.Mesh(SHARED_GEO.shadesBridge, darkGlassMat);
  shadesBridge.position.set(0, 0.23, 0.2);
  const shadesLensL = new THREE.Mesh(SHARED_GEO.shadesLens, darkGlassMat);
  shadesLensL.position.set(-0.075, 0.22, 0.2);
  const shadesLensR = new THREE.Mesh(SHARED_GEO.shadesLens, darkGlassMat);
  shadesLensR.position.set(0.075, 0.22, 0.2);
  shadesGroup.add(shadesBridge, shadesLensL, shadesLensR);
  headGroup.add(shadesGroup);

  const capGroup = new THREE.Group();
  const capMesh = new THREE.Mesh(SHARED_GEO.capCrown, hoodieMat);
  capMesh.scale.set(0.98, 0.85, 0.98);
  capMesh.position.set(0, 0.28, 0);
  const visorMesh = new THREE.Mesh(SHARED_GEO.capVisor, hoodieMat);
  visorMesh.position.set(0, 0.33, 0.04);
  if (characterId === 'rafit') {
    visorMesh.rotation.y = Math.PI;
    visorMesh.position.z = -0.04;
  }
  capGroup.add(capMesh, visorMesh);
  headGroup.add(capGroup);

  const headphonesGroup = new THREE.Group();
  const bandMesh = new THREE.Mesh(SHARED_GEO.band, goldTrimMat);
  bandMesh.rotation.x = Math.PI / 2;
  bandMesh.position.set(0, 0.26, 0);
  const earL = new THREE.Mesh(SHARED_GEO.earcup, darkGlassMat);
  earL.rotation.z = Math.PI / 2;
  earL.position.set(-0.22, 0.21, 0);
  const earR = new THREE.Mesh(SHARED_GEO.earcup, darkGlassMat);
  earR.rotation.z = Math.PI / 2;
  earR.position.set(0.22, 0.21, 0);
  headphonesGroup.add(bandMesh, earL, earR);
  headGroup.add(headphonesGroup);

  // Articulated Left Arm (Upper Arm + Elbow + Forearm + Hand + Always-Lit Cigarette)
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.31, 0.56, 0);
  torsoGroup.add(leftArm);

  const leftShoulder = new THREE.Mesh(SHARED_GEO.shoulderCap, hoodieMat);
  leftArm.add(leftShoulder);

  const leftUpperArmMesh = new THREE.Mesh(SHARED_GEO.upperArm, hoodieMat);
  leftUpperArmMesh.position.y = -0.13;
  leftUpperArmMesh.castShadow = true;
  leftArm.add(leftUpperArmMesh);

  const leftElbow = new THREE.Group();
  leftElbow.position.set(0, -0.23, 0);
  leftArm.add(leftElbow);

  const leftElbowCap = new THREE.Mesh(SHARED_GEO.elbowCap, hoodieMat);
  leftElbow.add(leftElbowCap);

  const leftForearmMesh = new THREE.Mesh(SHARED_GEO.forearm, hoodieMat);
  leftForearmMesh.position.y = -0.11;
  leftElbow.add(leftForearmMesh);

  const leftHand = new THREE.Mesh(SHARED_GEO.hand, skinMat);
  leftHand.position.y = -0.24;
  leftElbow.add(leftHand);

  // PERMANENT LIT CIGARETTE IN LEFT HAND (All characters smoke all the time!)
  const cigGroup = new THREE.Group();
  cigGroup.name = 'always_lit_cigarette';
  cigGroup.position.set(-0.02, -0.25, 0.06);
  cigGroup.rotation.x = -0.18;
  cigGroup.rotation.y = -0.12;
  cigGroup.scale.setScalar(1.25);
  leftElbow.add(cigGroup);

  const filterMat = new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.85 });
  const filterMesh = new THREE.Mesh(SHARED_GEO.cigFilter, filterMat);
  filterMesh.rotation.x = Math.PI / 2;
  filterMesh.position.z = 0.02;

  const paperMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.75 });
  const paperMesh = new THREE.Mesh(SHARED_GEO.cigPaper, paperMat);
  paperMesh.rotation.x = Math.PI / 2;
  paperMesh.position.z = 0.115;

  const ashMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.95 });
  const ashMesh = new THREE.Mesh(SHARED_GEO.cigAsh, ashMat);
  ashMesh.rotation.x = Math.PI / 2;
  ashMesh.position.z = 0.195;

  const emberMat = new THREE.MeshStandardMaterial({
    color: '#ff6b00',
    emissive: '#ff3300',
    emissiveIntensity: 2.4,
    roughness: 0.35,
  });
  const emberMesh = new THREE.Mesh(SHARED_GEO.cigEmber, emberMat);
  emberMesh.position.z = 0.212;
  cigGroup.add(filterMesh, paperMesh, ashMesh, emberMesh);

  // Articulated Right Arm (Upper Arm + Elbow + Forearm + Hand + Tea/Food Prop)
  const rightArm = new THREE.Group();
  rightArm.position.set(0.31, 0.56, 0);
  torsoGroup.add(rightArm);

  const rightShoulder = new THREE.Mesh(SHARED_GEO.shoulderCap, hoodieMat);
  rightArm.add(rightShoulder);

  const rightUpperArmMesh = new THREE.Mesh(SHARED_GEO.upperArm, hoodieMat);
  rightUpperArmMesh.position.y = -0.12;
  rightUpperArmMesh.castShadow = true;
  rightArm.add(rightUpperArmMesh);

  const rightElbow = new THREE.Group();
  rightElbow.position.set(0, -0.23, 0);
  rightArm.add(rightElbow);

  const rightElbowCap = new THREE.Mesh(SHARED_GEO.elbowCap, hoodieMat);
  rightElbow.add(rightElbowCap);

  const rightForearmMesh = new THREE.Mesh(SHARED_GEO.forearm, hoodieMat);
  rightForearmMesh.position.y = -0.11;
  rightElbow.add(rightForearmMesh);

  const rightHand = new THREE.Mesh(SHARED_GEO.hand, skinMat);
  rightHand.position.y = -0.24;
  rightElbow.add(rightHand);

  // Right Hand Prop Mount
  const propGroup = new THREE.Group();
  propGroup.position.set(0, -0.29, 0.06);
  rightElbow.add(propGroup);

  const teaGlassGroup = new THREE.Group();
  teaGlassGroup.name = 'prop_cha';
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#fef08a',
    opacity: 0.52,
    transparent: true,
    roughness: 0.12,
    metalness: 0.25,
  });
  const glassMesh = new THREE.Mesh(SHARED_GEO.glass, glassMat);
  const liquidMat = new THREE.MeshStandardMaterial({
    color: '#92400e',
    emissive: '#78350f',
    emissiveIntensity: 0.4,
    roughness: 0.3,
  });
  const liquidMesh = new THREE.Mesh(SHARED_GEO.liquid, liquidMat);
  liquidMesh.position.y = -0.01;
  teaGlassGroup.add(glassMesh, liquidMesh);
  propGroup.add(teaGlassGroup);

  const biscuitGroup = new THREE.Group();
  biscuitGroup.name = 'prop_biscuit';
  const biscuitMat = new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.88 });
  const biscuitMesh = new THREE.Mesh(SHARED_GEO.biscuit, biscuitMat);
  biscuitGroup.add(biscuitMesh);
  biscuitGroup.visible = false;
  propGroup.add(biscuitGroup);

  const jhalmuriGroup = new THREE.Group();
  jhalmuriGroup.name = 'prop_jhalmuri';
  const coneMat = new THREE.MeshStandardMaterial({
    color: '#e5e7eb',
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  const coneMesh = new THREE.Mesh(SHARED_GEO.jhalmuriCone, coneMat);
  coneMesh.rotation.x = Math.PI;
  const muriMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.95 });
  const muriMesh = new THREE.Mesh(SHARED_GEO.jhalmuriTop, muriMat);
  muriMesh.position.y = 0.07;
  jhalmuriGroup.add(coneMesh, muriMesh);
  jhalmuriGroup.visible = false;
  propGroup.add(jhalmuriGroup);

  // Articulated Left & Right Legs (Thigh -> Knee Cap -> Shin -> White-Soled Sneaker)
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.14, -0.02, 0);
  pelvis.add(leftLeg);

  const leftThigh = new THREE.Mesh(SHARED_GEO.thigh, pantsMat);
  leftThigh.position.y = -0.17;
  leftThigh.castShadow = true;
  leftLeg.add(leftThigh);

  const leftKnee = new THREE.Group();
  leftKnee.position.set(0, -0.36, 0);
  leftLeg.add(leftKnee);

  const leftKneeCap = new THREE.Mesh(SHARED_GEO.kneeCap, pantsMat);
  leftKnee.add(leftKneeCap);

  const leftShin = new THREE.Mesh(SHARED_GEO.shin, pantsMat);
  leftShin.position.y = -0.17;
  leftKnee.add(leftShin);

  const leftFoot = new THREE.Mesh(SHARED_GEO.shoe, shoesMat);
  leftFoot.position.set(0, -0.37, 0.045);
  const leftSole = new THREE.Mesh(SHARED_GEO.shoeSole, shoeSoleMat);
  leftSole.position.set(0, -0.415, 0.045);
  leftKnee.add(leftFoot, leftSole);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.14, -0.02, 0);
  pelvis.add(rightLeg);

  const rightThigh = new THREE.Mesh(SHARED_GEO.thigh, pantsMat);
  rightThigh.position.y = -0.17;
  rightThigh.castShadow = true;
  rightLeg.add(rightThigh);

  const rightKnee = new THREE.Group();
  rightKnee.position.set(0, -0.36, 0);
  rightLeg.add(rightKnee);

  const rightKneeCap = new THREE.Mesh(SHARED_GEO.kneeCap, pantsMat);
  rightKnee.add(rightKneeCap);

  const rightShin = new THREE.Mesh(SHARED_GEO.shin, pantsMat);
  rightShin.position.y = -0.17;
  rightKnee.add(rightShin);

  const rightFoot = new THREE.Mesh(SHARED_GEO.shoe, shoesMat);
  rightFoot.position.set(0, -0.37, 0.045);
  const rightSole = new THREE.Mesh(SHARED_GEO.shoeSole, shoeSoleMat);
  rightSole.position.set(0, -0.415, 0.045);
  rightKnee.add(rightFoot, rightSole);

  // Contact shadow disc
  const shadowMat = new THREE.MeshBasicMaterial({
    color: '#000000',
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(SHARED_GEO.shadow, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.015;
  root.add(contactShadow);

  // Voice Proximity Halo
  const voiceHaloMat = new THREE.MeshBasicMaterial({
    color: '#06b6d4',
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const voiceHalo = new THREE.Mesh(SHARED_GEO.voiceHalo, voiceHaloMat);
  voiceHalo.rotation.x = -Math.PI / 2;
  voiceHalo.position.y = 2.18;
  root.add(voiceHalo);

  // Nameplate Sprite
  const nameplateCanvas = document.createElement('canvas');
  nameplateCanvas.width = 384;
  nameplateCanvas.height = 96;
  const npCtx = nameplateCanvas.getContext('2d')!;
  const npTexture = new THREE.CanvasTexture(nameplateCanvas);
  npTexture.colorSpace = THREE.SRGBColorSpace;
  const npMat = new THREE.SpriteMaterial({ map: npTexture, transparent: true });
  const nameplateSprite = new THREE.Sprite(npMat);
  nameplateSprite.scale.set(1.4, 0.35, 1);
  nameplateSprite.position.y = 2.4;
  root.add(nameplateSprite);

  const redrawNameplate = (borderHex: string) => {
    npCtx.clearRect(0, 0, 384, 96);
    npCtx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    npCtx.beginPath();
    if (typeof npCtx.roundRect === 'function') {
      npCtx.roundRect(8, 8, 368, 80, 16);
    } else {
      npCtx.rect(8, 8, 368, 80);
    }
    npCtx.fill();
    npCtx.strokeStyle = borderHex;
    npCtx.lineWidth = 4;
    npCtx.stroke();

    npCtx.fillStyle = '#ffffff';
    npCtx.font = 'bold 30px "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
    npCtx.textAlign = 'center';
    npCtx.fillText(`${profile.nameBn} (${displayName})`, 192, 48);

    npCtx.fillStyle = '#94a3b8';
    npCtx.font = '500 18px "Plus Jakarta Sans", sans-serif';
    npCtx.fillText(profile.roleBn, 192, 74);
    npTexture.needsUpdate = true;
  };

  const applyCustomization = (nextCustom: AvatarCustomization) => {
    outfitMat.color.set(nextCustom.outfitColor);
    hoodieMat.color.set(nextCustom.hoodieColor);
    shadesGroup.visible = nextCustom.hasShades;
    capGroup.visible = nextCustom.hasCap;
    headphonesGroup.visible = nextCustom.hasHeadphones;

    if (nextCustom.cigStyle === 'black_clove') {
      filterMat.color.set('#1f2937');
      paperMat.color.set('#111827');
    } else if (nextCustom.cigStyle === 'gold') {
      filterMat.color.set('#f59e0b');
      paperMat.color.set('#fef3c7');
    } else {
      filterMat.color.set('#d97706');
      paperMat.color.set('#f8fafc');
    }
    redrawNameplate(nextCustom.outfitColor);
  };

  applyCustomization(custom);

  // Pooled Smoke System (using ONE shared GPU texture!)
  const smokeTexture = getSharedSmokeTexture();
  const smokeGroup = new THREE.Group();
  root.add(smokeGroup);

  const smokeWispPool: SmokeWisp[] = [];
  for (let i = 0; i < 14; i++) {
    const mat = new THREE.SpriteMaterial({
      map: smokeTexture,
      color: '#f1f5f9',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.visible = false;
    smokeGroup.add(sprite);
    smokeWispPool.push({
      sprite,
      mat,
      active: false,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 1.8,
      baseScale: 0.19,
    });
  }

  const smokeRingPool: SmokeRing[] = [];
  for (let i = 0; i < 5; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: '#f8fafc',
      transparent: true,
      opacity: 0,
      map: smokeTexture,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(SHARED_GEO.smokeTorus, mat);
    mesh.visible = false;
    smokeGroup.add(mesh);
    smokeRingPool.push({
      mesh,
      mat,
      active: false,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 2.3,
    });
  }

  const spawnWisp = (x: number, y: number, z: number, big: boolean = false) => {
    const slot = smokeWispPool.find((w) => !w.active);
    if (!slot) return;
    slot.active = true;
    slot.life = 0;
    slot.maxLife = big ? 2.0 + Math.random() * 0.45 : 1.6 + Math.random() * 0.45;
    slot.baseScale = big ? 0.27 : 0.18;
    slot.vx = (Math.random() - 0.5) * 0.14;
    slot.vy = big ? 0.78 + Math.random() * 0.22 : 0.5 + Math.random() * 0.18;
    slot.vz = big ? 0.32 + Math.random() * 0.18 : (Math.random() - 0.5) * 0.08;
    slot.sprite.position.set(x, y, z);
    slot.sprite.scale.setScalar(slot.baseScale);
    slot.sprite.visible = true;
    slot.mat.opacity = big ? 0.86 : 0.68;
  };

  const emitSmokeRing = (count: number = 1) => {
    for (let n = 0; n < count; n++) {
      const slot = smokeRingPool.find((r) => !r.active);
      if (!slot) break;
      slot.active = true;
      slot.life = -n * 0.18;
      slot.maxLife = 2.2;
      slot.vx = (Math.random() - 0.5) * 0.12;
      slot.vy = 0.76 + Math.random() * 0.22;
      slot.vz = 0.52 + Math.random() * 0.22;
      slot.mesh.rotation.x = Math.PI / 2;
      slot.mesh.position.set(0, 1.9, 0.28);
      slot.mesh.scale.setScalar(1.0);
      slot.mesh.visible = true;
      slot.mat.opacity = 0.94;
    }
    spawnWisp(0, 1.84, 0.24, true);
    spawnWisp(0.05, 1.88, 0.27, true);
  };

  const seedPhase = (characterId.charCodeAt(0) % 5) * 0.85;
  let animTime = seedPhase;
  let gaitCycle = seedPhase;
  let wispTimer = 0.14;
  let autoPuffTimer = 1.8 + seedPhase;
  let autoDragTimer = 0;
  let blinkTimer = 2.5 + seedPhase;
  let blinkHold = 0;

  // Smoothed continuous pose channels (prevents harsh 1-frame pose snapping!)
  let sPelvisY = 0.82;
  let sPelvisRotY = 0;
  let sPelvisRotZ = 0;
  let sTorsoY = 0;
  let sTorsoZ = 0;
  let sTorsoX = 0;
  let sHeadX = 0;
  let sHeadZ = 0;
  let sLArmX = -0.28;
  let sLArmZ = -0.08;
  let sLElbowX = -0.45;
  let sRArmX = 0.04;
  let sRArmZ = 0.08;
  let sRElbowX = -0.35;
  let sLLegX = 0;
  let sLKneeX = 0.04;
  let sRLegX = 0;
  let sRKneeX = 0.04;
  let sSpeedRatio = 0;

  spawnWisp(-0.31, 1.25, 0.2, false);

  const setHeldProp = (prop: HeldProp) => {
    teaGlassGroup.visible = prop === 'cha_glass';
    biscuitGroup.visible = prop === 'biscuit';
    jhalmuriGroup.visible = prop === 'jhalmuri';
  };

  const update = (
    dt: number,
    action: PlayerAction,
    speed: number,
    isSpeaking: boolean,
    isGrounded: boolean = true,
    turnRate: number = 0
  ) => {
    const safeDt = Math.min(Math.max(dt, 0.001), 0.05);
    const targetSpeedRatio = Math.min(speed / 5.2, 1);
    sSpeedRatio = THREE.MathUtils.lerp(sSpeedRatio, targetSpeedRatio, 1 - Math.exp(-10 * safeDt));

    animTime += safeDt * 2.4;
    gaitCycle += safeDt * (1.8 + speed * 2.05);

    // Subtle Natural Blinking
    blinkTimer -= safeDt;
    if (blinkTimer <= 0) {
      blinkTimer = 3.2 + Math.random() * 2.5;
      blinkHold = 0.14;
    }
    if (blinkHold > 0) {
      blinkHold = Math.max(0, blinkHold - safeDt);
      const scaleY = Math.max(0.15, Math.abs((blinkHold / 0.14) * 2 - 1));
      leftEye.scale.y = scaleY;
      rightEye.scale.y = scaleY;
    } else {
      leftEye.scale.y = 1;
      rightEye.scale.y = 1;
    }

    if (isSpeaking) {
      voiceHalo.scale.setScalar(1 + Math.sin(animTime * 8) * 0.22);
      voiceHaloMat.opacity = 0.85;
    } else {
      voiceHaloMat.opacity = 0;
    }

    autoPuffTimer -= safeDt;
    if (autoPuffTimer <= 0) {
      autoPuffTimer = 3.8 + Math.random() * 2.0;
      autoDragTimer = 1.05;
      if (action === 'idle' || action === 'sit_bench') {
        emitSmokeRing(1);
      } else {
        spawnWisp(0, 1.78, 0.25, true);
      }
    }
    if (autoDragTimer > 0) {
      autoDragTimer = Math.max(0, autoDragTimer - safeDt);
    }

    const isPuffingNow = action === 'smoke_puff' || autoDragTimer > 0.35;
    emberMat.emissiveIntensity = isPuffingNow
      ? 4.2 + Math.sin(animTime * 16) * 0.8
      : 1.8 + Math.sin(animTime * 4) * 0.45;

    // Target pose calculation
    let tPelvisY = 0.82;
    let tPelvisRotY = 0;
    let tPelvisRotZ = THREE.MathUtils.clamp(-turnRate * 0.06, -0.14, 0.14);
    let tTorsoY = 0;
    let tTorsoZ = 0;
    let tTorsoX = 0;
    let tHeadX = 0;
    let tHeadZ = 0;
    let tLArmX = -0.25;
    let tLArmZ = -0.08;
    let tLElbowX = -0.42;
    let tRArmX = 0.04;
    let tRArmZ = 0.08;
    let tRElbowX = -0.34;
    let tLLegX = 0;
    let tLKneeX = 0.04;
    let tRLegX = 0;
    let tRKneeX = 0.04;

    if (!isGrounded) {
      // Natural Airborne Jump Pose
      tPelvisY = 0.9;
      tTorsoX = 0.08;
      tLArmX = -0.65;
      tLArmZ = -0.35;
      tLElbowX = -0.8;
      tRArmX = -0.55;
      tRArmZ = 0.35;
      tRElbowX = -0.7;
      tLLegX = -0.45;
      tLKneeX = 0.78;
      tRLegX = 0.22;
      tRKneeX = 0.45;
    } else if (action === 'sit_bench') {
      tPelvisY = 0.52;
      tTorsoZ = -0.08;
      tTorsoX = -0.06;
      tLLegX = -1.48;
      tLKneeX = 1.48;
      tRLegX = -1.48;
      tRKneeX = 1.48;
      if (autoDragTimer > 0.2) {
        const dragCurve = Math.sin((autoDragTimer / 1.05) * Math.PI);
        tLArmX = THREE.MathUtils.lerp(-0.35, -0.95, dragCurve);
        tLArmZ = THREE.MathUtils.lerp(-0.08, 0.32, dragCurve);
        tLElbowX = THREE.MathUtils.lerp(-0.55, -1.25, dragCurve);
      } else {
        tLArmX = -0.35;
        tLArmZ = -0.06;
        tLElbowX = -0.55;
      }
      tRArmX = -0.42;
      tRElbowX = -0.58;
    } else if (action === 'lungi_dance') {
      const danceBeat = animTime * 3.8;
      tPelvisY = 0.86 + Math.abs(Math.sin(danceBeat)) * 0.13;
      tPelvisRotY = Math.sin(danceBeat) * 0.36;
      tLArmX = Math.sin(danceBeat) * 1.05;
      tLElbowX = -0.75 + Math.cos(danceBeat) * 0.3;
      tRArmX = -Math.sin(danceBeat) * 1.05;
      tRElbowX = -0.75 - Math.cos(danceBeat) * 0.3;
      tLArmZ = -0.55 - Math.cos(danceBeat) * 0.35;
      tRArmZ = 0.55 + Math.cos(danceBeat) * 0.35;
      tLLegX = Math.sin(danceBeat) * 0.55;
      tLKneeX = Math.max(0.05, Math.cos(danceBeat) * 0.75);
      tRLegX = -Math.sin(danceBeat) * 0.55;
      tRKneeX = Math.max(0.05, -Math.cos(danceBeat) * 0.75);
      tHeadZ = Math.sin(danceBeat) * 0.18;
    } else if (action === 'sip_tea') {
      tRArmX = -0.92;
      tRArmZ = -0.36;
      tRElbowX = -1.28;
      tHeadX = -0.22;
      tLArmX = -0.22;
      tLElbowX = -0.4;
    } else if (action === 'smoke_puff') {
      tLArmX = -0.96;
      tLArmZ = 0.34;
      tLElbowX = -1.32;
      tRArmX = -0.12;
      tHeadX = -0.26;
    } else if (action === 'salam') {
      tRArmX = -0.82;
      tRArmZ = -0.46;
      tRElbowX = -1.1;
      tHeadX = 0.22;
      tTorsoX = 0.12;
      tLArmX = -0.16;
    } else if (action === 'laugh') {
      const laughShake = Math.sin(animTime * 11) * 0.04;
      tTorsoY = laughShake;
      tTorsoX = -0.1;
      tHeadX = -0.26 + laughShake;
      tRArmX = -0.34;
      tRElbowX = -0.75;
      tLArmX = -0.34;
      tLElbowX = -0.75;
    } else if (sSpeedRatio > 0.04) {
      // Smooth Articulated Walk & Sprint Gait with Knee Flex
      const amp = 0.45 + sSpeedRatio * 0.38;
      const stride = Math.sin(gaitCycle);
      const liftL = Math.max(0, Math.cos(gaitCycle));
      const liftR = Math.max(0, -Math.cos(gaitCycle));

      tTorsoX = 0.06 + sSpeedRatio * 0.14;
      tTorsoY = Math.abs(Math.sin(gaitCycle)) * (0.04 + sSpeedRatio * 0.03);
      tPelvisRotY = stride * 0.09;

      tLLegX = stride * amp;
      tLKneeX = 0.06 + liftL * (0.55 + sSpeedRatio * 0.42);
      tRLegX = -stride * amp;
      tRKneeX = 0.06 + liftR * (0.55 + sSpeedRatio * 0.42);

      if (autoDragTimer > 0.25) {
        tLArmX = -0.92;
        tLArmZ = 0.3;
        tLElbowX = -1.25;
      } else {
        tLArmX = -0.28 - stride * (amp * 0.55);
        tLElbowX = -0.45 - Math.max(0, -stride) * 0.35;
      }
      tRArmX = stride * (amp * 0.65);
      tRElbowX = -0.35 - Math.max(0, stride) * 0.4;
    } else {
      // Relaxed Breathing + Natural Cigarette Drag Idle
      const breath = Math.sin(animTime * 0.85);
      tTorsoY = breath * 0.018;
      tHeadX = breath * 0.025;
      if (autoDragTimer > 0.12) {
        const dragLerp = Math.sin((autoDragTimer / 1.05) * Math.PI);
        tLArmX = THREE.MathUtils.lerp(-0.26, -0.95, dragLerp);
        tLArmZ = THREE.MathUtils.lerp(-0.08, 0.34, dragLerp);
        tLElbowX = THREE.MathUtils.lerp(-0.42, -1.32, dragLerp);
        tHeadX = -0.16 * dragLerp;
      } else {
        tLArmX = -0.26 + breath * 0.04;
        tLArmZ = -0.08;
        tLElbowX = -0.42;
      }
      tRArmX = -breath * 0.04;
      tRArmZ = 0.08;
      tRElbowX = -0.34;
    }

    // Exponentially smooth every bone (14/sec blend = responsive AND silky!)
    const blend = 1 - Math.exp(-14 * safeDt);
    sPelvisY = THREE.MathUtils.lerp(sPelvisY, tPelvisY, blend);
    sPelvisRotY = THREE.MathUtils.lerp(sPelvisRotY, tPelvisRotY, blend);
    sPelvisRotZ = THREE.MathUtils.lerp(sPelvisRotZ, tPelvisRotZ, blend);
    sTorsoY = THREE.MathUtils.lerp(sTorsoY, tTorsoY, blend);
    sTorsoZ = THREE.MathUtils.lerp(sTorsoZ, tTorsoZ, blend);
    sTorsoX = THREE.MathUtils.lerp(sTorsoX, tTorsoX, blend);
    sHeadX = THREE.MathUtils.lerp(sHeadX, tHeadX, blend);
    sHeadZ = THREE.MathUtils.lerp(sHeadZ, tHeadZ, blend);
    sLArmX = THREE.MathUtils.lerp(sLArmX, tLArmX, blend);
    sLArmZ = THREE.MathUtils.lerp(sLArmZ, tLArmZ, blend);
    sLElbowX = THREE.MathUtils.lerp(sLElbowX, tLElbowX, blend);
    sRArmX = THREE.MathUtils.lerp(sRArmX, tRArmX, blend);
    sRArmZ = THREE.MathUtils.lerp(sRArmZ, tRArmZ, blend);
    sRElbowX = THREE.MathUtils.lerp(sRElbowX, tRElbowX, blend);
    sLLegX = THREE.MathUtils.lerp(sLLegX, tLLegX, blend);
    sLKneeX = THREE.MathUtils.lerp(sLKneeX, tLKneeX, blend);
    sRLegX = THREE.MathUtils.lerp(sRLegX, tRLegX, blend);
    sRKneeX = THREE.MathUtils.lerp(sRKneeX, tRKneeX, blend);

    pelvis.position.y = sPelvisY;
    pelvis.rotation.y = sPelvisRotY;
    pelvis.rotation.z = sPelvisRotZ;
    torsoGroup.position.y = sTorsoY;
    torsoGroup.position.z = sTorsoZ;
    torsoGroup.rotation.x = sTorsoX;
    headGroup.rotation.x = sHeadX;
    headGroup.rotation.z = sHeadZ;
    leftArm.rotation.x = sLArmX;
    leftArm.rotation.z = sLArmZ;
    leftElbow.rotation.x = sLElbowX;
    rightArm.rotation.x = sRArmX;
    rightArm.rotation.z = sRArmZ;
    rightElbow.rotation.x = sRElbowX;
    leftLeg.rotation.x = sLLegX;
    leftKnee.rotation.x = sLKneeX;
    rightLeg.rotation.x = sRLegX;
    rightKnee.rotation.x = sRKneeX;

    // Emit smoke wisp using last rendered world matrix (NO root.updateMatrixWorld(true) stall!)
    wispTimer += safeDt;
    if (wispTimer >= 0.17) {
      wispTimer = 0;
      const mw = emberMesh.matrixWorld;
      if (mw.elements[15] !== 0) {
        _emberWorld.setFromMatrixPosition(mw);
        smokeGroup.worldToLocal(_emberWorld);
        if (Math.abs(_emberWorld.x) < 2 && _emberWorld.y > 0.3 && _emberWorld.y < 2.5) {
          spawnWisp(_emberWorld.x, _emberWorld.y + 0.02, _emberWorld.z, false);
        } else {
          spawnWisp(-0.31, 1.25, 0.24, false);
        }
      } else {
        spawnWisp(-0.31, 1.25, 0.24, false);
      }
    }

    for (let i = 0; i < smokeWispPool.length; i++) {
      const w = smokeWispPool[i];
      if (!w.active) continue;
      w.life += safeDt;
      if (w.life >= w.maxLife) {
        w.active = false;
        w.sprite.visible = false;
      } else {
        const progress = w.life / w.maxLife;
        w.sprite.position.x += (w.vx + Math.sin(animTime * 2 + i) * 0.07) * safeDt;
        w.sprite.position.y += w.vy * safeDt;
        w.sprite.position.z += w.vz * safeDt;
        w.sprite.scale.setScalar(w.baseScale * (1 + progress * 2.9));
        w.mat.opacity = (1 - progress) * 0.72;
      }
    }

    for (let i = 0; i < smokeRingPool.length; i++) {
      const r = smokeRingPool[i];
      if (!r.active) continue;
      r.life += safeDt;
      if (r.life < 0) {
        r.mesh.visible = false;
        continue;
      }
      r.mesh.visible = true;
      if (r.life >= r.maxLife) {
        r.active = false;
        r.mesh.visible = false;
      } else {
        const progress = r.life / r.maxLife;
        r.mesh.position.x += r.vx * safeDt;
        r.mesh.position.y += r.vy * safeDt;
        r.mesh.position.z += r.vz * safeDt;
        r.mesh.scale.setScalar(0.95 + progress * 2.7);
        r.mat.opacity = 0.92 * (1 - progress);
      }
    }
  };

  const dispose = () => {
    skinMat.dispose();
    outfitMat.dispose();
    hoodieMat.dispose();
    pantsMat.dispose();
    shoesMat.dispose();
    darkGlassMat.dispose();
    goldTrimMat.dispose();
    hairMat.dispose();
    eyeMat.dispose();
    shoeSoleMat.dispose();
    filterMat.dispose();
    paperMat.dispose();
    ashMat.dispose();
    emberMat.dispose();
    glassMat.dispose();
    liquidMat.dispose();
    biscuitMat.dispose();
    coneMat.dispose();
    muriMat.dispose();
    shadowMat.dispose();
    voiceHaloMat.dispose();
    npMat.dispose();
    npTexture.dispose();
    smokeWispPool.forEach((w) => w.mat.dispose());
    smokeRingPool.forEach((r) => r.mat.dispose());
  };

  return {
    root,
    characterId,
    update,
    setHeldProp,
    applyCustomization,
    emitSmokeRing,
    dispose,
  };
}
