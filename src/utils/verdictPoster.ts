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
 * Generates an optical blueprint style HD PNG decision sheet for sharing/archiving before checkout.
 */
export async function generateVerdictPoster(input: VerdictPosterInput): Promise<string> {
  const { room, calibration, ranked, uncertaintyCm, viewportSnapshotUrl } = input;
  const W = 1080;
  const rowCount = Math.min(4, ranked.length);
  const H = 980 + rowCount * 116 + 130;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#090B0E';
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
  ctx.lineWidth = 1;
  for (let gx = 0; gx < W; gx += 36) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, H);
    ctx.stroke();
  }
  for (let gy = 0; gy < H; gy += 36) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(W, gy);
    ctx.stroke();
  }

  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(0, 0, W, 6);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 38px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
  ctx.fillText('尺间 · 86 激光实景试摆决策单', 56, 78);

  const spec = REF_OBJECT_SPECS[calibration.refType];
  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 22px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
  ctx.fillText(
    `${room.name}  ·  实测净宽 ${calibration.wallBounds.rightCm}cm  ·  ${spec.label}标定 (±${uncertaintyCm}cm)`,
    56,
    118
  );

  drawRoundedRect(ctx, W - 266, 46, 210, 48, 12);
  ctx.fillStyle = 'rgba(245, 158, 11, 0.14)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#FBBF24';
  ctx.font = '600 20px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`误差带 ±${uncertaintyCm} cm`, W - 161, 77);
  ctx.textAlign = 'left';

  const frameX = 56;
  const frameY = 148;
  const frameW = W - 112;
  const frameH = 660;

  drawRoundedRect(ctx, frameX, frameY, frameW, frameH, 20);
  ctx.fillStyle = '#111419';
  ctx.fill();
  ctx.save();
  drawRoundedRect(ctx, frameX, frameY, frameW, frameH, 20);
  ctx.clip();

  const imgSrc = viewportSnapshotUrl || room.imageUrl;
  try {
    const img = await loadImage(imgSrc);
    const scale = Math.min(frameW / img.width, frameH / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    const dx = frameX + (frameW - dw) * 0.5;
    const dy = frameY + (frameH - dh) * 0.5;
    ctx.drawImage(img, dx, dy, dw, dh);
  } catch {
    // ignore snapshot failure
  }
  ctx.restore();

  drawRoundedRect(ctx, frameX, frameY, frameW, frameH, 20);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const winner = ranked[0];
  const bannerY = frameY + frameH + 28;
  const isSafe = winner && winner.evaluation.verdict === 'safe';
  const isWarn = winner && winner.evaluation.verdict === 'borderline';
  const bannerBorder = isSafe ? '#10B981' : isWarn ? '#F59E0B' : '#F43F5E';
  const bannerBg = isSafe
    ? 'rgba(16, 185, 129, 0.12)'
    : isWarn
      ? 'rgba(245, 158, 11, 0.12)'
      : 'rgba(244, 63, 94, 0.14)';

  drawRoundedRect(ctx, 56, bannerY, W - 112, 108, 16);
  ctx.fillStyle = bannerBg;
  ctx.fill();
  ctx.strokeStyle = bannerBorder;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = bannerBorder;
  ctx.font = '700 22px "PingFang SC", system-ui, sans-serif';
  ctx.fillText(
    isSafe ? '● 首选稳妥推荐' : isWarn ? '▲ 最佳候选仍处临界误差区' : '■ 全部候选均存在碰撞风险',
    84,
    bannerY + 42
  );

  if (winner) {
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '600 26px "PingFang SC", system-ui, sans-serif';
    ctx.fillText(
      `${winner.product.name}（${winner.product.widthCm}×${winner.product.heightCm}×${winner.product.depthCm}cm）`,
      84,
      bannerY + 82
    );
  }

  let rowY = bannerY + 136;
  ranked.slice(0, 4).forEach((item, idx) => {
    const v = item.evaluation.verdict;
    const dotColor = v === 'safe' ? '#10B981' : v === 'borderline' ? '#F59E0B' : '#F43F5E';
    const verdictLabel = v === 'safe' ? '稳妥放行' : v === 'borderline' ? '误差高危' : '碰撞劝退';

    drawRoundedRect(ctx, 56, rowY, W - 112, 98, 14);
    ctx.fillStyle = '#13171F';
    ctx.fill();
    ctx.strokeStyle = idx === 0 ? 'rgba(245, 158, 11, 0.4)' : 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = dotColor;
    ctx.beginPath();
    ctx.arc(92, rowY + 49, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '600 24px "PingFang SC", system-ui, sans-serif';
    ctx.fillText(`#${item.rank} ${item.product.name}`, 120, rowY + 41);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 19px ui-monospace, SFMono-Regular, Menlo, monospace';
    const clearSum = item.product.clearance.leftCm + item.product.clearance.rightCm;
    const dimText = `机身 ${item.product.widthCm}×${item.product.heightCm}×${item.product.depthCm}cm${
      clearSum > 0 ? ` · 含净空宽 ${item.evaluation.effectiveWidthCm}cm` : ''
    }`;
    ctx.fillText(dimText, 120, rowY + 75);

    ctx.textAlign = 'right';
    ctx.fillStyle = dotColor;
    ctx.font = '700 22px "PingFang SC", system-ui, sans-serif';
    ctx.fillText(`${verdictLabel} · ${item.evaluation.fitScore}分`, W - 84, rowY + 41);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '500 18px "PingFang SC", system-ui, sans-serif';
    const shortReason =
      item.evaluation.conflicts[0]?.title ||
      `最窄边距 +${item.evaluation.minHorizontalMarginCm}cm`;
    ctx.fillText(shortReason, W - 84, rowY + 75);
    ctx.textAlign = 'left';

    rowY += 116;
  });

  ctx.fillStyle = '#64748B';
  ctx.font = '500 18px "PingFang SC", system-ui, sans-serif';
  ctx.fillText(
    `尺间 · 86 激光试摆仪生成  |  单图透视标定存在 ±${uncertaintyCm}cm 物理误差带，贴墙极窄缝隙下单前请卷尺复核。`,
    56,
    H - 46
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
