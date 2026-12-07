import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Eye, Flame, Pause, RotateCcw } from 'lucide-react';
import { ARENA_HEIGHT, ARENA_WIDTH, FIGHTERS, STAGES } from '../game/data';
import { emptyInput, StreetFighterEngine } from '../game/engine';
import { arcadeSound } from '../game/sound';
import {
  Difficulty,
  FighterId,
  GameMode,
  HudSnapshot,
  InputState,
  MatchResult,
  StageId,
  VisualTheme,
} from '../game/types';
import { FighterPortrait } from './FighterPortrait';
import { MoveListModal } from './MoveListModal';

interface FightArenaProps {
  p1Id: FighterId;
  p2Id: FighterId;
  stageId: StageId;
  mode: GameMode;
  difficulty: Difficulty;
  visualTheme: VisualTheme;
  onToggleVisualTheme: () => void;
  crtEnabled: boolean;
  carryScore?: number;
  arcadeStageIndex?: number;
  arcadeTotalStages?: number;
  onMatchEnd: (result: MatchResult) => void;
  onQuitToSelect: () => void;
}

const INITIAL_HUD: HudSnapshot = {
  p1Hp: 1000,
  p1DisplayHp: 1000,
  p1MaxHp: 1000,
  p1Super: 0,
  p1Wins: 0,
  p1Combo: 0,
  p1Score: 0,
  p1Dizzy: false,
  p1InputTape: [],
  p2Hp: 1000,
  p2DisplayHp: 1000,
  p2MaxHp: 1000,
  p2Super: 0,
  p2Wins: 0,
  p2Combo: 0,
  p2Score: 0,
  p2Dizzy: false,
  timer: 99,
  roundNumber: 1,
  roundPhase: 'ROUND_CALL',
  centerBanner: 'ROUND 1',
  centerSubBanner: '第 1 回合',
  perfectFlag: false,
  superFlashSlot: null,
};

