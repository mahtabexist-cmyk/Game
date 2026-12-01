import React, { useState, useRef } from 'react';
import {
  AvatarCustomization,
  CharacterId,
  CigaretteStyle,
  FOUNDING_CHARACTERS,
  HANGOUT_ZONES,
  HangoutZone,
  HeldProp,
  PlayerAction,
  PlayerState,
  TimeOfDay,
  WeatherType,
  ChatMessage,
} from '../types/game';
import { BANGLA_QUICK_PHRASES } from '../game/rules';
import { RADIO_STATIONS, soundEngine } from '../audio/soundEngine';
import {
  Coffee,
  Flame,
  Mic,
  MicOff,
  CloudRain,
  Sun,
  Radio,
  MessageSquare,
  Smile,
  Gamepad2,
  ChevronDown,
  ChevronUp,
  Volume2,
  VolumeX,
  Menu,
  Send,
  Users,
  ArrowUp,
  MapPin,
  Clock,
  Sparkles,
} from 'lucide-react';

interface GameHUDProps {
  localPlayer: {
    id: string;
    characterId: CharacterId;
    name: string;
    heldProp: HeldProp;
    custom: AvatarCustomization;
  };
  peers: PlayerState[];
  roomId: string;
  zone: HangoutZone;
  weather: WeatherType;
  timeOfDay: TimeOfDay;
  isRadioPlaying: boolean;
  radioStationIndex: number;
  isMuted: boolean;
  isMicActive: boolean;
  lang: 'en' | 'bn';
  chatMessages: ChatMessage[];
  onTriggerAction: (action: PlayerAction, prop?: HeldProp) => void;
  onJump: () => void;
  onChangeZone: (zone: HangoutZone) => void;
  onCycleTime: () => void;
  onNextRadioStation: () => void;
  onUpdateCustom: (custom: AvatarCustomization) => void;
  onToggleMic: () => void;
  onToggleRadio: () => void;
  onToggleMute: () => void;
  onToggleWeather: () => void;
  onToggleLang: () => void;
  onOpenMiniGame: () => void;
  onOpenMenu: () => void;
  onSendChat: (text: string) => void;
  onVirtualMove: (vx: number, vy: number) => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  localPlayer,
  peers,
  roomId,
  zone,
  weather,
  timeOfDay,
  isRadioPlaying,
  radioStationIndex,
  isMuted,
  isMicActive,
  lang,
  chatMessages,
  onTriggerAction,
  onJump,
  onChangeZone,
  onCycleTime,
  onNextRadioStation,
  onUpdateCustom,
  onToggleMic,
  onToggleRadio,
  onToggleMute,
  onToggleWeather,
  onOpenMiniGame,
  onOpenMenu,
  onSendChat,
  onVirtualMove,
}) => {
  const [isDockCollapsed, setIsDockCollapsed] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isZoneDrawerOpen, setIsZoneDrawerOpen] = useState(false);
  const [isStyleDrawerOpen, setIsStyleDrawerOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');

  const profile = FOUNDING_CHARACTERS[localPlayer.characterId];
  const zoneInfo = HANGOUT_ZONES[zone];
  const activeStation = RADIO_STATIONS[radioStationIndex % RADIO_STATIONS.length];

  const joystickBaseRef = useRef<HTMLDivElement>(null);
  const [knobPos, setKnobPos] = useState({ x: 0, y: 0 });

  const handleTouchStart = (e: React.TouchEvent) => {
    handleTouchMove(e);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!joystickBaseRef.current) return;
    const rect = joystickBaseRef.current.getBoundingClientRect();
    const touch = e.touches[0];
    if (!touch) return;
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    const dx = touch.clientX - centerX;
    const dy = touch.clientY - centerY;
    const dist = Math.hypot(dx, dy);
    const maxRadius = 42;

    let clampedX = dx;
    let clampedY = dy;
    if (dist > maxRadius) {
      clampedX = (dx / dist) * maxRadius;
      clampedY = (dy / dist) * maxRadius;
    }

    setKnobPos({ x: clampedX, y: clampedY });
    onVirtualMove(clampedX / maxRadius, clampedY / maxRadius);
  };

  const handleTouchEnd = () => {
    setKnobPos({ x: 0, y: 0 });
    onVirtualMove(0, 0);
  };

  const handleSendChatMessage = (textToSend?: string) => {
    const msg = textToSend || chatInput;
    if (!msg.trim()) return;
    onSendChat(msg.trim());
    setChatInput('');
  };

  const zoneKeys: HangoutZone[] = ['tong_street', 'rooftop', 'night_market', 'riverbank'];

  return (
    <div className="absolute inset-0 z-20 pointer-events-none select-none overflow-hidden font-['Plus_Jakarta_Sans',sans-serif]">
      {/* 1. Top Perimeter Header (Non-overlapping on Mobile & Desktop) */}
      <div className="absolute top-2.5 inset-x-2.5 sm:top-3 sm:inset-x-3 flex flex-col gap-1.5 pointer-events-none">
        {/* Top Row: Identity Badge + Primary Actions */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center space-x-2 bg-slate-900/90 border border-slate-800/90 px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-2xl shadow-xl pointer-events-auto min-w-0 max-w-[58vw] sm:max-w-sm">
            <div
              className="w-7 h-7 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center font-black text-[11px] sm:text-sm text-white shadow-md border shrink-0"
              style={{
                backgroundColor: localPlayer.custom.outfitColor,
                borderColor: 'rgba(255,255,255,0.2)',
              }}
            >
              {profile.nameEn.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="flex items-center space-x-1">
                <span className="font-bold text-xs sm:text-sm text-white truncate">
                  {lang === 'bn' ? profile.nameBn : profile.nameEn}
                </span>
                <span className="text-[10px] font-mono text-amber-300 truncate hidden sm:inline">
                  · {localPlayer.name}
                </span>
              </div>
              <p className="text-[10px] sm:text-[11px] text-cyan-300 truncate">
                {lang === 'bn' ? zoneInfo.nameBn : zoneInfo.nameEn}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-1.5 pointer-events-auto shrink-0">
            <button
              onClick={onOpenMiniGame}
              className="flex items-center space-x-1 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-xl text-xs font-bold shadow-lg transition-all active:scale-95 cursor-pointer whitespace-nowrap"
            >
              <Gamepad2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{lang === 'bn' ? 'মিনি-গেম (৪)' : 'Arcade (4)'}</span>
            </button>

            <button
              onClick={onToggleMute}
              title={isMuted ? 'Unmute Audio' : 'Mute Audio'}
              className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center bg-slate-900/90 hover:bg-slate-800 border border-slate-700 rounded-xl text-slate-200 transition-colors shadow-md cursor-pointer"
            >
              {isMuted ? (
                <VolumeX className="w-3.5 h-3.5 text-rose-400" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
              )}
            </button>

            <button
              onClick={onOpenMenu}
              aria-label="Open Pause Menu"
              className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center bg-slate-900/90 hover:bg-slate-800 border border-slate-700 rounded-xl text-slate-200 transition-colors shadow-md cursor-pointer"
            >
              <Menu className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Second Row: Room Roster, Zones, Chat, Style, Time, Weather & FM Radio */}
        <div className="flex items-center justify-between gap-1.5 pointer-events-auto overflow-x-auto touch-pan-x pb-0.5">
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex items-center space-x-1 bg-slate-900/85 border border-slate-800 px-2 py-1 rounded-xl shadow-md text-[10px] sm:text-xs">
              <Users className="w-3 h-3 text-cyan-400 shrink-0" />
              <span className="text-slate-300 font-mono font-medium hidden sm:inline">{roomId}</span>
              <span className="text-amber-400 font-bold tabular-nums">{1 + peers.length}/5</span>
            </div>

            <button
              onClick={() => {
                setIsZoneDrawerOpen((v) => !v);
                setIsChatOpen(false);
                setIsStyleDrawerOpen(false);
              }}
              className="flex items-center space-x-1 bg-slate-900/90 hover:bg-slate-800 border border-cyan-500/40 px-2 py-1 rounded-xl text-[10px] sm:text-xs font-semibold text-cyan-200 shadow-md cursor-pointer whitespace-nowrap"
            >
              <MapPin className="w-3 h-3 text-rose-400" />
              <span>{lang === 'bn' ? 'জোন' : 'Zones'}</span>
            </button>

            <button
              onClick={() => {
                setIsChatOpen((v) => !v);
                setIsZoneDrawerOpen(false);
                setIsStyleDrawerOpen(false);
              }}
              className="flex items-center space-x-1 bg-slate-900/90 hover:bg-slate-800 border border-slate-700 px-2 py-1 rounded-xl text-[10px] sm:text-xs font-semibold text-slate-200 shadow-md cursor-pointer whitespace-nowrap"
            >
              <MessageSquare className="w-3 h-3 text-cyan-400" />
              <span>{lang === 'bn' ? 'চ্যাট' : 'Chat'}</span>
            </button>

            <button
              onClick={() => {
                setIsStyleDrawerOpen((v) => !v);
                setIsZoneDrawerOpen(false);
                setIsChatOpen(false);
              }}
              className="flex items-center space-x-1 bg-slate-900/90 hover:bg-slate-800 border border-slate-700 px-2 py-1 rounded-xl text-[10px] sm:text-xs font-semibold text-amber-200 shadow-md cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3 h-3 text-amber-400" />
              <span>{lang === 'bn' ? 'স্টাইল' : 'Style'}</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={onCycleTime}
              title={`Time: ${timeOfDay}`}
              className="flex items-center space-x-1 bg-slate-900/90 hover:bg-slate-800 border border-slate-700 px-2 py-1 rounded-xl text-[10px] sm:text-xs font-semibold text-amber-200 shadow-md cursor-pointer capitalize whitespace-nowrap"
            >
              <Clock className="w-3 h-3 text-amber-400" />
              <span>{timeOfDay}</span>
            </button>

            <button
              onClick={onToggleWeather}
              title={weather === 'rain' ? 'Switch Weather' : 'Switch to Monsoon Rain'}
              className="flex items-center justify-center bg-slate-900/90 hover:bg-slate-800 border border-slate-700 px-2 py-1 rounded-xl text-[10px] sm:text-xs text-slate-200 shadow-md cursor-pointer"
            >
              {weather === 'rain' ? (
                <CloudRain className="w-3.5 h-3.5 text-sky-400" />
              ) : (
                <Sun className="w-3.5 h-3.5 text-amber-400" />
              )}
            </button>

            <button
              onClick={onNextRadioStation}
              title={`Next FM Station (${activeStation.nameEn})`}
              className="flex items-center space-x-1 bg-slate-900/90 hover:bg-slate-800 border border-amber-500/40 px-2 py-1 rounded-xl text-[10px] sm:text-xs font-semibold text-amber-300 shadow-md cursor-pointer whitespace-nowrap"
            >
              <Radio className="w-3 h-3 shrink-0" />
              <span className="max-w-[95px] sm:max-w-[140px] truncate">
                {lang === 'bn' ? activeStation.nameBn : activeStation.nameEn}
              </span>
            </button>

            <button
              onClick={onToggleRadio}
              title={isRadioPlaying ? 'Pause FM Radio' : 'Play FM Radio'}
              className={`px-2 py-1 flex items-center justify-center rounded-xl border text-[10px] font-bold transition-colors shadow-md cursor-pointer ${
                isRadioPlaying
                  ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                  : 'bg-slate-900/90 hover:bg-slate-800 border-slate-700 text-slate-400'
              }`}
            >
              {isRadioPlaying ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>
      </div>

      {/* Zone Travel Drawer */}
      {isZoneDrawerOpen && (
        <div className="absolute left-3 top-28 w-72 max-w-[90vw] bg-slate-900/95 border border-cyan-500/40 rounded-2xl p-3 shadow-2xl pointer-events-auto z-30 space-y-2 max-h-[65vh] overflow-y-auto touch-pan-y">
          <div className="flex items-center justify-between pb-1 border-b border-slate-800">
            <span className="text-xs font-bold text-white flex items-center space-x-1.5">
              <MapPin className="w-3.5 h-3.5 text-rose-400" />
              <span>{lang === 'bn' ? 'চাটগাঁইয়া হ্যাংআউট জোন' : 'Travel Across Zones'}</span>
            </span>
            <button onClick={() => setIsZoneDrawerOpen(false)} className="text-xs text-slate-400 hover:text-white cursor-pointer">
              ✕
            </button>
          </div>
          {zoneKeys.map((zId) => {
            const z = HANGOUT_ZONES[zId];
            const peersHere = peers.filter((p) => (p.zone || 'tong_street') === zId).length;
            return (
              <button
                key={zId}
                onClick={() => {
                  onChangeZone(zId);
                  setIsZoneDrawerOpen(false);
                }}
                className={`w-full text-left px-3 py-2 rounded-xl border transition-all cursor-pointer ${
                  zone === zId
                    ? 'bg-cyan-500/20 border-cyan-400 text-white'
                    : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">{lang === 'bn' ? z.nameBn : z.nameEn}</span>
                  {peersHere > 0 && (
                    <span className="text-[10px] font-mono text-emerald-300">{peersHere} crew</span>
                  )}
                </div>
                <div className="text-[10px] text-slate-400">{lang === 'bn' ? z.subtitleBn : z.subtitleEn}</div>
              </button>
            );
          })}
        </div>
      )}

      {/* Style & Prop Customizer Drawer */}
      {isStyleDrawerOpen && (
        <div className="absolute left-3 top-28 w-72 max-w-[90vw] bg-slate-900/95 border border-amber-500/40 rounded-2xl p-3 shadow-2xl pointer-events-auto z-30 space-y-2.5 text-xs">
          <div className="flex items-center justify-between pb-1 border-b border-slate-800">
            <span className="font-bold text-white">{lang === 'bn' ? 'অ্যাভাটার ও সিগারেট স্টাইল' : 'Live Avatar Style'}</span>
            <button onClick={() => setIsStyleDrawerOpen(false)} className="text-slate-400 hover:text-white cursor-pointer">
              ✕
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(['classic', 'gold', 'black_clove'] as CigaretteStyle[]).map((style) => (
              <button
                key={style}
                onClick={() => onUpdateCustom({ ...localPlayer.custom, cigStyle: style })}
                className={`px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                  localPlayer.custom.cigStyle === style
                    ? 'bg-orange-500/20 border-orange-400 text-orange-200'
                    : 'bg-slate-800 border-slate-700 text-slate-400'
                }`}
              >
                {style === 'classic' ? 'Classic' : style === 'gold' ? 'Gold Leaf' : 'Black Clove'}
              </button>
            ))}
          </div>
          <div className="flex gap-1.5">
            <button
              onClick={() => onUpdateCustom({ ...localPlayer.custom, hasShades: !localPlayer.custom.hasShades })}
              className={`flex-1 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                localPlayer.custom.hasShades ? 'bg-amber-500/20 border-amber-400 text-amber-200' : 'bg-slate-800 border-slate-700 text-slate-400'
              }`}
            >
              {lang === 'bn' ? 'সানগ্লাস' : 'Shades'}
            </button>
            <button
              onClick={() => onUpdateCustom({ ...localPlayer.custom, hasCap: !localPlayer.custom.hasCap })}
              className={`flex-1 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                localPlayer.custom.hasCap ? 'bg-amber-500/20 border-amber-400 text-amber-200' : 'bg-slate-800 border-slate-700 text-slate-400'
              }`}
            >
              {lang === 'bn' ? 'ক্যাপ' : 'Cap'}
            </button>
            <button
              onClick={() => onUpdateCustom({ ...localPlayer.custom, hasHeadphones: !localPlayer.custom.hasHeadphones })}
              className={`flex-1 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                localPlayer.custom.hasHeadphones ? 'bg-amber-500/20 border-amber-400 text-amber-200' : 'bg-slate-800 border-slate-700 text-slate-400'
              }`}
            >
              {lang === 'bn' ? 'হেডফোন' : 'Audio'}
            </button>
          </div>
        </div>
      )}

      {/* 3. Live Chat Feed */}
      {!isChatOpen && !isZoneDrawerOpen && !isStyleDrawerOpen && chatMessages.length > 0 && (
        <div className="absolute left-3 top-28 w-72 max-w-[82vw] space-y-1.5 pointer-events-none">
          {chatMessages.slice(-4).map((msg) => (
            <div key={msg.id} className="bg-slate-950/85 border border-slate-800/80 px-3 py-1.5 rounded-xl shadow-lg text-xs">
              <span className="font-bold text-amber-400 mr-1.5">{msg.senderName}:</span>
              <span className="text-slate-200">{msg.text}</span>
            </div>
          ))}
        </div>
      )}

      {/* Chat Drawer */}
      {isChatOpen && (
        <div className="absolute left-3 top-28 w-80 max-w-[90vw] bg-slate-900/95 border border-slate-700 rounded-2xl p-3 shadow-2xl pointer-events-auto z-30">
          <div className="flex items-center justify-between mb-2 pb-1 border-b border-slate-800">
            <span className="text-xs font-bold text-white">
              {lang === 'bn' ? 'চাটগাঁইয়া আড্ডা চ্যাট' : 'Chatgaiya Street Chat'}
            </span>
            <button onClick={() => setIsChatOpen(false)} className="text-xs text-slate-400 hover:text-white cursor-pointer px-1">
              ✕
            </button>
          </div>

          <div className="grid grid-cols-1 gap-1 max-h-36 overflow-y-auto touch-pan-y mb-2 pr-1">
            {BANGLA_QUICK_PHRASES.map((phrase, i) => (
              <button
                key={i}
                onClick={() => handleSendChatMessage(lang === 'bn' ? phrase.bn : phrase.en)}
                className="text-left text-xs bg-slate-800/75 hover:bg-slate-700 px-2.5 py-1.5 rounded-lg text-slate-200 transition-colors cursor-pointer"
              >
                {lang === 'bn' ? phrase.bn : phrase.en}
              </button>
            ))}
          </div>

          <div className="flex items-center space-x-1.5 pt-1">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Enter') handleSendChatMessage();
              }}
              placeholder={lang === 'bn' ? 'কিছু লিখুন...' : 'Type message...'}
              className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"
            />
            <button onClick={() => handleSendChatMessage()} className="bg-amber-500 hover:bg-amber-400 text-slate-950 p-1.5 rounded-xl cursor-pointer">
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* 4. Mobile Touch Joystick + Jump Button */}
      <div className="absolute left-5 bottom-36 sm:hidden pointer-events-auto">
        <div
          ref={joystickBaseRef}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="w-24 h-24 rounded-full bg-slate-900/65 border-2 border-slate-700/80 flex items-center justify-center relative touch-none shadow-2xl"
        >
          <div
            className="w-10 h-10 rounded-full bg-amber-500/85 border border-amber-300 shadow-md"
            style={{ transform: `translate(${knobPos.x}px, ${knobPos.y}px)` }}
          />
        </div>
      </div>

      <div className="absolute right-5 bottom-36 sm:hidden pointer-events-auto">
        <button
          onClick={onJump}
          className="w-14 h-14 rounded-full bg-slate-900/80 border-2 border-amber-400/70 text-amber-300 flex flex-col items-center justify-center shadow-2xl active:scale-95 cursor-pointer"
          aria-label="Jump"
        >
          <ArrowUp className="w-5 h-5" />
          <span className="text-[10px] font-bold">{lang === 'bn' ? 'লাফ' : 'Jump'}</span>
        </button>
      </div>

      {/* 5. UNIFIED BOTTOM CONTROL DOCK */}
      <div
        className="absolute pointer-events-auto transition-transform duration-300"
        style={{
          bottom: '12px',
          left: '50%',
          transform: isDockCollapsed ? 'translate(-50%, calc(100% - 28px))' : 'translate(-50%, 0)',
          maxWidth: 'min(960px, 95vw)',
          width: '100%',
        }}
      >
        <div className="flex justify-center mb-1">
          <button
            onClick={() => setIsDockCollapsed(!isDockCollapsed)}
            className="flex items-center space-x-1 bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-300 px-3 py-1 rounded-t-xl text-[11px] font-semibold cursor-pointer shadow-lg"
          >
            {isDockCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5 text-amber-400" />
                <span>{lang === 'bn' ? 'কন্ট্রোল দেখান' : 'Show Controls'}</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                <span>{lang === 'bn' ? 'কন্ট্রোল লুকান' : 'Hide Controls'}</span>
              </>
            )}
          </button>
        </div>

        <div className="bg-slate-900/95 border border-slate-800 rounded-3xl p-2.5 sm:p-3 shadow-2xl flex flex-col md:flex-row items-center justify-between gap-2.5">
          <div className="flex items-center space-x-2 overflow-x-auto touch-pan-x w-full md:w-auto py-0.5">
            <button
              onClick={() => {
                soundEngine.playChaiSip();
                onTriggerAction('sip_tea', 'cha_glass');
              }}
              className="flex items-center space-x-1.5 bg-amber-600/30 hover:bg-amber-600/50 border border-amber-500/60 px-3 py-2 rounded-2xl text-xs font-bold text-amber-200 transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Coffee className="w-4 h-4 text-amber-400" />
              <span>{lang === 'bn' ? 'চা খান [C]' : 'Sip Cha [C]'}</span>
            </button>

            <button
              onClick={() => {
                soundEngine.playSmokePuff();
                onTriggerAction('smoke_puff');
              }}
              className="flex items-center space-x-1.5 bg-orange-600/30 hover:bg-orange-600/50 border border-orange-500/60 px-3 py-2 rounded-2xl text-xs font-bold text-orange-200 transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Flame className="w-4 h-4 text-orange-400" />
              <span>{lang === 'bn' ? 'ধোঁয়ার রিং [F]' : 'Smoke Puff [F]'}</span>
            </button>

            <button
              onClick={() => onTriggerAction('idle', 'jhalmuri')}
              className="flex items-center space-x-1.5 bg-yellow-600/25 hover:bg-yellow-600/45 border border-yellow-500/50 px-3 py-2 rounded-2xl text-xs font-bold text-yellow-200 transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>{lang === 'bn' ? 'ঝালমুড়ি' : 'Jhalmuri'}</span>
            </button>

            <button
              onClick={() => onTriggerAction('sit_bench')}
              className="flex items-center space-x-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 px-3 py-2 rounded-2xl text-xs font-semibold text-slate-200 transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>{lang === 'bn' ? 'বেঞ্চিতে বসুন [E]' : 'Sit Bench [E]'}</span>
            </button>

            <button
              onClick={() => {
                soundEngine.playEmoteSound('lungi_dance');
                onTriggerAction('lungi_dance');
              }}
              className="flex items-center space-x-1.5 bg-purple-600/30 hover:bg-purple-600/50 border border-purple-500/60 px-3 py-2 rounded-2xl text-xs font-bold text-purple-200 transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>{lang === 'bn' ? 'লুঙ্গি ড্যান্স' : 'Lungi Dance'}</span>
            </button>

            <button
              onClick={() => {
                soundEngine.playEmoteSound('salam');
                onTriggerAction('salam');
              }}
              className="flex items-center space-x-1.5 bg-emerald-600/30 hover:bg-emerald-600/50 border border-emerald-500/60 px-3 py-2 rounded-2xl text-xs font-bold text-emerald-200 transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>{lang === 'bn' ? 'সালাম' : 'Salam'}</span>
            </button>

            <button
              onClick={() => {
                soundEngine.playEmoteSound('laugh');
                onTriggerAction('laugh');
              }}
              className="flex items-center space-x-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 px-3 py-2 rounded-2xl text-xs font-semibold text-slate-200 transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Smile className="w-4 h-4 text-yellow-400" />
              <span>{lang === 'bn' ? 'হাসি' : 'Laugh'}</span>
            </button>
          </div>

          <div className="flex items-center space-x-2 w-full md:w-auto justify-end border-t md:border-t-0 md:border-l border-slate-800 pt-2 md:pt-0 md:pl-3 shrink-0">
            <button
              onClick={onToggleMic}
              className={`flex items-center space-x-2 px-3.5 py-2 rounded-2xl text-xs font-bold transition-all shadow-md cursor-pointer whitespace-nowrap ${
                isMicActive
                  ? 'bg-cyan-500 text-slate-950 shadow-cyan-500/30'
                  : 'bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-slate-300'
              }`}
            >
              {isMicActive ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
              <span>
                {isMicActive
                  ? lang === 'bn'
                    ? 'মাইক চালু'
                    : 'Mic Active'
                  : lang === 'bn'
                  ? 'মাইক বন্ধ [M]'
                  : 'Mic Muted [M]'}
              </span>
            </button>

            <span className="text-[11px] text-slate-400 font-mono hidden lg:inline whitespace-nowrap">
              {lang === 'bn' ? 'দূরত্বভিত্তিক ভয়েস' : 'Proximity Voice'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
