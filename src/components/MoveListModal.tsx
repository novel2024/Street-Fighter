import React from 'react';
import { X } from 'lucide-react';
import { FIGHTERS, SPECIAL_MOVE_IDS } from '../game/data';
import { FighterId } from '../game/types';

interface MoveListModalProps {
  open: boolean;
  onClose: () => void;
  p1Id: FighterId;
  p2Id: FighterId;
  is2P?: boolean;
  onRestart?: () => void;
  onQuitToSelect?: () => void;
}

export const MoveListModal: React.FC<MoveListModalProps> = ({
  open,
  onClose,
  p1Id,
  p2Id,
  is2P = false,
  onRestart,
  onQuitToSelect,
}) => {
  if (!open) return null;

  const p1 = FIGHTERS[p1Id];
  const p2 = FIGHTERS[p2Id];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="出招表与操作说明"
    >
      <div className="w-full max-w-3xl rounded-xl bg-[#111520] border border-slate-700/80 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div>
            <h2 className="font-display text-xl font-bold tracking-wide text-amber-400">
              出招表与键盘操作说明
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              同时支持经典街机搓招（↓↘→ / →↓↘ / ↓↙←）与键盘一键必杀快捷键
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="关闭"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {/* Controls Layout */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-lg bg-slate-900/80 border border-slate-800">
              <div className="text-sm font-bold text-amber-400 mb-2">1P 键盘按键</div>
              <div className="grid grid-cols-2 gap-y-2 gap-x-3 text-xs text-slate-300">
                <div><span className="font-mono-num text-white font-bold">W A S D</span> · 跳 / 左 / 蹲 / 右</div>
                <div><span className="font-mono-num text-white font-bold">拉后键</span> · 站立/下蹲防御</div>
                <div><span className="font-mono-num text-white font-bold">J / K</span> · 轻拳 / 重拳</div>
                <div><span className="font-mono-num text-white font-bold">U / I</span> · 轻脚 / 重脚 (蹲I扫腿)</div>
                <div><span className="font-mono-num text-amber-300 font-bold">O / L / P</span> · 必杀 1 / 2 / 3</div>
                <div><span className="font-mono-num text-sky-300 font-bold">Space</span> · 气满释放超必杀</div>
                <div><span className="font-mono-num text-rose-300 font-bold">H / J+U</span> · 近身过肩摔 (拉后反向背摔)</div>
                <div><span className="font-mono-num text-rose-300 font-bold">近身 ←/→ + K/I</span> · 经典街机近身摔跤</div>
                <div><span className="font-mono-num text-white font-bold">Esc</span> · 暂停 / 出招表</div>
              </div>
            </div>

            <div className="p-4 rounded-lg bg-slate-900/80 border border-slate-800">
              <div className="text-sm font-bold text-sky-400 mb-2">
                {is2P ? '2P 同屏键盘按键' : '经典格斗进阶技巧'}
              </div>
              {is2P ? (
                <div className="grid grid-cols-2 gap-y-2 gap-x-3 text-xs text-slate-300">
                  <div><span className="font-mono-num text-white font-bold">↑ ← ↓ →</span> · 方向移动与防御</div>
                  <div><span className="font-mono-num text-white font-bold">Num1 / ,</span> · 轻拳</div>
                  <div><span className="font-mono-num text-white font-bold">Num2 / .</span> · 重拳</div>
                  <div><span className="font-mono-num text-white font-bold">Num4 / /</span> · 轻脚</div>
                  <div><span className="font-mono-num text-white font-bold">Num5 / ;</span> · 重脚 (扫堂腿)</div>
                  <div><span className="font-mono-num text-rose-300 font-bold">Num7 / \</span> · 摔投 (或近身←→+重拳脚)</div>
                  <div><span className="font-mono-num text-amber-300 font-bold">Num6 / &apos;</span> · 必杀 1</div>
                  <div><span className="font-mono-num text-amber-300 font-bold">Num3 / [</span> · 必杀 2</div>
                  <div><span className="font-mono-num text-sky-300 font-bold">Num0 / Enter</span> · 超必杀</div>
                </div>
              ) : (
                <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed">
                  <li>· 近身贴脸按 <span className="text-rose-300 font-bold">H</span>、<span className="text-rose-300 font-bold">J+U</span> 或 <span className="text-rose-300 font-bold">→/← + 重拳/重脚</span> 可破防摔投；按住后方向为反向背摔换边，被摔瞬间同步按投键可触发“拆投”挣脱。</li>
                  <li>· 桑吉尔夫近身发动必杀 2（<span className="text-amber-300 font-bold">L</span>）可直接抓人腾空施展“螺旋打桩机”高伤摔技。</li>
                  <li>· 普通拳脚命中瞬间接必杀技可取消收招硬直打出高伤连段，连续重击还能打出眩晕！</li>
                </ul>
              )}
            </div>
          </div>

          {/* Character Special Move Lists */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              { label: '1P', fighter: p1, accent: 'text-amber-400' },
              { label: is2P ? '2P' : 'CPU / 对手', fighter: p2, accent: 'text-sky-400' },
            ].map(({ label, fighter, accent }) => (
              <div key={`${label}-${fighter.id}`} className="p-4 rounded-lg bg-slate-900/60 border border-slate-800">
                <div className="flex items-baseline justify-between mb-3 pb-2 border-b border-slate-800">
                  <span className={`font-display font-bold text-base ${accent}`}>
                    {label} · {fighter.name} ({fighter.enName})
                  </span>
                  <span className="text-xs text-slate-400">{fighter.style}</span>
                </div>
                <div className="space-y-2.5">
                  {SPECIAL_MOVE_IDS.map((mid) => {
                    const move = fighter.moves[mid];
                    return (
                      <div key={mid} className="flex items-center justify-between gap-2 text-xs">
                        <div>
                          <div className="font-bold text-slate-100">
                            {move.name}{' '}
                            <span className="text-slate-500 font-display font-normal">{move.enName}</span>
                          </div>
                        </div>
                        <div className="text-right font-mono-num shrink-0">
                          <span className={move.isSuper ? 'text-sky-300 font-bold' : 'text-amber-300 font-bold'}>
                            {move.commandText}
                          </span>
                          {move.shortcutText && !move.isSuper && (
                            <span className="text-slate-400 ml-2">键 {move.shortcutText}</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-slate-800 flex flex-wrap items-center justify-end gap-3 bg-slate-950/60">
          {onQuitToSelect && (
            <button
              type="button"
              onClick={onQuitToSelect}
              className="px-4 py-2 rounded-lg text-xs font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              返回选人界面
            </button>
          )}
          {onRestart && (
            <button
              type="button"
              onClick={onRestart}
              className="px-4 py-2 rounded-lg text-xs font-medium text-slate-100 bg-slate-700 hover:bg-slate-600 transition-colors cursor-pointer whitespace-nowrap"
            >
              重新开始本局
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-lg text-xs font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 transition-colors cursor-pointer whitespace-nowrap"
          >
            继续战斗
          </button>
        </div>
      </div>
    </div>
  );
};
