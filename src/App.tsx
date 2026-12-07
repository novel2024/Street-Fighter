import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronRight,
  Flame,
  Monitor,
  Music,
  Play,
  RotateCcw,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { FightArena } from './components/FightArena';
import { FighterPortrait } from './components/FighterPortrait';
import { MoveListModal } from './components/MoveListModal';
import { WorldMapBanner } from './components/WorldMapBanner';
import {
  FIGHTER_LIST,
  FIGHTERS,
  FOUR_KINGS_IDS,
  SPECIAL_MOVE_IDS,
  STAGE_LIST,
  STAGES,
  TITLE_BANNER_URL,
  WORLD_WARRIOR_IDS,
} from './game/data';
import { arcadeSound } from './game/sound';
import { preloadAllFighterSprites } from './game/spriteLoader';
import {
  Difficulty,
  FighterConfig,
  FighterId,
  GameMode,
  GameScreen,
  MatchResult,
  StageId,
  VisualTheme,
} from './game/types';

const MODE_OPTIONS: { id: GameMode; label: string; desc: string }[] = [
  { id: 'ARCADE', label: '街机闯关', desc: '横扫全球格斗家夺取冠军' },
  { id: 'VS_CPU', label: '单人对战', desc: '自选对手与经典舞台' },
  { id: 'VS_2P', label: '双人同屏', desc: '同一键盘 1P vs 2P 对决' },
  { id: 'TRAINING', label: '出招训练', desc: '自动回血与搓招记录练习' },
];

const DIFFICULTY_OPTIONS: { id: Difficulty; label: string }[] = [
  { id: 'EASY', label: '入门' },
  { id: 'NORMAL', label: '街机标准' },
  { id: 'HARD', label: '霸王级' },
];

function StatBar({ label, value, color = 'amber' }: { label: string; value: number; color?: 'amber' | 'sky' }) {
  return (
    <div className="flex items-center gap-2.5 text-xs">
      <span className="w-8 text-slate-400 shrink-0 font-medium">{label}</span>
      <div className="flex-1 flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((lvl) => (
          <span
            key={lvl}
            className={`h-2 flex-1 rounded-xs transition-colors ${
              lvl <= value
                ? color === 'amber'
                  ? 'bg-gradient-to-r from-amber-500 to-yellow-300 shadow-[0_0_8px_rgba(251,191,36,0.35)]'
                  : 'bg-gradient-to-r from-sky-500 to-cyan-300 shadow-[0_0_8px_rgba(56,189,248,0.35)]'
                : 'bg-slate-800/90'
            }`}
          />
        ))}
      </div>
    </div>
  );
}

