export type GameScreen = 'TITLE' | 'CHAR_SELECT' | 'VS_SCREEN' | 'FIGHT' | 'MATCH_END';

export type GameMode = 'ARCADE' | 'VS_CPU' | 'VS_2P' | 'TRAINING';

export type Difficulty = 'EASY' | 'NORMAL' | 'HARD';

export type VisualTheme = 'classic' | 'shadow_puppet';

export type FighterId =
  | 'ryu'
  | 'ken'
  | 'chunli'
  | 'guile'
  | 'honda'
  | 'blanka'
  | 'zangief'
  | 'dhalsim'
  | 'balrog'
  | 'vega'
  | 'sagat'
  | 'bison';

export type StageId = 'suzaku' | 'airbase' | 'market' | 'temple';

export type ActionState =
  | 'idle'
  | 'walk_f'
  | 'walk_b'
  | 'crouch'
  | 'jump'
  | 'block_stand'
  | 'block_crouch'
  | 'hitstun'
  | 'knockdown'
  | 'wakeup'
  | 'dizzy'
  | 'victory'
  | 'defeat'
  | 'attack'
  | 'thrown'
  | 'grabbing'
  | 'grabbed';

export type MoveId =
  | 'lp'
  | 'hp'
  | 'lk'
  | 'hk'
  | 'clp'
  | 'chp'
  | 'clk'
  | 'chk'
  | 'jp'
  | 'jk'
  | 'throw'
  | 'special1'
  | 'special2'
  | 'special3'
  | 'super';

export type HitHeight = 'high' | 'mid' | 'low';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface MoveDef {
  id: MoveId;
  name: string;
  enName: string;
  commandText: string;
  shortcutText?: string;
  startup: number;
  active: number;
  recovery: number;
  damage: number;
  chipDamage: number;
  stun: number;
  hitstun: number;
  blockstun: number;
  pushback: number;
  hitHeight: HitHeight;
  knockdown?: boolean;
  launchVy?: number;
  moveVx?: number;
  moveVy?: number;
  carryForward?: boolean;
  hoverAir?: boolean;
  invulnFrames?: number;
  multiHitInterval?: number;
  isSpecial?: boolean;
  isSuper?: boolean;
  isThrow?: boolean;
  spawnsProjectile?: {
    speed: number;
    color: string;
    coreColor: string;
    style: 'hadouken' | 'flame' | 'kikoken' | 'sonic' | 'super_beam';
    hits: number;
    radius: number;
  };
  hitbox: {
    offsetX: number;
    offsetY: number;
    w: number;
    h: number;
  };
  visualType:
    | 'punch_light'
    | 'punch_heavy'
    | 'kick_light'
    | 'kick_heavy'
    | 'crouch_punch'
    | 'uppercut'
    | 'sweep'
    | 'air_punch'
    | 'air_kick'
    | 'fireball_cast'
    | 'dragon_punch'
    | 'hurricane_kick'
    | 'lightning_legs'
    | 'flash_kick'
    | 'knee_charge'
    | 'throw_slam'
    | 'super_blast'
    | 'sumo_slap'
    | 'torpedo_rush'
    | 'electric_shock'
    | 'lariat_spin'
    | 'yoga_flame'
    | 'dash_punch'
    | 'claw_slash'
    | 'command_grab';
}

export interface FighterPalette {
  skin: string;
  skinShadow: string;
  outfitMain: string;
  outfitShadow: string;
  outfitAccent: string;
  hair: string;
  bandana: string;
  gloves: string;
  belt: string;
  boots: string;
  energyPrimary: string;
  energyCore: string;
}

export interface FighterConfig {
  id: FighterId;
  name: string;
  enName: string;
  country: string;
  countryCode: string;
  title: string;
  isBoss?: boolean;
  homeStage: StageId;
  portraitUrl: string;
  portraitGrid?: { col: 0 | 1; row: 0 | 1 };
  spriteSheetUrl: string;
  spriteLayout: '2x2' | '4x2_top' | '4x2_bottom';
  spriteScaleHeight?: number;
  style: string;
  bio: string;
  winQuotes: string[];
  stats: {
    power: number;
    speed: number;
    technique: number;
    defense: number;
  };
  walkForwardSpeed: number;
  walkBackwardSpeed: number;
  jumpVelocity: number;
  jumpHorizontalSpeed: number;
  maxHp: number;
  palette: FighterPalette;
  moves: Record<MoveId, MoveDef>;
}

