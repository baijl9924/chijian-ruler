import React from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Award,
  CheckCircle2,
  Layers,
  Plus,
  Trash2,
} from 'lucide-react';
import { CandidateProduct, FitEvaluation, RankedCandidate } from '../types';

interface CandidateDockProps {
  candidates: CandidateProduct[];
  ranked: RankedCandidate[];
  activeId: string;
  ghostId: string | null;
  showGhost: boolean;
  evaluation: FitEvaluation;
  wallWidthCm: number;
  onSelectActive: (id: string) => void;
  onPinGhost: (id: string) => void;
  onRemoveCandidate: (id: string) => void;
  onOpenAddProduct: () => void;
  onOpenVerdictSheet: () => void;
}

export const CandidateDock: React.FC<CandidateDockProps> = ({
  candidates,
  ranked,
  activeId,
  ghostId,
  showGhost,
  evaluation,
  wallWidthCm,
  onSelectActive,
  onPinGhost,
  onRemoveCandidate,
  onOpenAddProduct,
  onOpenVerdictSheet,
}) => {
  const rankMap = new Map(ranked.map((r) => [r.product.id, r]));

  const verdictUi =
    evaluation.verdict === 'safe'
      ? {
          wrap: 'border-emerald-500/30 bg-emerald-500/[0.08]',
          icon: CheckCircle2,
          iconColor: 'text-emerald-400',
          titleColor: 'text-emerald-200',
        }
      : evaluation.verdict === 'borderline'
        ? {
            wrap: 'border-amber-500/35 bg-amber-500/[0.09]',
            icon: AlertTriangle,
            iconColor: 'text-amber-400',
            titleColor: 'text-amber-200',
          }
        : {
            wrap: 'border-rose-500/40 bg-rose-500/[0.1]',
            icon: AlertOctagon,
            iconColor: 'text-rose-400',
            titleColor: 'text-rose-200',
          };

  const VerdictIcon = verdictUi.icon;

  return (
    <aside
      aria-label="候选商品实景对比控制台"
      className="z-20 flex shrink-0 flex-col border-t border-white/[0.08] bg-[#101319] lg:h-full lg:w-[392px] lg:border-l lg:border-t-0"
    >
      <div className="border-b border-white/[0.07] p-3 lg:p-4">
        <div className={`rounded-xl border px-3 py-2.5 ${verdictUi.wrap}`}>
          <div className="flex items-start gap-2">
            <VerdictIcon className={`mt-0.5 h-4 w-4 shrink-0 ${verdictUi.iconColor}`} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className={`text-xs font-bold leading-snug sm:text-[13px] ${verdictUi.titleColor}`}>
                {evaluation.headline}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                {evaluation.actionTip}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-2.5 grid grid-cols-4 gap-1.5 text-center">
          <div className="rounded-lg border border-white/[0.06] bg-[#161A22] px-1.5 py-1.5">
            <div className="text-[10px] text-slate-400">可用墙宽</div>
            <div className="font-mono-tech mt-0.5 text-xs font-semibold text-slate-100">
              {wallWidthCm}cm
            </div>
          </div>
          <div className="rounded-lg border border-white/[0.06] bg-[#161A22] px-1.5 py-1.5">
            <div className="text-[10px] text-slate-400">含净空宽</div>
            <div className="font-mono-tech mt-0.5 text-xs font-semibold text-sky-300">
              {evaluation.effectiveWidthCm}cm
            </div>
          </div>
          <div className="rounded-lg border border-white/[0.06] bg-[#161A22] px-1.5 py-1.5">
            <div className="text-[10px] text-slate-400">最窄余量</div>
            <div
              className={`font-mono-tech mt-0.5 text-xs font-semibold ${
                evaluation.minHorizontalMarginCm < 0
                  ? 'text-rose-400'
                  : evaluation.minHorizontalMarginCm < evaluation.uncertaintyCm
                    ? 'text-amber-300'
                    : 'text-emerald-300'
              }`}
            >
              {evaluation.minHorizontalMarginCm >= 0
                ? `+${evaluation.minHorizontalMarginCm}`
                : evaluation.minHorizontalMarginCm}
              cm
            </div>
          </div>
          <div className="rounded-lg border border-white/[0.06] bg-[#161A22] px-1.5 py-1.5">
            <div className="text-[10px] text-slate-400">置信误差</div>
            <div className="font-mono-tech mt-0.5 text-xs font-semibold text-amber-300">
              ±{evaluation.uncertaintyCm}cm
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col overflow-hidden px-3 pt-2.5 lg:px-4 lg:pt-3">
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>候选商品 PK 列表</span>
            <span className="font-mono-tech rounded bg-white/[0.07] px-1.5 py-0.5 text-[10px] text-slate-300">
              {candidates.length} 款
            </span>
          </div>
          <span className="text-[10px] text-slate-400">点卡片切换 · 叠影图标设对照</span>
        </div>

        <div className="scroll-thin flex gap-2 overflow-x-auto pb-2 lg:flex-1 lg:flex-col lg:overflow-x-hidden lg:overflow-y-auto lg:pr-1">
          {candidates.map((item) => {
            const isActive = item.id === activeId;
            const isGhost = showGhost && ghostId === item.id && !isActive;
            const rankedEntry = rankMap.get(item.id);
            const verdict = rankedEntry?.evaluation.verdict || 'borderline';
            const dotColor =
              verdict === 'safe'
                ? 'bg-emerald-400'
                : verdict === 'borderline'
                  ? 'bg-amber-400'
                  : 'bg-rose-400';
            const verdictTag =
              verdict === 'safe' ? '稳妥' : verdict === 'borderline' ? '临界' : '会撞';
            const verdictTagColor =
              verdict === 'safe'
                ? 'text-emerald-300 bg-emerald-500/15 border-emerald-500/30'
                : verdict === 'borderline'
                  ? 'text-amber-300 bg-amber-500/15 border-amber-500/30'
                  : 'text-rose-300 bg-rose-500/15 border-rose-500/30';

            const sideClearSum = item.clearance.leftCm + item.clearance.rightCm;

            return (
              <div
                key={item.id}
                onClick={() => onSelectActive(item.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectActive(item.id);
                  }
                }}
                className={`btn-press group relative flex w-[220px] shrink-0 cursor-pointer flex-col justify-between rounded-xl border p-2.5 text-left lg:w-full ${
                  isActive
                    ? 'border-amber-400/75 bg-[#191E28] shadow-[0_0_0_1px_rgba(245,158,11,0.22)]'
                    : isGhost
                      ? 'border-emerald-500/45 bg-[#121D1A]'
                      : 'border-white/[0.08] bg-[#151921] hover:border-white/[0.16]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className={`h-2 w-2 shrink-0 rounded-full ${dotColor}`} aria-hidden="true" />
                      <span className="truncate text-xs font-semibold text-slate-100">
                        {item.name}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                      <span className="font-mono-tech text-slate-200">
                        {item.widthCm}×{item.heightCm}×{item.depthCm}cm
                      </span>
                      {sideClearSum > 0 && (
                        <span className="font-mono-tech rounded bg-sky-500/15 px-1 text-[10px] text-sky-300">
                          +缝{sideClearSum}
                        </span>
                      )}
                      {item.price > 0 && (
                        <span className="font-mono-tech text-[10px] text-slate-400">
                          ¥{item.price}
                        </span>
                      )}
                    </div>
                  </div>

                  <span
                    className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${verdictTagColor}`}
                  >
                    {verdictTag}
                  </span>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-1.5">
                  <span className="truncate text-[10px] text-slate-400">
                    {isActive
                      ? '当前试摆主框'
                      : isGhost
                        ? '已钉为绿色叠影对照'
                        : item.sourceTag}
                  </span>

                  <div className="flex shrink-0 items-center gap-1">
                    {!isActive && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onPinGhost(item.id);
                        }}
                        className={`btn-press flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${
                          isGhost
                            ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                            : 'border-white/10 bg-white/[0.04] text-slate-300 hover:border-emerald-500/40 hover:text-emerald-200'
                        }`}
                        title="设为同屏绿色叠影对比款"
                      >
                        <Layers className="h-3 w-3" aria-hidden="true" />
                        <span>{isGhost ? '叠影中' : '叠影PK'}</span>
                      </button>
                    )}

                    {candidates.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveCandidate(item.id);
                        }}
                        aria-label={`移除候选商品 ${item.name}`}
                        className="btn-press rounded-md p-1 text-slate-500 hover:bg-rose-500/15 hover:text-rose-300"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="safe-pb flex items-center gap-2 border-t border-white/[0.08] bg-[#0D1015] px-3 pt-2.5 lg:px-4 lg:py-3">
        <button
          type="button"
          onClick={onOpenAddProduct}
          className="btn-press flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2.5 text-xs font-bold text-slate-950 shadow-lg hover:bg-amber-400"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>传商品详情图 / 输尺寸 PK</span>
        </button>

        <button
          type="button"
          onClick={onOpenVerdictSheet}
          className="btn-press flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-white/[0.14] bg-[#181D27] px-3.5 py-2.5 text-xs font-semibold text-slate-100 hover:border-amber-400/50 hover:bg-[#1E2430]"
        >
          <Award className="h-4 w-4 text-amber-400" aria-hidden="true" />
          <span>PK 决策单</span>
        </button>
      </div>
    </aside>
  );
};
