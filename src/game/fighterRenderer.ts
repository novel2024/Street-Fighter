import { ARENA_HEIGHT, ARENA_WIDTH, GROUND_Y } from './data';
import {
  FighterSpritePack,
  getFighterSpritePack,
  SpritePoseKey,
} from './spriteLoader';
import {
  ActionState,
  Box,
  FighterConfig,
  FighterState,
  FloatingCallout,
  GrappleVisual,
  GroundCrater,
  MoveId,
  Particle,
  Projectile,
} from './types';

interface SpriteAnimTransform {
  pose: SpritePoseKey;
  targetHeight: number;
  offsetX: number;
  offsetY: number;
  scaleX: number;
  scaleY: number;
  rotation: number; // radians around feet pivot (or body center for knockdown)
  rotateAroundCenter?: boolean;
  auraColor?: string;
  groundGlow?: string;
  guardShield?: boolean;
  vfx?:
    | 'punch_flash'
    | 'kick_arc'
    | 'uppercut_flame'
    | 'crescent_flash'
    | 'lightning_fan'
    | 'hurricane_vortex'
    | 'fireball_charge'
    | 'sweep_trail'
    | 'electric_aura'
    | 'claw_arcs'
    | 'yoga_breath'
    | 'torpedo_trail';
}

interface GrabTransformOverride {
  angle?: number;
  spinX?: number;
  offsetX?: number;
  offsetY?: number;
  scaleX?: number;
  scaleY?: number;
  pose?: SpritePoseKey;
}