export const FightArena: React.FC<FightArenaProps> = ({
  p1Id,
  p2Id,
  stageId,
  mode,
  difficulty,
  visualTheme,
  onToggleVisualTheme,
  crtEnabled,
  carryScore = 0,
  arcadeStageIndex,
  arcadeTotalStages,
  onMatchEnd,
  onQuitToSelect,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<StreetFighterEngine | null>(null);
  const p1InputRef = useRef<InputState>(emptyInput());
  const p2InputRef = useRef<InputState>(emptyInput());
  const p1LatchRef = useRef<InputState>(emptyInput());
  const p2LatchRef = useRef<InputState>(emptyInput());
  const pausedRef = useRef(false);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [paused, setPaused] = useState(false);
  const [showHitboxes, setShowHitboxes] = useState(false);
  const [restartToken, setRestartToken] = useState(0);

  const p1Config = FIGHTERS[p1Id];
  const p2Config = FIGHTERS[p2Id];
  const stageConfig = STAGES[stageId];

  useEffect(() => {
    pausedRef.current = paused;
    if (!paused && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }, [paused]);

  const togglePause = useCallback(() => {
    setPaused((prev) => !prev);
  }, []);

  const handleRestart = useCallback(() => {
    setPaused(false);
    setRestartToken((t) => t + 1);
  }, []);

  const handleToggleHitboxes = useCallback(() => {
    setShowHitboxes((prev) => {
      const next = !prev;
      if (engineRef.current) {
        engineRef.current.showHitboxes = next;
      }
      return next;
    });
  }, []);

  // Keyboard listener for 1P & 2P controls (with press-latching so quick taps never drop)
  useEffect(() => {
    const setButton = (
      target: InputState,
      latch: InputState,
      field: keyof InputState,
      isDown: boolean,
      isRepeat: boolean
    ) => {
      target[field] = isDown;
      if (isDown && !isRepeat) {
        latch[field] = true;
      }
    };

    const mapKey = (e: KeyboardEvent, isDown: boolean): boolean => {
      const p1 = p1InputRef.current;
      const p2 = p2InputRef.current;
      const l1 = p1LatchRef.current;
      const l2 = p2LatchRef.current;
      const rep = e.repeat;
      const key = e.key.toLowerCase();

      switch (e.code) {
        // 1P Movement
        case 'KeyA':
          p1.left = isDown;
          return true;
        case 'KeyD':
          p1.right = isDown;
          return true;
        case 'KeyW':
          p1.up = isDown;
          return true;
        case 'KeyS':
          p1.down = isDown;
          return true;
        // 1P Attacks & Specials
        case 'KeyJ':
          setButton(p1, l1, 'lp', isDown, rep);
          return true;
        case 'KeyK':
          setButton(p1, l1, 'hp', isDown, rep);
          return true;
        case 'KeyU':
          setButton(p1, l1, 'lk', isDown, rep);
          return true;
        case 'KeyI':
          setButton(p1, l1, 'hk', isDown, rep);
          return true;
        case 'KeyO':
          setButton(p1, l1, 'sp1', isDown, rep);
          return true;
        case 'KeyL':
          setButton(p1, l1, 'sp2', isDown, rep);
          return true;
        case 'KeyP':
          setButton(p1, l1, 'sp3', isDown, rep);
          return true;
        case 'KeyH':
          setButton(p1, l1, 'throwBtn', isDown, rep);
          return true;
        case 'Space':
          setButton(p1, l1, 'superBtn', isDown, rep);
          return true;

        // 2P Movement (Arrows) — Also allow arrows for 1P in single-player modes!
        case 'ArrowLeft':
          if (mode === 'VS_2P') p2.left = isDown;
          else p1.left = isDown;
          return true;
        case 'ArrowRight':
          if (mode === 'VS_2P') p2.right = isDown;
          else p1.right = isDown;
          return true;
        case 'ArrowUp':
          if (mode === 'VS_2P') p2.up = isDown;
          else p1.up = isDown;
          return true;
        case 'ArrowDown':
          if (mode === 'VS_2P') p2.down = isDown;
          else p1.down = isDown;
          return true;

        // 2P Attacks (Numpad + laptop right-hand cluster)
        case 'Numpad1':
        case 'Comma':
          setButton(p2, l2, 'lp', isDown, rep);
          return true;
        case 'Numpad2':
        case 'Period':
          setButton(p2, l2, 'hp', isDown, rep);
          return true;
        case 'Numpad4':
        case 'Slash':
          setButton(p2, l2, 'lk', isDown, rep);
          return true;
        case 'Numpad5':
        case 'Semicolon':
          setButton(p2, l2, 'hk', isDown, rep);
          return true;
        case 'Numpad6':
        case 'Quote':
          setButton(p2, l2, 'sp1', isDown, rep);
          return true;
        case 'Numpad3':
        case 'BracketLeft':
          setButton(p2, l2, 'sp2', isDown, rep);
          return true;
        case 'Numpad9':
        case 'BracketRight':
          setButton(p2, l2, 'sp3', isDown, rep);
          return true;
        case 'Numpad7':
        case 'Backslash':
          setButton(p2, l2, 'throwBtn', isDown, rep);
          return true;
        case 'Numpad0':
        case 'Enter':
          if (mode === 'VS_2P') {
            setButton(p2, l2, 'superBtn', isDown, rep);
            return true;
          }
          return false;
        default:
          break;
      }

      // Fallback by e.key for non-standard keyboard layouts
      if (key === 'j') {
        setButton(p1, l1, 'lp', isDown, rep);
        return true;
      }
      if (key === 'k') {
        setButton(p1, l1, 'hp', isDown, rep);
        return true;
      }
      if (key === 'u') {
        setButton(p1, l1, 'lk', isDown, rep);
        return true;
      }
      if (key === 'i') {
        setButton(p1, l1, 'hk', isDown, rep);
        return true;
      }
      if (key === 'h') {
        setButton(p1, l1, 'throwBtn', isDown, rep);
        return true;
      }
      if (key === 'o') {
        setButton(p1, l1, 'sp1', isDown, rep);
        return true;
      }
      if (key === 'l') {
        setButton(p1, l1, 'sp2', isDown, rep);
        return true;
      }
      if (key === 'p') {
        setButton(p1, l1, 'sp3', isDown, rep);
        return true;
      }
      return false;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      arcadeSound.unlock();
      if (e.code === 'Escape') {
        e.preventDefault();
        setPaused((prev) => !prev);
        return;
      }
      if (mapKey(e, true)) {
        e.preventDefault();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (mapKey(e, false)) {
        e.preventDefault();
      }
    };

    const onBlur = () => {
      p1InputRef.current = emptyInput();
      p2InputRef.current = emptyInput();
      p1LatchRef.current = emptyInput();
      p2LatchRef.current = emptyInput();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [mode]);

  // Main deterministic 60fps simulation & render loop
  useEffect(() => {
    const engine = new StreetFighterEngine(
      p1Id,
      p2Id,
      stageId,
      mode,
      difficulty,
      onMatchEnd,
      carryScore,
      visualTheme
    );
    engine.showHitboxes = showHitboxes;
    engineRef.current = engine;
    p1InputRef.current = emptyInput();
    p2InputRef.current = emptyInput();
    p1LatchRef.current = emptyInput();
    p2LatchRef.current = emptyInput();

    arcadeSound.setShadowMode(visualTheme === 'shadow_puppet');
    arcadeSound.startStageBgm(visualTheme === 'shadow_puppet' ? 'shadow_opera' : stageId);

    const mergeWithLatch = (live: InputState, latch: InputState): InputState => ({
      left: live.left,
      right: live.right,
      up: live.up,
      down: live.down,
      lp: live.lp || latch.lp,
      hp: live.hp || latch.hp,
      lk: live.lk || latch.lk,
      hk: live.hk || latch.hk,
      sp1: live.sp1 || latch.sp1,
      sp2: live.sp2 || latch.sp2,
      sp3: live.sp3 || latch.sp3,
      superBtn: live.superBtn || latch.superBtn,
      throwBtn: live.throwBtn || latch.throwBtn,
    });

    let rafId = 0;
    let lastTime = performance.now();
    let accumulator = 0;
    const STEP_MS = 1000 / 60;
    let hudSyncCounter = 0;

    const loop = (now: number) => {
      const delta = Math.min(50, now - lastTime);
      lastTime = now;

      if (!pausedRef.current) {
        accumulator += delta;
        while (accumulator >= STEP_MS) {
          const inHitstop = engine.hitstopFrames > 0 || engine.superFreezeFrames > 0;
          const stepP1 = mergeWithLatch(p1InputRef.current, p1LatchRef.current);
          const stepP2 = mergeWithLatch(p2InputRef.current, p2LatchRef.current);
          engine.step(stepP1, stepP2);
          // Only consume latched button presses once simulation actually processes fighter inputs
          if (!inHitstop && engine.roundPhase === 'ACTIVE') {
            p1LatchRef.current = emptyInput();
            p2LatchRef.current = emptyInput();
          }
          accumulator -= STEP_MS;
        }
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          engine.render(ctx);
        }
      }

      hudSyncCounter++;
      if (hudSyncCounter % 2 === 0) {
        setHud(engine.getHudSnapshot());
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
      arcadeSound.stopBgm();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p1Id, p2Id, stageId, mode, difficulty, carryScore, restartToken]);

  // Live mid-match visual & audio sync when toggling Shadow Puppetry Mode (no match reset!)
  const visualThemeMountedRef = useRef(false);
  useEffect(() => {
    if (engineRef.current) {
      engineRef.current.visualTheme = visualTheme;
    }
    arcadeSound.setShadowMode(visualTheme === 'shadow_puppet');
    if (visualThemeMountedRef.current) {
      arcadeSound.startStageBgm(visualTheme === 'shadow_puppet' ? 'shadow_opera' : stageId);
    } else {
      visualThemeMountedRef.current = true;
    }
  }, [visualTheme, stageId]);

  // Helper for on-screen arcade buttons (mouse/touch support)
  const bindTouchKey = (field: keyof InputState) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      arcadeSound.unlock();
      p1InputRef.current[field] = true;
      p1LatchRef.current[field] = true;
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      p1InputRef.current[field] = false;
    },
    onPointerLeave: () => {
      p1InputRef.current[field] = false;
    },
    onPointerCancel: () => {
      p1InputRef.current[field] = false;
    },
  });

  const p1Pct = Math.max(0, Math.min(100, (hud.p1Hp / hud.p1MaxHp) * 100));
  const p1TrailPct = Math.max(0, Math.min(100, (hud.p1DisplayHp / hud.p1MaxHp) * 100));
  const p2Pct = Math.max(0, Math.min(100, (hud.p2Hp / hud.p2MaxHp) * 100));
  const p2TrailPct = Math.max(0, Math.min(100, (hud.p2DisplayHp / hud.p2MaxHp) * 100));

  const isShadow = visualTheme === 'shadow_puppet';

  return (
    <div className="w-full max-w-[1140px] mx-auto flex flex-col gap-3">
      {/* Main 16:9 Beveled Arcade Cabinet / Shadow Puppet Theater Viewport */}
      <div
        className={`relative w-full aspect-video rounded-xl overflow-hidden bg-black border-2 select-none transition-colors ${
          isShadow
            ? 'border-amber-700/75 ring-1 ring-amber-400/25 shadow-[0_28px_72px_rgba(48,16,6,0.9)]'
            : 'border-amber-500/35 ring-1 ring-white/10 shadow-[0_28px_72px_rgba(0,0,0,0.92)]'
        }`}
      >
        <canvas
          ref={canvasRef}
          width={ARENA_WIDTH}
          height={ARENA_HEIGHT}
          className="w-full h-full block"
        />

        {/* Optional CRT Scanlines Overlay */}
        {crtEnabled && <div className="pointer-events-none absolute inset-0 crt-scanlines opacity-50" />}

        {/* Iconic CPS-2 / Shadow-Theater Top HUD Overlay */}
        <div
          className={`pointer-events-none absolute inset-x-0 top-0 px-4 sm:px-6 pt-3 sm:pt-4 pb-6 ${
            isShadow
              ? 'bg-gradient-to-b from-[#1A0B05]/85 via-[#281107]/40 to-transparent'
              : 'bg-gradient-to-b from-black/80 via-black/35 to-transparent'
          }`}
        >
          {/* Score & Stage Strip */}
          <div className="flex items-center justify-between text-[11px] sm:text-xs font-mono-num text-slate-100 mb-1.5">
            <div className="flex items-center gap-2.5">
              <span className="text-amber-400 font-bold tracking-wider">1P</span>
              <span className="tracking-wider drop-shadow">{String(hud.p1Score).padStart(7, '0')}</span>
              {hud.p1Dizzy && <span className="text-amber-300 font-bold animate-arcade-blink">眩晕!</span>}
            </div>
            <div className="text-amber-100/90 font-sans text-[11px] tracking-wide hidden sm:block drop-shadow">
              {isShadow ? '非遗皮影戏台 · ' : ''}
              {stageConfig.name} · {stageConfig.location}
              {mode === 'ARCADE' && arcadeStageIndex !== undefined && arcadeTotalStages !== undefined && (
                <span className="ml-2 text-amber-400 font-mono-num font-bold">
                  STAGE {arcadeStageIndex + 1}/{arcadeTotalStages}
                </span>
              )}
              {mode === 'TRAINING' && <span className="ml-2 text-sky-300 font-bold">训练道场</span>}
            </div>
            <div className="flex items-center gap-2.5">
              {hud.p2Dizzy && <span className="text-amber-300 font-bold animate-arcade-blink">眩晕!</span>}
              <span className="tracking-wider drop-shadow">{String(hud.p2Score).padStart(7, '0')}</span>
              <span className="text-sky-400 font-bold tracking-wider">{mode === 'VS_2P' ? '2P' : 'CPU'}</span>
            </div>
          </div>

          {/* Health Bars + Center K.O. Brass Emblem & Timer */}
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-3">
            {/* P1 Side */}
            <div className="flex items-center gap-2.5">
              <div
                className={`w-12 h-12 sm:w-14 sm:h-14 rounded-lg overflow-hidden border-2 shrink-0 shadow-[0_4px_14px_rgba(0,0,0,0.8)] transition-colors ${
                  p1Pct <= 25 ? 'border-red-500 shadow-red-600/40' : 'border-amber-400'
                }`}
              >
                <FighterPortrait fighterId={p1Id} className="w-full h-full" />
              </div>
              <div className="flex-1 min-w-0">
                {/* Beveled SF2 Yellow-over-Red Health Bar */}
                <div className="relative h-5 sm:h-6 bg-gradient-to-b from-red-950 to-[#380606] border-2 border-amber-200/90 rounded-xs overflow-hidden arcade-hp-frame">
                  <div
                    className="absolute inset-y-0 right-0 bg-gradient-to-b from-red-500 to-red-700 transition-[width] duration-75"
                    style={{ width: `${p1TrailPct}%` }}
                  />
                  <div
                    className={`absolute inset-y-0 right-0 transition-[width] duration-75 ${
                      p1Pct <= 25
                        ? 'bg-gradient-to-b from-amber-300 via-orange-500 to-red-600'
                        : 'bg-gradient-to-b from-yellow-200 via-amber-400 to-amber-500'
                    }`}
                    style={{ width: `${p1Pct}%` }}
                  />
                  <div className="absolute inset-0 arcade-hp-gloss" />
                  <div className="absolute inset-0 arcade-hp-ticks" />
                </div>

                <div className="flex items-center justify-between mt-1">
                  <div className="flex items-center gap-2">
                    <span className="font-display italic font-bold text-xs sm:text-sm tracking-wider text-white drop-shadow-[0_2px_2px_rgba(0,0,0,0.95)]">
                      {p1Config.enName} · {p1Config.name}
                    </span>
                    <span className="font-mono-num text-[10px] text-amber-200/80 hidden md:inline">
                      {Math.ceil(hud.p1Hp)}/{hud.p1MaxHp}
                    </span>
                  </div>
                  <div className="flex items-center gap-1" aria-label={`1P 胜场 ${hud.p1Wins}`}>
                    {[0, 1].map((idx) => (
                      <span
                        key={idx}
                        className={`w-4 h-4 rounded-xs border text-[10px] font-display font-black flex items-center justify-center shadow ${
                          hud.p1Wins > idx
                            ? 'bg-gradient-to-b from-yellow-200 to-amber-500 border-yellow-100 text-slate-950'
                            : 'bg-slate-950/75 border-slate-600/80 text-transparent'
                        }`}
                      >
                        V
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Center Brass K.O. Emblem + Metallic Countdown Timer */}
            <div className="flex flex-col items-center justify-center px-1 sm:px-2">
              <div className="px-2.5 py-0.5 bg-gradient-to-b from-red-600 via-red-700 to-red-900 border border-amber-300 rounded-xs font-display font-black text-[11px] sm:text-xs tracking-widest text-amber-100 leading-none shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
                K.O.
              </div>
              <div className="font-mono-num font-black text-2xl sm:text-4xl leading-none mt-1 arcade-callout-text">
                {mode === 'TRAINING' ? '∞' : String(hud.timer).padStart(2, '0')}
              </div>
            </div>

            {/* P2 Side */}
            <div className="flex items-center gap-2.5 flex-row-reverse">
              <div
                className={`w-12 h-12 sm:w-14 sm:h-14 rounded-lg overflow-hidden border-2 shrink-0 shadow-[0_4px_14px_rgba(0,0,0,0.8)] transition-colors ${
                  p2Pct <= 25 ? 'border-red-500 shadow-red-600/40' : 'border-sky-400'
                }`}
              >
                <FighterPortrait fighterId={p2Id} flip className="w-full h-full" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="relative h-5 sm:h-6 bg-gradient-to-b from-red-950 to-[#380606] border-2 border-amber-200/90 rounded-xs overflow-hidden arcade-hp-frame">
                  <div
                    className="absolute inset-y-0 left-0 bg-gradient-to-b from-red-500 to-red-700 transition-[width] duration-75"
                    style={{ width: `${p2TrailPct}%` }}
                  />
                  <div
                    className={`absolute inset-y-0 left-0 transition-[width] duration-75 ${
                      p2Pct <= 25
                        ? 'bg-gradient-to-b from-amber-300 via-orange-500 to-red-600'
                        : 'bg-gradient-to-b from-yellow-200 via-amber-400 to-amber-500'
                    }`}
                    style={{ width: `${p2Pct}%` }}
                  />
                  <div className="absolute inset-0 arcade-hp-gloss" />
                  <div className="absolute inset-0 arcade-hp-ticks" />
                </div>

                <div className="flex items-center justify-between mt-1 flex-row-reverse">
                  <div className="flex items-center gap-2 flex-row-reverse">
                    <span className="font-display italic font-bold text-xs sm:text-sm tracking-wider text-white drop-shadow-[0_2px_2px_rgba(0,0,0,0.95)]">
                      {p2Config.name} · {p2Config.enName}
                    </span>
                    <span className="font-mono-num text-[10px] text-sky-200/80 hidden md:inline">
                      {Math.ceil(hud.p2Hp)}/{hud.p2MaxHp}
                    </span>
                  </div>
                  <div className="flex items-center gap-1" aria-label={`2P 胜场 ${hud.p2Wins}`}>
                    {[0, 1].map((idx) => (
                      <span
                        key={idx}
                        className={`w-4 h-4 rounded-xs border text-[10px] font-display font-black flex items-center justify-center shadow ${
                          hud.p2Wins > idx
                            ? 'bg-gradient-to-b from-sky-200 to-sky-500 border-sky-100 text-slate-950'
                            : 'bg-slate-950/75 border-slate-600/80 text-transparent'
                        }`}
                      >
                        V
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Dramatic Combo Notifications */}
        {hud.p1Combo >= 2 && (
          <div className="pointer-events-none absolute left-6 top-28 animate-callout-pop">
            <div className="font-display italic font-black text-4xl arcade-callout-text">
              {hud.p1Combo} HITS!
            </div>
            <div className="text-xs font-bold tracking-widest text-amber-200 drop-shadow">1P SUPER CHAIN</div>
          </div>
        )}
        {hud.p2Combo >= 2 && (
          <div className="pointer-events-none absolute right-6 top-28 text-right animate-callout-pop">
            <div className="font-display italic font-black text-4xl text-sky-300 drop-shadow-[0_3px_0_#082f49]">
              {hud.p2Combo} HITS!
            </div>
            <div className="text-xs font-bold tracking-widest text-sky-200 drop-shadow">2P SUPER CHAIN</div>
          </div>
        )}

        {/* Training Mode Input History Tape */}
        {mode === 'TRAINING' && hud.p1InputTape.length > 0 && (
          <div className="pointer-events-none absolute left-4 bottom-16 bg-slate-950/80 border border-amber-400/30 rounded-lg px-3.5 py-2 shadow-lg">
            <div className="text-[10px] text-slate-400 mb-0.5">搓招输入记录</div>
            <div className="flex items-center gap-1.5 font-mono-num text-xs text-amber-300 font-bold">
              {hud.p1InputTape.map((item, i) => (
                <span key={`${item}-${i}`}>{item}</span>
              ))}
            </div>
          </div>
        )}

        {/* Center Arcade Callouts (ROUND 1 / FIGHT! / K.O.!) */}
        {hud.centerBanner && (
          <div
            key={hud.centerBanner}
            className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center animate-callout-pop"
          >
            <div className="font-display italic font-black text-5xl sm:text-7xl tracking-wider arcade-callout-text">
              {hud.centerBanner}
            </div>
            {hud.centerSubBanner && (
              <div className="mt-2 px-5 py-1 rounded-md bg-slate-950/85 border border-amber-400/50 text-sm sm:text-base font-bold text-amber-200 tracking-widest shadow-xl">
                {hud.centerSubBanner}
              </div>
            )}
          </div>
        )}

        {/* Electrified Bottom Super Combo Gauges */}
        <div className="pointer-events-none absolute inset-x-0 bottom-3 px-4 sm:px-6 flex items-end justify-between gap-4">
          {/* P1 Super Bar */}
          <div className="w-48 sm:w-64">
            <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-display font-bold tracking-wider mb-1">
              <span
                className={
                  hud.p1Super >= 100
                    ? 'text-cyan-200 animate-arcade-blink drop-shadow-[0_0_8px_rgba(56,189,248,0.9)]'
                    : 'text-slate-200 drop-shadow'
                }
              >
                {hud.p1Super >= 100 ? 'SUPER MAX · 按 Space 必杀!' : 'SUPER COMBO'}
              </span>
              <span className="font-mono-num text-cyan-200 drop-shadow">{Math.floor(hud.p1Super)}%</span>
            </div>
            <div
              className={`relative h-3 bg-slate-950/90 border rounded-xs overflow-hidden shadow-lg ${
                hud.p1Super >= 100
                  ? 'border-cyan-300 shadow-[0_0_16px_rgba(56,189,248,0.75)]'
                  : 'border-slate-400/70'
              }`}
            >
              <div
                className={`h-full transition-[width] duration-75 ${
                  hud.p1Super >= 100
                    ? 'bg-gradient-to-r from-sky-400 via-white to-blue-500 animate-super-max'
                    : 'bg-gradient-to-r from-blue-800 via-sky-500 to-cyan-300'
                }`}
                style={{ width: `${hud.p1Super}%` }}
              />
              <div className="absolute inset-0 arcade-hp-gloss" />
            </div>
          </div>

          {/* P2 Super Bar */}
          <div className="w-48 sm:w-64">
            <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-display font-bold tracking-wider mb-1">
              <span className="font-mono-num text-amber-200 drop-shadow">{Math.floor(hud.p2Super)}%</span>
              <span
                className={
                  hud.p2Super >= 100
                    ? 'text-amber-200 animate-arcade-blink drop-shadow-[0_0_8px_rgba(251,191,36,0.9)]'
                    : 'text-slate-200 drop-shadow'
                }
              >
                {hud.p2Super >= 100 ? 'SUPER MAX' : 'SUPER COMBO'}
              </span>
            </div>
            <div
              className={`relative h-3 bg-slate-950/90 border rounded-xs overflow-hidden shadow-lg ${
                hud.p2Super >= 100
                  ? 'border-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.75)]'
                  : 'border-slate-400/70'
              }`}
            >
              <div
                className={`h-full ml-auto transition-[width] duration-75 ${
                  hud.p2Super >= 100
                    ? 'bg-gradient-to-l from-amber-400 via-white to-orange-500 animate-super-max'
                    : 'bg-gradient-to-l from-orange-700 via-amber-500 to-yellow-300'
                }`}
                style={{ width: `${hud.p2Super}%` }}
              />
              <div className="absolute inset-0 arcade-hp-gloss" />
            </div>
          </div>
        </div>
      </div>

      {/* Arena Action & Controls Bar (Clean single-row strip + interactive quick buttons) */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl border transition-colors ${
          isShadow
            ? 'bg-[#1A0E09] border-amber-800/60'
            : 'bg-[#111520] border-slate-800/90'
        }`}
      >
        {/* Compact Key Guide */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300">
          <span>
            <strong className="text-white font-mono-num">WASD</strong> 移动/防御
          </span>
          <span className="text-slate-600">·</span>
          <span>
            <strong className="text-white font-mono-num">J/K</strong> 轻重拳
          </span>
          <span className="text-slate-600">·</span>
          <span>
            <strong className="text-white font-mono-num">U/I</strong> 轻重脚
          </span>
          <span className="text-slate-600">·</span>
          <span>
            <strong className="text-rose-300 font-mono-num">H / 近身←→+K</strong> 摔跤投技
          </span>
          <span className="text-slate-600">·</span>
          <span>
            <strong className="text-amber-300 font-mono-num">O/L/P</strong> 必杀技 (或搓招 ↓↘→)
          </span>
          <span className="text-slate-600">·</span>
          <span>
            <strong className="text-sky-300 font-mono-num">Space</strong> 超必杀
          </span>
        </div>

        {/* Functional Utility Controls */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              arcadeSound.unlock();
              arcadeSound.menuMove();
              onToggleVisualTheme();
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap border ${
              isShadow
                ? 'bg-red-800/80 hover:bg-red-700 text-amber-100 border-amber-400/70 shadow-[0_0_14px_rgba(217,119,6,0.3)]'
                : 'bg-slate-800 hover:bg-slate-700 text-amber-200 border-amber-500/35'
            }`}
            title="实时切换皮影戏模式与经典街机画面"
          >
            <Flame className="w-3.5 h-3.5 text-amber-300" />
            {isShadow ? '皮影戏 · 开' : '皮影戏'}
          </button>
          {mode === 'TRAINING' && (
            <button
              type="button"
              onClick={handleToggleHitboxes}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                showHitboxes
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-slate-800 text-slate-300 hover:text-white border border-slate-700'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              判定框
            </button>
          )}
          <button
            type="button"
            onClick={togglePause}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5" />
            出招表
          </button>
          <button
            type="button"
            onClick={handleRestart}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            重开
          </button>
          <button
            type="button"
            onClick={togglePause}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Pause className="w-3.5 h-3.5" />
            暂停
          </button>
        </div>
      </div>

      {/* Mobile / Touch Virtual Arcade Pad (shown on touch/small screens only) */}
      <div className="flex md:hidden items-center justify-between gap-4 px-2 py-2 rounded-xl bg-[#111520] border border-slate-800 select-none touch-none">
        <div className="grid grid-cols-3 gap-1.5 w-36">
          <div />
          <button
            type="button"
            {...bindTouchKey('up')}
            className="h-11 rounded-lg bg-slate-800 active:bg-amber-400 active:text-slate-950 font-bold text-sm"
          >
            ↑
          </button>
          <div />
          <button
            type="button"
            {...bindTouchKey('left')}
            className="h-11 rounded-lg bg-slate-800 active:bg-amber-400 active:text-slate-950 font-bold text-sm"
          >
            ←
          </button>
          <button
            type="button"
            {...bindTouchKey('down')}
            className="h-11 rounded-lg bg-slate-800 active:bg-amber-400 active:text-slate-950 font-bold text-sm"
          >
            ↓
          </button>
          <button
            type="button"
            {...bindTouchKey('right')}
            className="h-11 rounded-lg bg-slate-800 active:bg-amber-400 active:text-slate-950 font-bold text-sm"
          >
            →
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1.5 flex-1 max-w-[260px]">
          <button
            type="button"
            {...bindTouchKey('lp')}
            className="h-11 rounded-lg bg-slate-800 active:bg-slate-600 text-xs font-bold"
          >
            轻拳
          </button>
          <button
            type="button"
            {...bindTouchKey('hp')}
            className="h-11 rounded-lg bg-red-900/70 active:bg-red-600 text-xs font-bold"
          >
            重拳
          </button>
          <button
            type="button"
            {...bindTouchKey('sp1')}
            className="h-11 rounded-lg bg-amber-500/25 border border-amber-400/50 text-amber-300 active:bg-amber-400 active:text-slate-950 text-xs font-bold"
          >
            必杀1
          </button>
          <button
            type="button"
            {...bindTouchKey('throwBtn')}
            className="h-11 rounded-lg bg-rose-500/25 border border-rose-400/50 text-rose-200 active:bg-rose-400 active:text-slate-950 text-xs font-bold"
          >
            摔投
          </button>
          <button
            type="button"
            {...bindTouchKey('lk')}
            className="h-11 rounded-lg bg-slate-800 active:bg-slate-600 text-xs font-bold"
          >
            轻脚
          </button>
          <button
            type="button"
            {...bindTouchKey('hk')}
            className="h-11 rounded-lg bg-red-900/70 active:bg-red-600 text-xs font-bold"
          >
            重脚
          </button>
          <button
            type="button"
            {...bindTouchKey('sp2')}
            className="h-11 rounded-lg bg-amber-500/25 border border-amber-400/50 text-amber-300 active:bg-amber-400 active:text-slate-950 text-xs font-bold"
          >
            必杀2
          </button>
          <button
            type="button"
            {...bindTouchKey('superBtn')}
            className="h-11 rounded-lg bg-sky-500/25 border border-sky-400/50 text-sky-200 active:bg-sky-400 active:text-slate-950 text-xs font-bold"
          >
            超必杀
          </button>
        </div>
      </div>

      {/* Pause & Move List Overlay */}
      <MoveListModal
        open={paused}
        onClose={() => setPaused(false)}
        p1Id={p1Id}
        p2Id={p2Id}
        is2P={mode === 'VS_2P'}
        onRestart={handleRestart}
        onQuitToSelect={onQuitToSelect}
      />
    </div>
  );
};
