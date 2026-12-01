import React from 'react';
import { Play, Copy, LogOut, Check, Users, MapPin, Volume2 } from 'lucide-react';

interface PauseModalProps {
  isOpen: boolean;
  roomId: string;
  playerCount: number;
  lang: 'en' | 'bn';
  onResume: () => void;
  onExitTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  isOpen,
  roomId,
  playerCount,
  lang,
  onResume,
  onExitTitle,
}) => {
  const [copied, setCopied] = React.useState(false);

  if (!isOpen) return null;

  const handleCopyLink = () => {
    const shareText = window.location.protocol.startsWith('http')
      ? `${window.location.origin}?room=${roomId}`
      : roomId;
    navigator.clipboard?.writeText(shareText).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 pointer-events-auto select-none">
      <div className="bg-slate-900 border border-slate-700/80 rounded-3xl w-full max-w-md p-6 shadow-2xl text-white">
        {/* Title */}
        <div className="text-center mb-5">
          <span className="text-[11px] font-mono uppercase tracking-widest text-amber-400">
            {lang === 'bn' ? 'আড্ডা সাময়িক স্থগিত' : 'Adda Paused'}
          </span>
          <h2 className="text-2xl font-black text-white mt-1">
            {lang === 'bn' ? 'চাটগাঁইয়া বন্ড মেন্যু' : 'Chatgaiya Bond Menu'}
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            {lang === 'bn' ? 'টংয়ের চায়ের আড্ডা বিরতি' : 'Tea stall break & room settings'}
          </p>
        </div>

        {/* Room Info Card */}
        <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-4 mb-5 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-slate-400 flex items-center space-x-1.5">
              <MapPin className="w-3.5 h-3.5 text-rose-400" />
              <span>{lang === 'bn' ? 'রুম কোড' : 'Room Code'}</span>
            </span>
            <span className="font-mono font-bold text-amber-300">{roomId}</span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-slate-400 flex items-center space-x-1.5">
              <Users className="w-3.5 h-3.5 text-cyan-400" />
              <span>{lang === 'bn' ? 'উপস্থিত বন্ধু' : 'Crew Connected'}</span>
            </span>
            <span className="font-bold text-emerald-400 tabular-nums">{playerCount} / 5</span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-slate-400 flex items-center space-x-1.5">
              <Volume2 className="w-3.5 h-3.5 text-amber-400" />
              <span>{lang === 'bn' ? 'ভয়েস চ্যাট' : 'Proximity Voice'}</span>
            </span>
            <span className="text-slate-300">
              {lang === 'bn' ? 'দূরত্ব অনুযায়ী স্প্যাশিয়াল সাউন্ড' : '3D Spatial Audio'}
            </span>
          </div>
        </div>

        {/* Keybinding Reference */}
        <div className="bg-slate-950/40 rounded-xl p-3 mb-5 border border-slate-800 text-[11px] text-slate-300 space-y-1">
          <div className="flex justify-between">
            <span className="text-slate-400">WASD / Arrow Keys</span>
            <span>{lang === 'bn' ? 'চলাফেরা' : 'Walk / Run'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Drag Screen / Mouse</span>
            <span>{lang === 'bn' ? 'ক্যামেরা ঘোরানো' : 'Orbit Camera'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Space</span>
            <span>{lang === 'bn' ? 'লাফ দেওয়া' : 'Jump'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">C</span>
            <span>{lang === 'bn' ? 'চা খাওয়া' : 'Sip Cha'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">F</span>
            <span>{lang === 'bn' ? 'বড় ধোঁয়ার রিং ওড়ানো' : 'Big Smoke Ring'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">E</span>
            <span>{lang === 'bn' ? 'বেঞ্চিতে বসা' : 'Sit on Bench'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">M</span>
            <span>{lang === 'bn' ? 'মাইক্রোফোন মিউট' : 'Toggle Mic'}</span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="space-y-2">
          <button
            onClick={onResume}
            className="w-full py-3 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black rounded-xl text-sm flex items-center justify-center space-x-2 transition-all cursor-pointer shadow-lg active:scale-95"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{lang === 'bn' ? 'আড্ডায় ফিরুন' : 'Resume Hangout'}</span>
          </button>

          <button
            onClick={handleCopyLink}
            className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl text-xs font-semibold text-slate-200 flex items-center justify-center space-x-2 transition-all cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-cyan-400" />}
            <span>
              {copied
                ? lang === 'bn'
                  ? 'লিঙ্ক কপি হয়েছে!'
                  : 'Invite Link Copied!'
                : lang === 'bn'
                ? 'বন্ধুদের দাওয়াত লিঙ্ক কপি করুন'
                : 'Copy 5-Crew Invite Link'}
            </span>
          </button>

          <button
            onClick={onExitTitle}
            className="w-full py-2.5 bg-rose-950/40 hover:bg-rose-900/60 border border-rose-800/40 rounded-xl text-xs font-semibold text-rose-300 flex items-center justify-center space-x-2 transition-all cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{lang === 'bn' ? 'মূল স্ক্রিনে ফিরে যান' : 'Exit to Title Screen'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