function resolveSpriteTransform(
  config: FighterConfig,
  state: ActionState,
  moveId: MoveId | null,
  moveFrame: number,
  stateTimer: number,
  tick: number,
  grab?: GrabTransformOverride
): SpriteAnimTransform {
  const fighterId = config.id;
  const energyColor = config.palette.energyPrimary;
  const baseH = config.spriteScaleHeight ?? 176;

  // Subtle martial arts breathing rhythm
  const breath = Math.sin(tick * 0.14);
  const base: SpriteAnimTransform = {
    pose: 'idle',
    targetHeight: baseH,
    offsetX: 0,
    offsetY: 0,
    scaleX: 1 - breath * 0.015,
    scaleY: 1 + breath * 0.022,
    rotation: 0,
  };

  if (state === 'walk_f' || state === 'walk_b') {
    const dir = state === 'walk_f' ? 1 : -1;
    const stride = Math.sin(tick * 0.32);
    const hop = Math.abs(stride) * 6.5;
    return {
      ...base,
      offsetY: -hop,
      scaleX: 1 + Math.abs(stride) * 0.02,
      scaleY: 1 - Math.abs(stride) * 0.025,
      rotation: dir * (0.055 + stride * 0.035),
    };
  }

  if (state === 'crouch') {
    return {
      ...base,
      targetHeight: 172,
      offsetY: 4,
      scaleX: 1.12,
      scaleY: 0.72,
      rotation: 0.05,
    };
  }

  if (state === 'block_stand') {
    return {
      ...base,
      offsetX: -8,
      scaleX: 0.96,
      scaleY: 0.98,
      rotation: -0.1,
      guardShield: true,
    };
  }

  if (state === 'block_crouch') {
    return {
      ...base,
      offsetX: -8,
      offsetY: 4,
      scaleX: 1.08,
      scaleY: 0.72,
      rotation: -0.08,
      guardShield: true,
    };
  }

  if (state === 'jump') {
    return {
      ...base,
      pose: 'idle',
      targetHeight: 170,
      scaleX: 0.94,
      scaleY: 1.04,
      rotation: 0.1,
    };
  }

  if (state === 'hitstun') {
    const jitter = Math.sin(tick * 1.4) * 4;
    return {
      ...base,
      offsetX: -12 + jitter,
      scaleX: 0.95,
      scaleY: 1.02,
      rotation: -0.24,
    };
  }

  if (state === 'dizzy') {
    const sway = Math.sin(tick * 0.22);
    return {
      ...base,
      offsetX: sway * 8,
      rotation: sway * 0.16,
    };
  }

  if (state === 'knockdown' || state === 'defeat' || state === 'thrown') {
    return {
      pose: 'idle',
      targetHeight: 168,
      offsetX: -10,
      offsetY: -32,
      scaleX: 1,
      scaleY: 0.96,
      rotation: -Math.PI * 0.48,
      rotateAroundCenter: true,
    };
  }

  if (state === 'grabbing') {
    const isPiledriver = moveId === 'special2' && fighterId === 'zangief';
    return {
      pose: grab?.pose ?? (isPiledriver ? 'special' : 'punch'),
      targetHeight: baseH + (isPiledriver ? 14 : 6),
      offsetX: grab?.offsetX ?? (isPiledriver ? 0 : 14),
      offsetY: grab?.offsetY ?? 0,
      scaleX: (grab?.spinX ?? 1) * (grab?.scaleX ?? 1.08),
      scaleY: grab?.scaleY ?? 0.96,
      rotation: grab?.angle ?? 0,
      auraColor: isPiledriver ? energyColor : undefined,
      vfx: isPiledriver ? 'hurricane_vortex' : undefined,
    };
  }

  if (state === 'grabbed') {
    return {
      pose: grab?.pose ?? 'idle',
      targetHeight: baseH - 2,
      offsetX: grab?.offsetX ?? 0,
      offsetY: (grab?.offsetY ?? 0) - 8,
      scaleX: (grab?.spinX ?? 1) * (grab?.scaleX ?? 1),
      scaleY: grab?.scaleY ?? 0.98,
      rotation: grab?.angle ?? 0,
      rotateAroundCenter: true,
    };
  }

  if (state === 'wakeup') {
    // Smoothly spring back upright from horizontal knockdown
    const t = Math.max(0, Math.min(1, stateTimer / 14));
    return {
      pose: 'idle',
      targetHeight: 174,
      offsetX: -6 * t,
      offsetY: -12 * t,
      scaleX: 1 + 0.08 * t,
      scaleY: 1 - 0.18 * t,
      rotation: -Math.PI * 0.32 * t,
    };
  }

  if (state === 'victory') {
    const pump = Math.abs(Math.sin(stateTimer * 0.1)) * 7;
    const useIdleVictory =
      fighterId === 'guile' ||
      fighterId === 'honda' ||
      fighterId === 'vega' ||
      fighterId === 'bison';
    return {
      pose: useIdleVictory ? 'idle' : 'special',
      targetHeight: useIdleVictory ? baseH + 6 : baseH + 14,
      offsetX: 0,
      offsetY: -pump,
      scaleX: 1.02,
      scaleY: 1.03,
      rotation: 0,
      auraColor: energyColor,
    };
  }

  // Attack poses driven by genuine Capcom CPS-2 sprite poses + MoveDef visualType
  if (state === 'attack' && moveId) {
    const f = moveFrame;
    const moveDef = config.moves[moveId];
    const vt = moveDef.visualType;

    // 1. Standard Normal Attacks
    switch (moveId) {
      case 'lp': {
        const active = f >= 3 && f <= 9;
        return {
          pose: active ? 'punch' : 'idle',
          targetHeight: baseH,
          offsetX: active ? 14 : f < 3 ? -6 : 4,
          offsetY: 0,
          scaleX: active ? 1.08 : 0.96,
          scaleY: active ? 0.98 : 1.02,
          rotation: active ? 0.05 : -0.03,
          vfx: active ? (fighterId === 'vega' ? 'claw_arcs' : 'punch_flash') : undefined,
        };
      }
      case 'hp': {
        const active = f >= 7 && f <= 15;
        const dhalsimStretch = fighterId === 'dhalsim' && active ? 1.24 : 1.14;
        return {
          pose: f >= 6 ? 'punch' : 'idle',
          targetHeight: baseH + 4,
          offsetX: active ? (fighterId === 'dhalsim' ? 32 : 24) : f < 6 ? -12 : 8,
          offsetY: 0,
          scaleX: active ? dhalsimStretch : 0.94,
          scaleY: active ? 0.96 : 1.02,
          rotation: active ? 0.09 : -0.07,
          vfx: active ? (fighterId === 'vega' ? 'claw_arcs' : 'punch_flash') : undefined,
        };
      }
      case 'clp': {
        const active = f >= 3 && f <= 8;
        return {
          pose: active ? 'punch' : 'idle',
          targetHeight: baseH - 4,
          offsetX: active ? 14 : 0,
          offsetY: 6,
          scaleX: active ? 1.15 : 1.08,
          scaleY: 0.72,
          rotation: 0.06,
          vfx: active ? 'punch_flash' : undefined,
        };
      }
      case 'chp': {
        const active = f >= 6 && f <= 15;
        const useSpecialUpper =
          fighterId === 'ryu' ||
          fighterId === 'ken' ||
          fighterId === 'balrog' ||
          fighterId === 'sagat';
        return {
          pose: f >= 5 ? (useSpecialUpper ? 'special' : 'punch') : 'idle',
          targetHeight: baseH + 14,
          offsetX: active ? 10 : -4,
          offsetY: active ? -8 : 6,
          scaleX: active ? 1.04 : 1.08,
          scaleY: active ? 1.04 : 0.76,
          rotation: active ? -0.14 : 0,
          vfx: active ? 'uppercut_flame' : undefined,
        };
      }
      case 'lk': {
        const active = f >= 4 && f <= 11;
        return {
          pose: active ? 'kick' : 'idle',
          targetHeight: baseH + 2,
          offsetX: active ? 14 : -4,
          offsetY: 0,
          scaleX: active ? 1.06 : 0.97,
          scaleY: 0.98,
          rotation: active ? 0.06 : -0.03,
          vfx: active ? 'kick_arc' : undefined,
        };
      }
      case 'hk': {
        const active = f >= 8 && f <= 17;
        return {
          pose: f >= 7 ? 'kick' : 'idle',
          targetHeight: baseH + 8,
          offsetX: active ? (fighterId === 'dhalsim' ? 28 : 22) : f < 7 ? -10 : 8,
          offsetY: active ? -4 : 0,
          scaleX: active ? (fighterId === 'dhalsim' ? 1.2 : 1.12) : 0.95,
          scaleY: 1.02,
          rotation: active ? -0.04 : 0.05,
          vfx: active ? 'kick_arc' : undefined,
        };
      }
      case 'clk':
      case 'chk': {
        const isSweep = moveId === 'chk';
        const active = f >= (isSweep ? 7 : 4) && f <= (isSweep ? 16 : 10);
        return {
          pose: active ? 'kick' : 'idle',
          targetHeight: baseH - 2,
          offsetX: active ? (isSweep ? 24 : 14) : -4,
          offsetY: 10,
          scaleX: active ? 1.18 : 1.08,
          scaleY: 0.68,
          rotation: active ? 0.24 : 0.05,
          vfx: active ? 'sweep_trail' : undefined,
        };
      }
      case 'jp': {
        return {
          pose: 'punch',
          targetHeight: baseH - 4,
          offsetX: 12,
          offsetY: -8,
          scaleX: 1.05,
          scaleY: 0.96,
          rotation: 0.22,
          vfx: fighterId === 'vega' ? 'claw_arcs' : 'punch_flash',
        };
      }
      case 'jk': {
        return {
          pose: 'kick',
          targetHeight: baseH,
          offsetX: 14,
          offsetY: -8,
          scaleX: 1.08,
          scaleY: 0.96,
          rotation: 0.16,
          vfx: 'kick_arc',
        };
      }
      case 'throw': {
        const reach = f >= 2 && f <= 11;
        return {
          pose: reach ? 'punch' : 'idle',
          targetHeight: baseH + 4,
          offsetX: reach ? 26 : -6,
          offsetY: reach ? 6 : 0,
          scaleX: reach ? 1.16 : 0.96,
          scaleY: reach ? 0.92 : 1.02,
          rotation: reach ? 0.22 : -0.08,
        };
      }
      default:
        break;
    }

    // 2. Special & Super Moves driven cleanly by MoveDef.visualType!
    const isSuper = Boolean(moveDef.isSuper);
    switch (vt) {
      case 'fireball_cast':
      case 'super_blast': {
        const cast = f >= 8;
        return {
          pose: cast ? 'punch' : 'idle',
          targetHeight: baseH + (isSuper ? 8 : 4),
          offsetX: cast ? (isSuper ? 24 : 20) : -12,
          offsetY: 0,
          scaleX: cast ? (isSuper ? 1.18 : 1.14) : 0.92,
          scaleY: cast ? 1.0 : 1.04,
          rotation: cast ? 0.08 : -0.1,
          auraColor: energyColor,
          groundGlow: energyColor,
          vfx: cast ? 'fireball_charge' : undefined,
        };
      }
      case 'dragon_punch': {
        return {
          pose: 'special',
          targetHeight: baseH + (isSuper ? 30 : 24),
          offsetX: isSuper ? 14 : 10,
          offsetY: -10,
          scaleX: isSuper ? 1.1 : 1.05,
          scaleY: isSuper ? 1.08 : 1.06,
          rotation: 0.06,
          auraColor: energyColor,
          groundGlow: energyColor,
          vfx: 'uppercut_flame',
        };
      }
      case 'flash_kick': {
        const isBlankaVert = fighterId === 'blanka';
        return {
          pose: isBlankaVert ? 'kick' : 'special',
          targetHeight: baseH + (isSuper ? 20 : 14),
          offsetX: 8,
          offsetY: -14,
          scaleX: isSuper ? 1.12 : 1.08,
          scaleY: 1.06,
          rotation: isBlankaVert ? f * 0.55 : -0.15,
          rotateAroundCenter: isBlankaVert,
          auraColor: energyColor,
          groundGlow: energyColor,
          vfx: fighterId === 'vega' ? 'claw_arcs' : 'crescent_flash',
        };
      }
      case 'lightning_legs': {
        const j = Math.sin(f * 2.0) * 5.5;
        return {
          pose: 'kick',
          targetHeight: baseH + (isSuper ? 14 : 10),
          offsetX: 16 + j,
          offsetY: -4,
          scaleX: 1.1 + Math.abs(Math.sin(f * 1.5)) * 0.08,
          scaleY: 1,
          rotation: -0.04,
          auraColor: energyColor,
          groundGlow: isSuper ? energyColor : undefined,
          vfx: 'lightning_fan',
        };
      }
      case 'sumo_slap': {
        const j = Math.sin(f * 2.2) * 7;
        return {
          pose: 'punch',
          targetHeight: baseH + 8,
          offsetX: 18 + j,
          offsetY: 0,
          scaleX: 1.1 + Math.abs(Math.sin(f * 1.8)) * 0.08,
          scaleY: 0.98,
          rotation: 0.05,
          auraColor: energyColor,
          vfx: 'lightning_fan',
        };
      }
      case 'hurricane_kick': {
        const spin = Math.cos(f * 0.72);
        const safeSpinX = Math.abs(spin) < 0.25 ? (spin >= 0 ? 0.25 : -0.25) : spin;
        return {
          pose: 'kick',
          targetHeight: baseH + 4,
          offsetX: 6,
          offsetY: -16,
          scaleX: safeSpinX * 1.08,
          scaleY: 1.0,
          rotation: fighterId === 'chunli' ? Math.PI * 0.96 : 0.05,
          rotateAroundCenter: fighterId === 'chunli',
          auraColor: energyColor,
          vfx: 'hurricane_vortex',
        };
      }
      case 'lariat_spin': {
        const spin = Math.cos(f * 0.78);
        const safeSpinX = Math.abs(spin) < 0.26 ? (spin >= 0 ? 0.26 : -0.26) : spin;
        return {
          pose: 'special',
          targetHeight: baseH + (isSuper ? 16 : 8),
          offsetX: 0,
          offsetY: -4,
          scaleX: safeSpinX * 1.12,
          scaleY: 1.02,
          rotation: 0,
          auraColor: energyColor,
          groundGlow: isSuper ? energyColor : undefined,
          vfx: 'hurricane_vortex',
        };
      }
      case 'torpedo_rush': {
        const isBlankaBall = fighterId === 'blanka';
        const isHorizontalSprite = fighterId === 'honda' || fighterId === 'bison';
        return {
          pose: isHorizontalSprite ? 'special' : 'kick',
          targetHeight: isHorizontalSprite ? Math.round(baseH * 0.74) : baseH - 8,
          offsetX: 16,
          offsetY: isHorizontalSprite ? -48 : -24,
          scaleX: isSuper ? 1.16 : 1.08,
          scaleY: isSuper ? 1.1 : 1.02,
          rotation: isBlankaBall ? f * 0.6 : 0,
          rotateAroundCenter: isBlankaBall,
          auraColor: energyColor,
          groundGlow: energyColor,
          vfx: 'torpedo_trail',
        };
      }
      case 'electric_shock': {
        const buzz = Math.sin(f * 2.5) * 4;
        return {
          pose: 'special',
          targetHeight: baseH + (isSuper ? 22 : 16),
          offsetX: buzz,
          offsetY: 0,
          scaleX: 1.08 + Math.abs(Math.sin(f * 1.6)) * 0.06,
          scaleY: 1.04,
          rotation: 0,
          auraColor: '#38BDF8',
          groundGlow: '#FACC15',
          vfx: 'electric_aura',
        };
      }
      case 'yoga_flame': {
        const active = f >= 7;
        return {
          pose: active ? 'special' : 'idle',
          targetHeight: baseH + (isSuper ? 12 : 4),
          offsetX: active ? 22 : -10,
          offsetY: 0,
          scaleX: active ? (isSuper ? 1.2 : 1.12) : 0.94,
          scaleY: 1.0,
          rotation: active ? 0.04 : -0.06,
          auraColor: '#F97316',
          groundGlow: '#EA580C',
          vfx: active ? 'yoga_breath' : undefined,
        };
      }
      case 'dash_punch': {
        const isRise = isSuper && f > 18;
        const jitter = isSuper ? Math.sin(f * 1.9) * 6 : 0;
        return {
          pose: isRise ? 'special' : 'punch',
          targetHeight: baseH + (isRise ? 22 : 6),
          offsetX: 24 + jitter,
          offsetY: isRise ? -10 : 0,
          scaleX: isSuper ? 1.18 : 1.14,
          scaleY: 0.98,
          rotation: isRise ? 0.06 : 0.1,
          auraColor: energyColor,
          groundGlow: energyColor,
          vfx: 'punch_flash',
        };
      }
      case 'claw_slash': {
        const useFlip = moveId === 'special3' || isSuper;
        return {
          pose: useFlip ? 'special' : 'punch',
          targetHeight: baseH + (isSuper ? 16 : 8),
          offsetX: 20,
          offsetY: useFlip ? -16 : -2,
          scaleX: 1.14,
          scaleY: 1.02,
          rotation: useFlip ? -0.14 : 0.08,
          auraColor: energyColor,
          groundGlow: isSuper ? energyColor : undefined,
          vfx: 'claw_arcs',
        };
      }
      case 'command_grab': {
        return {
          pose: 'special',
          targetHeight: baseH + 18,
          offsetX: 12,
          offsetY: -12,
          scaleX: 1.12,
          scaleY: 1.08,
          rotation: Math.sin(f * 0.6) * 0.16,
          auraColor: energyColor,
          groundGlow: energyColor,
          vfx: 'hurricane_vortex',
        };
      }
      case 'knee_charge':
      default: {
        return {
          pose: 'kick',
          targetHeight: baseH + 6,
          offsetX: 18,
          offsetY: -8,
          scaleX: 1.12,
          scaleY: 0.98,
          rotation: 0.12,
          auraColor: energyColor,
          vfx: 'kick_arc',
        };
      }
    }
  }

  return base;
}

