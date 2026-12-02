import React, { useEffect, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Download,
  FileCheck2,
  Layers,
  Loader2,
  X,
} from 'lucide-react';
import { RankedCandidate, RoomScene } from '../types';
import { REF_OBJECT_SPECS, WallCalibration } from '../engine/homography';

interface ComparisonVerdictSheetProps {
  open: boolean;
  room: RoomScene;
  calibration: WallCalibration;
  ranked: RankedCandidate[];
  uncertaintyCm: number;
  captureSnapshot: () => string | null;
  onSelectActive: (id: string) => void;
  onPinGhost: (id: string) => void;
  onClose: () => void;
  onNotify: (tone: 'info' | 'success' | 'warn', text: string) => void;
}

export const ComparisonVerdictSheet: React.FC<ComparisonVerdictSheetProps> = ({
  open,
  room,
  calibration,
  ranked,
  uncertaintyCm,
  captureSnapshot,
  onSelectActive,
  onPinGhost,
  onClose,
  onNotify,
}) => {
  const [exporting, setExporting] = useState(false);
  const [posterPreview, setPosterPreview] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setPosterPreview(null);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const winner = ranked[0];
  const refSpec = REF_OBJECT_SPECS[calibration.refType];

  const handleExportPoster = async () => {
    setExporting(true);
    try {
      const snapshot = captureSnapshot();
      const { generateVerdictPoster, triggerPngDownload } = await import(
        '../utils/verdictPoster'
      );
      const dataUrl = await generateVerdictPoster({
        room,
        calibration,
        ranked,
        uncertaintyCm,
        viewportSnapshotUrl: snapshot,
      });
      setPosterPreview(dataUrl);
      triggerPngDownload(dataUrl, `尺间实景交底决策单-${room.shortName}.png`);
      onNotify('success', '高清《实景试摆交底单》PNG 已生成并开始下载');
    } catch {
      onNotify('warn', '生成交底单失败，请重试');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="verdict-sheet-title"
      className="sheet-backdrop fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="sheet-panel scroll-thin max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-t-2xl bg-[#F9FAFC] p-5 shadow-[0_20px_50px_rgba(23,30,42,0.22)] sm:rounded-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#D6DEE8] pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#17324D] text-white">
              <FileCheck2 className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 id="verdict-sheet-title" className="text-base font-bold text-[#151D26]">
                下单前实景试摆交底决策单
              </h2>
              <p className="font-mono-tech mt-0.5 text-[11px] text-[#4D5968]">
                {room.name} · 可用净宽 {calibration.wallBounds.rightCm}cm · {refSpec.label} (±
                {uncertaintyCm}cm)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭决策单"
            className="btn-press rounded-lg p-1.5 text-[#687687] hover:bg-[#E6EBF1] hover:text-[#151D26]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Winner Recommendation Banner */}
        {winner && (
          <div
            className={`mt-4 rounded-xl border p-3.5 ${
              winner.evaluation.verdict === 'safe'
                ? 'border-[#B6DEC9] bg-[#EAF5EF]'
                : winner.evaluation.verdict === 'borderline'
                  ? 'border-[#EBD1A0] bg-[#FDF5E6]'
                  : 'border-[#F1B9B4] bg-[#FDEEEC]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={`text-xs font-bold ${
                  winner.evaluation.verdict === 'safe'
                    ? 'text-[#0F5C3D]'
                    : winner.evaluation.verdict === 'borderline'
                      ? 'text-[#874B06]'
                      : 'text-[#9E241C]'
                }`}
              >
                {winner.evaluation.verdict === 'safe'
                  ? '综合验收通过 · 推荐首选下单'
                  : winner.evaluation.verdict === 'borderline'
                    ? '最佳候选落入测量误差带 · 建议卷尺复核'
                    : '当前所有候选均存在硬碰撞 · 建议更换更窄款式'}
              </span>
              <span className="font-mono-tech rounded border border-black/10 bg-white px-2 py-0.5 text-xs font-bold text-[#17324D]">
                {winner.evaluation.fitScore} 分
              </span>
            </div>
            <p className="mt-1.5 text-sm font-bold text-[#151D26]">
              {winner.product.name}
              <span
                className={`font-mono-tech ml-2 text-xs font-medium ${
                  winner.evaluation.verdict === 'safe'
                    ? 'text-[#1B5E42]'
                    : winner.evaluation.verdict === 'borderline'
                      ? 'text-[#754308]'
                      : 'text-[#87241D]'
                }`}
              >
                {winner.product.widthCm}×{winner.product.heightCm}×{winner.product.depthCm}cm
              </span>
            </p>
            <p
              className={`mt-1 text-xs leading-relaxed ${
                winner.evaluation.verdict === 'safe'
                  ? 'text-[#1B5E42]'
                  : winner.evaluation.verdict === 'borderline'
                    ? 'text-[#754308]'
                    : 'text-[#87241D]'
              }`}
            >
              {winner.evaluation.actionTip}
            </p>
          </div>
        )}

        {/* Ranked Candidate Acceptance Ledger */}
        <div className="mt-4 divide-y divide-[#D6DEE8] overflow-hidden rounded-xl border border-[#D6DEE8] bg-white">
          {ranked.map((item) => {
            const v = item.evaluation.verdict;
            const Icon =
              v === 'safe' ? CheckCircle2 : v === 'borderline' ? AlertTriangle : AlertOctagon;
            const badgeColor =
              v === 'safe'
                ? 'text-[#147A52] border-[#B6DEC9] bg-[#EAF5EF]'
                : v === 'borderline'
                  ? 'text-[#A85E08] border-[#EBD1A0] bg-[#FDF5E6]'
                  : 'text-[#C23127] border-[#F1B9B4] bg-[#FDEEEC]';
            const verdictText =
              v === 'safe' ? '稳妥放行' : v === 'borderline' ? '临界复测' : '碰撞劝退';

            return (
              <div key={item.product.id} className="p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tech flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#F4F6F9] text-[11px] font-bold text-[#17324D]">
                        {item.rank}
                      </span>
                      <span className="truncate text-[13px] font-bold text-[#151D26]">
                        {item.product.name}
                      </span>
                    </div>
                    <div className="font-mono-tech mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-[#4D5968]">
                      <span>
                        机身 {item.product.widthCm}×{item.product.heightCm}×{item.product.depthCm}cm
                      </span>
                      <span>含净空宽 {item.evaluation.effectiveWidthCm}cm</span>
                      {item.product.price > 0 && <span>¥{item.product.price}</span>}
                    </div>
                  </div>

                  <div
                    className={`flex shrink-0 items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold ${badgeColor}`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{verdictText}</span>
                  </div>
                </div>

                <div className="mt-2 rounded-lg bg-[#F4F6F9] px-3 py-2 text-[11px] leading-relaxed text-[#3B4654]">
                  {item.evaluation.conflicts.length > 0 ? (
                    <ul className="space-y-1">
                      {item.evaluation.conflicts.map((c) => (
                        <li key={c.id} className="flex items-start gap-1.5">
                          <span
                            className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                              c.severity === 'collision' ? 'bg-[#C23127]' : 'bg-[#A85E08]'
                            }`}
                            aria-hidden="true"
                          />
                          <span>
                            <strong className="text-[#151D26]">{c.title}</strong>：{c.detail}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <span className="font-medium text-[#147A52]">
                      左右墙界与全部插座/门扇/水阀均避让通过，最窄边距 +
                      {item.evaluation.minHorizontalMarginCm}cm（高于 ±{uncertaintyCm}cm 误差带）。
                    </span>
                  )}
                </div>

                <div className="mt-2.5 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onPinGhost(item.product.id);
                      onClose();
                    }}
                    className="btn-press flex items-center gap-1 rounded-md border border-[#D6DEE8] bg-white px-2.5 py-1 text-[11px] font-medium text-[#4D5968] hover:border-[#147A52] hover:text-[#147A52]"
                  >
                    <Layers className="h-3 w-3" aria-hidden="true" />
                    <span>设为叠影对照</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectActive(item.product.id);
                      onClose();
                    }}
                    className="btn-press rounded-md border border-[#17324D] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#17324D] hover:bg-[#17324D] hover:text-white"
                  >
                    切到此款试摆
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {posterPreview && (
          <div className="mt-4 rounded-xl border border-[#B6DEC9] bg-white p-2.5">
            <div className="mb-1.5 text-[11px] font-medium text-[#147A52]">
              高清交底决策单已生成（可发给同住人/家人确认或右键保存）
            </div>
            <img
              src={posterPreview}
              alt="尺间实景交底决策单预览"
              className="max-h-64 w-full rounded-lg border border-[#D6DEE8] object-contain"
            />
          </div>
        )}

        <div className="mt-4 flex flex-col gap-2 border-t border-[#D6DEE8] pt-3.5">
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportPoster}
            className="btn-press flex w-full items-center justify-center gap-2 rounded-xl bg-[#17324D] py-3 text-sm font-semibold text-white hover:bg-[#204468] disabled:opacity-65"
          >
            {exporting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{exporting ? '正在合成高清交底单 PNG...' : '导出高清《实景试摆交底单》PNG'}</span>
          </button>
          <p className="text-center text-[11px] text-[#596676]">
            诚实精度声明：单图透视标定存在 ±{uncertaintyCm}cm 物理误差，临界缝隙请在付款前用实体卷尺复核。
          </p>
        </div>
      </div>
    </div>
  );
};
