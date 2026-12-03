import React, { useEffect, useState } from 'react';
import { FIGHTERS } from '../game/data';
import { getResolvedPortraitUrl, subscribeFighterPortrait } from '../game/spriteLoader';
import { FighterId } from '../game/types';

interface FighterPortraitProps {
  fighterId: FighterId;
  flip?: boolean;
  defeated?: boolean;
  className?: string;
}

export const FighterPortrait: React.FC<FighterPortraitProps> = ({
  fighterId,
  flip = false,
  defeated = false,
  className = 'w-20 h-20',
}) => {
  const f = FIGHTERS[fighterId];
  const p = f.palette;
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(() =>
    getResolvedPortraitUrl(fighterId)
  );
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
    const cached = getResolvedPortraitUrl(fighterId);
    setResolvedUrl(cached);
    if (!cached) {
      return subscribeFighterPortrait(fighterId, (url) => {
        setResolvedUrl(url);
      });
    }
    return undefined;
  }, [fighterId]);

  return (
    <div
      className={`relative overflow-hidden select-none bg-[#0B0F1A] ${className}`}
      aria-label={`${f.name} (${f.enName})`}
    >
      {resolvedUrl && !imgFailed ? (
        <img
          src={resolvedUrl}
          alt={`${f.name} ${f.enName}`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`w-full h-full object-cover object-top transition-transform duration-300 ${
            flip ? '-scale-x-[1.12] scale-y-[1.12]' : 'scale-[1.12]'
          } ${defeated ? 'grayscale-[65%] contrast-125 brightness-75' : 'contrast-[1.06] saturate-[1.08]'}`}
        />
      ) : (
        <div
          className="w-full h-full flex flex-col items-center justify-center text-center p-2"
          style={{
            background: `linear-gradient(135deg, #0F172A 0%, ${p.outfitShadow} 100%)`,
          }}
        >
          <span className="font-display font-black text-2xl text-white">{f.name}</span>
          <span className="font-display text-[10px] tracking-widest text-amber-300">{f.enName}</span>
        </div>
      )}

      {/* Subtle rim vignette for arcade polish */}
      <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_24px_rgba(0,0,0,0.55)]" />

      {/* Classic defeated bruise / battle-scar overlay */}
      {defeated && (
        <>
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-red-950/55 via-transparent to-slate-950/60" />
          <svg
            viewBox="0 0 100 100"
            className="pointer-events-none absolute inset-0 w-full h-full opacity-55"
            preserveAspectRatio="none"
          >
            <line x1="16" y1="24" x2="36" y2="38" stroke="#FCA5A5" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="20" y1="32" x2="32" y2="41" stroke="#EF4444" strokeWidth="1.2" strokeLinecap="round" />
            <line x1="68" y1="58" x2="84" y2="70" stroke="#FCA5A5" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </>
      )}
    </div>
  );
};
