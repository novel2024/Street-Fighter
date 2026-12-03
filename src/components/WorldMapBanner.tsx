import React from 'react';
import { STAGE_LIST, STAGES } from '../game/data';
import { StageId } from '../game/types';

interface WorldMapBannerProps {
  selectedStageId: StageId;
  fromStageId?: StageId;
  onSelectStage?: (stageId: StageId) => void;
  interactive?: boolean;
}

export const WorldMapBanner: React.FC<WorldMapBannerProps> = ({
  selectedStageId,
  fromStageId,
  onSelectStage,
  interactive = false,
}) => {
  const dest = STAGES[selectedStageId];
  const origin = fromStageId ? STAGES[fromStageId] : null;

  return (
    <div className="relative w-full h-32 md:h-36 rounded-lg overflow-hidden bg-[#0A1E3D] border border-sky-400/25">
      {/* Subtle ocean grid */}
      <svg viewBox="0 0 100 50" preserveAspectRatio="none" className="w-full h-full">
        <defs>
          <pattern id="mapGrid" width="8" height="8" patternUnits="userSpaceOnUse">
            <path d="M 8 0 L 0 0 0 8" fill="none" stroke="rgba(56,189,248,0.12)" strokeWidth="0.3" />
          </pattern>
        </defs>
        <rect width="100" height="50" fill="url(#mapGrid)" />

        {/* Stylized Retro Arcade World Continents */}
        <g fill="#1E4E3D" stroke="#34D399" strokeWidth="0.35" opacity="0.85">
          {/* North & South America */}
          <path d="M8,10 L26,8 L32,16 L26,25 L19,27 L15,22 L10,18 Z" />
          <path d="M23,29 L31,30 L34,39 L28,47 L24,41 Z" />
          {/* Europe & Africa */}
          <path d="M44,10 L56,9 L59,16 L49,19 L44,15 Z" />
          <path d="M44,21 L55,21 L59,31 L52,43 L45,34 Z" />
          {/* Asia & Japan & SE Asia */}
          <path d="M58,10 L82,11 L85,20 L77,27 L67,29 L60,22 Z" />
          <path d="M84,18 L87,21 L85,25 L82,23 Z" />
          {/* Oceania */}
          <path d="M77,35 L88,36 L89,44 L78,43 Z" />
        </g>

        {/* Flight route curve between stages */}
        {origin && origin.id !== dest.id && (
          <path
            d={`M ${origin.mapX} ${origin.mapY * 0.5} Q ${(origin.mapX + dest.mapX) / 2} ${
              Math.min(origin.mapY, dest.mapY) * 0.5 - 10
            } ${dest.mapX} ${dest.mapY * 0.5}`}
            fill="none"
            stroke="#FACC15"
            strokeWidth="0.7"
            strokeDasharray="1.8 1.2"
          />
        )}
      </svg>

      {/* Interactive or Highlighted Stage Pins */}
      {STAGE_LIST.map((stage) => {
        const active = stage.id === selectedStageId;
        const PinTag = interactive ? 'button' : 'div';
        return (
          <PinTag
            key={stage.id}
            type={interactive ? 'button' : undefined}
            onClick={interactive && onSelectStage ? () => onSelectStage(stage.id) : undefined}
            style={{ left: `${stage.mapX}%`, top: `${stage.mapY}%` }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center group transition-transform ${
              interactive ? 'cursor-pointer hover:scale-110 focus-visible:outline-none' : ''
            }`}
          >
            <span
              className={`w-3.5 h-3.5 rounded-sm rotate-45 border-2 transition-colors ${
                active
                  ? 'bg-amber-400 border-white shadow-[0_0_12px_rgba(251,191,36,0.95)]'
                  : 'bg-red-600/90 border-amber-200/80 group-hover:bg-amber-400'
              }`}
            />
            <span
              className={`mt-1 px-1.5 py-0.5 text-[10px] font-display font-bold tracking-wider whitespace-nowrap rounded-xs ${
                active
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-950/80 text-slate-200 group-hover:text-amber-300'
              }`}
            >
              {stage.country}
            </span>
          </PinTag>
        );
      })}

      {/* Bottom stage label strip */}
      <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between text-xs pointer-events-none">
        <span className="font-display font-bold tracking-wider text-amber-300 drop-shadow">
          {dest.enName} · {dest.name}
        </span>
        <span className="text-sky-200/90 font-medium drop-shadow">{dest.location}</span>
      </div>
    </div>
  );
};
