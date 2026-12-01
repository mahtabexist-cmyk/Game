import React, { useState, useEffect, useRef } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { updateChaiBalance, evaluateSmokeRingScore, evaluateCarromPocket } from '../game/rules';
import { Coffee, Flame, Trophy, RotateCcw, X, Target, Disc, Zap } from 'lucide-react';

interface MiniGameOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  lang: 'en' | 'bn';
  onSmokeRingPuffed?: () => void;
}

type MiniGameTab = 'chai_balance' | 'smoke_target' | 'carrom' | 'tong_rush';

interface CarromCoin {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: 'white' | 'black' | 'queen';
  pocketed: boolean;
}

const INITIAL_COINS = (): CarromCoin[] => [
  { id: 0, x: 110, y: 110, vx: 0, vy: 0, color: 'queen', pocketed: false },
  { id: 1, x: 94, y: 110, vx: 0, vy: 0, color: 'white', pocketed: false },
  { id: 2, x: 126, y: 110, vx: 0, vy: 0, color: 'black', pocketed: false },
  { id: 3, x: 110, y: 94, vx: 0, vy: 0, color: 'white', pocketed: false },
  { id: 4, x: 110, y: 126, vx: 0, vy: 0, color: 'black', pocketed: false },
];

const RUSH_ORDERS = [
  { key: 'cha', en: 'Malai Cha', bn: 'মালাই চা', emoji: '☕' },
  { key: 'lemon', en: 'Lemon Cha', bn: 'লেবু চা', emoji: '🍋' },
  { key: 'biscuit', en: 'Toast Biscuit', bn: 'টোস্ট বিস্কুট', emoji: '🍪' },
  { key: 'jhalmuri', en: 'Jhalmuri', bn: 'ঝালমুড়ি', emoji: '🌶️' },
];

