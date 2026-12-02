import React, { useEffect, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Award,
  CheckCircle2,
  Download,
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
      triggerPngDownload(dataUrl, `尺间试摆决策单-${room.shortName}.png`);
      onNotify('success', '高清实景试摆决策单已生成并开始下载');
    } catch {
      onNotify('warn', '生成决策单失败，请重试');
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
        className="sheet-panel scroll-thin max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-t-2xl border border-white/[0.12] bg-[#11151D] p-4 shadow-2xl sm:rounded-2xl sm:p-5"
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-amber-400" aria-hidden="true" />
            <div>
              <h2 id="verdict-sheet-title" className="text-base font-bold text-slate-50">
                多品同墙 PK 实景决策单
              </h2>
              <p className="font-mono-tech mt-0.5 text-[11px] text-slate-400">
                {room.name} · 墙宽 {calibration.wallBounds.rightCm}cm · {refSpec.label}标定 (±
                {uncertaintyCm}cm)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭决策单"
            className="btn-press rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.08] hover:text-slate-100"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {winner && (
          <div
            className={`mt-3.5 rounded-xl border p-3.5 ${
              winner.evaluation.verdict === 'safe'
                ? 'border-emerald-500/40 bg-emerald-500/[0.1]'
                : winner.evaluation.verdict === 'borderline'
                  ? 'border-amber-500/40 bg-amber-500/[0.1]'
                  : 'border-rose-500/45 bg-rose-500/[0.1]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-100">
                {winner.evaluation.verdict === 'safe'
                  ? '🏆 综合最优推荐下单'
                  : winner.evaluation.verdict === 'borderline'
                    ? '⚠️ 最佳候选仍落入测量误差带，需卷尺复核'
                    : '🚫 当前所有候选均会碰撞，建议换窄尺寸'}
              </span>
              <span className="font-mono-tech rounded-md bg-black/30 px-2 py-0.5 text-xs font-bold text-amber-300">
                {winner.evaluation.fitScore} 分
              </span>
            </div>
            <p className="mt-1.5 text-sm font-bold text-white">
              {winner.product.name}
              <span className="font-mono-tech ml-2 text-xs font-normal text-slate-300">
                {winner.product.widthCm}×{winner.product.heightCm}×{winner.product.depthCm}cm
              </span>
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              {winner.evaluation.actionTip}
            </p>
          </div>
        )}

        <div className="mt-3.5 space-y-2">
          {ranked.map((item) => {
            const v = item.evaluation.verdict;
            const Icon =
              v === 'safe' ? CheckCircle2 : v === 'borderline' ? AlertTriangle : AlertOctagon;
            const badgeColor =
              v === 'safe'
                ? 'text-emerald-300 border-emerald-500/35 bg-emerald-500/15'
                : v === 'borderline'
                  ? 'text-amber-300 border-amber-500/35 bg-amber-500/15'
                  : 'text-rose-300 border-rose-500/35 bg-rose-500/15';
            const verdictText = v === 'safe' ? '稳妥放行' : v === 'borderline' ? '临界高危' : '碰撞劝退';

            return (
              <div
                key={item.product.id}
                className="rounded-xl border border-white/[0.08] bg-[#161B24] p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tech flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-white/[0.08] text-[11px] font-bold text-slate-200">
                        {item.rank}
                      </span>
                      <span className="truncate text-xs font-bold text-slate-50 sm:text-sm">
                        {item.product.name}
                      </span>
                    </div>
                    <div className="font-mono-tech mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-slate-400">
                      <span>
                        机身 {item.product.widthCm}×{item.product.heightCm}×{item.product.depthCm}cm
                      </span>
                      <span>含净空宽 {item.evaluation.effectiveWidthCm}cm</span>
                      {item.product.price > 0 && <span>¥{item.product.price}</span>}
                    </div>
                  </div>

                  <div
                    className={`flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold ${badgeColor}`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{verdictText}</span>
                  </div>
                </div>

                <div className="mt-2 rounded-lg bg-[#10131A] px-2.5 py-2 text-[11px] leading-relaxed text-slate-300">
                  {item.evaluation.conflicts.length > 0 ? (
                    <ul className="space-y-1">
                      {item.evaluation.conflicts.map((c) => (
                        <li key={c.id} className="flex items-start gap-1.5">
                          <span
                            className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${
                              c.severity === 'collision' ? 'bg-rose-400' : 'bg-amber-400'
                            }`}
                            aria-hidden="true"
                          />
                          <span>
                            <strong className="text-slate-100">{c.title}</strong>：{c.detail}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <span className="text-emerald-300">
                      ✓ 左右墙界与全部插座/门扇/水阀均避让通过，最窄边距 +
                      {item.evaluation.minHorizontalMarginCm}cm（高于 ±{uncertaintyCm}cm 误差带）。
                    </span>
                  )}
                </div>

                <div className="mt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onPinGhost(item.product.id);
                      onClose();
                    }}
                    className="btn-press flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:border-emerald-400/40 hover:text-emerald-200"
                  >
                    <Layers className="h-3 w-3" aria-hidden="true" />
                    <span>设为叠影对比</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectActive(item.product.id);
                      onClose();
                    }}
                    className="btn-press rounded-lg border border-amber-500/35 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25"
                  >
                    切到此款试摆
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {posterPreview && (
          <div className="mt-3.5 rounded-xl border border-emerald-500/30 bg-[#0C1210] p-2.5">
            <div className="mb-1.5 flex items-center justify-between text-[11px] text-emerald-300">
              <span>高清决策单已生成（可右键或长按保存）</span>
            </div>
            <img
              src={posterPreview}
              alt="尺间实景试摆决策单预览"
              className="max-h-64 w-full rounded-lg border border-white/10 object-contain"
            />
          </div>
        )}

        <div className="mt-4 flex flex-col gap-2 border-t border-white/[0.08] pt-3.5">
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportPoster}
            className="btn-press flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 py-3 text-sm font-bold text-slate-950 shadow-lg hover:bg-amber-400 disabled:opacity-65"
          >
            {exporting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{exporting ? '正在合成高清决策单 PNG...' : '导出高清试摆决策单 PNG'}</span>
          </button>
          <p className="text-center text-[10px] text-slate-500">
            诚实精度承诺：单图透视估算存在 ±{uncertaintyCm}cm 物理误差，临界缝隙请下单前拿卷尺复测。
          </p>
        </div>
      </div>
    </div>
  );
};
