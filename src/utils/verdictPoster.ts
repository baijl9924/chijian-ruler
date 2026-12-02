import { RankedCandidate, RoomScene } from '../types';
import { REF_OBJECT_SPECS, WallCalibration } from '../engine/homography';

export interface VerdictPosterInput {
  room: RoomScene;
  calibration: WallCalibration;
  ranked: RankedCandidate[];
  uncertaintyCm: number;
  viewportSnapshotUrl: string | null;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('load image failed'));
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Generates an architectural daylight site-acceptance inspection ledger PNG
 * (warm ivory paper + Prussian navy header + circular inspection seal + hairline PK table).
 */
export async function generateVerdictPoster(input: VerdictPosterInput): Promise<string> {
  const { room, calibration, ranked, uncertaintyCm, viewportSnapshotUrl } = input;
  const W = 1080;
  const rowCount = Math.min(4, ranked.length);
  const H = 1010 + rowCount * 116 + 120;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Architectural blueprint stone-white stock ground
  ctx.fillStyle = '#F4F6F9';
  ctx.fillRect(0, 0, W, H);

  // Prussian Blueprint Navy top header band
  ctx.fillStyle = '#17324D';
  ctx.fillRect(0, 0, W, 142);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 38px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
  ctx.fillText('尺间 · 实景尺寸试摆交底单', 56, 72);

  const spec = REF_OBJECT_SPECS[calibration.refType];
  ctx.fillStyle = '#C5D5E6';
  ctx.font = '500 21px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
  ctx.fillText(
    `${room.name}  ·  实测净宽 ${calibration.wallBounds.rightCm}cm  ·  ${spec.label}标定 (±${uncertaintyCm}cm)`,
    56,
    112
  );

  // Precision stamp chip on header right
  drawRoundedRect(ctx, W - 270, 44, 214, 52, 10);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 20px "JetBrains Mono", ui-monospace, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`物理误差 ±${uncertaintyCm} cm`, W - 163, 77);
  ctx.textAlign = 'left';

  // Live annotated photographic plate framed in white studio mat
  const frameX = 56;
  const frameY = 176;
  const frameW = W - 112;
  const frameH = 650;

  ctx.save();
  ctx.shadowColor = 'rgba(28, 27, 25, 0.10)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  drawRoundedRect(ctx, frameX, frameY, frameW, frameH, 14);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  ctx.save();
  drawRoundedRect(ctx, frameX + 10, frameY + 10, frameW - 20, frameH - 20, 10);
  ctx.clip();

  const imgSrc = viewportSnapshotUrl || room.imageUrl;
  try {
    const img = await loadImage(imgSrc);
    const innerW = frameW - 20;
    const innerH = frameH - 20;
    const scale = Math.min(innerW / img.width, innerH / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    const dx = frameX + 10 + (innerW - dw) * 0.5;
    const dy = frameY + 10 + (innerH - dh) * 0.5;
    ctx.fillStyle = '#E6EBF1';
    ctx.fillRect(frameX + 10, frameY + 10, innerW, innerH);
    ctx.drawImage(img, dx, dy, dw, dh);
  } catch {
    // ignore snapshot failure
  }
  ctx.restore();

  // Winner callout banner + circular architectural inspection seal
  const winner = ranked[0];
  const bannerY = frameY + frameH + 28;
  const isSafe = winner && winner.evaluation.verdict === 'safe';
  const isWarn = winner && winner.evaluation.verdict === 'borderline';
  const sealColor = isSafe ? '#147A52' : isWarn ? '#A85E08' : '#C23127';
  const bannerBg = isSafe ? '#EAF5EF' : isWarn ? '#FDF5E6' : '#FDEEEC';
  const bannerBorder = isSafe ? '#B6DEC9' : isWarn ? '#EBD1A0' : '#F1B9B4';

  drawRoundedRect(ctx, 56, bannerY, W - 112, 114, 14);
  ctx.fillStyle = bannerBg;
  ctx.fill();
  ctx.strokeStyle = bannerBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = sealColor;
  ctx.font = '700 22px "PingFang SC", system-ui, sans-serif';
  ctx.fillText(
    isSafe ? '● 首选稳妥推荐' : isWarn ? '▲ 最佳候选仍处误差临界区' : '■ 全部候选均存在碰撞风险',
    84,
    bannerY + 42
  );

  if (winner) {
    ctx.fillStyle = '#151D26';
    ctx.font = '700 26px "PingFang SC", system-ui, sans-serif';
    ctx.fillText(
      `${winner.product.name}（${winner.product.widthCm}×${winner.product.heightCm}×${winner.product.depthCm}cm）`,
      84,
      bannerY + 84
    );
  }

  // Circular architectural acceptance seal on right of banner
  const sealCx = W - 134;
  const sealCy = bannerY + 57;
  ctx.save();
  ctx.translate(sealCx, sealCy);
  ctx.rotate(-0.14);
  ctx.beginPath();
  ctx.arc(0, 0, 42, 0, Math.PI * 2);
  ctx.strokeStyle = sealColor;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 35, 0, Math.PI * 2);
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = sealColor;
  ctx.textAlign = 'center';
  ctx.font = '700 18px "PingFang SC", sans-serif';
  ctx.fillText(isSafe ? '放行' : isWarn ? '复测' : '劝退', 0, -2);
  ctx.font = '600 13px "JetBrains Mono", monospace';
  ctx.fillText(`${winner?.evaluation.fitScore ?? 0} PTS`, 0, 18);
  ctx.restore();

  // Hairline PK Ledger Table
  let rowY = bannerY + 140;
  ranked.slice(0, 4).forEach((item, idx) => {
    const v = item.evaluation.verdict;
    const dotColor = v === 'safe' ? '#147A52' : v === 'borderline' ? '#A85E08' : '#C23127';
    const verdictLabel = v === 'safe' ? '稳妥放行' : v === 'borderline' ? '临界复测' : '碰撞劝退';

    drawRoundedRect(ctx, 56, rowY, W - 112, 98, 12);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = idx === 0 ? '#17324D' : '#D6DEE8';
    ctx.lineWidth = idx === 0 ? 2 : 1;
    ctx.stroke();

    ctx.fillStyle = dotColor;
    ctx.beginPath();
    ctx.arc(90, rowY + 49, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#151D26';
    ctx.font = '700 24px "PingFang SC", system-ui, sans-serif';
    ctx.fillText(`#${item.rank} ${item.product.name}`, 116, rowY + 41);

    ctx.fillStyle = '#4D5968';
    ctx.font = '500 19px "JetBrains Mono", ui-monospace, Menlo, monospace';
    const clearSum = item.product.clearance.leftCm + item.product.clearance.rightCm;
    const dimText = `机身 ${item.product.widthCm}×${item.product.heightCm}×${item.product.depthCm}cm${
      clearSum > 0 ? ` · 含净空宽 ${item.evaluation.effectiveWidthCm}cm` : ''
    }`;
    ctx.fillText(dimText, 116, rowY + 75);

    ctx.textAlign = 'right';
    ctx.fillStyle = dotColor;
    ctx.font = '700 22px "PingFang SC", system-ui, sans-serif';
    ctx.fillText(`${verdictLabel} · ${item.evaluation.fitScore}分`, W - 84, rowY + 41);

    ctx.fillStyle = '#4D5968';
    ctx.font = '500 18px "PingFang SC", system-ui, sans-serif';
    const shortReason =
      item.evaluation.conflicts[0]?.title ||
      `最窄边距 +${item.evaluation.minHorizontalMarginCm}cm`;
    ctx.fillText(shortReason, W - 84, rowY + 75);
    ctx.textAlign = 'left';

    rowY += 116;
  });

  // Footer precision disclosure
  ctx.fillStyle = '#4D5968';
  ctx.font = '500 18px "PingFang SC", system-ui, sans-serif';
  ctx.fillText(
    `尺间 · 实景尺寸试摆交底仪生成  |  单图透视存在 ±${uncertaintyCm}cm 物理误差带，极窄贴墙缝隙下单前请用卷尺复核。`,
    56,
    H - 44
  );

  return canvas.toDataURL('image/png');
}

export function triggerPngDownload(dataUrl: string, filename: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