export const MiniGameOverlay: React.FC<MiniGameOverlayProps> = ({
  isOpen,
  onClose,
  lang,
  onSmokeRingPuffed,
}) => {
  const [selectedGame, setSelectedGame] = useState<MiniGameTab>('chai_balance');

  // 1. Chai Balance State
  const [chaiScore, setChaiScore] = useState(0);
  const [stability, setStability] = useState(90);
  const [tilt, setTilt] = useState(0);
  const [isGameOver, setIsGameOver] = useState(false);
  const [highScore, setHighScore] = useState(() => {
    try {
      return Number(localStorage.getItem('chatgaiya_chai_best')) || 120;
    } catch {
      return 120;
    }
  });

  const tiltRef = useRef(0);
  const stabilityRef = useRef(90);
  const highScoreRef = useRef(highScore);
  tiltRef.current = tilt;
  stabilityRef.current = stability;
  highScoreRef.current = highScore;

  // 2. Smoke Ring Target State
  const [targetAngle, setTargetAngle] = useState(45);
  const [targetPower, setTargetPower] = useState(60);
  const [smokeScore, setSmokeScore] = useState(0);
  const [puffsLeft, setPuffsLeft] = useState(5);
  const [lastHitMessage, setLastHitMessage] = useState<string | null>(null);

  // 3. Carrom Striker State
  const [carromCoins, setCarromCoins] = useState<CarromCoin[]>(INITIAL_COINS);
  const [strikerX, setStrikerX] = useState(110);
  const [strikerAim, setStrikerAim] = useState(0);
  const [carromScore, setCarromScore] = useState(0);
  const [shotsLeft, setShotsLeft] = useState(6);

  // 4. Tong Rush Order State
  const [rushScore, setRushScore] = useState(0);
  const [rushCombo, setRushCombo] = useState(1);
  const [rushTimeLeft, setRushTimeLeft] = useState(20);
  const [rushActive, setRushActive] = useState(false);
  const [currentOrderIdx, setCurrentOrderIdx] = useState(0);

  // Chai Balance Loop
  useEffect(() => {
    if (!isOpen || selectedGame !== 'chai_balance' || isGameOver) return;

    const interval = setInterval(() => {
      const wobble = (Math.random() - 0.5) * 1.4;
      const nextTilt = Math.max(-10, Math.min(10, tiltRef.current + wobble));
      tiltRef.current = nextTilt;
      setTilt(nextTilt);

      const nextStability = updateChaiBalance(stabilityRef.current, nextTilt * 0.05, false, false);
      stabilityRef.current = nextStability;
      setStability(nextStability);

      if (nextStability <= 0) {
        setIsGameOver(true);
        soundEngine.playRickshawBell();
        return;
      }

      setChaiScore((s) => {
        const next = s + 1;
        if (next > highScoreRef.current) {
          highScoreRef.current = next;
          setHighScore(next);
          try {
            localStorage.setItem('chatgaiya_chai_best', String(next));
          } catch {}
        }
        return next;
      });
    }, 150);

    return () => clearInterval(interval);
  }, [isOpen, selectedGame, isGameOver]);

  // Tong Rush Countdown Loop
  useEffect(() => {
    if (!isOpen || selectedGame !== 'tong_rush' || !rushActive) return;
    const timer = setInterval(() => {
      setRushTimeLeft((t) => {
        if (t <= 1) {
          setRushActive(false);
          soundEngine.playRickshawBell();
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen, selectedGame, rushActive]);

  const handleAdjustTilt = (direction: 'left' | 'right') => {
    if (isGameOver) return;
    const correction = direction === 'left' ? -2.8 : 2.8;
    const nextTilt = Math.max(-10, Math.min(10, tiltRef.current + correction));
    tiltRef.current = nextTilt;
    setTilt(nextTilt);
    const nextStab = Math.min(100, stabilityRef.current + 6);
    stabilityRef.current = nextStab;
    setStability(nextStab);
  };

  const handleSipInGame = () => {
    if (isGameOver) return;
    soundEngine.playChaiSip();
    tiltRef.current = 0;
    setTilt(0);
    const nextStab = Math.min(100, stabilityRef.current + 20);
    stabilityRef.current = nextStab;
    setStability(nextStab);
  };

  const resetChaiGame = () => {
    setChaiScore(0);
    tiltRef.current = 0;
    setTilt(0);
    stabilityRef.current = 90;
    setStability(90);
    setIsGameOver(false);
  };

  const handleShootSmokeRing = () => {
    if (puffsLeft <= 0) return;
    soundEngine.playSmokePuff();
    onSmokeRingPuffed?.();

    const targetHoop = { x: 0, y: 2.2, z: 8, radius: 2.0 };
    const simulatedHitDistance = Math.abs(targetAngle - 48) * 0.1 + Math.abs(targetPower - 65) * 0.08;
    const simulatedPos = {
      x: simulatedHitDistance * 0.6,
      y: 2.2 + simulatedHitDistance * 0.4,
      z: 8,
    };

    const result = evaluateSmokeRingScore(simulatedPos, targetHoop);
    setPuffsLeft((p) => p - 1);

    if (result.hit) {
      setSmokeScore((s) => s + result.points);
      soundEngine.playKettleSteam();
      setLastHitMessage(lang === 'bn' ? `নিখুঁত নিশানা! +${result.points} পয়েন্ট!` : `Bullseye! +${result.points} Pts!`);
    } else {
      setLastHitMessage(lang === 'bn' ? 'একটু দূরে গেল! আবার চেষ্টা করুন' : 'Missed! Try adjusting angle');
    }
  };

  const resetSmokeGame = () => {
    setSmokeScore(0);
    setPuffsLeft(5);
    setLastHitMessage(null);
  };

  const handleFlickCarrom = () => {
    if (shotsLeft <= 0) return;
    soundEngine.playCarromStrike();
    setShotsLeft((s) => s - 1);

    const rad = (strikerAim * Math.PI) / 180;
    const dirX = Math.sin(rad);
    const dirY = -Math.cos(rad);

    setCarromCoins((prev) => {
      let gained = 0;
      const updated = prev.map((coin) => {
        if (coin.pocketed) return coin;
        const dx = coin.x - strikerX;
        const dy = coin.y - 186;
        const proj = dx * dirX + dy * dirY;
        const perp = Math.abs(dx * dirY - dy * dirX);

        if (proj > 0 && perp < 28) {
          const push = 95 - perp * 1.4;
          const nx = Math.max(16, Math.min(204, coin.x + dirX * push + (Math.random() - 0.5) * 26));
          const ny = Math.max(16, Math.min(204, coin.y + dirY * push + (Math.random() - 0.5) * 26));
          const pocketed = evaluateCarromPocket(nx, ny, 220, 22);
          if (pocketed) {
            gained += coin.color === 'queen' ? 50 : 20;
          }
          return { ...coin, x: nx, y: ny, pocketed };
        }
        return coin;
      });
      if (gained > 0) {
        soundEngine.playCoinPocket();
        const allCleared = updated.every((c) => c.pocketed);
        const bonus = allCleared ? 40 : 0;
        setCarromScore((sc) => sc + gained + bonus);
        if (allCleared) setShotsLeft(0);
      }
      return updated;
    });
  };

  const resetCarrom = () => {
    setCarromCoins(INITIAL_COINS());
    setCarromScore(0);
    setShotsLeft(6);
  };

  const startRushGame = () => {
    setRushScore(0);
    setRushCombo(1);
    setRushTimeLeft(20);
    setRushActive(true);
    setCurrentOrderIdx(Math.floor(Math.random() * RUSH_ORDERS.length));
    soundEngine.playKettleSteam();
  };

  const handleServeOrder = (itemIdx: number) => {
    if (!rushActive) return;
    if (itemIdx === currentOrderIdx) {
      soundEngine.playCoinPocket();
      setRushScore((s) => s + 10 * rushCombo);
      setRushCombo((c) => Math.min(5, c + 1));
      setCurrentOrderIdx(Math.floor(Math.random() * RUSH_ORDERS.length));
    } else {
      soundEngine.playSmokePuff();
      setRushCombo(1);
    }
  };

  if (!isOpen) return null;

  const aimOffsetX = ((targetAngle - 48) / 35) * 44;
  const aimOffsetY = ((65 - targetPower) / 45) * 28;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 pointer-events-auto select-none">
      <div className="bg-slate-900 border border-slate-700/80 rounded-3xl w-full max-w-lg p-5 md:p-6 shadow-2xl text-white max-h-[92vh] overflow-y-auto touch-pan-y">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center space-x-2">
            <Trophy className="w-5 h-5 text-amber-400" />
            <h2 className="text-lg font-bold">
              {lang === 'bn' ? 'চাটগাঁইয়া টং আর্কেড (৪ গেম)' : 'Chatgaiya Tong Arcade (4 Games)'}
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Mini-Games"
            className="w-8 h-8 flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 4 Game Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 my-4">
          <button
            onClick={() => setSelectedGame('chai_balance')}
            className={`py-2 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center space-x-1 transition-all cursor-pointer ${
              selectedGame === 'chai_balance'
                ? 'bg-amber-500/20 border border-amber-400 text-amber-300'
                : 'bg-slate-800/80 border border-slate-700 text-slate-400 hover:bg-slate-800'
            }`}
          >
            <Coffee className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="truncate">{lang === 'bn' ? 'চা ব্যালেন্স' : 'Chai Balance'}</span>
          </button>

          <button
            onClick={() => setSelectedGame('smoke_target')}
            className={`py-2 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center space-x-1 transition-all cursor-pointer ${
              selectedGame === 'smoke_target'
                ? 'bg-orange-500/20 border border-orange-400 text-orange-300'
                : 'bg-slate-800/80 border border-slate-700 text-slate-400 hover:bg-slate-800'
            }`}
          >
            <Flame className="w-3.5 h-3.5 text-orange-400 shrink-0" />
            <span className="truncate">{lang === 'bn' ? 'ধোঁয়ার রিং' : 'Smoke Ring'}</span>
          </button>

          <button
            onClick={() => setSelectedGame('carrom')}
            className={`py-2 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center space-x-1 transition-all cursor-pointer ${
              selectedGame === 'carrom'
                ? 'bg-cyan-500/20 border border-cyan-400 text-cyan-300'
                : 'bg-slate-800/80 border border-slate-700 text-slate-400 hover:bg-slate-800'
            }`}
          >
            <Disc className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span className="truncate">{lang === 'bn' ? 'ক্যারম বোর্ড' : 'Carrom'}</span>
          </button>

          <button
            onClick={() => setSelectedGame('tong_rush')}
            className={`py-2 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center space-x-1 transition-all cursor-pointer ${
              selectedGame === 'tong_rush'
                ? 'bg-emerald-500/20 border border-emerald-400 text-emerald-300'
                : 'bg-slate-800/80 border border-slate-700 text-slate-400 hover:bg-slate-800'
            }`}
          >
            <Zap className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="truncate">{lang === 'bn' ? 'টং রাশ' : 'Tong Rush'}</span>
          </button>
        </div>

        {/* 1. CHAI BALANCE */}
        {selectedGame === 'chai_balance' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-slate-300 bg-slate-950/70 p-3 rounded-2xl border border-slate-800">
              <div>
                <span className="text-slate-500 block uppercase font-mono text-[10px]">
                  {lang === 'bn' ? 'বর্তমান স্কোর' : 'Score'}
                </span>
                <span className="text-xl font-black text-amber-400 tabular-nums">{chaiScore}</span>
              </div>
              <div className="text-right">
                <span className="text-slate-500 block uppercase font-mono text-[10px]">
                  {lang === 'bn' ? 'সেরা স্কোর' : 'Best'}
                </span>
                <span className="text-xl font-black text-emerald-400 tabular-nums">{highScore}</span>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold mb-1">
                <span className="text-slate-300">{lang === 'bn' ? 'চায়ের কাপের স্থিরতা' : 'Cup Stability'}</span>
                <span className="text-amber-400 tabular-nums">{Math.round(stability)}%</span>
              </div>
              <div className="w-full h-3 bg-slate-800 rounded-full overflow-hidden p-0.5 border border-slate-700">
                <div
                  className={`h-full rounded-full transition-all duration-100 ${
                    stability > 50 ? 'bg-emerald-500' : stability > 25 ? 'bg-amber-500' : 'bg-rose-500'
                  }`}
                  style={{ width: `${stability}%` }}
                />
              </div>
            </div>

            <div className="h-28 bg-slate-950/80 rounded-2xl flex items-center justify-center border border-slate-800 relative overflow-hidden">
              <div
                className="transition-transform duration-100 flex flex-col items-center"
                style={{ transform: `rotate(${tilt * 4}deg)` }}
              >
                <div className="w-14 h-18 bg-amber-500/20 border-2 border-amber-400 rounded-b-xl relative flex items-center justify-center shadow-lg">
                  <div
                    className="w-11 bg-amber-700/80 rounded-b-lg absolute bottom-1 transition-all"
                    style={{ height: `${(stability / 100) * 55}px` }}
                  />
                  <Coffee className="w-6 h-6 text-amber-300 z-10" />
                </div>
              </div>
              {isGameOver && (
                <div className="absolute inset-0 bg-slate-950/90 flex flex-col items-center justify-center space-y-1">
                  <span className="text-rose-400 font-bold text-sm">
                    {lang === 'bn' ? 'চা পড়ে গেল!' : 'Cup Spilled!'}
                  </span>
                  <span className="text-xs text-slate-400">
                    {lang === 'bn' ? 'স্কোর: ' : 'Final Score: '}
                    {chaiScore}
                  </span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() => handleAdjustTilt('left')}
                disabled={isGameOver}
                className="py-3 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl text-xs font-bold active:scale-95 disabled:opacity-40 cursor-pointer"
              >
                ◀ {lang === 'bn' ? 'বামে হেলুন' : 'Tilt Left'}
              </button>
              <button
                onClick={handleSipInGame}
                disabled={isGameOver}
                className="py-3 bg-amber-600 hover:bg-amber-500 text-slate-950 rounded-xl text-xs font-black active:scale-95 disabled:opacity-40 cursor-pointer"
              >
                {lang === 'bn' ? 'চুমুক দিন' : 'Sip (Steady)'}
              </button>
              <button
                onClick={() => handleAdjustTilt('right')}
                disabled={isGameOver}
                className="py-3 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl text-xs font-bold active:scale-95 disabled:opacity-40 cursor-pointer"
              >
                {lang === 'bn' ? 'ডানে হেলুন' : 'Tilt Right'} ▶
              </button>
            </div>

            {isGameOver && (
              <button
                onClick={resetChaiGame}
                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 rounded-xl text-xs font-bold flex items-center justify-center space-x-1.5 cursor-pointer shadow-lg"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'আবার খেলুন' : 'Play Again'}</span>
              </button>
            )}
          </div>
        )}

        {/* 2. SMOKE RING TARGET */}
        {selectedGame === 'smoke_target' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-slate-300 bg-slate-950/70 p-3 rounded-2xl border border-slate-800">
              <div>
                <span className="text-slate-500 block uppercase font-mono text-[10px]">
                  {lang === 'bn' ? 'মোট পয়েন্ট' : 'Total Points'}
                </span>
                <span className="text-xl font-black text-orange-400 tabular-nums">{smokeScore}</span>
              </div>
              <div className="text-right">
                <span className="text-slate-500 block uppercase font-mono text-[10px]">
                  {lang === 'bn' ? 'অবশিষ্ট রিং' : 'Rings Left'}
                </span>
                <span className="text-xl font-black text-cyan-400 tabular-nums">{puffsLeft} / 5</span>
              </div>
            </div>

            <div className="h-24 bg-slate-950/80 rounded-2xl border border-slate-800 relative flex items-center justify-center overflow-hidden">
              <div className="w-16 h-16 rounded-full border-2 border-dashed border-amber-400/70 flex items-center justify-center">
                <div className="w-6 h-6 rounded-full border border-orange-500/60" />
              </div>
              <div
                className="w-8 h-8 rounded-full border-2 border-slate-200/80 absolute transition-transform duration-150"
                style={{ transform: `translate(${aimOffsetX}px, ${aimOffsetY}px)` }}
              />
            </div>

            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs font-semibold mb-1 text-slate-300">
                  <span>{lang === 'bn' ? 'কোণ (Angle)' : 'Angle'}</span>
                  <span className="font-mono text-amber-400">{targetAngle}°</span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={80}
                  value={targetAngle}
                  onChange={(e) => setTargetAngle(Number(e.target.value))}
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold mb-1 text-slate-300">
                  <span>{lang === 'bn' ? 'দম / শক্তি (Power)' : 'Exhale Power'}</span>
                  <span className="font-mono text-orange-400">{targetPower}%</span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={100}
                  value={targetPower}
                  onChange={(e) => setTargetPower(Number(e.target.value))}
                  className="w-full accent-orange-500 cursor-pointer"
                />
              </div>
            </div>

            {lastHitMessage && (
              <div className="text-center py-2 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs font-bold text-amber-300">
                {lastHitMessage}
              </div>
            )}

            <button
              onClick={handleShootSmokeRing}
              disabled={puffsLeft <= 0}
              className="w-full py-3.5 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 text-slate-950 font-black rounded-2xl flex items-center justify-center space-x-2 text-sm shadow-xl active:scale-95 disabled:opacity-40 cursor-pointer"
            >
              <Target className="w-4 h-4" />
              <span>{lang === 'bn' ? 'ধোঁয়ার রিং নিশানা করুন!' : 'Puff Smoke Ring!'}</span>
            </button>

            {puffsLeft <= 0 && (
              <button
                onClick={resetSmokeGame}
                className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl text-xs font-bold flex items-center justify-center space-x-1.5 cursor-pointer shadow-lg"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'পুনরায় চেষ্টা করুন' : 'Try Again'}</span>
              </button>
            )}
          </div>
        )}

        {/* 3. CARROM STRIKER */}
        {selectedGame === 'carrom' && (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between text-xs text-slate-300 bg-slate-950/70 p-3 rounded-2xl border border-slate-800">
              <div>
                <span className="text-slate-500 block uppercase font-mono text-[10px]">
                  {lang === 'bn' ? 'ক্যারম পয়েন্ট' : 'Carrom Score'}
                </span>
                <span className="text-xl font-black text-cyan-400 tabular-nums">{carromScore}</span>
              </div>
              <div className="text-right">
                <span className="text-slate-500 block uppercase font-mono text-[10px]">
                  {lang === 'bn' ? 'বাকি শট' : 'Strikes Left'}
                </span>
                <span className="text-xl font-black text-amber-400 tabular-nums">{shotsLeft} / 6</span>
              </div>
            </div>

            <div className="flex justify-center">
              <div className="w-[220px] h-[220px] bg-amber-100/10 border-4 border-amber-700/80 rounded-2xl relative overflow-hidden">
                {/* 4 Pockets */}
                {[
                  [6, 6],
                  [192, 6],
                  [6, 192],
                  [192, 192],
                ].map(([px, py], i) => (
                  <div
                    key={i}
                    className="w-5 h-5 rounded-full bg-slate-950 border border-amber-500/40 absolute"
                    style={{ left: px, top: py }}
                  />
                ))}

                {/* Center circle */}
                <div className="w-16 h-16 rounded-full border border-rose-500/40 absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" />

                {/* Coins */}
                {carromCoins.map(
                  (c) =>
                    !c.pocketed && (
                      <div
                        key={c.id}
                        className={`w-4 h-4 rounded-full absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-300 border ${
                          c.color === 'queen'
                            ? 'bg-rose-500 border-rose-200'
                            : c.color === 'white'
                            ? 'bg-amber-100 border-amber-400'
                            : 'bg-slate-800 border-slate-400'
                        }`}
                        style={{ left: c.x, top: c.y }}
                      />
                    )
                )}

                {/* Aim line & Striker */}
                <div
                  className="w-0.5 h-24 bg-cyan-400/50 origin-bottom absolute -translate-x-1/2 pointer-events-none"
                  style={{
                    left: strikerX,
                    top: 186 - 96,
                    transform: `translateX(-50%) rotate(${strikerAim}deg)`,
                  }}
                />
                <div
                  className="w-5 h-5 rounded-full bg-cyan-400 border-2 border-white shadow-lg absolute -translate-x-1/2 -translate-y-1/2"
                  style={{ left: strikerX, top: 186 }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-400 block mb-1">{lang === 'bn' ? 'পজিশন' : 'Position'}</span>
                <input
                  type="range"
                  min={45}
                  max={175}
                  value={strikerX}
                  onChange={(e) => setStrikerX(Number(e.target.value))}
                  className="w-full accent-cyan-400"
                />
              </div>
              <div>
                <span className="text-slate-400 block mb-1">{lang === 'bn' ? 'নিশানা' : 'Aim Angle'}</span>
                <input
                  type="range"
                  min={-45}
                  max={45}
                  value={strikerAim}
                  onChange={(e) => setStrikerAim(Number(e.target.value))}
                  className="w-full accent-amber-400"
                />
              </div>
            </div>

            <div className="flex space-x-2">
              <button
                onClick={handleFlickCarrom}
                disabled={shotsLeft <= 0}
                className="flex-1 py-3 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black rounded-xl text-xs cursor-pointer disabled:opacity-40"
              >
                {lang === 'bn' ? 'স্ট্রাইকার হিট করুন!' : 'Flick Striker!'}
              </button>
              <button
                onClick={resetCarrom}
                className="px-4 py-3 bg-slate-800 hover:bg-slate-700 rounded-xl text-xs font-bold cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* 4. TONG RUSH ORDER */}
        {selectedGame === 'tong_rush' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-slate-300 bg-slate-950/70 p-3 rounded-2xl border border-slate-800">
              <div>
                <span className="text-slate-500 block uppercase font-mono text-[10px]">
                  {lang === 'bn' ? 'স্কোর (কম্বো)' : 'Score (Combo)'}
                </span>
                <span className="text-xl font-black text-emerald-400 tabular-nums">
                  {rushScore} <span className="text-xs text-amber-400">x{rushCombo}</span>
                </span>
              </div>
              <div className="text-right">
                <span className="text-slate-500 block uppercase font-mono text-[10px]">
                  {lang === 'bn' ? 'সময় বাকি' : 'Time Left'}
                </span>
                <span className="text-xl font-black text-rose-400 tabular-nums">{rushTimeLeft}s</span>
              </div>
            </div>

            <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-5 text-center">
              {rushActive ? (
                <>
                  <span className="text-[11px] uppercase tracking-wider text-slate-400 block mb-1">
                    {lang === 'bn' ? 'বন্ধুরা অর্ডার দিয়েছে:' : 'Crew Wants:'}
                  </span>
                  <div className="text-4xl mb-1">{RUSH_ORDERS[currentOrderIdx].emoji}</div>
                  <div className="text-lg font-black text-amber-300">
                    {lang === 'bn' ? RUSH_ORDERS[currentOrderIdx].bn : RUSH_ORDERS[currentOrderIdx].en}
                  </div>
                </>
              ) : (
                <div className="space-y-2">
                  <p className="text-sm font-bold text-slate-200">
                    {rushTimeLeft === 0
                      ? lang === 'bn'
                        ? `সময় শেষ! মোট স্কোর: ${rushScore}`
                        : `Time Up! Final Score: ${rushScore}`
                      : lang === 'bn'
                      ? '২০ সেকেন্ডে ঝটপট চা-নাস্তা সার্ভ করুন!'
                      : 'Serve crew chai & snacks fast in 20s!'}
                  </p>
                  <button
                    onClick={startRushGame}
                    className="px-6 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl text-xs cursor-pointer"
                  >
                    {lang === 'bn' ? 'গেম শুরু করুন' : 'Start Rush'}
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {RUSH_ORDERS.map((item, idx) => (
                <button
                  key={item.key}
                  onClick={() => handleServeOrder(idx)}
                  disabled={!rushActive}
                  className="py-3 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl text-xs font-bold flex items-center justify-center space-x-2 active:scale-95 disabled:opacity-40 cursor-pointer"
                >
                  <span className="text-lg">{item.emoji}</span>
                  <span>{lang === 'bn' ? item.bn : item.en}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
