import { CharacterId, FOUNDING_CHARACTERS, HANGOUT_ZONES, HangoutZone, TimeOfDay } from '../types/game';

export function calculateProximityVolume(
  listener: { x: number; z: number },
  source: { x: number; z: number },
  minDistance: number = 3.0,
  maxDistance: number = 22.0
): number {
  const dx = listener.x - source.x;
  const dz = listener.z - source.z;
  const distance = Math.hypot(dx, dz);

  if (distance <= minDistance) return 1.0;
  if (distance >= maxDistance) return 0.0;

  const t = (distance - minDistance) / (maxDistance - minDistance);
  return 0.5 * (1 + Math.cos(t * Math.PI));
}

export function calculateStereoPan(
  listenerPos: { x: number; z: number },
  listenerYaw: number,
  sourcePos: { x: number; z: number }
): number {
  const dx = sourcePos.x - listenerPos.x;
  const dz = sourcePos.z - listenerPos.z;
  const angle = Math.atan2(dx, dz);
  const relAngle = angle - listenerYaw;
  const pan = Math.sin(relAngle);
  return Math.max(-1, Math.min(1, pan));
}

export function sanitizeRoomCode(raw: string): string {
  const clean = raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  return clean.slice(0, 16) || 'CHATGAIYA-5';
}

export const BANGLA_QUICK_PHRASES = [
  { en: 'Mamu, 5 cups of hot cha & smokes!', bn: 'মামু, গরম গরম ৫ কাপ চা আর সিগারেট দেন!' },
  { en: "Let's sit together on the Chatgaiya bench!", bn: 'চাটগাঁইয়া টংয়ের বেঞ্চিতে আয়, আড্ডা জমাই!' },
  { en: 'Come to the Rooftop Adda!', bn: 'ছাদের আড্ডায় আয় সবাই, দারুণ হাওয়া!' },
  { en: 'Fuchka & Jhalmuri at Neon Bazaar!', bn: 'নিয়ন বাজারে ফুচকা আর ঝালমুড়ি চলুক!' },
  { en: 'Evening breeze at Karnaphuli Pier!', bn: 'কর্ণফুলীর পাড়ে সাম্পান আর ঠান্ডা বাতাস!' },
  { en: 'Turn up the FM radio tune!', bn: 'টংয়ের এফএম রেডিওর গানটা বাড়াও!' },
  { en: 'Lungi dance time!', bn: 'লুঙ্গি ড্যান্স শুরু কর!' },
  { en: 'Check out my huge smoke ring!', bn: 'আমার ধোঁয়ার রিং দেখ একবার!' },
];

export interface RingTarget {
  x: number;
  y: number;
  z: number;
  radius: number;
}

export function evaluateSmokeRingScore(
  ringPos: { x: number; y: number; z: number },
  target: RingTarget
): { hit: boolean; points: number } {
  const dist = Math.hypot(
    ringPos.x - target.x,
    ringPos.y - target.y,
    ringPos.z - target.z
  );

  if (dist <= target.radius) {
    const accuracy = 1 - dist / target.radius;
    const points = Math.round(50 + accuracy * 50);
    return { hit: true, points };
  }

  return { hit: false, points: 0 };
}

export function updateChaiBalance(
  currentStability: number,
  tiltDelta: number,
  isWalking: boolean,
  isSipping: boolean
): number {
  let penalty = Math.abs(tiltDelta) * 16;
  if (isWalking) penalty += 5;
  if (isSipping) penalty = Math.max(0, penalty - 10);

  const recovery = Math.abs(tiltDelta) <= 0.15 ? 6 : 0;
  const next = currentStability - penalty + recovery;
  return Math.max(0, Math.min(100, next));
}

export function evaluateCarromPocket(
  coinX: number,
  coinY: number,
  boardSize: number = 220,
  pocketRadius: number = 18
): boolean {
  const corners = [
    [pocketRadius, pocketRadius],
    [boardSize - pocketRadius, pocketRadius],
    [pocketRadius, boardSize - pocketRadius],
    [boardSize - pocketRadius, boardSize - pocketRadius],
  ];
  return corners.some(([cx, cy]) => Math.hypot(coinX - cx, coinY - cy) <= pocketRadius + 2);
}

export function isValidCharacterId(id: string): id is CharacterId {
  return id in FOUNDING_CHARACTERS;
}

export function isValidZone(zone: string): zone is HangoutZone {
  return zone in HANGOUT_ZONES;
}

export function nextTimeOfDay(current: TimeOfDay): TimeOfDay {
  const order: TimeOfDay[] = ['sunset', 'night', 'midnight', 'dawn'];
  const idx = order.indexOf(current);
  return order[(idx + 1) % order.length];
}
