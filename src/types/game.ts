export type CharacterId = 'avro' | 'ismail' | 'rafit' | 'tahib' | 'tokey';

export type HangoutZone = 'tong_street' | 'rooftop' | 'night_market' | 'riverbank';

export type CigaretteStyle = 'classic' | 'gold' | 'black_clove';

export interface AvatarCustomization {
  outfitColor: string;
  hoodieColor: string;
  hasShades: boolean;
  hasCap: boolean;
  hasHeadphones: boolean;
  cigStyle: CigaretteStyle;
}

export interface ZoneMetadata {
  id: HangoutZone;
  nameEn: string;
  nameBn: string;
  subtitleEn: string;
  subtitleBn: string;
  ambienceTrack: string;
}

export const HANGOUT_ZONES: Record<HangoutZone, ZoneMetadata> = {
  tong_street: {
    id: 'tong_street',
    nameEn: 'Tong Street',
    nameBn: 'টং স্টল ও রাস্তা',
    subtitleEn: 'Roadside Malai Cha & Monsoon Adda',
    subtitleBn: 'রাস্তার পাশের টংয়ের চা ও বৃষ্টির আড্ডা',
    ambienceTrack: './assets/audio/ambience_monsoon_rain.wav',
  },
  rooftop: {
    id: 'rooftop',
    nameEn: 'Chhad Rooftop',
    nameBn: 'ছাদের আড্ডা',
    subtitleEn: 'Fairy Lights, Skyline & Chill Vibes',
    subtitleBn: 'রাতের শহরের আলো ও ছাদের খোলা হাওয়া',
    ambienceTrack: './assets/audio/ambience_monsoon_rain.wav',
  },
  night_market: {
    id: 'night_market',
    nameEn: 'Neon Bazaar',
    nameBn: 'নিয়ন নাইট মার্কেট',
    subtitleEn: 'Fuchka Carts, Lanterns & Street Buzz',
    subtitleBn: 'ফুচকা-ঝালমুড়ির দোকান ও নিয়ন বাতি',
    ambienceTrack: './assets/audio/ambience_market_buzz.wav',
  },
  riverbank: {
    id: 'riverbank',
    nameEn: 'Karnaphuli Pier',
    nameBn: 'কর্ণফুলী নদীর পাড়',
    subtitleEn: 'Breezy Riverfront & Moored Sampan',
    subtitleBn: 'নদীর ঠান্ডা বাতাস ও সাম্পান নৌকা',
    ambienceTrack: './assets/audio/ambience_river_waves.wav',
  },
};

export interface CharacterProfile {
  id: CharacterId;
  nameEn: string;
  nameBn: string;
  roleEn: string;
  roleBn: string;
  favoriteDrinkEn: string;
  favoriteDrinkBn: string;
  outfitColor: string;
  hoodieColor: string;
  skinTone: string;
  hasShades: boolean;
  hasCap: boolean;
  hasHeadphones: boolean;
  taglineEn: string;
  taglineBn: string;
}