export interface StageConfig {
  id: StageId;
  name: string;
  enName: string;
  location: string;
  country: string;
  imageUrl: string;
  mapX: number; // percentage on world map
  mapY: number;
  ambientTint: string;
  rimLightColor: string;
  atmosphereType: 'petals' | 'dust' | 'lanterns' | 'embers';
  floorLineColor: string;
  bgmTempo: number;
  bgmScale: number[];
}

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  lp: boolean;
  hp: boolean;
  lk: boolean;
  hk: boolean;
  sp1: boolean;
  sp2: boolean;
  sp3: boolean;
  superBtn: boolean;
  throwBtn: boolean;
}

export interface InputHistoryEntry {
  dir: number; // numpad notation 1-9 relative to facing
  frame: number;
  btn?: string;
}

export interface Afterimage {
  x: number;
  y: number;
  facing: 1 | -1;
  state: ActionState;
  moveId: MoveId | null;
  moveFrame: number;
  alpha: number;
  tint: string;
  grabVisualAngle?: number;
  grabSpinX?: number;
}

export interface FighterState {
  slot: 0 | 1;
  config: FighterConfig;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  displayHp: number; // trailing red damage bar
  maxHp: number;
  superMeter: number; // 0..100
  stunMeter: number; // 0..100
  stunDecayTimer: number;
  state: ActionState;
  stateTimer: number;
  activeMove: MoveId | null;
  moveFrame: number;
  moveHasHit: boolean;
  moveHitCount: number;
  moveLastHitFrame: number;
  projectileSpawned: boolean;
  hitFlash: number;
  invulnTimer: number;
  comboCount: number; // hits currently being received
  comboDisplayTimer: number;
  dizzyTimer: number;
  wins: number;
  score: number;
  isGrounded: boolean;
  prevInput: InputState;
  inputBuffer: InputHistoryEntry[];
  recentInputsDisplay: string[];
  afterimages: Afterimage[];
  grabVisualAngle?: number;
  grabSpinX?: number;
  grabOffsetX?: number;
  grabOffsetY?: number;
  grabScaleX?: number;
  grabScaleY?: number;
  grabPose?: 'idle' | 'punch' | 'kick' | 'special';
  throwBufferTimer?: number;
  throwBufferBack?: boolean;
}

export type GrappleStyle = 'shoulder_throw' | 'back_suplex' | 'power_slam' | 'piledriver';

export interface GrappleVisual {
  style: GrappleStyle;
  frame: number;
  clinchEndFrame: number;
  slamFrame: number;
  clinchX: number;
  clinchY: number;
  slamX: number;
  direction: 1 | -1;
  arcPoints: { x: number; y: number }[];
  attackerX: number;
  attackerY: number;
  defenderX: number;
  defenderY: number;
}

export interface GroundCrater {
  x: number;
  radius: number;
  life: number;
  maxLife: number;
  heavy: boolean;
}

export interface Projectile {
  id: number;
  ownerSlot: 0 | 1;
  x: number;
  y: number;
  vx: number;
  radius: number;
  damage: number;
  chipDamage: number;
  stun: number;
  hitsRemaining: number;
  hitCooldown: number;
  color: string;
  coreColor: string;
  style: 'hadouken' | 'flame' | 'kikoken' | 'sonic' | 'super_beam';
  life: number;
  isSuper: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  type: 'spark' | 'block' | 'dust' | 'flame' | 'ring' | 'ko_burst';
}

export interface FloatingCallout {
  id: number;
  text: string;
  subtext?: string;
  x: number;
  y: number;
  color: string;
  life: number;
  maxLife: number;
}

export type RoundPhase = 'INTRO' | 'ROUND_CALL' | 'FIGHT_CALL' | 'ACTIVE' | 'KO_SLOWMO' | 'ROUND_END';

export interface HudSnapshot {
  p1Hp: number;
  p1DisplayHp: number;
  p1MaxHp: number;
  p1Super: number;
  p1Wins: number;
  p1Combo: number;
  p1Score: number;
  p1Dizzy: boolean;
  p1InputTape: string[];
  p2Hp: number;
  p2DisplayHp: number;
  p2MaxHp: number;
  p2Super: number;
  p2Wins: number;
  p2Combo: number;
  p2Score: number;
  p2Dizzy: boolean;
  timer: number;
  roundNumber: number;
  roundPhase: RoundPhase;
  centerBanner: string | null;
  centerSubBanner: string | null;
  perfectFlag: boolean;
  superFlashSlot: 0 | 1 | null;
}

export interface MatchResult {
  winnerSlot: 0 | 1;
  p1Id: FighterId;
  p2Id: FighterId;
  p1Wins: number;
  p2Wins: number;
  p1Score: number;
  vitalityBonus: number;
  timeBonus: number;
  perfectRounds: number;
  stageId: StageId;
}
