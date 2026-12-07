import {
  ARENA_WIDTH,
  FIGHTERS,
  GROUND_Y,
  STAGES,
  WORLD_WIDTH,
} from './data';
import {
  renderDebugBoxes,
  renderFighter,
  renderFloatingCallouts,
  renderGrappleEffects,
  renderGroundCraters,
  renderParticles,
  renderProjectile,
  renderShadowPuppetBackdrop,
  renderShadowTheaterFrame,
  renderStageAtmosphere,
  renderSuperCutIn,
} from './fighterRenderer';
import { arcadeSound, HitSfxVariant } from './sound';
import { ensureFighterSpritesLoaded } from './spriteLoader';
import {
  Box,
  Difficulty,
  FighterId,
  FighterState,
  FloatingCallout,
  GameMode,
  GrappleStyle,
  GrappleVisual,
  GroundCrater,
  HudSnapshot,
  InputState,
  MatchResult,
  MoveDef,
  MoveId,
  Particle,
  Projectile,
  RoundPhase,
  StageId,
  VisualTheme,
} from './types';

const GRAVITY = 0.86;
const PUSHBOX_HALF_WIDTH = 34;
const STAGE_MARGIN = 52;
const ROUND_TIME_SECONDS = 99;

export function emptyInput(): InputState {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    lp: false,
    hp: false,
    lk: false,
    hk: false,
    sp1: false,
    sp2: false,
    sp3: false,
    superBtn: false,
    throwBtn: false,
  };
}

function boxesOverlap(a: Box, b: Box): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function getRelativeDir(input: InputState, facing: 1 | -1): number {
  const forward = facing === 1 ? input.right : input.left;
  const back = facing === 1 ? input.left : input.right;
  const h = forward ? 1 : back ? -1 : 0;
  const v = input.up ? 1 : input.down ? -1 : 0;

  if (v === -1) return h === -1 ? 1 : h === 1 ? 3 : 2;
  if (v === 1) return h === -1 ? 7 : h === 1 ? 9 : 8;
  return h === -1 ? 4 : h === 1 ? 6 : 5;
}

const DIR_GLYPHS: Record<number, string> = {
  1: '↙',
  2: '↓',
  3: '↘',
  4: '←',
  5: '·',
  6: '→',
  7: '↖',
  8: '↑',
  9: '↗',
};

interface ActiveGrapple {
  attackerSlot: 0 | 1;
  defenderSlot: 0 | 1;
  style: GrappleStyle;
  frame: number;
  clinchEndFrame: number;
  slamFrame: number;
  totalFrames: number;
  direction: 1 | -1;
  isBackThrow: boolean;
  isPiledriver: boolean;
  damage: number;
  stun: number;
  throwName: string;
  originX: number;
  slamX: number;
  arcPoints: { x: number; y: number }[];
  techable: boolean;
  impactApplied: boolean;
}

const FIGHTER_THROW_NAMES: Record<FighterId, { fwd: string; back: string }> = {
  ryu: { fwd: '过肩摔', back: '巴投背摔' },
  ken: { fwd: '过肩摔', back: '地狱车背摔' },
  chunli: { fwd: '虎袭倒', back: '反身过肩摔' },
  guile: { fwd: '柔道过肩摔', back: '龙之背摔' },
  honda: { fwd: '相扑抱摔', back: '俵返背摔' },
  blanka: { fwd: '狂野撕咬摔', back: '丛林反摔' },
  zangief: { fwd: '原子抱摔', back: '德式后桥摔' },
  dhalsim: { fwd: '瑜伽空投摔', back: '瑜伽反摔' },
  balrog: { fwd: '铁头撞击摔', back: '霸王反摔' },
  vega: { fwd: '彩虹过肩摔', back: '血月背摔' },
  sagat: { fwd: '猛虎过肩摔', back: '泰拳反摔' },
  bison: { fwd: '致命精神摔', back: '影罗背摔' },
};

export class StreetFighterEngine {
  public fighters: [FighterState, FighterState];
  public projectiles: Projectile[] = [];
  public particles: Particle[] = [];
  public callouts: FloatingCallout[] = [];
  public stageId: StageId;
  public mode: GameMode;
  public difficulty: Difficulty;
  public visualTheme: VisualTheme = 'classic';
  public showHitboxes = false;

  public tick = 0;
  public cameraX = (WORLD_WIDTH - ARENA_WIDTH) / 2;
  public shakeFrames = 0;
  public shakeMagnitude = 0;
  public hitstopFrames = 0;
  public superFreezeFrames = 0;
  public superFlashSlot: 0 | 1 | null = null;

  public roundNumber = 1;
  public roundPhase: RoundPhase = 'ROUND_CALL';
  public phaseTimer = 0;
  public timerFrames = ROUND_TIME_SECONDS * 60;
  public perfectRoundsP1 = 0;
  public matchFinished = false;
  public centerBanner: string | null = 'ROUND 1';
  public centerSubBanner: string | null = '第一回合';
  public fightBannerTimer = 0;
  public perfectFlag = false;

  private nextId = 1;
  private activeGrapple: ActiveGrapple | null = null;
  private groundCraters: GroundCrater[] = [];
  private aiDecisionCooldown = 0;
  private aiCurrentPlan: 'approach' | 'retreat' | 'crouch_guard' | 'idle' = 'idle';
  private aiPlanTimer = 0;
  private onMatchEnd: (result: MatchResult) => void;
  private bgImage: HTMLImageElement | null = null;
  private bgLoaded = false;
  private portraitImages: [HTMLImageElement | null, HTMLImageElement | null] = [null, null];

  constructor(
    p1Id: FighterId,
    p2Id: FighterId,
    stageId: StageId,
    mode: GameMode,
    difficulty: Difficulty,
    onMatchEnd: (result: MatchResult) => void,
    carryScore = 0,
    visualTheme: VisualTheme = 'classic'
  ) {
    this.stageId = stageId;
    this.mode = mode;
    this.difficulty = difficulty;
    this.visualTheme = visualTheme;
    this.onMatchEnd = onMatchEnd;

    this.fighters = [
      this.createFighterState(0, p1Id, WORLD_WIDTH / 2 - 190, 1, carryScore),
      this.createFighterState(1, p2Id, WORLD_WIDTH / 2 + 190, -1, 0),
    ];

    this.loadStageImage(stageId);
    this.loadPortraitImage(0, FIGHTERS[p1Id].portraitUrl);
    this.loadPortraitImage(1, FIGHTERS[p2Id].portraitUrl);
    ensureFighterSpritesLoaded(p1Id);
    ensureFighterSpritesLoaded(p2Id);
    this.startRound(1);
  }

  private loadPortraitImage(slot: 0 | 1, url: string): void {
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.src = url;
    this.portraitImages[slot] = img;
  }

