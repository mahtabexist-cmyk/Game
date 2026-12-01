import React, { useEffect, useState } from 'react';
import {
  AvatarCustomization,
  CharacterId,
  CigaretteStyle,
  FOUNDING_CHARACTERS,
  getDefaultCustomization,
  HANGOUT_ZONES,
  HangoutZone,
} from '../types/game';
import { soundEngine } from '../audio/soundEngine';
import { Coffee, Flame, Radio, Users, Globe, Server, MapPin, Palette } from 'lucide-react';

interface TitleScreenProps {
  onStart: (
    selectedCharacter: CharacterId,
    displayName: string,
    roomId: string,
    zone: HangoutZone,
    custom: AvatarCustomization,
    serverUrl?: string
  ) => void;
  onPreviewChange?: (characterId: CharacterId, custom: AvatarCustomization, zone: HangoutZone) => void;
  lang: 'en' | 'bn';
  onToggleLang: () => void;
}

const OUTFIT_PALETTE = ['#1e3a8a', '#065f46', '#b91c1c', '#4338ca', '#d97706', '#be185d', '#0f766e'];

export const TitleScreen: React.FC<TitleScreenProps> = ({ onStart, onPreviewChange, lang, onToggleLang }) => {
  const [selectedCharacter, setSelectedCharacter] = useState<CharacterId>('avro');
  const [custom, setCustom] = useState<AvatarCustomization>(() => getDefaultCustomization('avro'));
  const [selectedZone, setSelectedZone] = useState<HangoutZone>('tong_street');
  const [displayName, setDisplayName] = useState<string>('Brother');
  const [roomId, setRoomId] = useState<string>('CHATGAIYA-BOND');
  const [showServerConfig, setShowServerConfig] = useState<boolean>(false);
  const [serverUrl, setServerUrl] = useState<string>(() => {
    try {
      return localStorage.getItem('chatgaiya_server_url') || '';
    } catch {
      return '';
    }
  });

  const charKeys: CharacterId[] = ['avro', 'ismail', 'rafit', 'tahib', 'tokey'];
  const zoneKeys: HangoutZone[] = ['tong_street', 'rooftop', 'night_market', 'riverbank'];
  const activeProfile = FOUNDING_CHARACTERS[selectedCharacter];

  const handleSelectChar = (cId: CharacterId) => {
    setSelectedCharacter(cId);
    setCustom(getDefaultCustomization(cId));
    soundEngine.init();
    soundEngine.playKettleSteam();
  };

  const handleStartGame = () => {
    soundEngine.init();
    soundEngine.playRickshawBell();
    try {
      if (serverUrl.trim()) {
        localStorage.setItem('chatgaiya_server_url', serverUrl.trim());
      } else {
        localStorage.removeItem('chatgaiya_server_url');
      }
    } catch {}
    onStart(
      selectedCharacter,
      displayName.trim() || 'Brother',
      roomId.trim().toUpperCase() || 'CHATGAIYA-BOND',
      selectedZone,
      custom,
      serverUrl.trim() || undefined
    );
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (e.key === 'Enter' && tag !== 'BUTTON') {
        e.preventDefault();
        handleStartGame();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedCharacter, displayName, roomId, selectedZone, custom, serverUrl]);

  useEffect(() => {
    onPreviewChange?.(selectedCharacter, custom, selectedZone);
  }, [selectedCharacter, custom, selectedZone, onPreviewChange]);

  return (
    <div
      className="absolute inset-0 z-30 flex flex-col justify-between p-4 md:p-7 pointer-events-auto select-none overflow-y-auto touch-pan-y"
      style={{ background: 'radial-gradient(circle at center, rgba(15,23,42,0.03) 0%, rgba(3,7,18,0.46) 90%)' }}
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-4 pointer-events-auto">
        <div className="flex items-center space-x-3 bg-slate-900/90 border border-amber-500/30 px-4 py-2 rounded-2xl shadow-2xl">
          <svg className="w-8 h-8 text-amber-400 shrink-0" viewBox="0 0 48 48" fill="none">
            <path
              d="M10 38C8 38 6 36 6 34V16C6 14 8 12 10 12H34C36 12 38 14 38 16V22C42 22 45 24 45 28C45 32 42 34 38 34V34C38 36 36 38 34 38H10Z"
              fill="#b45309"
              stroke="#fbbf24"
              strokeWidth="2.5"
            />
            <path d="M14 8C14 8 16 4 14 2" stroke="#fef08a" strokeWidth="2" strokeLinecap="round" />
            <path d="M22 8C22 8 24 4 22 2" stroke="#fef08a" strokeWidth="2" strokeLinecap="round" />
            <path d="M30 8C30 8 32 4 30 2" stroke="#fef08a" strokeWidth="2" strokeLinecap="round" />
            <circle cx="38" cy="28" r="3" fill="#fbbf24" />
          </svg>
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-base md:text-xl font-black tracking-wide text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400 font-['Hind_Siliguri'] whitespace-nowrap">
                চাটগাঁইয়া বন্ড • CHATGAIYA BOND
              </span>
              <span className="text-[11px] font-mono text-amber-300/90 whitespace-nowrap hidden sm:inline">
                · 4 Zones · 5 Crew
              </span>
            </div>
            <p className="text-[11px] text-slate-300 hidden sm:block">
              {lang === 'bn'
                ? 'চাটগাঁইয়া টং, ছাদ, নাইট মার্কেট ও কর্ণফুলী নদীর পাড়ে ৫ বন্ধুর ইউনিভার্স'
                : 'Chatgaiya Tong, Rooftop, Night Bazaar & Karnaphuli Riverbank Universe'}
            </p>
          </div>
        </div>

        <button
          onClick={onToggleLang}
          className="flex items-center space-x-1.5 bg-slate-800/85 hover:bg-slate-700 border border-slate-600 px-3 py-2 rounded-xl text-xs font-semibold text-slate-200 transition-colors shadow-lg cursor-pointer whitespace-nowrap shrink-0"
        >
          <Globe className="w-3.5 h-3.5 text-cyan-400" />
          <span>{lang === 'bn' ? 'English' : 'বাংলা'}</span>
        </button>
      </div>

      {/* Main Selection Row */}
      <div className="flex flex-col lg:flex-row items-center justify-between gap-5 my-auto py-3 max-w-6xl mx-auto w-full pointer-events-auto">
        {/* Left: Character Selector & Live Style Customizer */}
        <div className="w-full lg:w-[54%] bg-slate-900/92 border border-slate-800 rounded-3xl p-4 md:p-5 shadow-2xl space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Users className="w-5 h-5 text-amber-400" />
              <h2 className="text-base font-bold text-white">
                {lang === 'bn' ? 'আড্ডার মূল ৫ বন্ধু (Founding 5)' : 'Founding 5 Crew & Style'}
              </h2>
            </div>
            <span className="text-xs text-amber-400/90 font-mono">5/5 Crew</span>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {charKeys.map((cId) => {
              const char = FOUNDING_CHARACTERS[cId];
              const isSelected = selectedCharacter === cId;
              return (
                <button
                  key={cId}
                  onClick={() => handleSelectChar(cId)}
                  className={`flex flex-col items-center p-2 rounded-2xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-amber-500/20 border-amber-400 scale-105 shadow-lg shadow-amber-500/20'
                      : 'bg-slate-800/60 border-slate-700/80 hover:bg-slate-800'
                  }`}
                >
                  <div
                    className="w-9 h-9 md:w-11 md:h-11 rounded-xl flex items-center justify-center font-black text-xs md:text-sm border shadow-md"
                    style={{
                      backgroundColor: isSelected ? custom.outfitColor : char.outfitColor,
                      borderColor: isSelected ? '#f59e0b' : 'rgba(255,255,255,0.15)',
                    }}
                  >
                    {char.nameEn.slice(0, 2).toUpperCase()}
                  </div>
                  <span className="mt-1 text-[11px] font-semibold text-slate-200">
                    {lang === 'bn' ? char.nameBn : char.nameEn}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Profile Info */}
          <div className="bg-slate-950/75 border border-slate-800/80 rounded-2xl p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center space-x-2">
                <span className="text-base font-bold text-amber-300">
                  {lang === 'bn' ? activeProfile.nameBn : activeProfile.nameEn}
                </span>
                <span className="text-xs text-slate-400">
                  · {lang === 'bn' ? activeProfile.roleBn : activeProfile.roleEn}
                </span>
              </div>
              <div className="flex items-center space-x-1 text-xs text-amber-200">
                <Coffee className="w-3.5 h-3.5 text-amber-400" />
                <span>{lang === 'bn' ? activeProfile.favoriteDrinkBn : activeProfile.favoriteDrinkEn}</span>
              </div>
            </div>
            <p className="text-xs italic text-slate-300 mt-1">
              "{lang === 'bn' ? activeProfile.taglineBn : activeProfile.taglineEn}"
            </p>
          </div>

          {/* Avatar Style Studio */}
          <div className="bg-slate-950/60 border border-slate-800/80 rounded-2xl p-3 space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-200 flex items-center space-x-1.5">
                <Palette className="w-3.5 h-3.5 text-cyan-400" />
                <span>{lang === 'bn' ? 'অ্যাভাটার কাস্টমাইজ করুন' : 'Avatar & Smoke Style'}</span>
              </span>
              <span className="text-[11px] text-orange-300">
                {lang === 'bn' ? 'অবিরাম সিগারেট ও চা' : 'Always Smoking & Chai'}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center space-x-1.5">
                {OUTFIT_PALETTE.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setCustom((c) => ({ ...c, outfitColor: hex }))}
                    className={`w-6 h-6 rounded-full border-2 cursor-pointer transition-transform ${
                      custom.outfitColor === hex ? 'border-white scale-110' : 'border-slate-700'
                    }`}
                    style={{ backgroundColor: hex }}
                    aria-label={`Color ${hex}`}
                  />
                ))}
              </div>

              <div className="flex items-center space-x-1.5">
                <button
                  type="button"
                  onClick={() => setCustom((c) => ({ ...c, hasShades: !c.hasShades }))}
                  className={`px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                    custom.hasShades
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                      : 'bg-slate-800 border-slate-700 text-slate-400'
                  }`}
                >
                  {lang === 'bn' ? 'সানগ্লাস' : 'Shades'}
                </button>
                <button
                  type="button"
                  onClick={() => setCustom((c) => ({ ...c, hasCap: !c.hasCap }))}
                  className={`px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                    custom.hasCap
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                      : 'bg-slate-800 border-slate-700 text-slate-400'
                  }`}
                >
                  {lang === 'bn' ? 'ক্যাপ' : 'Cap'}
                </button>
                <button
                  type="button"
                  onClick={() => setCustom((c) => ({ ...c, hasHeadphones: !c.hasHeadphones }))}
                  className={`px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                    custom.hasHeadphones
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                      : 'bg-slate-800 border-slate-700 text-slate-400'
                  }`}
                >
                  {lang === 'bn' ? 'হেডফোন' : 'Audio'}
                </button>
              </div>
            </div>

            <div className="flex items-center space-x-1.5 pt-1">
              <span className="text-[11px] text-slate-400 mr-1">
                {lang === 'bn' ? 'সিগারেট:' : 'Cigarette:'}
              </span>
              {(['classic', 'gold', 'black_clove'] as CigaretteStyle[]).map((style) => (
                <button
                  key={style}
                  type="button"
                  onClick={() => setCustom((c) => ({ ...c, cigStyle: style }))}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                    custom.cigStyle === style
                      ? 'bg-orange-500/20 border-orange-400 text-orange-200'
                      : 'bg-slate-800 border-slate-700 text-slate-400'
                  }`}
                >
                  {style === 'classic'
                    ? lang === 'bn'
                      ? 'ক্লাসিক'
                      : 'Classic'
                    : style === 'gold'
                    ? lang === 'bn'
                      ? 'গোল্ড লিফ'
                      : 'Gold Leaf'
                    : lang === 'bn'
                    ? 'ব্ল্যাক ক্লোভ'
                    : 'Black Clove'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Hangout Zone, Room Code & Enter CTA */}
        <div className="w-full lg:w-[42%] bg-slate-900/92 border border-slate-800 rounded-3xl p-4 md:p-5 shadow-2xl space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-white flex items-center space-x-2">
              <Radio className="w-4 h-4 text-emerald-400" />
              <span>{lang === 'bn' ? 'জোন ও প্রাইভেট রুম' : 'Zone & Private Room'}</span>
            </h3>
            <button
              type="button"
              onClick={() => setShowServerConfig((v) => !v)}
              className="text-[11px] text-slate-400 hover:text-amber-300 flex items-center space-x-1 cursor-pointer"
            >
              <Server className="w-3 h-3" />
              <span>{lang === 'bn' ? 'সার্ভার' : 'Host'}</span>
            </button>
          </div>

          {/* 4 Hangout Zones Grid */}
          <div>
            <label className="flex items-center space-x-1 text-xs font-semibold text-slate-400 mb-1.5">
              <MapPin className="w-3.5 h-3.5 text-rose-400" />
              <span>{lang === 'bn' ? 'শুরু করার জোন বেছে নিন' : 'Select Starting Hangout Zone'}</span>
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {zoneKeys.map((zId) => {
                const z = HANGOUT_ZONES[zId];
                const active = selectedZone === zId;
                return (
                  <button
                    key={zId}
                    type="button"
                    onClick={() => setSelectedZone(zId)}
                    className={`text-left px-2.5 py-2 rounded-xl border transition-all cursor-pointer ${
                      active
                        ? 'bg-cyan-500/20 border-cyan-400 text-white'
                        : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:bg-slate-800'
                    }`}
                  >
                    <div className="text-xs font-bold truncate">{lang === 'bn' ? z.nameBn : z.nameEn}</div>
                    <div className="text-[10px] text-slate-400 truncate">
                      {lang === 'bn' ? z.subtitleBn : z.subtitleEn}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">
                {lang === 'bn' ? 'ডাকনাম' : 'Nickname'}
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={18}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-400 font-medium"
                placeholder="Brother"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">
                {lang === 'bn' ? 'রুম কোড (৫ বন্ধু)' : 'Room Code (5 Crew)'}
              </label>
              <input
                type="text"
                value={roomId}
                onChange={(e) => setRoomId(e.target.value.toUpperCase())}
                maxLength={16}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-amber-300 font-mono tracking-wider focus:outline-none focus:border-amber-400 uppercase font-bold"
                placeholder="CHATGAIYA-BOND"
              />
            </div>
          </div>

          {showServerConfig && (
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">
                {lang === 'bn' ? 'কাস্টম সার্ভার URL (ঐচ্ছিক)' : 'Custom Server URL (Optional)'}
              </label>
              <input
                type="text"
                value={serverUrl}
                onChange={(e) => setServerUrl(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-cyan-300 font-mono focus:outline-none focus:border-cyan-400"
                placeholder="wss://your-server.example.com"
              />
            </div>
          )}

          <button
            onClick={handleStartGame}
            data-start="true"
            className="w-full bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 hover:from-amber-400 hover:via-orange-400 hover:to-rose-400 text-slate-950 font-black text-base py-3.5 px-6 rounded-2xl shadow-xl shadow-amber-500/25 flex items-center justify-center space-x-2 transition-all transform active:scale-95 cursor-pointer"
          >
            <Flame className="w-5 h-5 text-slate-950" />
            <span>{lang === 'bn' ? 'চাটগাঁইয়া আড্ডায় প্রবেশ করুন' : 'Enter Chatgaiya Adda'}</span>
          </button>
        </div>
      </div>

      {/* Bottom Safe Margin */}
      <div className="w-full text-center text-xs text-slate-400 font-mono tracking-wide pointer-events-auto">
        <span className="hidden md:inline">
          WASD / Arrows Move · Drag Mouse Orbit · Space Jump · C Sip Cha · F Smoke Ring · E Sit · M Mic · Esc Pause
        </span>
        <span className="md:hidden">
          Joystick to Walk · Drag Sky to Look · Switch 4 Zones, FM Radio & Arcade Games
        </span>
      </div>
    </div>
  );
};