export const FOUNDING_CHARACTERS: Record<CharacterId, CharacterProfile> = {
  avro: {
    id: 'avro',
    nameEn: 'Avro',
    nameBn: 'আবরো',
    roleEn: 'Adda Captain & Strategist',
    roleBn: 'আড্ডা ক্যাপ্টেন',
    favoriteDrinkEn: 'Malai Cha (মালাই চা)',
    favoriteDrinkBn: 'স্পেশাল মালাই চা',
    outfitColor: '#1e3a8a',
    hoodieColor: '#0284c7',
    skinTone: '#d97706',
    hasShades: true,
    hasCap: false,
    hasHeadphones: false,
    taglineEn: "Tea cup in hand, let's brew a revolution!",
    taglineBn: 'চায়ের কাপে ঝড় তুলবো আজ!',
  },
  ismail: {
    id: 'ismail',
    nameEn: 'Ismail',
    nameBn: 'ইসমাইল',
    roleEn: 'The Wise Debater',
    roleBn: 'বিজ্ঞ আড্ডাবাজ',
    favoriteDrinkEn: 'Masala Cha (মসলা চা)',
    favoriteDrinkBn: 'কড়া মসলা চা',
    outfitColor: '#065f46',
    hoodieColor: '#10b981',
    skinTone: '#b45309',
    hasShades: false,
    hasCap: false,
    hasHeadphones: false,
    taglineEn: 'Bro, an adda without you is half-hearted!',
    taglineBn: 'বন্ধু, তোর সাথে আড্ডা না দিলে দিন জমে না!',
  },
  rafit: {
    id: 'rafit',
    nameEn: 'Rafit',
    nameBn: 'রাফিত',
    roleEn: 'Street Racer & Speedster',
    roleBn: 'স্পিডস্টার গেমার',
    favoriteDrinkEn: 'Rong Cha with Lemon (লেবু চা)',
    favoriteDrinkBn: 'লেবু দেওয়া রঙ চা',
    outfitColor: '#b91c1c',
    hoodieColor: '#f97316',
    skinTone: '#c2410c',
    hasShades: false,
    hasCap: true,
    hasHeadphones: false,
    taglineEn: 'Mamu, bring 5 hot cups right now!',
    taglineBn: 'মামু, ৫ কাপ গরম চা দেন চটজলদি!',
  },
  tahib: {
    id: 'tahib',
    nameEn: 'Tahib',
    nameBn: 'তাহিব',
    roleEn: 'Soundtrack & Vibes Curator',
    roleBn: 'মিউজিক মায়েস্ত্রো',
    favoriteDrinkEn: 'Doodh Cha (দুধ চা)',
    favoriteDrinkBn: 'ঘন দুধ চা',
    outfitColor: '#4338ca',
    hoodieColor: '#6366f1',
    skinTone: '#d97706',
    hasShades: true,
    hasCap: false,
    hasHeadphones: true,
    taglineEn: 'Rainy days at the Tong have the best soundtrack.',
    taglineBn: 'বৃষ্টির দিনে টংয়ের চায়ের ফিলটাই আলাদা!',
  },
  tokey: {
    id: 'tokey',
    nameEn: 'Tokey',
    nameBn: 'তোকি',
    roleEn: 'Humor & Toast Biscuit Hero',
    roleBn: 'হাসির রাজা ও টোস্ট বিস্কুট কিং',
    favoriteDrinkEn: 'Cha + Toast Biscuit Dip',
    favoriteDrinkBn: 'চায়ে ডুবানো টোস্ট বিস্কুট',
    outfitColor: '#d97706',
    hoodieColor: '#eab308',
    skinTone: '#b45309',
    hasShades: true,
    hasCap: true,
    hasHeadphones: false,
    taglineEn: 'Looking for brothers in the steam of chai!',
    taglineBn: 'চায়ের ধোঁয়ায় বন্ধু খুঁজি, আড্ডা চলুক রাতভর!',
  },
};

export function getDefaultCustomization(characterId: CharacterId): AvatarCustomization {
  const c = FOUNDING_CHARACTERS[characterId] || FOUNDING_CHARACTERS.avro;
  return {
    outfitColor: c.outfitColor,
    hoodieColor: c.hoodieColor,
    hasShades: c.hasShades,
    hasCap: c.hasCap,
    hasHeadphones: c.hasHeadphones,
    cigStyle: characterId === 'tahib' ? 'black_clove' : characterId === 'avro' ? 'gold' : 'classic',
  };
}

export type PlayerAction =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sit_bench'
  | 'sip_tea'
  | 'smoke_puff'
  | 'lungi_dance'
  | 'salam'
  | 'laugh';

export type HeldProp = 'none' | 'cha_glass' | 'stick_prop' | 'biscuit' | 'jhalmuri';

export interface PlayerState {
  id: string;
  name: string;
  characterId: CharacterId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  action: PlayerAction;
  heldProp: HeldProp;
  zone?: HangoutZone;
  custom?: AvatarCustomization;
  isSpeaking: boolean;
  voiceVolume: number;
  ping: number;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  characterId: CharacterId;
  text: string;
  timestamp: number;
}

export type WeatherType = 'clear' | 'rain' | 'night_mist';
export type TimeOfDay = 'sunset' | 'night' | 'midnight' | 'dawn';

export interface RoomState {
  roomId: string;
  roomName: string;
  maxPlayers: number;
  weather: WeatherType;
  timeOfDay: TimeOfDay;
  zone: HangoutZone;
  radioPlaying: boolean;
  radioStationIndex: number;
  currentSongTitle: string;
  players: Record<string, PlayerState>;
}