  private loadStageImage(stageId: StageId): void {
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      this.bgLoaded = true;
    };
    img.src = STAGES[stageId].imageUrl;
    this.bgImage = img;
  }

  private createFighterState(
    slot: 0 | 1,
    id: FighterId,
    x: number,
    facing: 1 | -1,
    score: number
  ): FighterState {
    const config = FIGHTERS[id];
    return {
      slot,
      config,
      x,
      y: GROUND_Y,
      vx: 0,
      vy: 0,
      facing,
      hp: config.maxHp,
      displayHp: config.maxHp,
      maxHp: config.maxHp,
      superMeter: this.mode === 'TRAINING' ? 100 : 0,
      stunMeter: 0,
      stunDecayTimer: 0,
      state: 'idle',
      stateTimer: 0,
      activeMove: null,
      moveFrame: 0,
      moveHasHit: false,
      moveHitCount: 0,
      moveLastHitFrame: -100,
      projectileSpawned: false,
      hitFlash: 0,
      invulnTimer: 0,
      comboCount: 0,
      comboDisplayTimer: 0,
      dizzyTimer: 0,
      wins: 0,
      score,
      isGrounded: true,
      prevInput: emptyInput(),
      inputBuffer: [],
      recentInputsDisplay: [],
      afterimages: [],
    };
  }

  public startRound(roundNum: number): void {
    this.roundNumber = roundNum;
    this.projectiles = [];
    this.particles = [];
    this.callouts = [];
    this.hitstopFrames = 0;
    this.superFreezeFrames = 0;
    this.superFlashSlot = null;
    this.shakeFrames = 0;
    this.timerFrames = ROUND_TIME_SECONDS * 60;
    this.perfectFlag = false;

    const startXs = [WORLD_WIDTH / 2 - 190, WORLD_WIDTH / 2 + 190];
    this.fighters.forEach((f, idx) => {
      f.x = startXs[idx];
      f.y = GROUND_Y;
      f.vx = 0;
      f.vy = 0;
      f.facing = idx === 0 ? 1 : -1;
      f.hp = f.maxHp;
      f.displayHp = f.maxHp;
      f.stunMeter = 0;
      f.state = 'idle';
      f.stateTimer = 0;
      f.activeMove = null;
      f.moveFrame = 0;
      f.hitFlash = 0;
      f.invulnTimer = 0;
      f.comboCount = 0;
      f.comboDisplayTimer = 0;
      f.dizzyTimer = 0;
      f.isGrounded = true;
      f.afterimages = [];
      if (this.mode === 'TRAINING') {
        f.superMeter = 100;
      }
    });

    this.cameraX = (WORLD_WIDTH - ARENA_WIDTH) / 2;
    this.activeGrapple = null;
    this.groundCraters = [];
    for (const f of this.fighters) {
      this.clearGrabVisuals(f);
      f.throwBufferTimer = 0;
      f.throwBufferBack = false;
    }

    if (this.mode === 'TRAINING') {
      this.roundPhase = 'ACTIVE';
      this.centerBanner = null;
      this.centerSubBanner = null;
      return;
    }

    arcadeSound.setPanicMode(false);
    this.roundPhase = 'ROUND_CALL';
    this.phaseTimer = 54;
    this.fightBannerTimer = 0;
    this.centerBanner = roundNum === 3 ? 'FINAL ROUND' : `ROUND ${roundNum}`;
    this.centerSubBanner = roundNum === 3 ? '决胜回合' : `第 ${roundNum} 回合`;
    arcadeSound.roundCall(roundNum);
  }

  public step(p1Input: InputState, p2InputRaw: InputState): void {
    this.tick++;

    // Smoothly decay red trailing health bars
    for (const f of this.fighters) {
      if (f.displayHp > f.hp) {
        f.displayHp = Math.max(f.hp, f.displayHp - 5.5);
      } else if (f.displayHp < f.hp) {
        f.displayHp = f.hp;
      }
      if (f.hitFlash > 0) f.hitFlash--;
      if (f.comboDisplayTimer > 0) {
        f.comboDisplayTimer--;
        if (f.comboDisplayTimer === 0 && f.state !== 'hitstun') {
          f.comboCount = 0;
        }
      }
    }

    // Super flash cinematic freeze
    if (this.superFreezeFrames > 0) {
      this.superFreezeFrames--;
      this.updateParticles();
      if (this.superFreezeFrames === 0) {
        this.superFlashSlot = null;
      }
      return;
    }

    // Impact hitstop freeze
    if (this.hitstopFrames > 0) {
      this.hitstopFrames--;
      if (this.shakeFrames > 0) this.shakeFrames--;
      this.updateParticles();
      return;
    }

    // Slow-motion K.O. phase (update simulation every 3rd frame)
    if (this.roundPhase === 'KO_SLOWMO') {
      this.phaseTimer--;
      if (this.phaseTimer <= 0) {
        this.finishRound();
        return;
      }
      if (this.tick % 3 !== 0) {
        this.updateParticles();
        return;
      }
    }

    // Round phase transitions
    if (this.roundPhase === 'ROUND_CALL') {
      this.phaseTimer--;
      if (this.phaseTimer <= 0) {
        this.roundPhase = 'ACTIVE';
        this.fightBannerTimer = 36;
        this.centerBanner = 'FIGHT!';
        this.centerSubBanner = '战斗开始';
        arcadeSound.fightCall();
      }
      this.updateCamera();
      this.updateParticles();
      return;
    }

    if (this.roundPhase === 'ACTIVE' && this.fightBannerTimer > 0) {
      this.fightBannerTimer--;
      if (this.fightBannerTimer === 0) {
        this.centerBanner = null;
        this.centerSubBanner = null;
      }
    }

    if (this.roundPhase === 'ROUND_END') {
      this.phaseTimer--;
      this.updatePhysicsOnly();
      this.updateParticles();
      this.updateCallouts();
      this.updateCamera();
      if (this.phaseTimer <= 0 && !this.matchFinished) {
        const p1WonMatch = this.fighters[0].wins >= 2;
        const p2WonMatch = this.fighters[1].wins >= 2;
        if (p1WonMatch || p2WonMatch) {
          this.matchFinished = true;
          const winnerSlot: 0 | 1 = p1WonMatch ? 0 : 1;
          const winner = this.fighters[winnerSlot];
          const vitalityBonus = Math.round((winner.hp / winner.maxHp) * 10000);
          const timeBonus = Math.ceil(this.timerFrames / 60) * 100;
          if (winnerSlot === 0) {
            this.fighters[0].score += vitalityBonus + timeBonus;
          }
          this.onMatchEnd({
            winnerSlot,
            p1Id: this.fighters[0].config.id,
            p2Id: this.fighters[1].config.id,
            p1Wins: this.fighters[0].wins,
            p2Wins: this.fighters[1].wins,
            p1Score: this.fighters[0].score,
            vitalityBonus,
            timeBonus,
            perfectRounds: this.perfectRoundsP1,
            stageId: this.stageId,
          });
        } else {
          this.startRound(this.roundNumber + 1);
        }
      }
      return;
    }

    // Determine P2 input (CPU vs Human vs Training dummy)
    let p2Input = p2InputRaw;
    if (this.mode === 'ARCADE' || this.mode === 'VS_CPU') {
      p2Input = this.roundPhase === 'ACTIVE' ? this.computeCpuInput() : emptyInput();
    } else if (this.mode === 'TRAINING') {
      p2Input = emptyInput();
    }

    // Round countdown timer + classic SF2 low-HP / low-time music speedup!
    if (this.roundPhase === 'ACTIVE') {
      const lowHp =
        this.fighters[0].hp / this.fighters[0].maxHp <= 0.25 ||
        this.fighters[1].hp / this.fighters[1].maxHp <= 0.25;
      const lowTime = this.mode !== 'TRAINING' && this.timerFrames <= 20 * 60;
      arcadeSound.setPanicMode(lowHp || lowTime);

      if (this.mode !== 'TRAINING' && this.timerFrames > 0) {
        this.timerFrames--;
        if (this.timerFrames === 0) {
          this.triggerTimeOver();
          return;
        }
      }
    }

    // Training mode auto-heal when idle
    if (this.mode === 'TRAINING') {
      for (const f of this.fighters) {
        if (f.state === 'idle' && f.hp < f.maxHp) {
          f.hp = Math.min(f.maxHp, f.hp + 12);
        }
        if (f.superMeter < 100) {
          f.superMeter = Math.min(100, f.superMeter + 0.45);
        }
      }
    }

    // Update fighters
    const inputs: [InputState, InputState] = [
      this.roundPhase === 'ACTIVE' ? p1Input : emptyInput(),
      this.roundPhase === 'ACTIVE' ? p2Input : emptyInput(),
    ];

    // Update active grapple sequence first (locks both fighters cleanly during overhead slam / piledriver)
    if (this.activeGrapple) {
      this.updateActiveGrapple(inputs);
    }

    this.updateFighter(this.fighters[0], this.fighters[1], inputs[0]);
    this.updateFighter(this.fighters[1], this.fighters[0], inputs[1]);

    // Separate overlapping pushboxes (skipped while locked in a throw animation)
    if (!this.activeGrapple) {
      this.resolvePushboxes();
    }

    // Update projectiles & projectile clashes
    this.updateProjectiles();

    // Resolve melee and projectile hits
    if (this.roundPhase === 'ACTIVE') {
      this.resolveCombatHits();
    }

    // Decay stun meter over time
    for (const f of this.fighters) {
      if (f.stunDecayTimer > 0) {
        f.stunDecayTimer--;
      } else if (f.stunMeter > 0 && f.state !== 'dizzy') {
        f.stunMeter = Math.max(0, f.stunMeter - 0.35);
      }
    }

    if (this.shakeFrames > 0) this.shakeFrames--;
    for (let i = this.groundCraters.length - 1; i >= 0; i--) {
      this.groundCraters[i].life--;
      if (this.groundCraters[i].life <= 0) this.groundCraters.splice(i, 1);
    }
    this.updateParticles();
    this.updateCallouts();
    this.updateCamera();
  }

  private updatePhysicsOnly(): void {
    for (const f of this.fighters) {
      f.stateTimer++;
      if (!f.isGrounded) {
        f.x += f.vx;
        f.y += f.vy;
        f.vy += GRAVITY;
        if (f.y >= GROUND_Y) {
          f.y = GROUND_Y;
          f.vy = 0;
          f.vx *= 0.3;
          f.isGrounded = true;
          this.spawnDust(f.x, GROUND_Y, 6);
        }
      } else {
        f.x += f.vx;
        f.vx *= 0.78;
      }
      f.x = Math.max(STAGE_MARGIN, Math.min(WORLD_WIDTH - STAGE_MARGIN, f.x));
    }
  }

  private updateFighter(f: FighterState, opp: FighterState, input: InputState): void {
    if (f.invulnTimer > 0) f.invulnTimer--;

    // Fade afterimages
    for (let i = f.afterimages.length - 1; i >= 0; i--) {
      f.afterimages[i].alpha -= 0.12;
      if (f.afterimages[i].alpha <= 0) f.afterimages.splice(i, 1);
    }

    // Record directional input history for classic motion detection
    const relDir = getRelativeDir(input, f.facing);
    const lastEntry = f.inputBuffer[f.inputBuffer.length - 1];
    if (!lastEntry || lastEntry.dir !== relDir) {
      f.inputBuffer.push({ dir: relDir, frame: this.tick });
      if (f.inputBuffer.length > 24) f.inputBuffer.shift();
      if (relDir !== 5 && f.slot === 0) {
        f.recentInputsDisplay.push(DIR_GLYPHS[relDir]);
        if (f.recentInputsDisplay.length > 10) f.recentInputsDisplay.shift();
      }
    }

    // Auto-face opponent when grounded and neutral
    if (
      f.isGrounded &&
      (f.state === 'idle' ||
        f.state === 'walk_f' ||
        f.state === 'walk_b' ||
        f.state === 'crouch' ||
        f.state === 'block_stand' ||
        f.state === 'block_crouch')
    ) {
      if (Math.abs(opp.x - f.x) > 8) {
        f.facing = opp.x >= f.x ? 1 : -1;
      }
    }

    // Edge-triggered button presses
    const pressed = {
      lp: input.lp && !f.prevInput.lp,
      hp: input.hp && !f.prevInput.hp,
      lk: input.lk && !f.prevInput.lk,
      hk: input.hk && !f.prevInput.hk,
      sp1: input.sp1 && !f.prevInput.sp1,
      sp2: input.sp2 && !f.prevInput.sp2,
      sp3: input.sp3 && !f.prevInput.sp3,
      superBtn: input.superBtn && !f.prevInput.superBtn,
      throwBtn: input.throwBtn && !f.prevInput.throwBtn,
    };

    if (f.slot === 0) {
      const btnTag = pressed.superBtn
        ? '超必杀'
        : pressed.throwBtn
          ? '摔投'
          : pressed.sp1
            ? '必杀1'
            : pressed.sp2
              ? '必杀2'
              : pressed.sp3
                ? '必杀3'
                : pressed.lp
                  ? '轻拳'
                  : pressed.hp
                    ? '重拳'
                    : pressed.lk
                      ? '轻脚'
                      : pressed.hk
                        ? '重脚'
                        : null;
      if (btnTag) {
        f.recentInputsDisplay.push(btnTag);
        if (f.recentInputsDisplay.length > 10) f.recentInputsDisplay.shift();
      }
    }

    // Track close-range throw input buffer (8 frames) so throws pressed right as recovery/landing ends never drop
    const holdingForward = (f.facing === 1 && input.right) || (f.facing === -1 && input.left);
    const holdingBack = (f.facing === 1 && input.left) || (f.facing === -1 && input.right);
    const lpLkThrow =
      (pressed.lp && (input.lk || pressed.lk)) || (pressed.lk && (input.lp || pressed.lp));
    const dedicatedThrowPress = pressed.throwBtn || lpLkThrow;
    if (dedicatedThrowPress) {
      f.throwBufferTimer = 8;
      f.throwBufferBack = holdingBack;
    } else if (f.throwBufferTimer && f.throwBufferTimer > 0) {
      f.throwBufferTimer--;
    }

    // Fighters locked in an active grapple sequence are driven by updateActiveGrapple()
    if (f.state === 'grabbing' || f.state === 'grabbed') {
      f.throwBufferTimer = 0;
      f.prevInput = { ...input };
      return;
    }

    // Handle locked states first
    if (f.state === 'hitstun' || f.state === 'block_stand' || f.state === 'block_crouch') {
      f.stateTimer--;
      f.x += f.vx;
      f.vx *= 0.84;
      if (!f.isGrounded) {
        f.y += f.vy;
        f.vy += GRAVITY;
        if (f.y >= GROUND_Y) {
          f.y = GROUND_Y;
          f.vy = 0;
          f.isGrounded = true;
          this.spawnDust(f.x, GROUND_Y, 6);
        }
      }
      if (f.stateTimer <= 0) {
        if (f.dizzyTimer > 0) {
          f.state = 'dizzy';
          f.stateTimer = f.dizzyTimer;
          f.dizzyTimer = 0;
          arcadeSound.dizzyChime();
          this.spawnCallout('DIZZY! 眩晕', f.x, f.y - 165, '#FACC15');
        } else {
          f.state = f.isGrounded ? (input.down ? 'crouch' : 'idle') : 'jump';
          f.stateTimer = 0;
        }
      }
      f.prevInput = { ...input };
      f.x = Math.max(STAGE_MARGIN, Math.min(WORLD_WIDTH - STAGE_MARGIN, f.x));
      return;
    }

    if (f.state === 'knockdown' || f.state === 'thrown') {
      if (!f.isGrounded) {
        f.x += f.vx;
        f.y += f.vy;
        f.vy += GRAVITY;
        if (f.y >= GROUND_Y) {
          f.y = GROUND_Y;
          f.vy = 0;
          f.vx *= 0.28;
          f.isGrounded = true;
          f.state = 'knockdown';
          f.stateTimer = 34;
          this.triggerShake(6, 5);
          this.spawnDust(f.x, GROUND_Y, 10);
          arcadeSound.hit(false);
        }
      } else {
        f.x += f.vx;
        f.vx *= 0.78;
        f.stateTimer--;
        if (f.stateTimer <= 0 && f.hp > 0) {
          f.state = 'wakeup';
          f.stateTimer = 14;
          f.invulnTimer = 16;
        }
      }
      f.prevInput = { ...input };
      f.x = Math.max(STAGE_MARGIN, Math.min(WORLD_WIDTH - STAGE_MARGIN, f.x));
      return;
    }

    if (f.state === 'wakeup') {
      f.stateTimer--;
      if (f.stateTimer <= 0) {
        f.state = 'idle';
        f.stateTimer = 0;
      }
      f.prevInput = { ...input };
      return;
    }

    if (f.state === 'dizzy') {
      f.stateTimer--;
      // Mashing buttons reduces dizzy time (classic SF2 mechanic!)
      if (pressed.lp || pressed.hp || pressed.lk || pressed.hk) {
        f.stateTimer -= 5;
      }
      if (f.stateTimer <= 0) {
        f.state = 'idle';
        f.stunMeter = 0;
      }
      f.prevInput = { ...input };
      return;
    }

    // Active Attack execution
    if (f.state === 'attack' && f.activeMove) {
      const move = f.config.moves[f.activeMove];
      f.moveFrame++;

      const throwReach = this.getThrowReach(f);

      // 5-frame Throw Plink / Kara-Cancel Window:
      // Allows J+U pressed 1-5 frames apart (or H during early normal startup) to cleanly become a throw!
      const isEarlyNormal =
        f.isGrounded &&
        f.moveFrame <= 5 &&
        (f.activeMove === 'lp' ||
          f.activeMove === 'lk' ||
          f.activeMove === 'hp' ||
          f.activeMove === 'hk');
      const karaThrow =
        isEarlyNormal &&
        (pressed.throwBtn ||
          (f.activeMove === 'lp' && pressed.lk) ||
          (f.activeMove === 'lk' && pressed.lp));
      if (karaThrow) {
        if (this.canGrappleTarget(f, opp, throwReach)) {
          this.startGrapple(f, opp, holdingBack, false);
          f.prevInput = { ...input };
          return;
        }
        this.startMove(f, 'throw');
        f.prevInput = { ...input };
        return;
      }

      // Active Throw-Reach Lunge: pressing H/J+U slightly out of range steps forward and locks on if it connects!
      if (f.activeMove === 'throw' && f.isGrounded) {
        if (f.moveFrame >= 1 && f.moveFrame <= 5) {
          f.vx = f.facing * 5.6;
        }
        if (f.moveFrame >= 1 && f.moveFrame <= 8 && this.canGrappleTarget(f, opp, throwReach)) {
          this.startGrapple(f, opp, Boolean(f.throwBufferBack || holdingBack), false);
          f.prevInput = { ...input };
          return;
        }
      }

      // Special movement impulses during active startup/active frames
      if (f.moveFrame === move.startup) {
        if (move.moveVx) f.vx = move.moveVx * f.facing;
        if (move.moveVy) {
          f.vy = move.moveVy;
          f.isGrounded = false;
        }
        if (move.spawnsProjectile && !f.projectileSpawned) {
          this.spawnProjectile(f, move);
          f.projectileSpawned = true;
        }
      }

      // Maintain horizontal carry & air-hover on advancing specials (Hurricane Kick, Psycho Crusher, Sumo Headbutt, Rolling Attack, Dash Punches, etc.)
      if (
        (move.carryForward || move.hoverAir) &&
        f.moveFrame >= move.startup &&
        f.moveFrame <= move.startup + move.active
      ) {
        if (move.carryForward && move.moveVx) f.vx = move.moveVx * f.facing;
        if (move.hoverAir && f.y < GROUND_Y - 14) {
          f.vy = Math.min(f.vy, 0.35);
        }
        if (
          (move.visualType === 'hurricane_kick' ||
            move.visualType === 'lariat_spin' ||
            move.visualType === 'torpedo_rush') &&
          f.moveFrame % 7 === 0
        ) {
          arcadeSound.hurricane();
        }
      }

      // Record ghostly afterimages for specials and supers
      if ((move.isSuper || move.isSpecial) && f.moveFrame % 3 === 0) {
        f.afterimages.push({
          x: f.x,
          y: f.y,
          facing: f.facing,
          state: f.state,
          moveId: f.activeMove,
          moveFrame: f.moveFrame,
          alpha: move.isSuper ? 0.95 : 0.6,
          tint: move.isSuper ? '#38BDF8' : f.config.palette.energyPrimary,
        });
      }

      // Physics during attack
      if (!f.isGrounded) {
        f.x += f.vx;
        f.y += f.vy;
        f.vy += GRAVITY;
        if (f.y >= GROUND_Y) {
          f.y = GROUND_Y;
          f.vy = 0;
          f.vx *= 0.35;
          f.isGrounded = true;
          this.spawnDust(f.x, GROUND_Y, 6);
          // Landing cancels aerial normals cleanly
          if (f.activeMove === 'jp' || f.activeMove === 'jk') {
            f.state = 'idle';
            f.activeMove = null;
            f.moveFrame = 0;
          }
        }
      } else {
        f.x += f.vx;
        f.vx *= 0.82;
      }

      // Allow special-canceling normal hits into specials/supers (authentic SF2 combo system!)
      if (!move.isSpecial && f.moveHasHit && f.isGrounded) {
        const cancelMove = this.detectSpecialOrSuper(f, pressed, input);
        if (cancelMove) {
          this.startMove(f, cancelMove);
          f.prevInput = { ...input };
          return;
        }
      }

      const totalFrames = move.startup + move.active + move.recovery;
      if (f.moveFrame >= totalFrames && f.isGrounded) {
        f.state = input.down ? 'crouch' : 'idle';
        f.activeMove = null;
        f.moveFrame = 0;
        f.vx = 0;
      }

      f.x = Math.max(STAGE_MARGIN, Math.min(WORLD_WIDTH - STAGE_MARGIN, f.x));
      f.prevInput = { ...input };
      return;
    }

    // Airborne movement & air attacks
    if (!f.isGrounded) {
      if (pressed.lp || pressed.hp) {
        this.startMove(f, 'jp');
      } else if (pressed.lk || pressed.hk) {
        this.startMove(f, 'jk');
      }
      f.x += f.vx;
      f.y += f.vy;
      f.vy += GRAVITY;
      if (f.y >= GROUND_Y) {
        f.y = GROUND_Y;
        f.vy = 0;
        f.vx = 0;
        f.isGrounded = true;
        f.state = input.down ? 'crouch' : 'idle';
        this.spawnDust(f.x, GROUND_Y, 7);
      }
      f.x = Math.max(STAGE_MARGIN, Math.min(WORLD_WIDTH - STAGE_MARGIN, f.x));
      f.prevInput = { ...input };
      return;
    }

    // Grounded Neutral Priority:
    // 1) Super (Space) & One-button Specials (O/L/P)
    // 2) Close-Range Throw / Grapple (H, J+U, or close ←/→ + K/I) — checked BEFORE motion specials so walking/crouching never steals throws!
    // 3) Classic Arcade Motion Specials (↓↘→ + P, →↓↘ + P, ↓↙← + K)
    // 4) Standard Normals
    const throwReach = this.getThrowReach(f);
    const piledriverReach = 196;

    const shortcutSpecial = this.detectSpecialOrSuper(f, pressed, input, false);
    if (shortcutSpecial) {
      if (
        shortcutSpecial === 'special2' &&
        f.config.id === 'zangief' &&
        this.canGrappleTarget(f, opp, piledriverReach)
      ) {
        this.startGrapple(f, opp, false, true);
        f.prevInput = { ...input };
        return;
      }
      this.startMove(f, shortcutSpecial);
      f.prevInput = { ...input };
      return;
    }

    // Authentic SF2 Close-Range Throw / Grapple System!
    // Supports: H (dedicated throw), J+U (LP+LK grab), OR close-range →/← + K (Heavy Punch) or I (Heavy Kick)!
    const bufferedThrow = Boolean(f.throwBufferTimer && f.throwBufferTimer > 0);
    const directionalCloseThrow =
      (holdingForward || holdingBack) && (pressed.hp || pressed.hk) && !input.down;
    const dedicatedThrow = dedicatedThrowPress || bufferedThrow;

    if ((dedicatedThrow || directionalCloseThrow) && this.canGrappleTarget(f, opp, throwReach)) {
      const useBackThrow = dedicatedThrow
        ? Boolean(holdingBack || f.throwBufferBack)
        : holdingBack;
      this.startGrapple(f, opp, useBackThrow, false);
      f.prevInput = { ...input };
      return;
    }

    // Dedicated throw button (H or J+U) slightly outside instant reach executes a forward-lunging grab attempt
    if (dedicatedThrow) {
      f.throwBufferTimer = 0;
      this.startMove(f, 'throw');
      f.prevInput = { ...input };
      return;
    }

    // Classic Motion-Based Specials (checked after close-range throws)
    const motionSpecial = this.detectSpecialOrSuper(f, pressed, input, true);
    if (motionSpecial) {
      if (
        motionSpecial === 'special2' &&
        f.config.id === 'zangief' &&
        this.canGrappleTarget(f, opp, piledriverReach)
      ) {
        this.startGrapple(f, opp, false, true);
        f.prevInput = { ...input };
        return;
      }
      this.startMove(f, motionSpecial);
      f.prevInput = { ...input };
      return;
    }

    // Standard Normal Attacks
    if (pressed.lp) {
      this.startMove(f, input.down ? 'clp' : 'lp');
      f.prevInput = { ...input };
      return;
    }
    if (pressed.hp) {
      this.startMove(f, input.down ? 'chp' : 'hp');
      f.prevInput = { ...input };
      return;
    }
    if (pressed.lk) {
      this.startMove(f, input.down ? 'clk' : 'lk');
      f.prevInput = { ...input };
      return;
    }
    if (pressed.hk) {
      this.startMove(f, input.down ? 'chk' : 'hk');
      f.prevInput = { ...input };
      return;
    }

    // Grounded Movement: Jump / Crouch / Walk
    if (input.up) {
      f.isGrounded = false;
      f.vy = f.config.jumpVelocity;
      const moveDir = input.right ? 1 : input.left ? -1 : 0;
      f.vx = moveDir * f.config.jumpHorizontalSpeed;
      f.state = 'jump';
      f.stateTimer = 0;
      this.spawnDust(f.x, GROUND_Y, 8);
      arcadeSound.whoosh(false);
    } else if (input.down) {
      f.state = 'crouch';
      f.vx = 0;
    } else if (input.right || input.left) {
      const movingRight = input.right && !input.left;
      const dir = movingRight ? 1 : -1;
      const isForward = dir === f.facing;
      f.vx = dir * (isForward ? f.config.walkForwardSpeed : f.config.walkBackwardSpeed);
      f.x += f.vx;
      f.state = isForward ? 'walk_f' : 'walk_b';
    } else {
      f.vx = 0;
      f.state = 'idle';
    }

    f.x = Math.max(STAGE_MARGIN, Math.min(WORLD_WIDTH - STAGE_MARGIN, f.x));
    f.prevInput = { ...input };
  }

  private getThrowReach(f: FighterState): number {
    if (f.config.id === 'zangief') return 182;
    if (f.config.id === 'honda' || f.config.id === 'blanka' || f.config.id === 'sagat') return 164;
    return 152;
  }

  private canGrappleTarget(attacker: FighterState, defender: FighterState, maxReach: number): boolean {
    if (this.activeGrapple) return false;
    if (!attacker.isGrounded) return false;
    if (!defender.isGrounded && defender.y < GROUND_Y - 34) return false;
    if (defender.invulnTimer > 0) return false;
    if (
      defender.state === 'knockdown' ||
      defender.state === 'thrown' ||
      defender.state === 'wakeup' ||
      defender.state === 'defeat' ||
      defender.state === 'grabbing' ||
      defender.state === 'grabbed'
    ) {
      return false;
    }
    return Math.abs(defender.x - attacker.x) <= maxReach;
  }

  private clearGrabVisuals(f: FighterState): void {
    f.grabVisualAngle = undefined;
    f.grabSpinX = undefined;
    f.grabOffsetX = undefined;
    f.grabOffsetY = undefined;
    f.grabScaleX = undefined;
    f.grabScaleY = undefined;
    f.grabPose = undefined;
  }

  private startGrapple(
    attacker: FighterState,
    defender: FighterState,
    isBackThrow: boolean,
    isPiledriver: boolean
  ): void {
    const names = FIGHTER_THROW_NAMES[attacker.config.id];
    const throwName = isPiledriver ? '螺旋打桩机!' : isBackThrow ? names.back : names.fwd;
    const baseThrowDmg = attacker.config.moves.throw.damage;
    const damage = isPiledriver ? attacker.config.moves.special2.damage : baseThrowDmg;
    const stun = isPiledriver ? 34 : 24;

    const powerSlamFighters = new Set(['honda', 'blanka', 'zangief', 'balrog', 'sagat', 'bison']);
    const style: GrappleStyle = isPiledriver
      ? 'piledriver'
      : isBackThrow
        ? 'back_suplex'
        : powerSlamFighters.has(attacker.config.id)
          ? 'power_slam'
          : 'shoulder_throw';

    // Throw landing direction: forward throw slams in front of attacker; back throw flips over to the opposite side!
    const direction: 1 | -1 = isBackThrow ? ((attacker.facing * -1) as 1 | -1) : attacker.facing;
    const slamDist =
      style === 'piledriver'
        ? 64
        : style === 'back_suplex'
          ? 166
          : style === 'power_slam'
            ? 146
            : 158;
    const slamX = Math.max(
      STAGE_MARGIN + 24,
      Math.min(WORLD_WIDTH - STAGE_MARGIN - 24, attacker.x + direction * slamDist)
    );

    const clinchEndFrame = style === 'piledriver' ? 10 : 12;
    const slamFrame =
      style === 'piledriver' ? 36 : style === 'back_suplex' ? 33 : 32;
    const totalFrames = slamFrame + 9;

    attacker.state = 'grabbing';
    attacker.activeMove = isPiledriver ? 'special2' : 'throw';
    attacker.moveFrame = 0;
    attacker.vx = 0;
    attacker.vy = 0;
    attacker.invulnTimer = totalFrames + 2;
    attacker.grabVisualAngle = 0.14;
    attacker.grabSpinX = 1;
    attacker.grabOffsetX = 10;
    attacker.grabOffsetY = 10;
    attacker.grabScaleX = 1.1;
    attacker.grabScaleY = 0.88;
    attacker.grabPose = 'punch';
    attacker.throwBufferTimer = 0;

    defender.state = 'grabbed';
    defender.activeMove = null;
    defender.throwBufferTimer = 0;
    defender.vx = 0;
    defender.vy = 0;
    defender.stateTimer = 0;
    defender.dizzyTimer = 0;
    defender.stunMeter = Math.min(100, defender.stunMeter);
    defender.grabVisualAngle = -0.22 * attacker.facing * defender.facing;
    defender.grabSpinX = 1;
    defender.grabOffsetX = 0;
    defender.grabOffsetY = 0;
    defender.grabScaleX = 1;
    defender.grabScaleY = 0.96;
    defender.grabPose = 'idle';
    defender.x = Math.max(
      STAGE_MARGIN,
      Math.min(WORLD_WIDTH - STAGE_MARGIN, attacker.x + attacker.facing * 38)
    );
    defender.y = GROUND_Y;

    this.activeGrapple = {
      attackerSlot: attacker.slot,
      defenderSlot: defender.slot,
      style,
      frame: 0,
      clinchEndFrame,
      slamFrame,
      totalFrames,
      direction,
      isBackThrow,
      isPiledriver,
      damage,
      stun,
      throwName,
      originX: attacker.x,
      slamX,
      arcPoints: [],
      techable: !isPiledriver,
      impactApplied: false,
    };

    const clinchX = (attacker.x + defender.x) / 2;
    arcadeSound.grab();
    this.hitstopFrames = 4; // Crisp CPS-2 grab-lock freeze so player unmistakably feels the clinch!
    this.triggerShake(5, 4);
    this.spawnRing(clinchX, GROUND_Y - 102, isPiledriver ? '#EF4444' : '#FACC15', true);
    this.spawnHitSparks(clinchX, GROUND_Y - 102, '#FEF08A', 12);
    this.spawnCallout(throwName, attacker.x, GROUND_Y - 176, isPiledriver ? '#EF4444' : '#FACC15');
  }

  private updateActiveGrapple(inputs: [InputState, InputState]): void {
    const g = this.activeGrapple;
    if (!g) return;

    const attacker = this.fighters[g.attackerSlot];
    const defender = this.fighters[g.defenderSlot];
    const defInput = inputs[g.defenderSlot];
    g.frame++;
    attacker.moveFrame = g.frame;

    // Throw Tech (拆投) window during frames 1..9 for standard throws
    if (g.techable && g.frame >= 1 && g.frame <= 9) {
      const isDefenderHuman = defender.slot === 0 || this.mode === 'VS_2P';
      const defThrowPressed =
        isDefenderHuman &&
        ((defInput.throwBtn && !defender.prevInput.throwBtn) ||
          (defInput.lp && !defender.prevInput.lp && defInput.lk) ||
          (defInput.lk && !defender.prevInput.lk && defInput.lp) ||
          ((defInput.left || defInput.right) &&
            ((defInput.hp && !defender.prevInput.hp) || (defInput.hk && !defender.prevInput.hk))));

      // Hard AI occasionally techs throws cleanly
      const aiAutoTech =
        !isDefenderHuman &&
        (this.mode === 'ARCADE' || this.mode === 'VS_CPU') &&
        this.difficulty === 'HARD' &&
        g.frame === 4 &&
        Math.random() < 0.18;

      if (defThrowPressed || aiAutoTech) {
        const pushDir = attacker.x <= defender.x ? 1 : -1;
        attacker.state = 'hitstun';
        attacker.stateTimer = 10;
        attacker.vx = -pushDir * 7.5;
        attacker.activeMove = null;
        this.clearGrabVisuals(attacker);

        defender.state = 'hitstun';
        defender.stateTimer = 10;
        defender.vx = pushDir * 7.5;
        defender.activeMove = null;
        this.clearGrabVisuals(defender);

        const mx = (attacker.x + defender.x) / 2;
        this.spawnRing(mx, GROUND_Y - 104, '#38BDF8', true);
        this.spawnHitSparks(mx, GROUND_Y - 104, '#38BDF8', 14);
        this.spawnCallout('拆投! THROW TECH', mx, GROUND_Y - 168, '#38BDF8');
        arcadeSound.throwTech();
        this.triggerShake(5, 4);
        this.activeGrapple = null;
        return;
      }
    }

    // Helper: set defender rotation using exact world-space clockwise angle (automatically accounts for facing mirror!)
    const setDefenderWorldRot = (worldCW: number) => {
      defender.grabVisualAngle = worldCW * defender.facing;
    };

    if (g.style === 'piledriver') {
      // Zangief Sky-High Spinning Piledriver!
      if (g.frame <= g.clinchEndFrame) {
        const t = g.frame / g.clinchEndFrame;
        const tremor = Math.sin(g.frame * 2.6) * 3;
        attacker.grabPose = 'special';
        attacker.grabOffsetX = 4;
        attacker.grabOffsetY = 12 * (1 - t);
        attacker.grabScaleX = 1.14;
        attacker.grabScaleY = 0.88 + 0.18 * t;
        attacker.grabVisualAngle = -0.1 * t;

        defender.x = attacker.x + attacker.facing * (34 * (1 - t * 0.55)) + tremor;
        defender.y = GROUND_Y - t * 52;
        setDefenderWorldRot(g.direction * t * Math.PI);
      } else if (g.frame < g.slamFrame) {
        const t = (g.frame - g.clinchEndFrame) / (g.slamFrame - g.clinchEndFrame);
        const lift = Math.pow(Math.sin(t * Math.PI), 0.72) * 218;
        const targetX = Math.max(
          STAGE_MARGIN + 32,
          Math.min(WORLD_WIDTH - STAGE_MARGIN - 32, g.originX + (g.slamX - g.originX) * t)
        );
        const spin = Math.cos(g.frame * 0.88);
        const safeSpin = Math.abs(spin) < 0.28 ? (spin >= 0 ? 0.28 : -0.28) : spin;

        attacker.x = targetX;
        attacker.y = GROUND_Y - lift;
        attacker.isGrounded = false;
        attacker.grabPose = 'special';
        attacker.grabOffsetX = 0;
        attacker.grabOffsetY = 0;
        attacker.grabScaleX = 1.12;
        attacker.grabScaleY = 1.04;
        attacker.grabSpinX = safeSpin;
        attacker.grabVisualAngle = 0;

        defender.x = targetX + safeSpin * 16;
        defender.y = GROUND_Y - lift - 26;
        defender.isGrounded = false;
        setDefenderWorldRot(Math.PI);
        defender.grabSpinX = safeSpin;

        g.arcPoints.push({ x: defender.x, y: defender.y - 72 });
        if (g.arcPoints.length > 14) g.arcPoints.shift();

        if (g.frame % 2 === 0) {
          defender.afterimages.push({
            x: defender.x,
            y: defender.y,
            facing: defender.facing,
            state: 'grabbed',
            moveId: null,
            moveFrame: 0,
            alpha: 0.85,
            tint: '#EF4444',
            grabVisualAngle: defender.grabVisualAngle,
            grabSpinX: defender.grabSpinX,
          });
        }
        if (g.frame % 6 === 0) {
          arcadeSound.hurricane();
        }
      }
    } else if (g.style === 'back_suplex') {
      // Dramatic Wrestling German Suplex / Judo Tomoe-Nage Back Throw!
      if (g.frame <= g.clinchEndFrame) {
        const t = g.frame / g.clinchEndFrame;
        const tremor = Math.sin(g.frame * 2.5) * 3.5;
        attacker.grabPose = 'punch';
        attacker.grabOffsetX = 14 - 8 * t;
        attacker.grabOffsetY = 12 * t;
        attacker.grabScaleX = 1.12;
        attacker.grabScaleY = 0.86;
        attacker.grabVisualAngle = 0.16 - 0.28 * t;

        defender.x = Math.max(
          STAGE_MARGIN,
          Math.min(WORLD_WIDTH - STAGE_MARGIN, g.originX + attacker.facing * (38 - 14 * t) + tremor)
        );
        defender.y = GROUND_Y - 12 * t;
        setDefenderWorldRot(-g.direction * (0.18 + 0.14 * t));
      } else if (g.frame < g.slamFrame) {
        const arcTotal = g.slamFrame - g.clinchEndFrame; // 21 frames
        const elapsed = g.frame - g.clinchEndFrame;
        const liftFrames = 12;
        const startX = g.originX + attacker.facing * 24;
        const apexX = g.originX + g.direction * 46;

        if (elapsed <= liftFrames) {
          // Phase 2A: Deep Backward Arch & High Overhead Hoist!
          const u = elapsed / liftFrames;
          const easeOut = 1 - (1 - u) * (1 - u);
          attacker.grabPose = 'special';
          attacker.grabOffsetX = -20 * easeOut;
          attacker.grabOffsetY = 18 * easeOut;
          attacker.grabScaleX = 1.1;
          attacker.grabScaleY = 0.92;
          attacker.grabVisualAngle = -0.12 - 0.58 * easeOut;

          defender.x = startX + (apexX - startX) * easeOut;
          defender.y = GROUND_Y - 12 - 178 * Math.sin(easeOut * Math.PI * 0.52);
          defender.isGrounded = false;
          setDefenderWorldRot(g.direction * (0.15 + easeOut * Math.PI * 0.92));
        } else {
          // Phase 2B: Explosive Suplex Whip-Down Crash!
          const u = (elapsed - liftFrames) / (arcTotal - liftFrames);
          const easeIn = u * u;
          attacker.grabPose = 'special';
          attacker.grabOffsetX = -20 + 8 * easeIn;
          attacker.grabOffsetY = 18 - 6 * easeIn;
          attacker.grabScaleX = 1.12;
          attacker.grabScaleY = 0.9;
          attacker.grabVisualAngle = -0.7 + 0.36 * easeIn;

          defender.x = apexX + (g.slamX - apexX) * u;
          defender.y = GROUND_Y - 190 * (1 - easeIn) - 10 * easeIn;
          defender.isGrounded = false;
          setDefenderWorldRot(g.direction * (Math.PI * 1.07 + easeIn * Math.PI * 0.42));
        }

        g.arcPoints.push({ x: defender.x, y: defender.y - 74 });
        if (g.arcPoints.length > 14) g.arcPoints.shift();

        if (elapsed === 2) arcadeSound.whoosh(true);
        if (g.frame % 2 === 0) {
          defender.afterimages.push({
            x: defender.x,
            y: defender.y,
            facing: defender.facing,
            state: 'grabbed',
            moveId: null,
            moveFrame: 0,
            alpha: 0.85,
            tint: '#F59E0B',
            grabVisualAngle: defender.grabVisualAngle,
            grabSpinX: 1,
          });
        }
      }
    } else if (g.style === 'power_slam') {
      // Heavy Grappler High Overhead Press-Lift + Meteor Slam!
      if (g.frame <= g.clinchEndFrame) {
        const t = g.frame / g.clinchEndFrame;
        const tremor = Math.sin(g.frame * 2.8) * 4;
        attacker.grabPose = 'punch';
        attacker.grabOffsetX = 12;
        attacker.grabOffsetY = 14 * t;
        attacker.grabScaleX = 1.16;
        attacker.grabScaleY = 0.84;
        attacker.grabVisualAngle = 0.16 * t;

        defender.x = Math.max(
          STAGE_MARGIN,
          Math.min(WORLD_WIDTH - STAGE_MARGIN, g.originX + attacker.facing * (38 - 10 * t) + tremor)
        );
        defender.y = GROUND_Y - 18 * t;
        setDefenderWorldRot(g.direction * 0.25 * t);
      } else if (g.frame < g.slamFrame) {
        const elapsed = g.frame - g.clinchEndFrame; // 1..19
        const liftEnd = 8;
        const hangEnd = 13;
        const startX = g.originX + attacker.facing * 28;
        const apexX = g.originX + attacker.facing * 18;

        if (elapsed <= liftEnd) {
          // Hoist straight up HIGH overhead!
          const u = elapsed / liftEnd;
          const easeOut = 1 - (1 - u) * (1 - u);
          attacker.grabPose = 'special';
          attacker.grabOffsetX = 12 - 6 * easeOut;
          attacker.grabOffsetY = 14 * (1 - easeOut);
          attacker.grabScaleX = 1.08;
          attacker.grabScaleY = 0.86 + 0.28 * easeOut;
          attacker.grabVisualAngle = 0.16 - 0.28 * easeOut;

          defender.x = startX + (apexX - startX) * easeOut;
          defender.y = GROUND_Y - 18 - 178 * easeOut;
          defender.isGrounded = false;
          setDefenderWorldRot(g.direction * (0.25 + easeOut * (Math.PI * 0.52 - 0.25)));
          if (elapsed === 2) arcadeSound.whoosh(true);
        } else if (elapsed <= hangEnd) {
          // Dramatic Power-Press Overhead Hang!
          const tremor = Math.sin(g.frame * 2.4) * 2.5;
          attacker.grabPose = 'special';
          attacker.grabOffsetX = 6;
          attacker.grabOffsetY = 0;
          attacker.grabScaleX = 1.08;
          attacker.grabScaleY = 1.14;
          attacker.grabVisualAngle = -0.14;

          defender.x = apexX + tremor;
          defender.y = GROUND_Y - 198 + Math.sin(g.frame * 1.4) * 2;
          defender.isGrounded = false;
          setDefenderWorldRot(g.direction * Math.PI * 0.54);
        } else {
          // Explosive Meteor Slam straight down into the earth!
          const u = (elapsed - hangEnd) / (g.slamFrame - g.clinchEndFrame - hangEnd);
          const easeIn = u * u;
          attacker.y = GROUND_Y - Math.sin(u * Math.PI) * 34;
          attacker.isGrounded = false;
          attacker.grabPose = 'punch';
          attacker.grabOffsetX = 6 + 26 * easeIn;
          attacker.grabOffsetY = 10 * easeIn;
          attacker.grabScaleX = 1.18;
          attacker.grabScaleY = 1.14 - 0.3 * easeIn;
          attacker.grabVisualAngle = -0.14 + 0.56 * easeIn;

          defender.x = apexX + (g.slamX - apexX) * u;
          defender.y = GROUND_Y - 198 * (1 - easeIn) - 10 * easeIn;
          defender.isGrounded = false;
          setDefenderWorldRot(g.direction * (Math.PI * 0.54 + easeIn * Math.PI * 0.68));
          if (elapsed === hangEnd + 1) arcadeSound.whoosh(true);
        }

        g.arcPoints.push({ x: defender.x, y: defender.y - 72 });
        if (g.arcPoints.length > 14) g.arcPoints.shift();

        if (g.frame % 2 === 0) {
          defender.afterimages.push({
            x: defender.x,
            y: defender.y,
            facing: defender.facing,
            state: 'grabbed',
            moveId: null,
            moveFrame: 0,
            alpha: 0.85,
            tint: '#EF4444',
            grabVisualAngle: defender.grabVisualAngle,
            grabSpinX: 1,
          });
        }
      }
    } else {
      // Classic SF2 Judo Overhead Shoulder Throw!
      if (g.frame <= g.clinchEndFrame) {
        // Phase 1: Collar Clinch & Low Hip Load
        const t = g.frame / g.clinchEndFrame;
        const tremor = Math.sin(g.frame * 2.6) * 3.5;
        attacker.grabPose = 'punch';
        attacker.grabOffsetX = 12;
        attacker.grabOffsetY = 12 * t;
        attacker.grabScaleX = 1.12;
        attacker.grabScaleY = 0.86;
        attacker.grabVisualAngle = 0.14 * t;

        defender.x = Math.max(
          STAGE_MARGIN,
          Math.min(WORLD_WIDTH - STAGE_MARGIN, g.originX + attacker.facing * (38 - 12 * t) + tremor)
        );
        defender.y = GROUND_Y - 10 * t;
        setDefenderWorldRot(-g.direction * 0.24 * t);
      } else if (g.frame < g.slamFrame) {
        const arcTotal = g.slamFrame - g.clinchEndFrame; // 20 frames
        const elapsed = g.frame - g.clinchEndFrame;
        const liftFrames = 10;
        const startX = g.originX + attacker.facing * 26;
        const apexX = g.originX + attacker.facing * 14;

        if (elapsed <= liftFrames) {
          // Phase 2A: Hoist opponent cleanly over shoulder/head!
          const u = elapsed / liftFrames;
          const easeOut = 1 - (1 - u) * (1 - u);
          attacker.grabPose = 'special';
          attacker.grabOffsetX = 12 - 6 * easeOut;
          attacker.grabOffsetY = 12 * (1 - easeOut);
          attacker.grabScaleX = 1.06;
          attacker.grabScaleY = 0.88 + 0.2 * easeOut;
          attacker.grabVisualAngle = 0.14 - 0.34 * easeOut;

          defender.x = startX + (apexX - startX) * easeOut;
          defender.y = GROUND_Y - 10 - 166 * Math.sin(easeOut * Math.PI * 0.5);
          defender.isGrounded = false;
          setDefenderWorldRot(g.direction * (-0.2 + easeOut * (Math.PI * 0.72 + 0.2)));
          if (elapsed === 2) arcadeSound.whoosh(true);
        } else {
          // Phase 2B: Whip-Slam Downward Crash!
          const u = (elapsed - liftFrames) / (arcTotal - liftFrames);
          const easeIn = u * u;
          attacker.grabPose = 'punch';
          attacker.grabOffsetX = 6 + 26 * easeIn;
          attacker.grabOffsetY = 12 * easeIn;
          attacker.grabScaleX = 1.16;
          attacker.grabScaleY = 1.08 - 0.22 * easeIn;
          attacker.grabVisualAngle = -0.2 + 0.58 * easeIn;

          defender.x = apexX + (g.slamX - apexX) * u;
          defender.y = GROUND_Y - 176 * (1 - easeIn) - 10 * easeIn;
          defender.isGrounded = false;
          setDefenderWorldRot(g.direction * (Math.PI * 0.72 + easeIn * Math.PI * 0.72));
        }

        g.arcPoints.push({ x: defender.x, y: defender.y - 72 });
        if (g.arcPoints.length > 14) g.arcPoints.shift();

        if (g.frame % 2 === 0) {
          defender.afterimages.push({
            x: defender.x,
            y: defender.y,
            facing: defender.facing,
            state: 'grabbed',
            moveId: null,
            moveFrame: 0,
            alpha: 0.82,
            tint: '#FACC15',
            grabVisualAngle: defender.grabVisualAngle,
            grabSpinX: 1,
          });
        }
      }
    }

    // Slam Impact Frame!
    if (g.frame === g.slamFrame && !g.impactApplied) {
      g.impactApplied = true;
      attacker.y = GROUND_Y;
      attacker.isGrounded = true;
      attacker.grabSpinX = 1;

      // Hold a fierce slam follow-through stance during recovery frames
      attacker.grabPose = g.isPiledriver ? 'special' : 'punch';
      attacker.grabOffsetX = g.isBackThrow ? -10 : 26;
      attacker.grabOffsetY = 10;
      attacker.grabScaleX = 1.14;
      attacker.grabScaleY = 0.88;
      attacker.grabVisualAngle = g.isBackThrow ? -0.3 : 0.36;

      defender.x = g.slamX;
      defender.y = GROUND_Y;
      this.clearGrabVisuals(defender);
      defender.hitFlash = 10;

      // Apply damage, stun, meter & score!
      defender.hp = Math.max(0, defender.hp - g.damage);
      defender.stunMeter = Math.min(100, defender.stunMeter + g.stun);
      defender.stunDecayTimer = 110;
      if (defender.stunMeter >= 100 && defender.hp > 0) {
        defender.dizzyTimer = 110;
        defender.stunMeter = 0;
      }

      attacker.superMeter = Math.min(100, attacker.superMeter + (g.isPiledriver ? 18 : 14));
      defender.superMeter = Math.min(100, defender.superMeter + 9);
      attacker.score += g.isPiledriver ? 1400 : 900;

      // Face newly thrown opponent on back throws
      if (g.isBackThrow) {
        attacker.facing = g.direction;
        attacker.grabVisualAngle = 0.24;
        attacker.grabOffsetX = 14;
      }

      // Cracked ground crater etched right where opponent slammed!
      const isHeavySlam = g.isPiledriver || g.style === 'power_slam';
      this.groundCraters.push({
        x: g.slamX,
        radius: g.isPiledriver ? 98 : isHeavySlam ? 84 : 72,
        life: 190,
        maxLife: 190,
        heavy: isHeavySlam,
      });

      // Seismic impact visuals & sound
      arcadeSound.slam();
      this.triggerShake(g.isPiledriver ? 20 : isHeavySlam ? 16 : 14, g.isPiledriver ? 15 : 11);
      this.hitstopFrames = g.isPiledriver ? 15 : isHeavySlam ? 12 : 11;
      const sparkColor = isHeavySlam ? '#EF4444' : '#FACC15';
      this.spawnHitSparks(g.slamX, GROUND_Y - 18, sparkColor, 28);
      this.spawnRing(g.slamX, GROUND_Y - 10, sparkColor, true);
      this.spawnRing(g.slamX, GROUND_Y - 18, '#FFFFFF', false);
      this.spawnDust(g.slamX, GROUND_Y, 24);

      if (defender.hp <= 0) {
        defender.state = 'thrown';
        defender.isGrounded = false;
        defender.vy = -9.6;
        defender.vx = g.direction * 5.6;
        this.triggerKO(attacker, defender, g.direction);
      } else {
        // Bounce defender hard off the cracked earth into thrown -> knockdown -> wakeup cycle
        defender.state = 'thrown';
        defender.isGrounded = false;
        defender.vy = g.isPiledriver ? -10.5 : isHeavySlam ? -9.6 : -8.6;
        defender.vx = g.direction * (g.isPiledriver ? 5.8 : 4.6);
        defender.stateTimer = 0;
      }
    }

    // Smoothly ease attacker follow-through back to standing after slam
    if (g.frame > g.slamFrame && g.frame < g.totalFrames) {
      const u = (g.frame - g.slamFrame) / Math.max(1, g.totalFrames - g.slamFrame);
      attacker.grabOffsetX = (attacker.grabOffsetX ?? 0) * (1 - u * 0.25);
      attacker.grabOffsetY = (attacker.grabOffsetY ?? 0) * (1 - u * 0.25);
      attacker.grabVisualAngle = (attacker.grabVisualAngle ?? 0) * (1 - u * 0.25);
      attacker.grabScaleX = 1 + ((attacker.grabScaleX ?? 1) - 1) * (1 - u * 0.25);
      attacker.grabScaleY = 1 + ((attacker.grabScaleY ?? 1) - 1) * (1 - u * 0.25);
    }

    // End attacker follow-through cleanly
    if (g.frame >= g.totalFrames) {
      attacker.state = 'idle';
      attacker.activeMove = null;
      attacker.moveFrame = 0;
      this.clearGrabVisuals(attacker);
      this.activeGrapple = null;
    }
  }

  private hasMotionSequence(f: FighterState, sequence: number[], windowFrames = 20): boolean {
    const minFrame = this.tick - windowFrames;
    let seqIdx = 0;
    for (let i = 0; i < f.inputBuffer.length; i++) {
      const entry = f.inputBuffer[i];
      if (entry.frame < minFrame) continue;
      if (entry.dir === sequence[seqIdx]) {
        seqIdx++;
        if (seqIdx === sequence.length) return true;
      }
    }
    return false;
  }

  private detectSpecialOrSuper(
    f: FighterState,
    pressed: Record<string, boolean>,
    input: InputState,
    includeMotionSpecials = true
  ): MoveId | null {
    // Super Combo via Space/Super key when gauge is 100%
    if (pressed.superBtn && f.superMeter >= 100) {
      return 'super';
    }

    // Ergonomic one-button special shortcuts (O / L / P)
    if (pressed.sp2) return 'special2';
    if (pressed.sp3) return 'special3';
    if (pressed.sp1) {
      if (input.up) return 'special2';
      return 'special1';
    }

    if (!includeMotionSpecials) return null;

    // Classic Arcade Motion Inputs!
    const punchPressed = pressed.lp || pressed.hp;
    const kickPressed = pressed.lk || pressed.hk;

    const kickSpecial2Fighters = new Set(['chunli', 'guile', 'vega', 'bison']);

    if (punchPressed) {
      // Shoryuken / Piledriver / Headbutt / Flame DP motion: → ↓ ↘ (6, 2, 3)
      if (this.hasMotionSequence(f, [6, 2, 3], 22)) {
        return kickSpecial2Fighters.has(f.config.id) ? 'special1' : 'special2';
      }
      // Hadouken / Tiger Shot / Psycho Crusher / Slap QCF motion: ↓ ↘ → (2, 3, 6) or forgiving (2, 6)
      if (this.hasMotionSequence(f, [2, 3, 6], 20) || this.hasMotionSequence(f, [2, 6], 14)) {
        return 'special1';
      }
    }

    if (kickPressed) {
      // Flash Kick / Lightning Legs / Scarlet Terror / Scissor Kick: → ↓ ↘ + K or ↓ ↘ → + K
      if (
        this.hasMotionSequence(f, [6, 2, 3], 22) ||
        this.hasMotionSequence(f, [2, 3, 6], 18)
      ) {
        return kickSpecial2Fighters.has(f.config.id) ? 'special2' : 'special3';
      }
      // Hurricane Kick / Spinning Bird / Tiger Knee / Head Press: ↓ ↙ ← (2, 1, 4) or (2, 4)
      if (this.hasMotionSequence(f, [2, 1, 4], 20) || this.hasMotionSequence(f, [2, 4], 14)) {
        return 'special3';
      }
    }

    return null;
  }

  private startMove(f: FighterState, moveId: MoveId): void {
    const move = f.config.moves[moveId];

    // Prevent spawning two normal fireballs at the exact same moment on screen
    if (move.spawnsProjectile && !move.isSuper) {
      const hasActiveProj = this.projectiles.some((p) => p.ownerSlot === f.slot && !p.isSuper);
      if (hasActiveProj) {
        // Fallback to heavy punch cleanly so button press always responds
        moveId = 'hp';
      }
    }

    const activeMoveDef = f.config.moves[moveId];
    f.state = 'attack';
    f.activeMove = moveId;
    f.moveFrame = 0;
    f.moveHasHit = false;
    f.moveHitCount = 0;
    f.moveLastHitFrame = -100;
    f.projectileSpawned = false;
    f.vx = f.isGrounded ? 0 : f.vx;

    if (activeMoveDef.invulnFrames) {
      f.invulnTimer = Math.max(f.invulnTimer, activeMoveDef.invulnFrames);
    }

    // Meter gain for special moves; spend 100% for Super Combo!
    if (activeMoveDef.isSuper) {
      f.superMeter = 0;
      this.superFreezeFrames = 24;
      this.superFlashSlot = f.slot;
      this.triggerShake(10, 7);
      arcadeSound.superFlash();
      this.spawnCallout(activeMoveDef.name, f.x, f.y - 165, '#38BDF8');
      this.spawnRing(f.x, f.y - 95, '#38BDF8', true);
    } else if (activeMoveDef.isSpecial) {
      f.superMeter = Math.min(100, f.superMeter + 7);
      if (moveId === 'special1') {
        arcadeSound.fireball();
        this.spawnCallout(activeMoveDef.name, f.x, f.y - 154, f.config.palette.energyPrimary);
      } else if (moveId === 'special2') {
        arcadeSound.shoryuken();
        this.spawnCallout(activeMoveDef.name, f.x, f.y - 158, '#FACC15');
      } else if (moveId === 'special3') {
        arcadeSound.hurricane();
        this.spawnCallout(activeMoveDef.name, f.x, f.y - 154, f.config.palette.energyPrimary);
      }
    } else {
      arcadeSound.whoosh(moveId === 'hp' || moveId === 'hk' || moveId === 'chk');
    }
  }

  private spawnProjectile(f: FighterState, move: MoveDef): void {
    const spec = move.spawnsProjectile;
    if (!spec) return;
    this.projectiles.push({
      id: this.nextId++,
      ownerSlot: f.slot,
      x: f.x + f.facing * 58,
      y: f.y - 98,
      vx: spec.speed * f.facing,
      radius: spec.radius,
      damage: move.damage,
      chipDamage: move.chipDamage,
      stun: move.stun,
      hitsRemaining: spec.hits,
      hitCooldown: 0,
      color: spec.color,
      coreColor: spec.coreColor,
      style: spec.style,
      life: 160,
      isSuper: Boolean(move.isSuper),
    });
  }

  private getHurtbox(f: FighterState): Box {
    if (f.state === 'crouch' || f.state === 'block_crouch' || f.activeMove === 'clp' || f.activeMove === 'clk' || f.activeMove === 'chk') {
      return { x: f.x - 32, y: f.y - 92, w: 64, h: 92 };
    }
    if (f.state === 'knockdown' || f.state === 'defeat') {
      return { x: f.x - 45, y: f.y - 26, w: 90, h: 26 };
    }
    return { x: f.x - 30, y: f.y - 144, w: 60, h: 144 };
  }

  private getActiveHitbox(f: FighterState): Box | null {
    if (f.state !== 'attack' || !f.activeMove) return null;
    // Throws resolve via real grapple lock-on in updateFighter(), never as a generic punch hitbox
    if (f.activeMove === 'throw') return null;
    const move = f.config.moves[f.activeMove];
    // Projectile moves still have a short melee cast hitbox only if no projectile spawned yet
    if (move.spawnsProjectile) return null;
    if (f.moveFrame < move.startup || f.moveFrame >= move.startup + move.active) return null;

    if (move.multiHitInterval) {
      if (f.moveFrame - f.moveLastHitFrame < move.multiHitInterval) return null;
    } else if (f.moveHasHit) {
      return null;
    }

    const hb = move.hitbox;
    const x = f.facing === 1 ? f.x + hb.offsetX : f.x - hb.offsetX - hb.w;
    const y = f.y + hb.offsetY;
    return { x, y, w: hb.w, h: hb.h };
  }

  private resolvePushboxes(): void {
    const a = this.fighters[0];
    const b = this.fighters[1];

    // Skip pushbox when one fighter jumps clearly over the other
    if (Math.abs(a.y - b.y) > 95) return;

    const minDist = PUSHBOX_HALF_WIDTH * 2;
    const dx = b.x - a.x;
    const dist = Math.abs(dx);
    if (dist < minDist) {
      const overlap = (minDist - dist) / 2;
      const dir = dx === 0 ? (a.facing === 1 ? 1 : -1) : Math.sign(dx);
      a.x -= dir * overlap;
      b.x += dir * overlap;

      a.x = Math.max(STAGE_MARGIN, Math.min(WORLD_WIDTH - STAGE_MARGIN, a.x));
      b.x = Math.max(STAGE_MARGIN, Math.min(WORLD_WIDTH - STAGE_MARGIN, b.x));
    }
  }

  private updateProjectiles(): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx;
      p.life--;
      if (p.hitCooldown > 0) p.hitCooldown--;

      // Trail flame/ki sparks
      if (this.tick % 2 === 0) {
        this.particles.push({
          x: p.x - Math.sign(p.vx) * 14,
          y: p.y + (Math.random() - 0.5) * p.radius,
          vx: -p.vx * 0.18,
          vy: (Math.random() - 0.5) * 1.4,
          size: p.isSuper ? 8 : 5,
          color: p.color,
          alpha: 0.75,
          life: 14,
          maxLife: 14,
          type: 'flame',
        });
      }

      if (p.life <= 0 || p.x < -80 || p.x > WORLD_WIDTH + 80 || p.hitsRemaining <= 0) {
        this.projectiles.splice(i, 1);
      }
    }

    // Classic Fireball-vs-Fireball clash cancellation!
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      for (let j = i - 1; j >= 0; j--) {
        const a = this.projectiles[i];
        const b = this.projectiles[j];
        if (!a || !b || a.ownerSlot === b.ownerSlot) continue;
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (dist < a.radius + b.radius) {
          const mx = (a.x + b.x) / 2;
          const my = (a.y + b.y) / 2;
          this.spawnHitSparks(mx, my, '#FACC15', 14);
          this.spawnRing(mx, my, '#FFFFFF', false);
          arcadeSound.block();
          a.hitsRemaining--;
          b.hitsRemaining--;
          if (a.hitsRemaining <= 0) this.projectiles.splice(i, 1);
          if (b.hitsRemaining <= 0) this.projectiles.splice(j, 1);
          break;
        }
      }
    }
  }

  private resolveCombatHits(): void {
    // 1. Melee attacks
    for (let slot = 0; slot < 2; slot++) {
      const attacker = this.fighters[slot];
      const defender = this.fighters[slot === 0 ? 1 : 0];
      const hitbox = this.getActiveHitbox(attacker);
      if (!hitbox || !attacker.activeMove) continue;
      if (defender.invulnTimer > 0 || defender.state === 'knockdown' || defender.state === 'defeat') continue;

      const hurtbox = this.getHurtbox(defender);
      if (boxesOverlap(hitbox, hurtbox)) {
        const move = attacker.config.moves[attacker.activeMove];
        attacker.moveHasHit = true;
        attacker.moveHitCount++;
        attacker.moveLastHitFrame = attacker.moveFrame;

        const impactX = (Math.max(hitbox.x, hurtbox.x) + Math.min(hitbox.x + hitbox.w, hurtbox.x + hurtbox.w)) / 2;
        const impactY = (Math.max(hitbox.y, hurtbox.y) + Math.min(hitbox.y + hitbox.h, hurtbox.y + hurtbox.h)) / 2;

        this.applyHit(attacker, defender, move, impactX, impactY, false);
      }
    }

    // 2. Projectile hits
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      if (proj.hitCooldown > 0 || proj.hitsRemaining <= 0) continue;
      const attacker = this.fighters[proj.ownerSlot];
      const defender = this.fighters[proj.ownerSlot === 0 ? 1 : 0];
      if (defender.invulnTimer > 0 || defender.state === 'knockdown' || defender.state === 'defeat') continue;

      const projBox: Box = {
        x: proj.x - proj.radius,
        y: proj.y - proj.radius,
        w: proj.radius * 2,
        h: proj.radius * 2,
      };
      const hurtbox = this.getHurtbox(defender);
      if (boxesOverlap(projBox, hurtbox)) {
        const syntheticMove: MoveDef = {
          ...attacker.config.moves[proj.isSuper ? 'super' : 'special1'],
          damage: proj.damage,
          chipDamage: proj.chipDamage,
          stun: proj.stun,
          knockdown: proj.isSuper && proj.hitsRemaining === 1,
          launchVy: proj.isSuper ? -10 : 0,
        };
        this.applyHit(attacker, defender, syntheticMove, proj.x, proj.y, true);
        proj.hitsRemaining--;
        proj.hitCooldown = 6;
        if (proj.hitsRemaining <= 0) {
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private isDefenderBlocking(defender: FighterState, move: MoveDef): boolean {
    if (move.isThrow) return false;
    if (!defender.isGrounded) return false;
    if (
      defender.state !== 'idle' &&
      defender.state !== 'walk_b' &&
      defender.state !== 'crouch' &&
      defender.state !== 'block_stand' &&
      defender.state !== 'block_crouch'
    ) {
      return false;
    }

    const inp = defender.prevInput;
    const holdingBack = (defender.facing === 1 && inp.left) || (defender.facing === -1 && inp.right);
    if (!holdingBack) return false;

    const crouching = inp.down || defender.state === 'crouch' || defender.state === 'block_crouch';
    if (move.hitHeight === 'low' && !crouching) return false;
    if (move.hitHeight === 'high' && crouching) return false;
    return true;
  }

  private applyHit(
    attacker: FighterState,
    defender: FighterState,
    move: MoveDef,
    impactX: number,
    impactY: number,
    isProjectile: boolean
  ): void {
    const blocked = this.isDefenderBlocking(defender, move);
    const pushDir = attacker.x <= defender.x ? 1 : -1;

    if (blocked) {
      // Blocked! Apply chip damage & blue block sparks
      const chip = move.chipDamage;
      defender.hp = Math.max(1, defender.hp - chip);
      defender.state = defender.prevInput.down ? 'block_crouch' : 'block_stand';
      defender.stateTimer = move.blockstun;
      defender.vx = pushDir * (move.pushback * 0.24);
      attacker.superMeter = Math.min(100, attacker.superMeter + 5);
      defender.superMeter = Math.min(100, defender.superMeter + 6);

      // Corner pushback on attacker
      if (!isProjectile && (defender.x <= STAGE_MARGIN + 22 || defender.x >= WORLD_WIDTH - STAGE_MARGIN - 22)) {
        attacker.vx = -pushDir * (move.pushback * 0.22);
      }

      this.hitstopFrames = 5;
      this.spawnBlockSparks(impactX, impactY);
      arcadeSound.block();
      return;
    }

    // Clean Hit!
    const wasInHitstun =
      defender.state === 'hitstun' ||
      defender.state === 'dizzy' ||
      (!defender.isGrounded && defender.comboCount > 0);
    defender.comboCount = wasInHitstun ? defender.comboCount + 1 : 1;
    defender.comboDisplayTimer = 65;

    // Combo damage scaling (classic fighting game fairness)
    const comboScale = Math.max(0.55, 1 - (defender.comboCount - 1) * 0.1);
    const dmg = Math.round(move.damage * comboScale);
    defender.hp = Math.max(0, defender.hp - dmg);
    defender.hitFlash = 8;

    // Score & Super Meter gain
    attacker.score += dmg * 10 + (defender.comboCount > 1 ? defender.comboCount * 250 : 0);
    if (!move.isSuper) {
      attacker.superMeter = Math.min(100, attacker.superMeter + (move.isSpecial ? 9 : 11));
    }
    defender.superMeter = Math.min(100, defender.superMeter + 12);

    // Stun accumulation
    if (defender.state !== 'dizzy' && defender.hp > 0) {
      defender.stunMeter += move.stun;
      defender.stunDecayTimer = 140;
      if (defender.stunMeter >= 100) {
        defender.stunMeter = 0;
        defender.dizzyTimer = 155;
      }
    } else if (defender.state === 'dizzy') {
      defender.dizzyTimer = 0;
    }

    const isHeavy = move.damage >= 90 || Boolean(move.isSpecial) || Boolean(move.isSuper) || Boolean(move.isThrow);
    this.hitstopFrames = move.isSuper ? 10 : isHeavy ? 8 : 4;
    if (isHeavy) {
      this.triggerShake(move.isSuper ? 10 : 6, move.isSuper ? 9 : 5);
    }

    this.spawnHitSparks(impactX, impactY, move.isSuper ? '#38BDF8' : isHeavy ? '#F97316' : '#FACC15', isHeavy ? 16 : 9);
    if (isHeavy) {
      this.spawnRing(impactX, impactY, move.isSuper ? '#38BDF8' : '#FEF08A', false);
    }

    if (defender.comboCount >= 2) {
      this.spawnCallout(`${defender.comboCount} HITS!`, defender.x, defender.y - 160, '#FACC15');
    }

    // Check K.O.!
    if (defender.hp <= 0) {
      if (this.mode === 'TRAINING') {
        defender.hp = defender.maxHp;
      } else {
        this.triggerKO(attacker, defender, pushDir);
        return;
      }
    }

    // Apply Knockdown or Hitstun
    if (move.knockdown || !defender.isGrounded) {
      defender.state = move.isThrow ? 'thrown' : 'knockdown';
      defender.isGrounded = false;
      defender.vy = move.launchVy && move.launchVy < 0 ? move.launchVy : -8.5;
      defender.vx = pushDir * (move.isThrow ? 10.5 : 5.6);
      defender.activeMove = null;
    } else {
      defender.state = 'hitstun';
      defender.stateTimer = move.hitstun;
      defender.activeMove = null;
      defender.vx = pushDir * (move.pushback * 0.28);
      if (!isProjectile && (defender.x <= STAGE_MARGIN + 22 || defender.x >= WORLD_WIDTH - STAGE_MARGIN - 22)) {
        attacker.vx = -pushDir * (move.pushback * 0.22);
      }
    }

    const hitVariant: HitSfxVariant =
      move.visualType === 'electric_shock'
        ? 'electric'
        : move.visualType === 'yoga_flame' ||
            (attacker.config.id === 'ken' && move.visualType === 'dragon_punch') ||
            (isProjectile && (attacker.config.id === 'dhalsim' || attacker.config.id === 'sagat'))
          ? 'fire'
          : attacker.config.id === 'vega' &&
              (move.visualType === 'claw_slash' || move.id === 'lp' || move.id === 'hp')
            ? 'claw'
            : attacker.config.id === 'guile' && (move.isSpecial || move.isSuper)
              ? 'slash'
              : 'normal';

    arcadeSound.hit(isHeavy, hitVariant);
  }

  private triggerKO(winner: FighterState, loser: FighterState, pushDir: number): void {
    loser.hp = 0;
    loser.state = 'knockdown';
    loser.activeMove = null;
    loser.isGrounded = false;
    loser.vx = pushDir * 7.8;
    loser.vy = -11.5;

    this.roundPhase = 'KO_SLOWMO';
    this.phaseTimer = 76;
    this.centerBanner = 'K.O.!';
    this.centerSubBanner = winner.hp === winner.maxHp ? 'PERFECT · 完胜!' : `${winner.config.name} 击倒对手`;
    this.perfectFlag = winner.hp === winner.maxHp;

    this.triggerShake(16, 11);
    this.spawnRing(loser.x, loser.y - 95, '#EF4444', true);
    this.spawnHitSparks(loser.x, loser.y - 95, '#FACC15', 28);
    arcadeSound.setPanicMode(false);
    arcadeSound.koImpact(this.perfectFlag);
  }

  private triggerTimeOver(): void {
    this.roundPhase = 'ROUND_END';
    this.phaseTimer = 120;
    this.centerBanner = 'TIME OVER';
    this.centerSubBanner = '时间到';
    this.finishRound(true);
  }

  private finishRound(fromTimeOver = false): void {
    const p1 = this.fighters[0];
    const p2 = this.fighters[1];
    const p1Pct = p1.hp / p1.maxHp;
    const p2Pct = p2.hp / p2.maxHp;

    this.roundPhase = 'ROUND_END';
    this.phaseTimer = 115;

    if (Math.abs(p1Pct - p2Pct) < 0.001) {
      this.centerBanner = fromTimeOver ? 'DRAW GAME' : 'DOUBLE K.O.';
      this.centerSubBanner = '平局';
      return;
    }

    const winner = p1Pct > p2Pct ? p1 : p2;
    const loser = winner.slot === 0 ? p2 : p1;
    winner.wins++;
    winner.state = 'victory';
    winner.stateTimer = 0;
    winner.activeMove = null;
    winner.vx = 0;

    if (loser.hp <= 0) {
      loser.state = 'defeat';
    } else {
      loser.state = 'idle';
    }

    const isPerfect = winner.hp === winner.maxHp;
    if (isPerfect && winner.slot === 0) {
      this.perfectRoundsP1++;
      p1.score += 10000;
    }

    this.centerBanner = `${winner.config.enName} WINS`;
    this.centerSubBanner = isPerfect ? 'PERFECT! 完美胜利!' : `${winner.config.name} 获胜`;
    if (this.mode === 'VS_2P') {
      arcadeSound.victoryFanfare(isPerfect, winner.slot === 0 ? 'Player One Wins!' : 'Player Two Wins!');
    } else if (winner.slot === 0) {
      arcadeSound.victoryFanfare(isPerfect, 'You Win!');
    } else {
      arcadeSound.defeatFanfare();
    }
  }

  private computeCpuInput(): InputState {
    const cpu = this.fighters[1];
    const player = this.fighters[0];
    const out = emptyInput();

    const dx = player.x - cpu.x;
    const dist = Math.abs(dx);
    const towardLeft = dx < 0;

    const reactionRates: Record<Difficulty, { block: number; antiAir: number; aggression: number; cooldown: number }> = {
      EASY: { block: 0.28, antiAir: 0.16, aggression: 0.35, cooldown: 28 },
      NORMAL: { block: 0.56, antiAir: 0.45, aggression: 0.58, cooldown: 16 },
      HARD: { block: 0.82, antiAir: 0.78, aggression: 0.8, cooldown: 9 },
    };
    const cfg = reactionRates[this.difficulty];

    // React to incoming projectiles
    const incomingProj = this.projectiles.find(
      (p) => p.ownerSlot === 0 && Math.abs(p.x - cpu.x) < 190 && Math.sign(p.vx) === Math.sign(cpu.x - p.x)
    );
    if (incomingProj && cpu.isGrounded) {
      if (Math.abs(incomingProj.x - cpu.x) > 105 && Math.random() < cfg.aggression * 0.22) {
        // Jump forward over fireball!
        out.up = true;
        if (towardLeft) out.left = true;
        else out.right = true;
        return out;
      }
      if (Math.random() < cfg.block) {
        // Hold back to block fireball
        if (towardLeft) out.right = true;
        else out.left = true;
        return out;
      }
    }

    // React to player attacking close
    if (player.state === 'attack' && dist < 175 && Math.random() < cfg.block) {
      if (towardLeft) out.right = true;
      else out.left = true;
      if (player.activeMove === 'chk' || player.activeMove === 'clk') {
        out.down = true;
      }
      return out;
    }

    // Anti-air jump-ins with Shoryuken / Flash Kick / Crouch Fierce!
    if (!player.isGrounded && dist < 165 && player.y < GROUND_Y - 55 && this.aiDecisionCooldown <= 0) {
      if (Math.random() < cfg.antiAir) {
        out.sp2 = true;
        this.aiDecisionCooldown = cfg.cooldown + 10;
        return out;
      }
    }

    // Movement plan persistence
    this.aiPlanTimer--;
    if (this.aiPlanTimer <= 0) {
      const r = Math.random();
      if (dist > 260) {
        this.aiCurrentPlan = r < 0.72 ? 'approach' : 'idle';
      } else if (dist < 110) {
        this.aiCurrentPlan = r < 0.35 ? 'retreat' : r < 0.65 ? 'crouch_guard' : 'approach';
      } else {
        this.aiCurrentPlan = r < 0.45 ? 'approach' : r < 0.7 ? 'retreat' : 'idle';
      }
      this.aiPlanTimer = 18 + Math.floor(Math.random() * 26);
    }

    if (this.aiCurrentPlan === 'approach') {
      if (towardLeft) out.left = true;
      else out.right = true;
    } else if (this.aiCurrentPlan === 'retreat') {
      if (towardLeft) out.right = true;
      else out.left = true;
    } else if (this.aiCurrentPlan === 'crouch_guard') {
      out.down = true;
      if (towardLeft) out.right = true;
      else out.left = true;
    }

    // Offensive decisions
    if (this.aiDecisionCooldown > 0) {
      this.aiDecisionCooldown--;
      return out;
    }

    if (Math.random() < cfg.aggression * 0.24) {
      this.aiDecisionCooldown = cfg.cooldown + Math.floor(Math.random() * 14);

      // Unleash Super Combo when full!
      if (cpu.superMeter >= 100 && dist < 340 && Math.random() < 0.55) {
        out.superBtn = true;
        return out;
      }

      if (dist > 280) {
        // Zoning fireball or advancing spin kick
        if (Math.random() < 0.72) {
          out.sp1 = true;
        } else {
          out.sp3 = true;
        }
      } else if (dist > 140) {
        // Mid-range pokes, sweep, or jump-in
        const pick = Math.random();
        if (pick < 0.25) {
          out.down = true;
          out.hk = true;
        } else if (pick < 0.5) {
          out.hk = true;
        } else if (pick < 0.7) {
          out.sp1 = true;
        } else if (pick < 0.86) {
          out.sp3 = true;
        } else {
          out.up = true;
          if (towardLeft) out.left = true;
          else out.right = true;
        }
      } else {
        // Close-range mixups: jab, heavy punch, throw, sweep, or dragon punch!
        const pick = Math.random();
        if (pick < 0.22) {
          out.lp = true;
        } else if (pick < 0.44) {
          out.hp = true;
        } else if (pick < 0.62) {
          out.down = true;
          out.hk = true;
        } else if (pick < 0.78) {
          out.throwBtn = true;
        } else {
          out.sp2 = true;
        }
      }
    }

    return out;
  }

  private triggerShake(frames: number, magnitude: number): void {
    this.shakeFrames = Math.max(this.shakeFrames, frames);
    this.shakeMagnitude = Math.max(this.shakeMagnitude, magnitude);
  }

  private spawnHitSparks(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 3 + Math.random() * 8.5;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 3.5 + Math.random() * 3.5,
        color: i % 3 === 0 ? '#FFFFFF' : color,
        alpha: 1,
        life: 12 + Math.floor(Math.random() * 10),
        maxLife: 22,
        type: 'spark',
      });
    }
  }

  private spawnBlockSparks(x: number, y: number): void {
    this.spawnRing(x, y, '#38BDF8', false);
    for (let i = 0; i < 10; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2.5 + Math.random() * 5.5;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 3.2,
        color: i % 2 === 0 ? '#E0F2FE' : '#38BDF8',
        alpha: 0.95,
        life: 10 + Math.floor(Math.random() * 8),
        maxLife: 18,
        type: 'block',
      });
    }
  }

  private spawnDust(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 32,
        y: y - 4,
        vx: (Math.random() - 0.5) * 4.2,
        vy: -0.6 - Math.random() * 1.8,
        size: 6 + Math.random() * 5,
        color: '#E2E8F0',
        alpha: 0.55,
        life: 16 + Math.floor(Math.random() * 10),
        maxLife: 26,
        type: 'dust',
      });
    }
  }

  private spawnRing(x: number, y: number, color: string, isKo: boolean): void {
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size: isKo ? 26 : 12,
      color,
      alpha: 0.9,
      life: isKo ? 26 : 14,
      maxLife: isKo ? 26 : 14,
      type: isKo ? 'ko_burst' : 'ring',
    });
  }

  private spawnCallout(text: string, x: number, y: number, color: string): void {
    this.callouts.push({
      id: this.nextId++,
      text,
      x,
      y,
      color,
      life: 44,
      maxLife: 44,
    });
  }

  private updateParticles(): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life--;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
  }

  private updateCallouts(): void {
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.y -= 0.7;
      c.life--;
      if (c.life <= 0) this.callouts.splice(i, 1);
    }
  }

  private updateCamera(): void {
    const midX = (this.fighters[0].x + this.fighters[1].x) / 2;
    const targetCam = Math.max(0, Math.min(WORLD_WIDTH - ARENA_WIDTH, midX - ARENA_WIDTH / 2));
    this.cameraX += (targetCam - this.cameraX) * 0.14;
  }

  public render(ctx: CanvasRenderingContext2D): void {
    const stage = STAGES[this.stageId];
    const isShadow = this.visualTheme === 'shadow_puppet';

    ctx.save();
    if (this.shakeFrames > 0) {
      const sx = (Math.random() - 0.5) * this.shakeMagnitude * 2;
      const sy = (Math.random() - 0.5) * this.shakeMagnitude * 2;
      ctx.translate(sx, sy);
    }

    // 1. Stage Backdrop (Backlit Mulberry-Paper Shadow Screen vs Classic CPS-2 Stage)
    if (isShadow) {
      renderShadowPuppetBackdrop(ctx, this.stageId, this.cameraX, this.tick);
    } else {
      if (this.bgImage && this.bgLoaded) {
        const parallaxX = -(this.cameraX * 0.72);
        ctx.drawImage(this.bgImage, parallaxX, 0, WORLD_WIDTH * 0.96, 540);
      } else {
        const grad = ctx.createLinearGradient(0, 0, 0, 540);
        grad.addColorStop(0, '#1E1B4B');
        grad.addColorStop(0.65, '#9A3412');
        grad.addColorStop(0.75, '#1C1917');
        grad.addColorStop(1, '#0F172A');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, ARENA_WIDTH, 540);
      }

      ctx.fillStyle = stage.ambientTint;
      ctx.fillRect(0, 0, ARENA_WIDTH, 540);
      renderStageAtmosphere(ctx, stage.atmosphereType, this.tick);

      ctx.strokeStyle = stage.floorLineColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y + 6);
      ctx.lineTo(ARENA_WIDTH, GROUND_Y + 6);
      ctx.stroke();
    }

    // Persistent cracked earth craters from heavy throws & piledrivers!
    if (this.groundCraters.length > 0) {
      renderGroundCraters(ctx, this.groundCraters, this.cameraX);
    }

    // Brief dramatic focus vignette behind fighters during active grapple!
    const activeGrappleVisual: GrappleVisual | null = this.activeGrapple
      ? {
          style: this.activeGrapple.style,
          frame: this.activeGrapple.frame,
          clinchEndFrame: this.activeGrapple.clinchEndFrame,
          slamFrame: this.activeGrapple.slamFrame,
          clinchX:
            (this.fighters[this.activeGrapple.attackerSlot].x +
              this.fighters[this.activeGrapple.defenderSlot].x) /
            2,
          clinchY: GROUND_Y - 102,
          slamX: this.activeGrapple.slamX,
          direction: this.activeGrapple.direction,
          arcPoints: this.activeGrapple.arcPoints,
          attackerX: this.fighters[this.activeGrapple.attackerSlot].x,
          attackerY: this.fighters[this.activeGrapple.attackerSlot].y,
          defenderX: this.fighters[this.activeGrapple.defenderSlot].x,
          defenderY: this.fighters[this.activeGrapple.defenderSlot].y,
        }
      : null;

    if (activeGrappleVisual && activeGrappleVisual.frame <= activeGrappleVisual.slamFrame + 3) {
      const dimAlpha =
        activeGrappleVisual.frame <= activeGrappleVisual.clinchEndFrame
          ? 0.24
          : activeGrappleVisual.frame === activeGrappleVisual.slamFrame
            ? 0.32
            : 0.16;
      ctx.fillStyle = isShadow
        ? `rgba(42, 14, 5, ${dimAlpha})`
        : `rgba(2, 6, 23, ${dimAlpha})`;
      ctx.fillRect(0, 0, ARENA_WIDTH, 540);
    }

    // Super Combo cinematic dark flash + Portrait Cut-In!
    if (this.superFreezeFrames > 0) {
      ctx.fillStyle = isShadow ? 'rgba(34, 12, 5, 0.74)' : 'rgba(2, 6, 23, 0.76)';
      ctx.fillRect(0, 0, ARENA_WIDTH, 540);

      if (this.superFlashSlot !== null) {
        const user = this.fighters[this.superFlashSlot];
        const ux = user.x - this.cameraX;
        const uy = user.y - 96;
        ctx.save();
        ctx.strokeStyle = isShadow
          ? 'rgba(232, 168, 56, 0.65)'
          : this.superFlashSlot === 0
            ? 'rgba(56, 189, 248, 0.65)'
            : 'rgba(251, 191, 36, 0.65)';
        ctx.lineWidth = 3;
        for (let i = 0; i < 24; i++) {
          const ang = (i / 24) * Math.PI * 2 + this.tick * 0.08;
          ctx.beginPath();
          ctx.moveTo(ux + Math.cos(ang) * 42, uy + Math.sin(ang) * 42);
          ctx.lineTo(ux + Math.cos(ang) * 480, uy + Math.sin(ang) * 480);
          ctx.stroke();
        }
        ctx.restore();

        renderSuperCutIn(
          ctx,
          user,
          this.portraitImages[this.superFlashSlot],
          this.superFreezeFrames,
          isShadow
        );
      }
    }

    // 2. Render Fighters (grabbed or attacking fighter on top!)
    const f0OnTop =
      this.fighters[0].state === 'grabbed' ||
      (this.fighters[1].state !== 'grabbed' && this.fighters[0].state === 'attack');
    const first = f0OnTop ? this.fighters[1] : this.fighters[0];
    const second = first.slot === 0 ? this.fighters[1] : this.fighters[0];
    renderFighter(ctx, first, this.cameraX, this.tick, stage.rimLightColor, isShadow);
    renderFighter(ctx, second, this.cameraX, this.tick, stage.rimLightColor, isShadow);

    // 2B. Dramatic Grapple VFX
    if (activeGrappleVisual) {
      renderGrappleEffects(ctx, activeGrappleVisual, this.cameraX, this.tick, isShadow);
    }

    // 3. Render Projectiles
    for (const proj of this.projectiles) {
      renderProjectile(ctx, proj, this.cameraX, this.tick, isShadow);
    }

    // 4. Render Particles & Callouts
    renderParticles(ctx, this.particles, this.cameraX, isShadow);
    renderFloatingCallouts(ctx, this.callouts, this.cameraX, isShadow);

    // 5. Outer Framing (Carved Rosewood Shadow Theater Frame vs Classic Arcade Vignette)
    if (isShadow) {
      renderShadowTheaterFrame(ctx, this.tick);
    } else {
      const vig = ctx.createRadialGradient(
        ARENA_WIDTH / 2,
        270,
        280,
        ARENA_WIDTH / 2,
        270,
        580
      );
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(3, 6, 14, 0.42)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, ARENA_WIDTH, 540);
    }

    // 6. Optional Training Mode Hitbox / Hurtbox Debug Viewer
    if (this.showHitboxes) {
      const hurtboxes = [this.getHurtbox(this.fighters[0]), this.getHurtbox(this.fighters[1])];
      const hitboxes: Box[] = [];
      const h0 = this.getActiveHitbox(this.fighters[0]);
      const h1 = this.getActiveHitbox(this.fighters[1]);
      if (h0) hitboxes.push(h0);
      if (h1) hitboxes.push(h1);
      for (const p of this.projectiles) {
        hitboxes.push({ x: p.x - p.radius, y: p.y - p.radius, w: p.radius * 2, h: p.radius * 2 });
      }
      renderDebugBoxes(ctx, hurtboxes, hitboxes, this.cameraX);
    }

    ctx.restore();
  }

  public getHudSnapshot(): HudSnapshot {
    const p1 = this.fighters[0];
    const p2 = this.fighters[1];
    return {
      p1Hp: p1.hp,
      p1DisplayHp: p1.displayHp,
      p1MaxHp: p1.maxHp,
      p1Super: p1.superMeter,
      p1Wins: p1.wins,
      p1Combo: p2.comboCount,
      p1Score: p1.score,
      p1Dizzy: p1.state === 'dizzy',
      p1InputTape: [...p1.recentInputsDisplay],
      p2Hp: p2.hp,
      p2DisplayHp: p2.displayHp,
      p2MaxHp: p2.maxHp,
      p2Super: p2.superMeter,
      p2Wins: p2.wins,
      p2Combo: p1.comboCount,
      p2Score: p2.score,
      p2Dizzy: p2.state === 'dizzy',
      timer: Math.ceil(this.timerFrames / 60),
      roundNumber: this.roundNumber,
      roundPhase: this.roundPhase,
      centerBanner: this.centerBanner,
      centerSubBanner: this.centerSubBanner,
      perfectFlag: this.perfectFlag,
      superFlashSlot: this.superFlashSlot,
    };
  }
}
