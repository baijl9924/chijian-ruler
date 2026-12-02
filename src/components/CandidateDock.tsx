import React from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  FileCheck2,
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
  mode: 'fit' | 'calibrate';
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
  mode,
  evaluation,
  wallWidthCm,
  onSelectActive,
  onPinGhost,
  onRemoveCandidate,
  onOpenAddProduct,
  onOpenVerdictSheet,
}) => {
  const rankMap = new Map(ranked.map((r) => [r.product.id, r]));

  const verdictMeta =
    evaluation.verdict === 'safe'
      ? {
          band: 'border-[#B6DEC9] bg-[#EAF5EF]',
          stamp: 'border-[#147A52] text-[#147A52] bg-white',
          icon: CheckCircle2,
          iconColor: 'text-[#147A52]',
          titleColor: 'text-[#0F5C3D]',
          bodyColor: 'text-[#1B5E42]',
          label: '稳妥放行',
        }
      : evaluation.verdict === 'borderline'
        ? {
            band: 'border-[#EBD1A0] bg-[#FDF5E6]',
            stamp: 'border-[#A85E08] text-[#A85E08] bg-white',
            icon: AlertTriangle,
            iconColor: 'text-[#A85E08]',
            titleColor: 'text-[#7C4406]',
            bodyColor: 'text-[#754308]',
            label: '临界复测',
          }
        : {
            band: 'border-[#F1B9B4] bg-[#FDEEEC]',
            stamp: 'border-[#C23127] text-[#C23127] bg-white',
            icon: AlertOctagon,
            iconColor: 'text-[#C23127]',
            titleColor: 'text-[#962119]',
            bodyColor: 'text-[#87241D]',
            label: '碰撞劝退',
          };

  const VerdictIcon = verdictMeta.icon;

  return (
    <aside
      aria-label="尺寸交底与候选对比栏"
      className={`z-20 shrink-0 flex-col border-t border-[#D6DEE8] bg-[#F4F6F9] lg:h-full lg:w-[392px] lg:border-l lg:border-t-0 ${
        mode === 'calibrate' ? 'hidden lg:flex' : 'flex'
      }`}
    >
      {/* 1. Architectural Site-Acceptance Verdict Stamp */}
      <div className="border-b border-[#D6DEE8] bg-[#F9FAFC] p-2.5 lg:p-4">
        <div className={`rounded-xl border p-2.5 lg:p-3 ${verdictMeta.band}`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <VerdictIcon className={`h-4 w-4 shrink-0 ${verdictMeta.iconColor}`} aria-hidden="true" />
              <span
                className={`rounded border px-1.5 py-0.5 text-[11px] font-bold tracking-wide ${verdictMeta.stamp}`}
              >
                {verdictMeta.label}
              </span>
            </div>
            <span className={`font-mono-tech text-xs font-semibold ${verdictMeta.bodyColor}`}>
              适配评分 {evaluation.fitScore} / 100
            </span>
          </div>

          <p className={`mt-1.5 text-[13px] font-bold leading-snug lg:mt-2 ${verdictMeta.titleColor}`}>
            {evaluation.headline}
          </p>
          <p className={`mt-1 hidden text-xs leading-relaxed lg:block ${verdictMeta.bodyColor}`}>
            {evaluation.actionTip}
          </p>
        </div>

        {/* Single-row Hairline Dimension Specification Ledger */}
        <dl className="mt-2 grid grid-cols-4 divide-x divide-[#D6DEE8] border-y border-[#D6DEE8] py-1.5 text-center lg:mt-3 lg:py-2">
          <div className="px-1">
            <dt className="text-[11px] font-medium text-[#596676]">可用墙宽</dt>
            <dd className="font-mono-tech mt-0.5 whitespace-nowrap text-xs font-semibold text-[#151D26]">
              {wallWidthCm}cm
            </dd>
          </div>
          <div className="px-1">
            <dt className="text-[11px] font-medium text-[#596676]">含净空宽</dt>
            <dd className="font-mono-tech mt-0.5 whitespace-nowrap text-xs font-semibold text-[#1D5AE0]">
              {evaluation.effectiveWidthCm}cm
            </dd>
          </div>
          <div className="px-1">
            <dt className="text-[11px] font-medium text-[#596676]">最窄余量</dt>
            <dd
              className={`font-mono-tech mt-0.5 whitespace-nowrap text-xs font-semibold ${
                evaluation.minHorizontalMarginCm < 0
                  ? 'text-[#C23127]'
                  : evaluation.minHorizontalMarginCm < evaluation.uncertaintyCm
                    ? 'text-[#A85E08]'
                    : 'text-[#147A52]'
              }`}
            >
              {evaluation.minHorizontalMarginCm >= 0
                ? `+${evaluation.minHorizontalMarginCm}`
                : evaluation.minHorizontalMarginCm}
              cm
            </dd>
          </div>
          <div className="px-1">
            <dt className="text-[11px] font-medium text-[#596676]">物理误差</dt>
            <dd className="font-mono-tech mt-0.5 whitespace-nowrap text-xs font-semibold text-[#A85E08]">
              ±{evaluation.uncertaintyCm}cm
            </dd>
          </div>
        </dl>
      </div>

      {/* 2. Candidate Comparison Ledger */}
      <div className="flex flex-1 flex-col overflow-hidden px-3 pt-2 lg:px-4 lg:pt-3">
        <div className="mb-1.5 flex items-center justify-between lg:mb-2">
          <h2 className="text-xs font-semibold text-[#151D26]">
            同墙候选对比
            <span className="font-mono-tech ml-1.5 text-[11px] font-normal text-[#596676]">
              ({candidates.length} 款)
            </span>
          </h2>
          <span className="hidden text-[11px] text-[#596676] sm:inline">点选切换 · 钉选叠影</span>
        </div>

        <div className="scroll-thin flex gap-2 overflow-x-auto pb-2 lg:flex-1 lg:flex-col lg:overflow-x-hidden lg:overflow-y-auto lg:pr-1">
          {candidates.map((item) => {
            const isActive = item.id === activeId;
            const isGhost = showGhost && ghostId === item.id && !isActive;
            const rankedEntry = rankMap.get(item.id);
            const verdict = rankedEntry?.evaluation.verdict || 'borderline';

            const statusBadge =
              verdict === 'safe'
                ? 'border-[#B6DEC9] bg-[#EAF5EF] text-[#147A52]'
                : verdict === 'borderline'
                  ? 'border-[#EBD1A0] bg-[#FDF5E6] text-[#A85E08]'
                  : 'border-[#F1B9B4] bg-[#FDEEEC] text-[#C23127]';
            const statusText = verdict === 'safe' ? '稳妥' : verdict === 'borderline' ? '临界' : '会撞';
            const dotColor =
              verdict === 'safe'
                ? 'bg-[#147A52]'
                : verdict === 'borderline'
                  ? 'bg-[#A85E08]'
                  : 'bg-[#C23127]';

            const sideClearSum = item.clearance.leftCm + item.clearance.rightCm;

            return (
              <article
                key={item.id}
                className={`flex w-[228px] shrink-0 flex-col justify-between rounded-xl border p-2.5 lg:w-full lg:p-3 ${
                  isActive
                    ? 'border-[#17324D] bg-white'
                    : isGhost
                      ? 'border-[#B6DEC9] bg-[#F3FAF6]'
                      : 'border-[#D6DEE8] bg-[#F9FAFC] hover:border-[#9AA9BC] hover:bg-white'
                }`}
              >
                <button
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => onSelectActive(item.id)}
                  className="btn-press flex w-full items-start justify-between gap-2 text-left"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className={`h-2 w-2 shrink-0 rounded-full ${dotColor}`} aria-hidden="true" />
                      <span className="truncate text-[13px] font-semibold text-[#151D26]">
                        {item.name}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#4D5968]">
                      <span className="font-mono-tech font-medium text-[#151D26]">
                        {item.widthCm}×{item.heightCm}×{item.depthCm}cm
                      </span>
                      {sideClearSum > 0 && (
                        <span className="font-mono-tech text-[11px] font-medium text-[#1D5AE0]">
                          +缝{sideClearSum}cm
                        </span>
                      )}
                      {item.price > 0 && (
                        <span className="font-mono-tech text-[#596676]">¥{item.price}</span>
                      )}
                    </div>
                  </div>

                  <span
                    className={`shrink-0 rounded border px-1.5 py-0.5 text-[11px] font-semibold ${statusBadge}`}
                  >
                    {statusText}
                  </span>
                </button>

                <div className="mt-1.5 flex items-center justify-between gap-2 border-t border-[#E4EAF1] pt-1.5 lg:mt-2.5 lg:pt-2">
                  <span
                    className={`truncate text-[11px] ${
                      isGhost ? 'font-medium text-[#146C49]' : 'text-[#596676]'
                    }`}
                  >
                    {isActive ? '当前主试摆框' : isGhost ? '绿色叠影对照中' : item.sourceTag}
                  </span>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {!isActive && (
                      <button
                        type="button"
                        onClick={() => onPinGhost(item.id)}
                        className={`btn-press flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                          isGhost
                            ? 'border-[#147A52] bg-[#147A52] text-white'
                            : 'border-[#D6DEE8] bg-white text-[#4D5968] hover:border-[#147A52] hover:text-[#147A52]'
                        }`}
                      >
                        <Layers className="h-3 w-3" aria-hidden="true" />
                        <span>{isGhost ? '叠影中' : '叠影对比'}</span>
                      </button>
                    )}

                    {candidates.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onRemoveCandidate(item.id)}
                        aria-label={`移除候选商品 ${item.name}`}
                        className="btn-press rounded-md p-1 text-[#596676] hover:bg-[#FDEEEC] hover:text-[#C23127]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* 3. Primary Prussian Navy Footer Action Bar */}
      <div className="safe-pb flex items-center gap-2 border-t border-[#D6DEE8] bg-[#F9FAFC] px-3 pt-2 lg:px-4 lg:py-3.5">
        <button
          type="button"
          onClick={onOpenAddProduct}
          className="btn-press flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#17324D] px-3 py-2.5 text-xs font-semibold text-white hover:bg-[#204468]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>传详情图 / 输尺寸 PK</span>
        </button>

        <button
          type="button"
          onClick={onOpenVerdictSheet}
          className="btn-press flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#BCC7D6] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#17324D] hover:border-[#17324D] hover:bg-[#F4F6F9]"
        >
          <FileCheck2 className="h-4 w-4 text-[#17324D]" aria-hidden="true" />
          <span>交底决策单</span>
        </button>
      </div>
    </aside>
  );
};