export default function App() {
  const [screen, setScreen] = useState<GameScreen>('TITLE');
  const [mode, setMode] = useState<GameMode>('ARCADE');
  const [difficulty, setDifficulty] = useState<Difficulty>('NORMAL');
  const [visualTheme, setVisualTheme] = useState<VisualTheme>('classic');

  const [p1Id, setP1Id] = useState<FighterId>('ryu');
  const [p2Id, setP2Id] = useState<FighterId>('ken');
  const [selectingSlot, setSelectingSlot] = useState<0 | 1>(0);
  const [stageId, setStageId] = useState<StageId>('suzaku');
  const [prevStageId, setPrevStageId] = useState<StageId | undefined>(undefined);

  const [arcadeLadder, setArcadeLadder] = useState<FighterId[]>([]);
  const [arcadeIndex, setArcadeIndex] = useState(0);
  const [carryScore, setCarryScore] = useState(0);

  const [lastResult, setLastResult] = useState<MatchResult | null>(null);
  const [isArcadeChampion, setIsArcadeChampion] = useState(false);

  const [sfxOn, setSfxOn] = useState(true);
  const [bgmOn, setBgmOn] = useState(true);
  const [crtOn, setCrtOn] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [titleImgError, setTitleImgError] = useState(false);

  // Preload & chroma-key all 4 high-res Capcom sprite sheets in background on startup
  useEffect(() => {
    preloadAllFighterSprites();
  }, []);

  const toggleSfx = () => {
    arcadeSound.unlock();
    const next = !sfxOn;
    setSfxOn(next);
    arcadeSound.setSfxEnabled(next);
  };

  const toggleBgm = () => {
    arcadeSound.unlock();
    const next = !bgmOn;
    setBgmOn(next);
    arcadeSound.setBgmEnabled(next);
  };

  const toggleVisualTheme = useCallback(() => {
    setVisualTheme((prev) => {
      const next: VisualTheme = prev === 'classic' ? 'shadow_puppet' : 'classic';
      arcadeSound.setShadowMode(next === 'shadow_puppet');
      return next;
    });
  }, []);

  const enterCharSelect = useCallback(() => {
    arcadeSound.unlock();
    arcadeSound.coinInsert();
    arcadeSound.startStageBgm('select');
    setSelectingSlot(0);
    setCarryScore(0);
    setArcadeIndex(0);
    setIsArcadeChampion(false);
    setPrevStageId(undefined);
    setScreen('CHAR_SELECT');
  }, []);

  const launchMatch = useCallback(
    (selectedP1: FighterId, selectedP2: FighterId, targetStage: StageId, fromStage?: StageId) => {
      arcadeSound.unlock();
      arcadeSound.stopBgm();
      arcadeSound.fighterSelect(FIGHTERS[selectedP1].enName);
      setP1Id(selectedP1);
      setP2Id(selectedP2);
      setStageId(targetStage);
      setPrevStageId(fromStage);
      setScreen('VS_SCREEN');
    },
    []
  );

  const handleConfirmSelection = useCallback(() => {
    if (mode === 'ARCADE') {
      // Classic SF2 Champion Edition ladder: 4 World Warriors followed by the Four Shadaloo Grand Masters!
      const warriors = WORLD_WARRIOR_IDS.filter((id) => id !== p1Id).slice(0, 4);
      const bosses = FOUR_KINGS_IDS.filter((id) => id !== p1Id);
      const opponents = [...warriors, ...bosses];
      setArcadeLadder(opponents);
      setArcadeIndex(0);
      setCarryScore(0);
      setIsArcadeChampion(false);
      const firstOpp = opponents[0];
      launchMatch(p1Id, firstOpp, FIGHTERS[firstOpp].homeStage, FIGHTERS[p1Id].homeStage);
    } else {
      launchMatch(p1Id, p2Id, stageId);
    }
  }, [mode, p1Id, p2Id, stageId, launchMatch]);

  useEffect(() => {
    if (screen !== 'VS_SCREEN') return;
    const timer = window.setTimeout(() => {
      setScreen('FIGHT');
    }, 2300);
    const onSkip = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        window.clearTimeout(timer);
        setScreen('FIGHT');
      }
    };
    window.addEventListener('keydown', onSkip);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onSkip);
    };
  }, [screen]);

  const handleMatchEnd = useCallback(
    (result: MatchResult) => {
      setLastResult(result);
      if (mode === 'ARCADE' && result.winnerSlot === 0) {
        setCarryScore(result.p1Score);
        if (arcadeIndex >= arcadeLadder.length - 1) {
          setIsArcadeChampion(true);
        }
      }
      setScreen('MATCH_END');
    },
    [mode, arcadeIndex, arcadeLadder.length]
  );

  const handleNextArcadeStage = () => {
    const nextIdx = arcadeIndex + 1;
    const nextOpp = arcadeLadder[nextIdx];
    if (!nextOpp) return;
    setArcadeIndex(nextIdx);
    launchMatch(p1Id, nextOpp, FIGHTERS[nextOpp].homeStage, stageId);
  };

  const handleRematch = () => {
    launchMatch(p1Id, p2Id, stageId);
  };

  const winnerFighter: FighterConfig | null = useMemo(() => {
    if (!lastResult) return null;
    return FIGHTERS[lastResult.winnerSlot === 0 ? lastResult.p1Id : lastResult.p2Id];
  }, [lastResult]);

  const winQuote = useMemo(() => {
    if (!winnerFighter || !lastResult) return '';
    return winnerFighter.winQuotes[lastResult.p1Score % winnerFighter.winQuotes.length];
  }, [winnerFighter, lastResult]);

  return (
    <div className="min-h-screen bg-[#07090E] text-slate-100 flex flex-col relative overflow-x-hidden">
      {/* Subtle atmospheric radial stage backdrop behind arcade frame */}
      <div
        className="pointer-events-none fixed inset-0 opacity-45"
        style={{
          background:
            'radial-gradient(ellipse 75% 45% at 50% 0%, rgba(180, 83, 9, 0.22) 0%, rgba(15, 23, 42, 0.08) 55%, transparent 100%)',
        }}
      />

      {/* Clean Single-Row Top Bar (3 Zones) */}
      <header className="w-full border-b border-amber-500/15 bg-[#090C14]/92 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-[1220px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => {
              arcadeSound.stopBgm();
              setScreen('TITLE');
            }}
            className="font-display italic font-black text-lg tracking-wider text-amber-400 hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            STREET FIGHTER II · 街头霸王
          </button>

          {/* Zone 2: Clean Single-Line Navigation Links */}
          <nav className="hidden md:flex items-center gap-7 text-sm text-slate-300">
            <button
              type="button"
              onClick={() => {
                arcadeSound.stopBgm();
                setScreen('TITLE');
              }}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                screen === 'TITLE' ? 'text-amber-400 font-semibold' : ''
              }`}
            >
              主菜单
            </button>
            <button
              type="button"
              onClick={enterCharSelect}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                screen === 'CHAR_SELECT' ? 'text-amber-400 font-semibold' : ''
              }`}
            >
              角色选择
            </button>
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              出招表
            </button>
            <button
              type="button"
              onClick={() => setCrtOn((v) => !v)}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                crtOn ? 'text-amber-400 font-semibold' : ''
              }`}
            >
              CRT 扫描线: {crtOn ? '开' : '关'}
            </button>
          </nav>

          {/* Zone 3: Audio & Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleSfx}
              className={`p-2 rounded-lg transition-colors cursor-pointer ${
                sfxOn ? 'text-slate-200 hover:bg-slate-800' : 'text-slate-500 hover:bg-slate-800'
              }`}
              title={sfxOn ? '关闭音效' : '开启音效'}
              aria-label={sfxOn ? '关闭音效' : '开启音效'}
            >
              {sfxOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={toggleBgm}
              className={`p-2 rounded-lg transition-colors cursor-pointer ${
                bgmOn ? 'text-amber-400 hover:bg-slate-800' : 'text-slate-500 hover:bg-slate-800'
              }`}
              title={bgmOn ? '关闭背景音乐' : '开启背景音乐'}
              aria-label={bgmOn ? '关闭背景音乐' : '开启背景音乐'}
            >
              <Music className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-800/90 hover:bg-slate-700 border border-slate-700/80 text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5"
            >
              <BookOpen className="w-3.5 h-3.5" />
              按键指南
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Stage */}
      <main className="relative z-10 flex-1 flex flex-col justify-center px-4 sm:px-6 py-5 sm:py-6">
        {/* ======================== 1. CINEMATIC TITLE SCREEN ======================== */}
        {screen === 'TITLE' && (
          <section className="w-full max-w-[1140px] mx-auto">
            <div className="relative rounded-2xl overflow-hidden border border-amber-500/25 bg-[#0A0D16] shadow-[0_32px_90px_rgba(0,0,0,0.92)]">
              {/* Full-Bleed Dramatic Arcade Marquee Hero */}
              <div className="relative aspect-[16/9] md:aspect-[21/10] w-full overflow-hidden">
                {!titleImgError ? (
                  <img
                    src={TITLE_BANNER_URL}
                    alt="街头霸王经典街机对战主视觉"
                    referrerPolicy="no-referrer"
                    onError={() => setTitleImgError(true)}
                    className="w-full h-full object-cover object-center scale-[1.02]"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-slate-900 via-red-950 to-slate-950" />
                )}

                {/* Dramatic cinematic contrast scrims */}
                <div className="absolute inset-0 bg-gradient-to-t from-[#090B12] via-[#090B12]/40 to-black/25" />
                <div className="absolute inset-0 bg-gradient-to-r from-[#090B12]/80 via-transparent to-[#090B12]/70" />

                {crtOn && <div className="pointer-events-none absolute inset-0 crt-scanlines opacity-45" />}

                {/* Hero Marquee Emblem */}
                <div className="absolute inset-0 flex flex-col items-center justify-end pb-7 sm:pb-10 px-6 text-center">
                  <p className="font-display text-xs sm:text-sm font-bold tracking-[0.28em] text-amber-300 drop-shadow mb-2">
                    CHAMPION EDITION · 12人经典全角色街机版
                  </p>
                  <h1 className="font-display italic font-black text-5xl sm:text-7xl md:text-8xl tracking-tight arcade-title-gradient leading-[0.95]">
                    STREET FIGHTER II
                  </h1>
                  <p className="mt-2.5 text-lg sm:text-2xl font-black tracking-[0.22em] text-white drop-shadow-[0_3px_10px_rgba(0,0,0,0.95)]">
                    街头霸王 · 十二人经典格斗版
                  </p>
                </div>
              </div>

              {/* Sleek Arcade Cabinet Control Dock */}
              <div
                className={`p-6 sm:p-8 border-t space-y-5 transition-colors ${
                  visualTheme === 'shadow_puppet'
                    ? 'bg-gradient-to-b from-[#1B0E08] to-[#110804] border-amber-600/35'
                    : 'bg-gradient-to-b from-[#0E121D] to-[#0A0D15] border-amber-500/20'
                }`}
              >
                {/* Visual Presentation Style Row: Classic Arcade vs Chinese Shadow Puppetry */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800/80">
                  <div>
                    <div className="text-xs font-medium tracking-wider text-slate-400">舞台画风与演出模式</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      随时可在开战前或对局中一键切换，全 12 名角色与 4 种玩法通用
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 sm:min-w-[360px]">
                    <button
                      type="button"
                      onClick={() => {
                        arcadeSound.unlock();
                        arcadeSound.menuMove();
                        arcadeSound.setShadowMode(false);
                        setVisualTheme('classic');
                      }}
                      className={`px-3.5 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        visualTheme === 'classic'
                          ? 'bg-amber-500/18 border-amber-400 text-white shadow-[0_0_20px_rgba(251,191,36,0.16)]'
                          : 'bg-slate-900/65 border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <div className="text-xs font-bold flex items-center gap-1.5">
                        <Monitor className="w-3.5 h-3.5 text-amber-400" />
                        <span>经典街机画风</span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">16-Bit 像素 · FM 摇滚</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        arcadeSound.unlock();
                        arcadeSound.menuMove();
                        arcadeSound.setShadowMode(true);
                        setVisualTheme('shadow_puppet');
                      }}
                      className={`px-3.5 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        visualTheme === 'shadow_puppet'
                          ? 'bg-gradient-to-b from-red-900/65 to-amber-950/55 border-amber-400 text-amber-100 shadow-[0_0_24px_rgba(220,38,38,0.28)]'
                          : 'bg-slate-900/65 border-slate-800 text-slate-300 hover:border-amber-500/50'
                      }`}
                    >
                      <div className="text-xs font-bold flex items-center gap-1.5">
                        <Flame className="w-3.5 h-3.5 text-red-400" />
                        <span>皮影戏模式</span>
                      </div>
                      <div className="text-[11px] text-amber-200/75 mt-0.5">宣纸雕影 · 锣鼓二胡</div>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-6 items-end">
                  {/* Game Mode Selector */}
                  <div>
                    <div className="text-xs font-medium tracking-wider text-slate-400 mb-2.5">选择对战模式</div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {MODE_OPTIONS.map((item) => {
                        const active = mode === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              arcadeSound.unlock();
                              arcadeSound.menuMove();
                              setMode(item.id);
                            }}
                            className={`text-left px-4 py-3.5 rounded-xl border transition-all cursor-pointer ${
                              active
                                ? 'bg-gradient-to-b from-amber-500/20 to-amber-950/25 border-amber-400 text-white shadow-[0_0_24px_rgba(251,191,36,0.18)]'
                                : 'bg-slate-900/65 border-slate-800/90 text-slate-300 hover:border-slate-600 hover:text-white'
                            }`}
                          >
                            <div className="font-bold text-sm flex items-center gap-2">
                              {item.id === 'ARCADE' && <Trophy className="w-4 h-4 text-amber-400" />}
                              {item.id === 'VS_CPU' && <Swords className="w-4 h-4 text-red-400" />}
                              {item.id === 'VS_2P' && <Users className="w-4 h-4 text-sky-400" />}
                              {item.id === 'TRAINING' && <Monitor className="w-4 h-4 text-emerald-400" />}
                              <span>{item.label}</span>
                            </div>
                            <div className="text-[11px] text-slate-400 mt-1 line-clamp-1">{item.desc}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Difficulty + Primary CTA */}
                  <div className="flex flex-col sm:flex-row lg:flex-col items-stretch gap-3 min-w-[240px]">
                    {(mode === 'ARCADE' || mode === 'VS_CPU') && (
                      <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-950/90 border border-slate-800">
                        {DIFFICULTY_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              arcadeSound.unlock();
                              arcadeSound.menuMove();
                              setDifficulty(opt.id);
                            }}
                            className={`flex-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                              difficulty === opt.id
                                ? 'bg-amber-400/20 text-amber-300 border border-amber-400/40'
                                : 'text-slate-400 hover:text-slate-200 border border-transparent'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={enterCharSelect}
                      className={`inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-xl font-display font-black text-base tracking-widest transition-all hover:-translate-y-0.5 cursor-pointer whitespace-nowrap ${
                        visualTheme === 'shadow_puppet'
                          ? 'bg-gradient-to-b from-red-600 via-red-700 to-amber-800 hover:from-red-500 hover:to-amber-700 text-amber-100 border border-amber-300/60 shadow-[0_8px_28px_rgba(185,28,28,0.45)]'
                          : 'bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 hover:from-yellow-200 hover:to-amber-400 text-slate-950 shadow-[0_8px_28px_rgba(245,158,11,0.38)]'
                      }`}
                    >
                      <Play
                        className={`w-5 h-5 ${
                          visualTheme === 'shadow_puppet' ? 'fill-amber-100' : 'fill-slate-950'
                        }`}
                      />
                      {visualTheme === 'shadow_puppet' ? '鸣锣开戏 · START' : '投币开始 · START'}
                    </button>
                  </div>
                </div>

                {/* Quiet unboxed arcade feature line */}
                <div className="pt-4 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <div className="flex flex-wrap items-center gap-2">
                    <span>12 位全经典角色（八大主角 + 四大天王）</span>
                    <span aria-hidden="true">·</span>
                    <span>经典街机 / 非遗皮影戏双画风</span>
                    <span aria-hidden="true">·</span>
                    <span>近身摔跤投技与超必杀特写</span>
                    <span aria-hidden="true">·</span>
                    <span>支持经典搓招与一键必杀</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setGuideOpen(true)}
                    className="text-amber-400 hover:text-amber-300 font-semibold cursor-pointer"
                  >
                    查看完整出招表 →
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ======================== 2. CPS-2 CHARACTER SELECT ======================== */}
        {screen === 'CHAR_SELECT' && (
          <section className="w-full max-w-[1180px] mx-auto space-y-5">
            {/* Classic World Map Header */}
            <WorldMapBanner
              selectedStageId={mode === 'ARCADE' ? FIGHTERS[p1Id].homeStage : stageId}
              interactive={mode !== 'ARCADE'}
              onSelectStage={(sid) => {
                arcadeSound.menuMove();
                setStageId(sid);
              }}
            />

            {/* Main 3-Column CPS-2 Character Gallery */}
            <div className="grid grid-cols-1 lg:grid-cols-[288px_1fr_288px] gap-4 items-stretch">
              {/* Left: 1P Dramatic Full-Bleed Portrait Card */}
              <div className="rounded-2xl overflow-hidden bg-[#0E1320] border-2 border-amber-400/55 shadow-[0_18px_50px_rgba(0,0,0,0.75)] flex flex-col">
                <div className="relative h-60 w-full overflow-hidden">
                  <FighterPortrait fighterId={p1Id} className="w-full h-full" />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0E1320] via-transparent to-black/45" />
                  <div className="absolute top-3 left-3.5 right-3.5 flex items-center justify-between text-xs">
                    <span className="font-display italic font-black text-amber-300 tracking-widest drop-shadow">
                      1P CHALLENGER
                    </span>
                    <span className="text-slate-200 font-medium drop-shadow">{FIGHTERS[p1Id].country}</span>
                  </div>
                  <div className="absolute bottom-3 left-4 right-4">
                    <h2 className="font-display italic font-black text-2xl text-white drop-shadow-[0_3px_8px_rgba(0,0,0,0.95)] leading-none">
                      {FIGHTERS[p1Id].name}{' '}
                      <span className="text-amber-400 text-lg">{FIGHTERS[p1Id].enName}</span>
                    </h2>
                    <p className="text-xs text-amber-200/90 mt-1 drop-shadow">{FIGHTERS[p1Id].style}</p>
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <StatBar label="力量" value={FIGHTERS[p1Id].stats.power} color="amber" />
                    <StatBar label="速度" value={FIGHTERS[p1Id].stats.speed} color="amber" />
                    <StatBar label="招式" value={FIGHTERS[p1Id].stats.technique} color="amber" />
                    <StatBar label="防御" value={FIGHTERS[p1Id].stats.defense} color="amber" />
                  </div>

                  <div className="pt-3 border-t border-slate-800/90 space-y-1.5 text-xs">
                    {SPECIAL_MOVE_IDS.map((mid) => {
                      const m = FIGHTERS[p1Id].moves[mid];
                      return (
                        <div key={mid} className="flex justify-between gap-2 text-slate-300">
                          <span className={m.isSuper ? 'font-bold text-amber-300' : 'font-semibold text-white'}>
                            {m.name}
                          </span>
                          <span className="font-mono-num text-amber-300/90 text-[11px] shrink-0">
                            {m.shortcutText}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Center: Authentic 12-Character Champion Edition Roster Grid + Stage Selector */}
              <div className="rounded-2xl bg-[#0E1320] border border-slate-800/90 p-4 sm:p-5 flex flex-col justify-between gap-4 shadow-xl">
                <div className="space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display italic font-black text-xl sm:text-2xl text-white tracking-wide">
                        PLAYER SELECT · 全 12 位经典格斗家
                      </h2>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {mode === 'ARCADE'
                          ? '选择出战角色，横扫世界高手并最终挑战影罗四大天王'
                          : '切换 1P / 对手槽位即可自由搭配任意 12 位角色与舞台'}
                      </p>
                    </div>
                    {mode !== 'ARCADE' && (
                      <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-950 border border-slate-800">
                        <button
                          type="button"
                          onClick={() => setSelectingSlot(0)}
                          className={`px-3 py-1 rounded text-xs font-bold cursor-pointer transition-colors whitespace-nowrap ${
                            selectingSlot === 0 ? 'bg-amber-400 text-slate-950' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          选 1P
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectingSlot(1)}
                          className={`px-3 py-1 rounded text-xs font-bold cursor-pointer transition-colors whitespace-nowrap ${
                            selectingSlot === 1 ? 'bg-sky-400 text-slate-950' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          选 {mode === 'VS_2P' ? '2P' : '对手'}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Row 1 & 2: Classic 8 World Warriors (4x2 Grid) */}
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-medium text-slate-400 mb-1.5">
                      <span>八大世界格斗家 · World Warriors</span>
                      <span className="font-mono-num text-slate-500">8 FIGHTERS</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {WORLD_WARRIOR_IDS.map((fid) => {
                        const f = FIGHTERS[fid];
                        const isP1 = p1Id === f.id;
                        const isP2 = mode !== 'ARCADE' && p2Id === f.id;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => {
                              arcadeSound.unlock();
                              arcadeSound.menuMove();
                              if (mode === 'ARCADE' || selectingSlot === 0) {
                                setP1Id(f.id);
                                if (mode === 'ARCADE') {
                                  const nextOpp = WORLD_WARRIOR_IDS.find((x) => x !== f.id) ?? 'ken';
                                  setP2Id(nextOpp);
                                }
                              } else {
                                setP2Id(f.id);
                              }
                            }}
                            className={`group relative rounded-lg overflow-hidden border-2 text-left transition-all cursor-pointer bg-slate-950 ${
                              isP1 && isP2
                                ? 'border-amber-400 ring-2 ring-sky-400 shadow-[0_0_18px_rgba(251,191,36,0.32)]'
                                : isP1
                                  ? 'border-amber-400 shadow-[0_0_18px_rgba(251,191,36,0.3)]'
                                  : isP2
                                    ? 'border-sky-400 shadow-[0_0_18px_rgba(56,189,248,0.3)]'
                                    : 'border-slate-800 hover:border-slate-500'
                            }`}
                          >
                            <div className="relative h-24 w-full overflow-hidden">
                              <FighterPortrait
                                fighterId={f.id}
                                className="w-full h-full group-hover:scale-105 transition-transform duration-300"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent" />
                              <div className="absolute bottom-1.5 left-2 right-2 flex items-end justify-between gap-1">
                                <div className="min-w-0">
                                  <div className="font-display italic font-black text-sm text-white leading-none truncate drop-shadow">
                                    {f.name}
                                  </div>
                                  <div className="font-display text-[9px] font-bold text-amber-300 tracking-wider truncate mt-0.5">
                                    {f.enName}
                                  </div>
                                </div>
                              </div>
                            </div>
                            {(isP1 || isP2) && (
                              <div className="absolute top-1.5 right-1.5 flex items-center gap-1 text-[9px] font-display font-black">
                                {isP1 && (
                                  <span className="px-1.5 py-0.5 rounded-xs bg-amber-400 text-slate-950 shadow">
                                    1P
                                  </span>
                                )}
                                {isP2 && (
                                  <span className="px-1.5 py-0.5 rounded-xs bg-sky-400 text-slate-950 shadow">
                                    {mode === 'VS_2P' ? '2P' : 'CPU'}
                                  </span>
                                )}
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Row 3: Four Shadaloo Grand Masters (4x1 Boss Row) */}
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-medium text-red-400/90 mb-1.5">
                      <span>影罗四大天王 · Four Grand Masters</span>
                      <span className="font-mono-num text-red-400/70">4 BOSSES</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {FOUR_KINGS_IDS.map((fid) => {
                        const f = FIGHTERS[fid];
                        const isP1 = p1Id === f.id;
                        const isP2 = mode !== 'ARCADE' && p2Id === f.id;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => {
                              arcadeSound.unlock();
                              arcadeSound.menuMove();
                              if (mode === 'ARCADE' || selectingSlot === 0) {
                                setP1Id(f.id);
                                if (mode === 'ARCADE') {
                                  const nextOpp = WORLD_WARRIOR_IDS[0];
                                  setP2Id(nextOpp);
                                }
                              } else {
                                setP2Id(f.id);
                              }
                            }}
                            className={`group relative rounded-lg overflow-hidden border-2 text-left transition-all cursor-pointer bg-slate-950 ${
                              isP1 && isP2
                                ? 'border-amber-400 ring-2 ring-sky-400 shadow-[0_0_18px_rgba(251,191,36,0.35)]'
                                : isP1
                                  ? 'border-amber-400 shadow-[0_0_18px_rgba(251,191,36,0.3)]'
                                  : isP2
                                    ? 'border-sky-400 shadow-[0_0_18px_rgba(56,189,248,0.3)]'
                                    : 'border-red-900/75 hover:border-red-500/80'
                            }`}
                          >
                            <div className="relative h-24 w-full overflow-hidden">
                              <FighterPortrait
                                fighterId={f.id}
                                className="w-full h-full group-hover:scale-105 transition-transform duration-300"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-red-950/15 to-transparent" />
                              <div className="absolute bottom-1.5 left-2 right-2 flex items-end justify-between gap-1">
                                <div className="min-w-0">
                                  <div className="font-display italic font-black text-sm text-white leading-none truncate drop-shadow">
                                    {f.name}
                                  </div>
                                  <div className="font-display text-[9px] font-bold text-red-300 tracking-wider truncate mt-0.5">
                                    {f.enName}
                                  </div>
                                </div>
                              </div>
                            </div>
                            {(isP1 || isP2) && (
                              <div className="absolute top-1.5 right-1.5 flex items-center gap-1 text-[9px] font-display font-black">
                                {isP1 && (
                                  <span className="px-1.5 py-0.5 rounded-xs bg-amber-400 text-slate-950 shadow">
                                    1P
                                  </span>
                                )}
                                {isP2 && (
                                  <span className="px-1.5 py-0.5 rounded-xs bg-sky-400 text-slate-950 shadow">
                                    {mode === 'VS_2P' ? '2P' : 'CPU'}
                                  </span>
                                )}
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Stage Selector for VS / Training */}
                  {mode !== 'ARCADE' && (
                    <div className="pt-1">
                      <div className="text-xs font-medium text-slate-400 mb-2">选择对战舞台</div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        {STAGE_LIST.map((st) => {
                          const active = stageId === st.id;
                          return (
                            <button
                              key={st.id}
                              type="button"
                              onClick={() => {
                                arcadeSound.menuMove();
                                setStageId(st.id);
                              }}
                              className={`group relative rounded-lg overflow-hidden border-2 transition-all cursor-pointer text-left ${
                                active
                                  ? 'border-amber-400 shadow-[0_0_16px_rgba(251,191,36,0.28)]'
                                  : 'border-slate-800 hover:border-slate-600'
                              }`}
                            >
                              <div className="aspect-video w-full bg-slate-900 overflow-hidden">
                                <img
                                  src={st.imageUrl}
                                  alt={st.name}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                />
                              </div>
                              <div className="px-2 py-1.5 bg-slate-950/95 text-[11px] font-semibold text-slate-100 truncate">
                                {st.name}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Confirm Fight Action */}
                <div className="flex items-center justify-between gap-3 pt-4 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setScreen('TITLE')}
                    className="px-4 py-2.5 rounded-lg text-xs font-semibold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    返回主菜单
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmSelection}
                    className="inline-flex items-center gap-2 px-8 py-3 rounded-xl font-display font-black text-sm tracking-widest bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 hover:from-yellow-200 hover:to-amber-400 text-slate-950 shadow-[0_6px_22px_rgba(245,158,11,0.35)] transition-all cursor-pointer whitespace-nowrap"
                  >
                    确认出战 · FIGHT
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Right: 2P / Rival Dramatic Full-Bleed Portrait Card */}
              <div className="rounded-2xl overflow-hidden bg-[#0E1320] border-2 border-sky-400/50 shadow-[0_18px_50px_rgba(0,0,0,0.75)] flex flex-col">
                {(() => {
                  const rightId: FighterId =
                    mode === 'ARCADE'
                      ? WORLD_WARRIOR_IDS.find((id) => id !== p1Id) ?? 'ken'
                      : p2Id;
                  const rf = FIGHTERS[rightId];
                  return (
                    <>
                      <div className="relative h-60 w-full overflow-hidden">
                        <FighterPortrait fighterId={rightId} flip className="w-full h-full" />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#0E1320] via-transparent to-black/45" />
                        <div className="absolute top-3 left-3.5 right-3.5 flex items-center justify-between text-xs">
                          <span className="font-display italic font-black text-sky-300 tracking-widest drop-shadow">
                            {mode === 'VS_2P' ? '2P CHALLENGER' : mode === 'ARCADE' ? 'STAGE 1 RIVAL' : 'CPU OPPONENT'}
                          </span>
                          <span className="text-slate-200 font-medium drop-shadow">{rf.country}</span>
                        </div>
                        <div className="absolute bottom-3 left-4 right-4 text-right">
                          <h2 className="font-display italic font-black text-2xl text-white drop-shadow-[0_3px_8px_rgba(0,0,0,0.95)] leading-none">
                            <span className="text-sky-400 text-lg mr-1.5">{rf.enName}</span>
                            {rf.name}
                          </h2>
                          <p className="text-xs text-sky-200/90 mt-1 drop-shadow">{rf.style}</p>
                        </div>
                      </div>

                      <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                        <div className="space-y-2">
                          <StatBar label="力量" value={rf.stats.power} color="sky" />
                          <StatBar label="速度" value={rf.stats.speed} color="sky" />
                          <StatBar label="招式" value={rf.stats.technique} color="sky" />
                          <StatBar label="防御" value={rf.stats.defense} color="sky" />
                        </div>

                        <div className="pt-3 border-t border-slate-800/90 space-y-1.5 text-xs">
                          {SPECIAL_MOVE_IDS.map((mid) => {
                            const m = rf.moves[mid];
                            return (
                              <div key={mid} className="flex justify-between gap-2 text-slate-300">
                                <span className={m.isSuper ? 'font-bold text-sky-300' : 'font-semibold text-white'}>
                                  {m.name}
                                </span>
                                <span className="font-mono-num text-sky-300/90 text-[11px] shrink-0">
                                  {m.commandText}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  );
                })()}
              </div>
            </div>
          </section>
        )}

        {/* ======================== 3. ICONIC DIAGONAL SPLIT VS SPLASH ======================== */}
        {screen === 'VS_SCREEN' && (
          <section
            onClick={() => setScreen('FIGHT')}
            className="w-full max-w-[1140px] mx-auto cursor-pointer"
          >
            <div className="relative aspect-video rounded-2xl overflow-hidden border-2 border-amber-400/50 bg-[#070A12] shadow-[0_30px_80px_rgba(0,0,0,0.92)]">
              {/* Left Half: P1 Full-Bleed Hand-Painted Portrait */}
              <div className="absolute inset-0 clip-vs-left">
                <FighterPortrait fighterId={p1Id} className="w-full h-full" />
                <div className="absolute inset-0 bg-gradient-to-r from-black/30 via-transparent to-amber-500/25" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-black/45" />
              </div>

              {/* Right Half: P2 Full-Bleed Hand-Painted Portrait */}
              <div className="absolute inset-0 clip-vs-right">
                <FighterPortrait fighterId={p2Id} flip className="w-full h-full" />
                <div className="absolute inset-0 bg-gradient-to-l from-black/30 via-transparent to-sky-500/25" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-black/45" />
              </div>

              {/* Blazing Diagonal Clash Seam */}
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 w-full h-full"
              >
                <line x1="56" y1="0" x2="44" y2="100" stroke="#F59E0B" strokeWidth="1.6" opacity="0.85" />
                <line x1="56" y1="0" x2="44" y2="100" stroke="#FFFFFF" strokeWidth="0.55" />
              </svg>

              {/* Center Giant Metallic VS */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="font-display italic font-black text-7xl sm:text-9xl arcade-title-gradient animate-callout-pop">
                  VS
                </div>
              </div>

              {/* Fighter Name Plates */}
              <div className="absolute bottom-5 left-6 sm:left-10 z-10">
                <div className="font-display italic font-black text-3xl sm:text-5xl text-white drop-shadow-[0_4px_10px_rgba(0,0,0,0.95)]">
                  {FIGHTERS[p1Id].name}
                </div>
                <div className="font-display font-bold text-sm sm:text-base tracking-[0.25em] text-amber-300">
                  {FIGHTERS[p1Id].enName} · {FIGHTERS[p1Id].country}
                </div>
              </div>

              <div className="absolute bottom-5 right-6 sm:right-10 z-10 text-right">
                <div className="font-display italic font-black text-3xl sm:text-5xl text-white drop-shadow-[0_4px_10px_rgba(0,0,0,0.95)]">
                  {FIGHTERS[p2Id].name}
                </div>
                <div className="font-display font-bold text-sm sm:text-base tracking-[0.25em] text-sky-300">
                  {FIGHTERS[p2Id].country} · {FIGHTERS[p2Id].enName}
                </div>
              </div>

              {/* Top Stage Destination Pill-Free Header */}
              <div className="absolute top-4 inset-x-0 text-center z-10">
                <span className="px-4 py-1.5 rounded-md bg-slate-950/80 border border-amber-400/35 font-display text-xs sm:text-sm font-bold tracking-widest text-amber-200">
                  {visualTheme === 'shadow_puppet' ? '皮影戏台 · ' : 'NEXT STAGE · '}
                  {STAGES[stageId].enName} ({STAGES[stageId].name})
                </span>
              </div>

              <div className="absolute bottom-2 inset-x-0 text-center text-[11px] text-slate-300/90 animate-arcade-blink">
                点击屏幕或按 Enter 立即开战
              </div>
            </div>
          </section>
        )}

        {/* ======================== 4. ACTIVE FIGHT ARENA ======================== */}
        {screen === 'FIGHT' && (
          <FightArena
            p1Id={p1Id}
            p2Id={p2Id}
            stageId={stageId}
            mode={mode}
            difficulty={difficulty}
            visualTheme={visualTheme}
            onToggleVisualTheme={toggleVisualTheme}
            crtEnabled={crtOn}
            carryScore={carryScore}
            arcadeStageIndex={mode === 'ARCADE' ? arcadeIndex : undefined}
            arcadeTotalStages={mode === 'ARCADE' ? arcadeLadder.length : undefined}
            onMatchEnd={handleMatchEnd}
            onQuitToSelect={enterCharSelect}
          />
        )}

        {/* ======================== 5. CLASSIC VICTORY / CONTINUE SCREEN ======================== */}
        {screen === 'MATCH_END' && lastResult && winnerFighter && (
          <section className="w-full max-w-[960px] mx-auto">
            <div className="rounded-2xl overflow-hidden bg-[#0E1320] border border-amber-500/30 shadow-[0_28px_80px_rgba(0,0,0,0.9)]">
              {/* Atmospheric Stage Backdrop Banner */}
              <div className="relative px-6 py-7 border-b border-slate-800 text-center overflow-hidden">
                <img
                  src={STAGES[lastResult.stageId].imageUrl}
                  alt={STAGES[lastResult.stageId].name}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover opacity-25"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-slate-950/80 via-slate-950/60 to-[#0E1320]" />
                <div className="relative z-10">
                  <div className="font-display italic font-black text-4xl sm:text-6xl arcade-title-gradient">
                    {isArcadeChampion
                      ? 'WORLD CHAMPION!'
                      : lastResult.winnerSlot === 0
                        ? 'YOU WIN!'
                        : mode === 'VS_2P'
                          ? 'PLAYER 2 WINS!'
                          : 'YOU LOSE · CONTINUE?'}
                  </div>
                  <p className="text-sm text-amber-100/90 mt-2 font-medium">
                    {isArcadeChampion
                      ? `恭喜！${FIGHTERS[p1Id].name} 击败全球所有格斗高手，登顶街头霸王殿堂！`
                      : `${winnerFighter.name} (${winnerFighter.enName}) 赢得本场对决 (${lastResult.p1Wins} - ${lastResult.p2Wins})`}
                  </p>
                </div>
              </div>

              {/* Iconic SF2 Post-Match Winner & Defeated Portraits + Win Quote */}
              <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-[1fr_270px] gap-8 items-center">
                <div className="space-y-5">
                  <div className="flex items-end gap-5">
                    <div className="w-36 h-36 sm:w-44 sm:h-44 rounded-xl overflow-hidden border-3 border-amber-400 shadow-[0_10px_32px_rgba(251,191,36,0.28)] shrink-0">
                      <FighterPortrait fighterId={winnerFighter.id} className="w-full h-full" />
                    </div>
                    <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl overflow-hidden border-2 border-slate-700 shrink-0 shadow-lg">
                      <FighterPortrait
                        fighterId={lastResult.winnerSlot === 0 ? lastResult.p2Id : lastResult.p1Id}
                        flip
                        defeated
                        className="w-full h-full"
                      />
                    </div>
                  </div>

                  <blockquote className="p-5 rounded-xl bg-slate-950/85 border border-slate-800 text-slate-100 text-base sm:text-lg font-medium leading-relaxed">
                    “{winQuote}”
                    <footer className="text-xs text-amber-400 font-display font-bold tracking-wider mt-2.5">
                      — {winnerFighter.name} · {winnerFighter.title}
                    </footer>
                  </blockquote>
                </div>

                {/* Score Tally */}
                <div className="w-full p-5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-3 text-sm">
                  <div className="font-display italic font-bold text-amber-400 tracking-wider pb-2.5 border-b border-slate-800">
                    SCORE TALLY · 战绩结算
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>剩余体力奖励</span>
                    <span className="font-mono-num text-white">+{lastResult.vitalityBonus}</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>时间奖励</span>
                    <span className="font-mono-num text-white">+{lastResult.timeBonus}</span>
                  </div>
                  {lastResult.perfectRounds > 0 && (
                    <div className="flex justify-between text-amber-300">
                      <span>完美回合 (PERFECT)</span>
                      <span className="font-mono-num">×{lastResult.perfectRounds}</span>
                    </div>
                  )}
                  <div className="pt-3 border-t border-slate-800 flex justify-between items-baseline">
                    <span className="font-bold text-white">1P 总分</span>
                    <span className="font-mono-num text-2xl font-bold text-amber-400">
                      {String(lastResult.p1Score).padStart(7, '0')}
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="px-6 py-4 bg-slate-950/80 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setScreen('TITLE')}
                    className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
                  >
                    返回主菜单
                  </button>
                  <button
                    type="button"
                    onClick={enterCharSelect}
                    className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
                  >
                    重新选人
                  </button>
                </div>

                <div className="flex items-center gap-3">
                  {mode === 'ARCADE' &&
                  lastResult.winnerSlot === 0 &&
                  !isArcadeChampion &&
                  arcadeLadder[arcadeIndex + 1] ? (
                    <button
                      type="button"
                      onClick={handleNextArcadeStage}
                      className="inline-flex items-center gap-2 px-7 py-2.5 rounded-xl font-display font-black text-sm tracking-wider bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 hover:from-yellow-200 hover:to-amber-400 text-slate-950 shadow-lg shadow-amber-500/25 transition-all cursor-pointer"
                    >
                      下一关 · 挑战 {FIGHTERS[arcadeLadder[arcadeIndex + 1]].name}
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleRematch}
                      className="inline-flex items-center gap-2 px-7 py-2.5 rounded-xl font-display font-black text-sm tracking-wider bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 hover:from-yellow-200 hover:to-amber-400 text-slate-950 shadow-lg shadow-amber-500/25 transition-all cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      {lastResult.winnerSlot === 1 && mode === 'ARCADE' ? '继续挑战 · CONTINUE' : '再来一局 · REMATCH'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Global Move List / Controls Guide Modal */}
      <MoveListModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        p1Id={p1Id}
        p2Id={p2Id}
        is2P={mode === 'VS_2P'}
      />
    </div>
  );
}