function drawSpritePose(
  ctx: CanvasRenderingContext2D,
  pack: FighterSpritePack,
  anim: SpriteAnimTransform,
  variant: 'normal' | 'white' | 'ghost'
): void {
  const sprite = pack[anim.pose];
  const img =
    variant === 'white'
      ? sprite.whiteCanvas
      : variant === 'ghost'
        ? sprite.ghostCanvas
        : sprite.canvas;

  const aspect = sprite.width / Math.max(1, sprite.height);
  const drawH = anim.targetHeight;
  const drawW = drawH * aspect;
  const anchorX = drawW * sprite.anchorRatioX;

  ctx.save();
  ctx.translate(anim.offsetX, anim.offsetY);

  if (anim.rotateAroundCenter) {
    ctx.translate(0, -drawH * 0.45);
    ctx.rotate(anim.rotation);
    ctx.scale(anim.scaleX, anim.scaleY);
    ctx.drawImage(img, -anchorX, -drawH * 0.55, drawW, drawH);
  } else {
    ctx.rotate(anim.rotation);
    ctx.scale(anim.scaleX, anim.scaleY);
    ctx.drawImage(img, -anchorX, -drawH, drawW, drawH);
  }

  ctx.restore();
}

function drawAttackOverlayVfx(
  ctx: CanvasRenderingContext2D,
  anim: SpriteAnimTransform,
  fighter: FighterState,
  tick: number
): void {
  const palette = fighter.config.palette;

  // Defensive translucent energy guard barrier when blocking
  if (anim.guardShield) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const cy = fighter.state === 'block_crouch' ? -62 : -98;
    const grad = ctx.createRadialGradient(36, cy, 6, 36, cy, 48);
    grad.addColorStop(0, 'rgba(224, 242, 254, 0.8)');
    grad.addColorStop(0.55, 'rgba(56, 189, 248, 0.45)');
    grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(38, cy, 18, 46, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(186, 230, 253, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(24, cy, 38, -Math.PI * 0.38, Math.PI * 0.38);
    ctx.stroke();
    ctx.restore();
  }

  if (!anim.vfx) return;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  if (anim.vfx === 'punch_flash' || anim.vfx === 'fireball_charge') {
    const r = anim.vfx === 'fireball_charge' ? 52 : 30;
    const fx = anim.vfx === 'fireball_charge' ? 86 : 82;
    const fy = fighter.activeMove === 'clp' ? -72 : -118;
    const grad = ctx.createRadialGradient(fx, fy, 3, fx, fy, r);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.42, palette.energyPrimary);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(fx, fy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(fx - 34, fy);
    ctx.lineTo(fx + 18, fy);
    ctx.stroke();
  } else if (anim.vfx === 'kick_arc' || anim.vfx === 'sweep_trail') {
    const isSweep = anim.vfx === 'sweep_trail';
    ctx.strokeStyle = palette.energyPrimary;
    ctx.lineWidth = isSweep ? 14 : 18;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (isSweep) {
      ctx.arc(26, -14, 72, -0.3, 0.25);
    } else {
      ctx.arc(14, -92, 92, -0.58, 0.14);
    }
    ctx.stroke();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 5;
    ctx.stroke();
  } else if (anim.vfx === 'uppercut_flame') {
    const flameMain = palette.energyPrimary;
    const flameCore = palette.energyCore;
    const grad = ctx.createLinearGradient(24, -40, 40, -236);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.32, flameMain);
    grad.addColorStop(0.75, flameCore);
    grad.addColorStop(1, '#FFFFFF');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-4, -52);
    ctx.quadraticCurveTo(78, -130, 34, -238);
    ctx.quadraticCurveTo(-10, -158, -4, -52);
    ctx.fill();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(12, -68);
    ctx.quadraticCurveTo(60, -142, 32, -222);
    ctx.stroke();
  } else if (anim.vfx === 'crescent_flash') {
    ctx.strokeStyle = palette.energyPrimary;
    ctx.lineWidth = 34;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(8, -104, 102, -Math.PI * 0.94, Math.PI * 0.1);
    ctx.stroke();

    ctx.strokeStyle = palette.energyCore;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(8, -104, 106, -Math.PI * 0.9, Math.PI * 0.04);
    ctx.stroke();
  } else if (anim.vfx === 'lightning_fan') {
    for (let i = -3; i <= 3; i++) {
      ctx.strokeStyle = Math.abs(i) <= 1 ? palette.energyCore : palette.energyPrimary;
      ctx.lineWidth = Math.abs(i) === 0 ? 10 : 6;
      ctx.globalAlpha = Math.abs(i) <= 1 ? 0.9 : 0.55;
      ctx.beginPath();
      ctx.moveTo(26, -92);
      ctx.lineTo(118 + ((i + 4) % 2) * 18, -100 + i * 17);
      ctx.stroke();
    }
  } else if (anim.vfx === 'hurricane_vortex') {
    ctx.strokeStyle = palette.energyPrimary;
    ctx.lineWidth = 4;
    for (let r = 0; r < 3; r++) {
      const ry = -62 - r * 36 + Math.sin(tick * 0.5 + r) * 6;
      ctx.globalAlpha = 0.72 - r * 0.14;
      ctx.beginPath();
      ctx.ellipse(0, ry, 86 + r * 10, 16, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (anim.vfx === 'electric_aura') {
    // Crackling yellow/cyan lightning arcs around Blanka!
    for (let b = 0; b < 6; b++) {
      const ang = (b / 6) * Math.PI * 2 + tick * 0.25;
      ctx.strokeStyle = b % 2 === 0 ? '#FEF08A' : '#38BDF8';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      let lx = Math.cos(ang) * 28;
      let ly = -84 + Math.sin(ang) * 28;
      ctx.moveTo(lx, ly);
      for (let seg = 1; seg <= 3; seg++) {
        lx += Math.cos(ang) * 24 + Math.sin(tick * 1.7 + b * 3 + seg) * 14;
        ly += Math.sin(ang) * 24 + Math.cos(tick * 1.9 + b * 2 + seg) * 14;
        ctx.lineTo(lx, ly);
      }
      ctx.stroke();
    }
  } else if (anim.vfx === 'claw_arcs') {
    // Triple silver-crimson steel claw slash trails for Vega!
    for (let c = -1; c <= 1; c++) {
      ctx.strokeStyle = c === 0 ? '#FFFFFF' : '#F43F5E';
      ctx.lineWidth = c === 0 ? 5 : 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(28, -98 + c * 11, 86, -0.55, 0.28);
      ctx.stroke();
    }
  } else if (anim.vfx === 'yoga_breath') {
    // Blazing Yoga Flame / Inferno jet for Dhalsim!
    const pulse = 1 + Math.sin(tick * 0.7) * 0.14;
    const grad = ctx.createRadialGradient(118, -104, 12, 118, -104, 72 * pulse);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.35, '#FEF08A');
    grad.addColorStop(0.7, '#F97316');
    grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(116, -104, 78 * pulse, 44 * pulse, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (anim.vfx === 'torpedo_trail') {
    // High-speed torpedo energy wake for Psycho Crusher, Sumo Headbutt & Blanka Roll!
    const grad = ctx.createLinearGradient(-110, -96, 95, -96);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.55, palette.energyPrimary + 'CC');
    grad.addColorStop(1, '#FFFFFF');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, -96, 108, 42, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function renderFighter(
  ctx: CanvasRenderingContext2D,
  fighter: FighterState,
  cameraX: number,
  tick: number,
  _rimLight = '#FDE68A'
): void {
  const screenX = fighter.x - cameraX;
  const screenY = fighter.y;
  const pack = getFighterSpritePack(fighter.config.id);

  const anim = resolveSpriteTransform(
    fighter.config,
    fighter.state,
    fighter.activeMove,
    fighter.moveFrame,
    fighter.stateTimer,
    tick,
    {
      angle: fighter.grabVisualAngle,
      spinX: fighter.grabSpinX,
      offsetX: fighter.grabOffsetX,
      offsetY: fighter.grabOffsetY,
      scaleX: fighter.grabScaleX,
      scaleY: fighter.grabScaleY,
      pose: fighter.grabPose,
    }
  );

  // 1. Ground contact shadow (scales smoothly with jump height)
  const heightAboveGround = Math.max(0, GROUND_Y - fighter.y);
  const shadowScale = Math.max(0.42, 1 - heightAboveGround / 320);
  ctx.save();
  const shadowGrad = ctx.createRadialGradient(
    screenX,
    GROUND_Y + 5,
    5,
    screenX,
    GROUND_Y + 5,
    58 * shadowScale
  );
  shadowGrad.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
  shadowGrad.addColorStop(0.68, 'rgba(0, 0, 0, 0.34)');
  shadowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.ellipse(screenX, GROUND_Y + 5, 60 * shadowScale, 14 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Floor light pool beneath fireballs/Shoryuken/Supers
  if (anim.groundGlow) {
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(screenX, GROUND_Y + 4, 4, screenX, GROUND_Y + 4, 96);
    glow.addColorStop(0, anim.groundGlow + '99');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(screenX, GROUND_Y + 4, 96, 24, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 2. Render Real 16-Bit Capcom CPS-2 Sprites (or subtle silhouette placeholder during initial 50ms load)
  if (pack) {
    // Super / Special / Grapple CPS-2 Ghost Afterimages
    for (const ghost of fighter.afterimages) {
      const gx = ghost.x - cameraX;
      const gy = ghost.y;
      const ghostAnim = resolveSpriteTransform(
        fighter.config,
        ghost.state,
        ghost.moveId,
        ghost.moveFrame,
        0,
        tick,
        {
          angle: ghost.grabVisualAngle,
          spinX: ghost.grabSpinX,
        }
      );
      ctx.save();
      ctx.globalAlpha = ghost.alpha * 0.45;
      ctx.translate(gx, gy);
      ctx.scale(ghost.facing, 1);
      drawSpritePose(ctx, pack, ghostAnim, 'ghost');
      ctx.restore();
    }

    // Dramatic Aura behind sprite during specials/supers
    if (anim.auraColor) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const pulse = 1 + Math.sin(tick * 0.45) * 0.1;
      const grad = ctx.createRadialGradient(screenX, screenY - 92, 10, screenX, screenY - 92, 114 * pulse);
      grad.addColorStop(0, anim.auraColor + '99');
      grad.addColorStop(0.5, anim.auraColor + '33');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(screenX, screenY - 92, 114 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Main High-Res Capcom Sprite!
    ctx.save();
    ctx.translate(screenX, screenY);
    ctx.scale(fighter.facing, 1);

    // Subtle crisp drop shadow rim to ground sprite against bright stages
    ctx.shadowColor = 'rgba(0, 0, 0, 0.48)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 3;

    const isWhiteFlash = fighter.hitFlash > 0 && fighter.hitFlash % 2 === 1;
    drawSpritePose(ctx, pack, anim, isWhiteFlash ? 'white' : 'normal');

    ctx.shadowColor = 'transparent';
    drawAttackOverlayVfx(ctx, anim, fighter, tick);
    ctx.restore();
  } else {
    // Ultra-brief loading silhouette (only visible for ~1 frame while sprite sheet decodes)
    ctx.save();
    ctx.fillStyle = fighter.config.palette.outfitMain;
    ctx.strokeStyle = '#090C12';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(screenX - 28, screenY - 156, 56, 156, 14);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 3. Classic Dizzy Orbiting Golden Stars
  if (fighter.state === 'dizzy') {
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const ang = tick * 0.17 + (i * Math.PI * 2) / 4;
      const sx = screenX + Math.cos(ang) * 38;
      const sy = screenY - 178 + Math.sin(ang) * 10;
      ctx.fillStyle = '#FEF08A';
      ctx.strokeStyle = '#B45309';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(sx, sy, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // 4. Clean 1P / 2P Overhead Pointer Triangle
  ctx.save();
  const badgeColor = fighter.slot === 0 ? '#FBBF24' : '#38BDF8';
  const indicatorY = screenY - 202;
  ctx.fillStyle = badgeColor;
  ctx.strokeStyle = '#090C12';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(screenX, indicatorY + 9);
  ctx.lineTo(screenX - 6.5, indicatorY);
  ctx.lineTo(screenX + 6.5, indicatorY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function renderProjectile(
  ctx: CanvasRenderingContext2D,
  proj: Projectile,
  cameraX: number,
  tick: number
): void {
  const sx = proj.x - cameraX;
  const sy = proj.y;
  const dir = proj.vx >= 0 ? 1 : -1;

  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(dir, 1);

  // Glowing floor reflection beneath fireball
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const floorGlow = ctx.createRadialGradient(
    0,
    GROUND_Y - sy + 4,
    2,
    0,
    GROUND_Y - sy + 4,
    proj.radius * 2.4
  );
  floorGlow.addColorStop(0, proj.color + '88');
  floorGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = floorGlow;
  ctx.beginPath();
  ctx.ellipse(0, GROUND_Y - sy + 4, proj.radius * 2.4, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const pulse = 1 + Math.sin(tick * 0.6) * 0.09;
  ctx.globalCompositeOperation = 'lighter';

  if (proj.style === 'sonic') {
    ctx.save();
    ctx.scale(1.55 * pulse, 0.72 * pulse);
    const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, proj.radius * 1.65);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.4, proj.color);
    grad.addColorStop(1, 'rgba(234, 179, 8, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, proj.radius * 1.65, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(2, 0, proj.radius * 1.0, -Math.PI * 0.7, Math.PI * 0.7);
    ctx.stroke();
    ctx.restore();
  } else {
    const tailLen = proj.isSuper ? 175 : 82;
    const grad = ctx.createLinearGradient(-tailLen, 0, proj.radius * 1.25, 0);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(0.5, proj.color);
    grad.addColorStop(1, proj.coreColor);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(proj.radius * 1.25 * pulse, 0);
    ctx.quadraticCurveTo(0, -proj.radius * 1.3 * pulse, -tailLen, -proj.radius * 0.35);
    ctx.lineTo(-tailLen * 0.72, 0);
    ctx.lineTo(-tailLen, proj.radius * 0.35);
    ctx.quadraticCurveTo(0, proj.radius * 1.3 * pulse, proj.radius * 1.25 * pulse, 0);
    ctx.closePath();
    ctx.fill();

    if (proj.isSuper) {
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
      ctx.lineWidth = 3;
      for (let r = 0; r < 2; r++) {
        const rx = -18 - r * 36 + ((tick * 4) % 18);
        ctx.beginPath();
        ctx.ellipse(rx, 0, 8, proj.radius * (0.95 - r * 0.15), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    const coreGrad = ctx.createRadialGradient(5, 0, 2, 0, 0, proj.radius * 1.08 * pulse);
    coreGrad.addColorStop(0, '#FFFFFF');
    coreGrad.addColorStop(0.52, proj.coreColor);
    coreGrad.addColorStop(1, proj.color + '00');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(3, 0, proj.radius * 1.08 * pulse, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

// CPS-2 / SF Alpha style Dramatic Diagonal Super Combo Portrait Cut-In!
export function renderSuperCutIn(
  ctx: CanvasRenderingContext2D,
  fighter: FighterState,
  portraitImg: HTMLImageElement | null,
  freezeRemaining: number
): void {
  const progress = Math.min(1, (24 - freezeRemaining) / 8);
  const slideOffset = (1 - progress) * 260 * (fighter.slot === 0 ? -1 : 1);
  const moveName = fighter.config.moves.super.name;
  const moveEn = fighter.config.moves.super.enName;
  const accent = fighter.slot === 0 ? '#38BDF8' : '#F59E0B';

  ctx.save();

  const bandY = 148;
  const bandH = 148;
  ctx.beginPath();
  ctx.moveTo(0, bandY + 14);
  ctx.lineTo(ARENA_WIDTH, bandY - 14);
  ctx.lineTo(ARENA_WIDTH, bandY + bandH - 14);
  ctx.lineTo(0, bandY + bandH + 14);
  ctx.closePath();

  const bandGrad = ctx.createLinearGradient(0, bandY, ARENA_WIDTH, bandY);
  bandGrad.addColorStop(0, '#020617');
  bandGrad.addColorStop(0.5, '#0F172A');
  bandGrad.addColorStop(1, '#020617');
  ctx.fillStyle = bandGrad;
  ctx.fill();

  ctx.save();
  ctx.clip();

  ctx.strokeStyle = accent + '55';
  ctx.lineWidth = 3;
  for (let i = 0; i < 12; i++) {
    const y = bandY - 10 + i * 16;
    ctx.beginPath();
    ctx.moveTo(0, y + 12);
    ctx.lineTo(ARENA_WIDTH, y - 12);
    ctx.stroke();
  }

  if (portraitImg && portraitImg.complete && portraitImg.naturalWidth > 0) {
    const imgSize = 260;
    const drawX = (fighter.slot === 0 ? 70 : ARENA_WIDTH - 70 - imgSize) + slideOffset;
    const drawY = bandY - 38;
    const grid = fighter.config.portraitGrid;
    const halfW = portraitImg.naturalWidth / 2;
    const halfH = portraitImg.naturalHeight / 2;
    const trim = Math.max(8, Math.round(portraitImg.naturalWidth * 0.012));
    const sx = grid ? (grid.col === 0 ? 0 : halfW + trim) : 0;
    const sy = grid ? (grid.row === 0 ? 0 : halfH + trim) : 0;
    const sw = grid ? halfW - trim : portraitImg.naturalWidth;
    const sh = grid ? halfH - trim : portraitImg.naturalHeight;

    ctx.save();
    if (fighter.slot === 1) {
      ctx.translate(drawX + imgSize, drawY);
      ctx.scale(-1, 1);
      ctx.drawImage(portraitImg, sx, sy, sw, sh, 0, 0, imgSize, imgSize);
    } else {
      ctx.drawImage(portraitImg, sx, sy, sw, sh, drawX, drawY, imgSize, imgSize);
    }
    ctx.restore();
  }

  const textX = fighter.slot === 0 ? ARENA_WIDTH * 0.62 : ARENA_WIDTH * 0.38;
  ctx.textAlign = 'center';
  ctx.font = 'italic 900 44px "Chakra Petch", "Noto Sans SC", sans-serif';
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#020617';
  ctx.strokeText(moveName, textX - slideOffset * 0.4, bandY + 84);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(moveName, textX - slideOffset * 0.4, bandY + 84);

  ctx.font = 'italic 700 18px "Chakra Petch", sans-serif';
  ctx.fillStyle = accent;
  ctx.fillText(`SUPER COMBO · ${moveEn}`, textX - slideOffset * 0.4, bandY + 114);

  ctx.restore();

  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, bandY + 14);
  ctx.lineTo(ARENA_WIDTH, bandY - 14);
  ctx.moveTo(0, bandY + bandH + 14);
  ctx.lineTo(ARENA_WIDTH, bandY + bandH - 14);
  ctx.stroke();

  ctx.restore();
}

export function renderStageAtmosphere(
  ctx: CanvasRenderingContext2D,
  type: 'petals' | 'dust' | 'lanterns' | 'embers',
  tick: number
): void {
  ctx.save();
  const count = 18;
  for (let i = 0; i < count; i++) {
    const seed = i * 137.5;
    if (type === 'petals') {
      const x = ((seed * 19 + tick * (0.9 + (i % 3) * 0.35)) % (ARENA_WIDTH + 60)) - 30;
      const y =
        (seed * 11 + tick * (0.55 + (i % 4) * 0.18) + Math.sin(tick * 0.04 + i) * 18) %
        (ARENA_HEIGHT - 40);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(tick * 0.03 + i);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(254, 205, 211, 0.72)' : 'rgba(253, 186, 116, 0.65)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.5, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (type === 'embers') {
      const x =
        (((seed * 23 + Math.sin(tick * 0.03 + i) * 30 + tick * 0.4) % ARENA_WIDTH) + ARENA_WIDTH) %
        ARENA_WIDTH;
      const y = ARENA_HEIGHT - ((seed * 17 + tick * (0.85 + (i % 3) * 0.4)) % ARENA_HEIGHT);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(251, 146, 60, 0.8)' : 'rgba(254, 240, 138, 0.7)';
      ctx.beginPath();
      ctx.arc(x, y, 1.8 + (i % 3) * 0.9, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === 'lanterns') {
      const x =
        (((seed * 29 + Math.sin(tick * 0.02 + i) * 22) % ARENA_WIDTH) + ARENA_WIDTH) % ARENA_WIDTH;
      const y = (seed * 13 + tick * 0.25) % (ARENA_HEIGHT - 80);
      ctx.fillStyle = 'rgba(253, 224, 71, 0.35)';
      ctx.beginPath();
      ctx.arc(x, y, 2.2 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    } else {
      const x = ((seed * 31 + tick * 0.75) % (ARENA_WIDTH + 40)) - 20;
      const y = (seed * 17 + Math.sin(tick * 0.025 + i) * 14) % (ARENA_HEIGHT - 60);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
      ctx.beginPath();
      ctx.arc(x, y, 1.6 + (i % 2), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function renderParticles(
  ctx: CanvasRenderingContext2D,
  particles: Particle[],
  cameraX: number
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of particles) {
    const sx = p.x - cameraX;
    const sy = p.y;
    const ratio = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = ratio * p.alpha;

    if (p.type === 'ring' || p.type === 'ko_burst') {
      const expand = (1 - ratio) * (p.type === 'ko_burst' ? 165 : 64);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1.5, ratio * (p.type === 'ko_burst' ? 12 : 6));
      ctx.beginPath();
      ctx.arc(sx, sy, p.size + expand, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.type === 'spark' || p.type === 'block') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(2, p.size * ratio * 1.15);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - p.vx * 2.8, sy - p.vy * 2.8);
      ctx.stroke();
    } else {
      ctx.globalCompositeOperation = p.type === 'dust' ? 'source-over' : 'lighter';
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(1.5, p.size * ratio), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
    }
  }
  ctx.restore();
}

export function renderFloatingCallouts(
  ctx: CanvasRenderingContext2D,
  callouts: FloatingCallout[],
  cameraX: number
): void {
  ctx.save();
  ctx.textAlign = 'center';
  for (const c of callouts) {
    const sx = c.x - cameraX;
    const sy = c.y;
    const ratio = Math.min(1, c.life / Math.max(1, c.maxLife * 0.35));
    ctx.globalAlpha = ratio;
    ctx.font = 'italic 900 24px "Chakra Petch", "Noto Sans SC", sans-serif';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#090B10';
    ctx.strokeText(c.text, sx, sy);
    ctx.fillStyle = c.color;
    ctx.fillText(c.text, sx, sy);
  }
  ctx.restore();
}

export function renderGroundCraters(
  ctx: CanvasRenderingContext2D,
  craters: GroundCrater[],
  cameraX: number
): void {
  ctx.save();
  for (const c of craters) {
    const sx = c.x - cameraX;
    const sy = GROUND_Y + 5;
    const fade = Math.min(1, c.life / 45);
    ctx.globalAlpha = fade;

    // Dark sunken impact depression
    const pitGrad = ctx.createRadialGradient(sx, sy, 4, sx, sy, c.radius);
    pitGrad.addColorStop(0, 'rgba(8, 10, 16, 0.85)');
    pitGrad.addColorStop(0.55, 'rgba(20, 24, 34, 0.55)');
    pitGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = pitGrad;
    ctx.beginPath();
    ctx.ellipse(sx, sy, c.radius, c.radius * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();

    // Jagged radial floor fissures
    const rayCount = c.heavy ? 10 : 7;
    ctx.strokeStyle = 'rgba(12, 14, 20, 0.9)';
    ctx.lineWidth = c.heavy ? 2.6 : 2;
    ctx.lineCap = 'round';
    for (let i = 0; i < rayCount; i++) {
      const ang = (i / rayCount) * Math.PI * 2 + 0.35;
      const len = c.radius * (0.72 + ((i * 19) % 5) * 0.1);
      const midX = sx + Math.cos(ang + 0.08) * len * 0.52;
      const midY = sy + Math.sin(ang + 0.08) * len * 0.14;
      const endX = sx + Math.cos(ang) * len;
      const endY = sy + Math.sin(ang) * len * 0.26;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(midX, midY);
      ctx.lineTo(endX, endY);
      ctx.stroke();

      // Crisp pale edge highlight beside crack
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx + 1, sy + 1);
      ctx.lineTo(midX + 1, midY + 1);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(12, 14, 20, 0.9)';
      ctx.lineWidth = c.heavy ? 2.6 : 2;
    }

    // Brief fiery glow right after slam
    if (c.life > c.maxLife - 18) {
      const heat = (c.life - (c.maxLife - 18)) / 18;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = c.heavy
        ? `rgba(239, 68, 68, ${heat * 0.85})`
        : `rgba(250, 204, 21, ${heat * 0.8})`;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(sx, sy, c.radius * (0.6 + (1 - heat) * 0.45), c.radius * 0.22, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}

export function renderGrappleEffects(
  ctx: CanvasRenderingContext2D,
  g: GrappleVisual,
  cameraX: number,
  tick: number
): void {
  const isHeavy = g.style === 'piledriver' || g.style === 'power_slam';
  const primary = isHeavy ? '#EF4444' : '#FACC15';
  const secondary = isHeavy ? '#F97316' : '#FEF08A';

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 1. Clinch Lock Starburst (unmistakable Capcom grab-lock snap!)
  if (g.frame <= g.clinchEndFrame) {
    const cx = g.clinchX - cameraX;
    const cy = g.clinchY;
    const t = g.frame / Math.max(1, g.clinchEndFrame);
    const burstR = 34 + Math.sin(t * Math.PI) * 32;
    const alpha = Math.max(0.15, 1 - t * 0.72);

    ctx.globalAlpha = alpha;
    const grad = ctx.createRadialGradient(cx, cy, 3, cx, cy, burstR * 1.1);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.4, secondary);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, burstR * 1.1, 0, Math.PI * 2);
    ctx.fill();

    // Crisp 8-point anime/arcade grab-clamp rays
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    const spikes = 8;
    for (let i = 0; i < spikes; i++) {
      const ang = (i / spikes) * Math.PI * 2 + g.frame * 0.14;
      const inner = i % 2 === 0 ? 10 : 16;
      const outer = i % 2 === 0 ? burstR * 1.25 : burstR * 0.72;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * inner, cy + Math.sin(ang) * inner);
      ctx.lineTo(cx + Math.cos(ang) * outer, cy + Math.sin(ang) * outer);
      ctx.stroke();
    }

    // Dual interlocking clinch bracket arcs
    ctx.strokeStyle = primary;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 28 + t * 18, -Math.PI * 0.35, Math.PI * 0.35);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 28 + t * 18, Math.PI * 0.65, Math.PI * 1.35);
    ctx.stroke();
  }

  // 2. Sweeping Overhead Throw Arc Speed Ribbon!
  if (g.frame > g.clinchEndFrame && g.frame <= g.slamFrame + 2 && g.arcPoints.length >= 2) {
    for (let i = 1; i < g.arcPoints.length; i++) {
      const p0 = g.arcPoints[i - 1];
      const p1 = g.arcPoints[i];
      const ratio = i / g.arcPoints.length;
      ctx.globalAlpha = ratio * 0.78;
      ctx.strokeStyle = i > g.arcPoints.length - 4 ? '#FFFFFF' : primary;
      ctx.lineWidth = 4 + ratio * (isHeavy ? 26 : 20);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p0.x - cameraX, p0.y);
      ctx.lineTo(p1.x - cameraX, p1.y);
      ctx.stroke();
    }
  }

  // 3. Zangief Spinning Piledriver Cyclone Vortex!
  if (g.style === 'piledriver' && g.frame > g.clinchEndFrame && g.frame < g.slamFrame) {
    const px = g.attackerX - cameraX;
    const py = g.attackerY - 82;
    ctx.globalAlpha = 0.85;
    for (let r = 0; r < 5; r++) {
      const ry = py - 58 + r * 30;
      const rx = 54 + Math.sin(tick * 0.5 + r) * 16 + (r % 2) * 14;
      ctx.strokeStyle = r % 2 === 0 ? '#EF4444' : '#FEF08A';
      ctx.lineWidth = 4.5 - r * 0.4;
      ctx.beginPath();
      ctx.ellipse(px, ry, rx, 13, 0, tick * 0.35 + r, tick * 0.35 + r + Math.PI * 1.45);
      ctx.stroke();
    }
  }

  // 4. Slam Impact Radial Shock Flash & Rising Shockwave Pillar!
  if (g.frame >= g.slamFrame && g.frame <= g.slamFrame + 5) {
    const sx = g.slamX - cameraX;
    const sy = GROUND_Y - 8;
    const u = (g.frame - g.slamFrame) / 5;
    const alpha = 1 - u;

    ctx.globalAlpha = alpha * 0.92;
    const flashR = (isHeavy ? 148 : 112) * (0.65 + u * 0.65);
    const blastGrad = ctx.createRadialGradient(sx, sy, 6, sx, sy, flashR);
    blastGrad.addColorStop(0, '#FFFFFF');
    blastGrad.addColorStop(0.35, secondary);
    blastGrad.addColorStop(0.72, primary + 'AA');
    blastGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = blastGrad;
    ctx.beginPath();
    ctx.arc(sx, sy, flashR, 0, Math.PI * 2);
    ctx.fill();

    // Upward seismic shock-rays bursting from floor
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3.5 * alpha;
    for (let i = 0; i < 9; i++) {
      const ang = -Math.PI + ((i + 0.5) / 9) * Math.PI;
      const len = (isHeavy ? 135 : 98) * (0.55 + u * 0.7);
      ctx.beginPath();
      ctx.moveTo(sx + Math.cos(ang) * 16, sy + Math.sin(ang) * 10);
      ctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len * 0.85);
      ctx.stroke();
    }
  }

  ctx.restore();
}

export function renderDebugBoxes(
  ctx: CanvasRenderingContext2D,
  hurtboxes: Box[],
  hitboxes: Box[],
  cameraX: number
): void {
  ctx.save();
  for (const b of hurtboxes) {
    ctx.fillStyle = 'rgba(34, 197, 94, 0.2)';
    ctx.strokeStyle = '#22C55E';
    ctx.lineWidth = 1.5;
    ctx.fillRect(b.x - cameraX, b.y, b.w, b.h);
    ctx.strokeRect(b.x - cameraX, b.y, b.w, b.h);
  }
  for (const b of hitboxes) {
    ctx.fillStyle = 'rgba(239, 68, 68, 0.28)';
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 2;
    ctx.fillRect(b.x - cameraX, b.y, b.w, b.h);
    ctx.strokeRect(b.x - cameraX, b.y, b.w, b.h);
  }
  ctx.restore();
}
