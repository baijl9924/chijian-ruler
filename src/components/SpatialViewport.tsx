import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import {
  Check,
  Crosshair,
  Grid3x3,
  Layers,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Wand2,
} from 'lucide-react';
import {
  CandidateProduct,
  FitEvaluation,
  ObstacleKind,
  Point2D,
  RefObjectType,
  RoomScene,
} from '../types';
import {
  imageToWorld,
  project3DBoxOnWall,
  REF_OBJECT_SPECS,
  WallCalibration,
  worldToImage,
} from '../engine/homography';

export interface SpatialViewportHandle {
  captureSnapshot: () => string | null;
}

interface SpatialViewportProps {
  room: RoomScene;
  calibration: WallCalibration;
  activeProduct: CandidateProduct;
  ghostProduct: CandidateProduct | null;
  placementXCm: number;
  ghostXCm: number;
  evaluation: FitEvaluation;
  uncertaintyCm: number;
  mode: 'fit' | 'calibrate';
  showGrid: boolean;
  showGhost: boolean;
  onModeChange: (mode: 'fit' | 'calibrate') => void;
  onToggleGrid: () => void;
  onToggleGhost: () => void;
  onPlacementChange: (xCm: number) => void;
  onAutoAvoid: () => void;
  onUpdateCalibration: (patch: {
    refType?: RefObjectType;
    refQuad?: [Point2D, Point2D, Point2D, Point2D];
    wallLeftNormX?: number;
    wallRightNormX?: number;
    floorBaselineNormY?: number;
  }) => void;
  onAddObstacle: (kind: ObstacleKind) => void;
  onClearCustomObstacles: () => void;
  onResetRoomCalibration: () => void;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

type DragTarget =
  | { type: 'furniture'; startWorldX: number; initialPlacementX: number }
  | { type: 'corner'; index: 0 | 1 | 2 | 3 }
  | { type: 'floor' }
  | { type: 'wallLeft' }
  | { type: 'wallRight' };

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function drawPillTag(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  bgColor: string,
  borderColor: string,
  textColor: string,
  fontSize = 11
) {
  ctx.save();
  ctx.font = `600 ${fontSize}px ui-monospace, "SFMono-Regular", Menlo, "PingFang SC", sans-serif`;
  const metrics = ctx.measureText(text);
  const padX = 7;
  const boxW = metrics.width + padX * 2;
  const boxH = fontSize + 9;
  const rx = x - boxW * 0.5;
  const ry = y - boxH * 0.5;
  const r = 6;

  ctx.beginPath();
  ctx.moveTo(rx + r, ry);
  ctx.lineTo(rx + boxW - r, ry);
  ctx.quadraticCurveTo(rx + boxW, ry, rx + boxW, ry + r);
  ctx.lineTo(rx + boxW, ry + boxH - r);
  ctx.quadraticCurveTo(rx + boxW, ry + boxH, rx + boxW - r, ry + boxH);
  ctx.lineTo(rx + r, ry + boxH);
  ctx.quadraticCurveTo(rx, ry + boxH, rx, ry + boxH - r);
  ctx.lineTo(rx, ry + r);
  ctx.quadraticCurveTo(rx, ry, rx + r, ry);
  ctx.closePath();

  ctx.fillStyle = bgColor;
  ctx.fill();
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 0.5);
  ctx.restore();
}

function tracePoly(
  ctx: CanvasRenderingContext2D,
  pts: Point2D[],
  rect: Rect
) {
  ctx.beginPath();
  pts.forEach((p, idx) => {
    const px = rect.x + p.x * rect.w;
    const py = rect.y + p.y * rect.h;
    if (idx === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
}

function drawDiagonalHatch(
  ctx: CanvasRenderingContext2D,
  pts: Point2D[],
  rect: Rect,
  strokeStyle: string,
  spacing = 10
) {
  ctx.save();
  tracePoly(ctx, pts, rect);
  ctx.clip();

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    const px = rect.x + p.x * rect.w;
    const py = rect.y + p.y * rect.h;
    minX = Math.min(minX, px);
    minY = Math.min(minY, py);
    maxX = Math.max(maxX, px);
    maxY = Math.max(maxY, py);
  }

  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = 1.25;
  const span = maxY - minY;
  ctx.beginPath();
  for (let x = minX - span; x < maxX + span; x += spacing) {
    ctx.moveTo(x, minY);
    ctx.lineTo(x + span, maxY);
  }
  ctx.stroke();
  ctx.restore();
}

function drawCategorySilhouette(
  ctx: CanvasRenderingContext2D,
  frontFace: [Point2D, Point2D, Point2D, Point2D],
  rect: Rect,
  category: CandidateProduct['category'],
  strokeColor: string
) {
  const lerp = (u: number, v: number): [number, number] => {
    const [tl, tr, br, bl] = frontFace;
    const topX = tl.x + (tr.x - tl.x) * u;
    const topY = tl.y + (tr.y - tl.y) * u;
    const botX = bl.x + (br.x - bl.x) * u;
    const botY = bl.y + (br.y - bl.y) * u;
    const x = topX + (botX - topX) * v;
    const y = topY + (botY - topY) * v;
    return [rect.x + x * rect.w, rect.y + y * rect.h];
  };

  const seg = (u1: number, v1: number, u2: number, v2: number) => {
    const [x1, y1] = lerp(u1, v1);
    const [x2, y2] = lerp(u2, v2);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };

  ctx.save();
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 1.3;
  ctx.setLineDash([4, 3]);

  if (category === 'desk') {
    seg(0, 0.08, 1, 0.08);
    seg(0.08, 0.08, 0.08, 1);
    seg(0.92, 0.08, 0.92, 1);
  } else if (category === 'fridge') {
    seg(0, 0.56, 1, 0.56);
    seg(0.5, 0.02, 0.5, 0.98);
  } else if (category === 'washer') {
    seg(0, 0.2, 1, 0.2);
    const [cx, cy] = lerp(0.5, 0.6);
    const [rxPt] = lerp(0.76, 0.6);
    const [, ryPt] = lerp(0.5, 0.84);
    const rx = Math.max(4, Math.abs(rxPt - cx));
    const ry = Math.max(4, Math.abs(ryPt - cy));
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (category === 'cabinet') {
    seg(0.5, 0, 0.5, 1);
    seg(0, 0.33, 1, 0.33);
    seg(0, 0.66, 1, 0.66);
  }

  ctx.restore();
}

export const SpatialViewport = forwardRef<SpatialViewportHandle, SpatialViewportProps>(
  (
    {
      room,
      calibration,
      activeProduct,
      ghostProduct,
      placementXCm,
      ghostXCm,
      evaluation,
      uncertaintyCm,
      mode,
      showGrid,
      showGhost,
      onModeChange,
      onToggleGrid,
      onToggleGhost,
      onPlacementChange,
      onAutoAvoid,
      onUpdateCalibration,
      onAddObstacle,
      onClearCustomObstacles,
      onResetRoomCalibration,
    },
    ref
  ) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const imgRef = useRef<HTMLImageElement | null>(null);
    const imgRectRef = useRef<Rect>({ x: 0, y: 0, w: 1, h: 1 });
    const dragRef = useRef<DragTarget | null>(null);
    const prevVerdictRef = useRef(evaluation.verdict);

    const [imgLoadedUrl, setImgLoadedUrl] = useState<string>('');
    const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>({ w: 600, h: 520 });
    const [activeCornerIdx, setActiveCornerIdx] = useState<number | null>(null);
    const [isDraggingBox, setIsDraggingBox] = useState(false);

    useImperativeHandle(ref, () => ({
      captureSnapshot: () => {
        const canvas = canvasRef.current;
        if (!canvas) return null;
        try {
          return canvas.toDataURL('image/png');
        } catch {
          return null;
        }
      },
    }));

    useEffect(() => {
      if (prevVerdictRef.current !== 'collision' && evaluation.verdict === 'collision') {
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate(14);
        }
      }
      prevVerdictRef.current = evaluation.verdict;
    }, [evaluation.verdict]);

    useEffect(() => {
      let cancelled = false;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (!cancelled) {
          imgRef.current = img;
          setImgLoadedUrl(room.imageUrl);
        }
      };
      img.src = room.imageUrl;
      return () => {
        cancelled = true;
      };
    }, [room.imageUrl]);

    useEffect(() => {
      const el = containerRef.current;
      if (!el) return;
      const observer = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const { width, height } = entry.contentRect;
          if (width > 10 && height > 10) {
            setViewportSize({ w: Math.round(width), h: Math.round(height) });
          }
        }
      });
      observer.observe(el);
      return () => observer.disconnect();
    }, []);

    const getCanvasNormFromEvent = useCallback((e: React.PointerEvent<HTMLCanvasElement>): Point2D => {
      const canvas = canvasRef.current;
      if (!canvas) return { x: 0.5, y: 0.5 };
      const bounds = canvas.getBoundingClientRect();
      const px = e.clientX - bounds.left;
      const py = e.clientY - bounds.top;
      const rect = imgRectRef.current;
      return {
        x: (px - rect.x) / Math.max(1, rect.w),
        y: (py - rect.y) / Math.max(1, rect.h),
      };
    }, []);

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = viewportSize.w;
      const ch = viewportSize.h;
      if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
        canvas.width = Math.round(cw * dpr);
        canvas.height = Math.round(ch * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, cw, ch);

      const img = imgRef.current;
      const aspect = img && img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : room.imageAspect;

      const padTop = 52;
      const padBottom = mode === 'calibrate' ? 92 : 24;
      const padSide = 12;
      const availW = Math.max(120, cw - padSide * 2);
      const availH = Math.max(120, ch - padTop - padBottom);

      let rw = availW;
      let rh = rw / aspect;
      if (rh > availH) {
        rh = availH;
        rw = rh * aspect;
      }
      const rx = Math.round((cw - rw) * 0.5);
      const ry = Math.round(padTop + (availH - rh) * 0.5);
      const rect: Rect = { x: rx, y: ry, w: rw, h: rh };
      imgRectRef.current = rect;

      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 24;
      ctx.fillStyle = '#111419';
      ctx.fillRect(rx, ry, rw, rh);
      ctx.restore();

      if (img && imgLoadedUrl === room.imageUrl) {
        ctx.drawImage(img, rx, ry, rw, rh);
      } else {
        ctx.fillStyle = '#181C23';
        ctx.fillRect(rx, ry, rw, rh);
      }

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1;
      ctx.strokeRect(rx + 0.5, ry + 0.5, rw - 1, rh - 1);

      ctx.save();
      ctx.beginPath();
      ctx.rect(rx, ry, rw, rh);
      ctx.clip();

      const wallW = calibration.wallBounds.rightCm;
      const wallH = calibration.wallBounds.heightCm;
      const toScreen = (pt: Point2D): [number, number] => [rx + pt.x * rw, ry + pt.y * rh];

      if (showGrid && calibration.isValid) {
        ctx.save();
        const step = 10;
        for (let xCm = 0; xCm <= wallW; xCm += step) {
          const isMajor = xCm % 50 === 0;
          const p0 = worldToImage(calibration.H, xCm, 0);
          const p1 = worldToImage(calibration.H, xCm, Math.min(wallH, 230));
          const [x0, y0] = toScreen(p0);
          const [x1, y1] = toScreen(p1);
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.strokeStyle = isMajor ? 'rgba(245, 158, 11, 0.28)' : 'rgba(248, 250, 252, 0.09)';
          ctx.lineWidth = isMajor ? 1.1 : 0.7;
          ctx.stroke();

          if (isMajor && xCm > 0 && xCm < wallW - 10) {
            ctx.fillStyle = 'rgba(251, 191, 36, 0.8)';
            ctx.font = '600 9px ui-monospace, SFMono-Regular, Menlo, monospace';
            ctx.textAlign = 'center';
            ctx.fillText(`${xCm}`, x0, y0 + 11);
          }
        }
        for (let yCm = 0; yCm <= Math.min(wallH, 220); yCm += step) {
          const isMajor = yCm % 50 === 0;
          const p0 = worldToImage(calibration.H, 0, yCm);
          const p1 = worldToImage(calibration.H, wallW, yCm);
          const [x0, y0] = toScreen(p0);
          const [x1, y1] = toScreen(p1);
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.strokeStyle = isMajor ? 'rgba(245, 158, 11, 0.25)' : 'rgba(248, 250, 252, 0.08)';
          ctx.lineWidth = isMajor ? 1.0 : 0.65;
          ctx.stroke();
        }
        ctx.restore();
      }

      const bLeft0 = worldToImage(calibration.H, 0, 0);
      const bLeft1 = worldToImage(calibration.H, 0, Math.min(wallH, 225));
      const bRight0 = worldToImage(calibration.H, wallW, 0);
      const bRight1 = worldToImage(calibration.H, wallW, Math.min(wallH, 225));

      ctx.save();
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.65)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 4]);
      const [lx0, ly0] = toScreen(bLeft0);
      const [lx1, ly1] = toScreen(bLeft1);
      const [rx0, ry0] = toScreen(bRight0);
      const [rx1, ry1] = toScreen(bRight1);
      ctx.beginPath();
      ctx.moveTo(lx0, ly0);
      ctx.lineTo(lx1, ly1);
      ctx.moveTo(rx0, ry0);
      ctx.lineTo(rx1, ry1);
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(lx0, ly0);
      ctx.lineTo(rx0, ry0);
      ctx.stroke();
      ctx.restore();

      const spanY = Math.max(ry + 18, Math.min(ly1, ry1) + 18);
      ctx.save();
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(lx0, spanY);
      ctx.lineTo(rx0, spanY);
      ctx.moveTo(lx0, spanY - 4);
      ctx.lineTo(lx0, spanY + 4);
      ctx.moveTo(rx0, spanY - 4);
      ctx.lineTo(rx0, spanY + 4);
      ctx.stroke();
      drawPillTag(
        ctx,
        (lx0 + rx0) * 0.5,
        spanY,
        `可用墙宽 ${wallW} cm`,
        'rgba(15, 19, 26, 0.9)',
        'rgba(245, 158, 11, 0.5)',
        '#FDE68A',
        10.5
      );
      ctx.restore();

      const collidedIds = new Set(
        evaluation.conflicts.map((c) => c.obstacleId).filter(Boolean)
      );

      for (const obs of room.obstacles) {
        const isHit = mode === 'fit' && collidedIds.has(obs.id);
        const oTL = worldToImage(calibration.H, obs.xCm, obs.yCm + obs.heightCm);
        const oTR = worldToImage(calibration.H, obs.xCm + obs.widthCm, obs.yCm + obs.heightCm);
        const oBR = worldToImage(calibration.H, obs.xCm + obs.widthCm, obs.yCm);
        const oBL = worldToImage(calibration.H, obs.xCm, obs.yCm);
        const quad = [oTL, oTR, oBR, oBL];

        ctx.save();
        tracePoly(ctx, quad, rect);
        if (isHit) {
          ctx.fillStyle = 'rgba(244, 63, 94, 0.28)';
          ctx.fill();
          drawDiagonalHatch(ctx, quad, rect, 'rgba(251, 113, 133, 0.72)', 8);
          tracePoly(ctx, quad, rect);
          ctx.strokeStyle = '#FB7185';
          ctx.lineWidth = 2;
          ctx.stroke();
        } else {
          ctx.fillStyle =
            obs.kind === 'door_swing'
              ? 'rgba(245, 158, 11, 0.11)'
              : 'rgba(56, 189, 248, 0.14)';
          ctx.fill();
          if (obs.kind === 'door_swing') {
            drawDiagonalHatch(ctx, quad, rect, 'rgba(245, 158, 11, 0.28)', 12);
          }
          tracePoly(ctx, quad, rect);
          ctx.strokeStyle =
            obs.kind === 'door_swing'
              ? 'rgba(245, 158, 11, 0.65)'
              : 'rgba(56, 189, 248, 0.72)';
          ctx.lineWidth = 1.3;
          ctx.setLineDash([4, 3]);
          ctx.stroke();
        }
        ctx.restore();

        const cx = rx + ((oTL.x + oBR.x) * 0.5) * rw;
        const cy = ry + ((oTL.y + oBR.y) * 0.5) * rh;
        const shortObs =
          obs.kind === 'outlet'
            ? isHit
              ? '遮挡86插座'
              : '86插座'
            : obs.kind === 'door_swing'
              ? isHit
                ? '撞内开门!'
                : '内开门扇'
              : obs.kind === 'faucet'
                ? isHit
                  ? '顶撞水阀!'
                  : '水龙头/下水'
                : '窗台禁区';
        drawPillTag(
          ctx,
          clamp(cx, rx + 42, rx + rw - 42),
          clamp(cy, ry + 32, ry + rh - 20),
          shortObs,
          isHit ? 'rgba(136, 19, 55, 0.94)' : 'rgba(15, 23, 34, 0.84)',
          isHit ? '#FB7185' : 'rgba(148, 163, 184, 0.45)',
          isHit ? '#FFE4E6' : '#E2E8F0',
          9.5
        );
      }

      if (mode === 'fit') {
        if (showGhost && ghostProduct && ghostProduct.id !== activeProduct.id) {
          const gBox = project3DBoxOnWall(
            calibration,
            ghostXCm,
            0,
            ghostProduct.widthCm,
            ghostProduct.heightCm,
            ghostProduct.depthCm,
            0
          );

          ctx.save();
          tracePoly(ctx, gBox.floorFootprint, rect);
          ctx.fillStyle = 'rgba(16, 185, 129, 0.12)';
          ctx.fill();

          tracePoly(ctx, gBox.frontFace, rect);
          ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(52, 211, 153, 0.92)';
          ctx.lineWidth = 1.8;
          ctx.setLineDash([6, 4]);
          ctx.stroke();

          for (let i = 0; i < 4; i += 1) {
            const [bx, by] = toScreen(gBox.backFace[i]);
            const [fx, fy] = toScreen(gBox.frontFace[i]);
            ctx.beginPath();
            ctx.moveTo(bx, by);
            ctx.lineTo(fx, fy);
            ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
            ctx.lineWidth = 1;
            ctx.stroke();
          }
          ctx.restore();

          const gTopMidX =
            rx + ((gBox.frontFace[0].x + gBox.frontFace[1].x) * 0.5) * rw;
          const gTopMidY =
            ry + Math.min(gBox.frontFace[0].y, gBox.frontFace[1].y) * rh - 14;
          const deltaW = round1(activeProduct.widthCm - ghostProduct.widthCm);
          const deltaLabel =
            deltaW > 0
              ? `对比款 ${ghostProduct.widthCm}cm（窄${deltaW}cm）`
              : deltaW < 0
                ? `对比款 ${ghostProduct.widthCm}cm（宽${Math.abs(deltaW)}cm）`
                : `对比款 ${ghostProduct.widthCm}cm`;
          drawPillTag(
            ctx,
            clamp(gTopMidX, rx + 76, rx + rw - 76),
            clamp(gTopMidY, ry + 40, ry + rh - 24),
            deltaLabel,
            'rgba(6, 44, 34, 0.92)',
            'rgba(52, 211, 153, 0.78)',
            '#A7F3D0',
            10
          );
        }

        const verdictColor =
          evaluation.verdict === 'safe'
            ? '#10B981'
            : evaluation.verdict === 'borderline'
              ? '#F59E0B'
              : '#F43F5E';
        const verdictFill =
          evaluation.verdict === 'safe'
            ? 'rgba(16, 185, 129, 0.18)'
            : evaluation.verdict === 'borderline'
              ? 'rgba(245, 158, 11, 0.20)'
              : 'rgba(244, 63, 94, 0.22)';
        const sideTint =
          evaluation.verdict === 'safe'
            ? 'rgba(16, 185, 129, 0.11)'
            : evaluation.verdict === 'borderline'
              ? 'rgba(245, 158, 11, 0.12)'
              : 'rgba(244, 63, 94, 0.14)';

        const box = project3DBoxOnWall(
          calibration,
          placementXCm,
          0,
          activeProduct.widthCm,
          activeProduct.heightCm,
          activeProduct.depthCm,
          activeProduct.clearance.frontCm
        );

        if (activeProduct.clearance.leftCm > 0) {
          const lQuad = [
            worldToImage(calibration.H, placementXCm - activeProduct.clearance.leftCm, activeProduct.heightCm),
            worldToImage(calibration.H, placementXCm, activeProduct.heightCm),
            worldToImage(calibration.H, placementXCm, 0),
            worldToImage(calibration.H, placementXCm - activeProduct.clearance.leftCm, 0),
          ];
          tracePoly(ctx, lQuad, rect);
          ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
          ctx.fill();
          drawDiagonalHatch(ctx, lQuad, rect, 'rgba(56, 189, 248, 0.65)', 7);
        }
        if (activeProduct.clearance.rightCm > 0) {
          const xR = placementXCm + activeProduct.widthCm;
          const rQuad = [
            worldToImage(calibration.H, xR, activeProduct.heightCm),
            worldToImage(calibration.H, xR + activeProduct.clearance.rightCm, activeProduct.heightCm),
            worldToImage(calibration.H, xR + activeProduct.clearance.rightCm, 0),
            worldToImage(calibration.H, xR, 0),
          ];
          tracePoly(ctx, rQuad, rect);
          ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
          ctx.fill();
          drawDiagonalHatch(ctx, rQuad, rect, 'rgba(56, 189, 248, 0.65)', 7);
        }

        const uLeftQuad = [
          worldToImage(calibration.H, evaluation.effectiveLeftCm - uncertaintyCm, activeProduct.heightCm),
          worldToImage(calibration.H, evaluation.effectiveLeftCm, activeProduct.heightCm),
          worldToImage(calibration.H, evaluation.effectiveLeftCm, 0),
          worldToImage(calibration.H, evaluation.effectiveLeftCm - uncertaintyCm, 0),
        ];
        const uRightQuad = [
          worldToImage(calibration.H, evaluation.effectiveRightCm, activeProduct.heightCm),
          worldToImage(calibration.H, evaluation.effectiveRightCm + uncertaintyCm, activeProduct.heightCm),
          worldToImage(calibration.H, evaluation.effectiveRightCm + uncertaintyCm, 0),
          worldToImage(calibration.H, evaluation.effectiveRightCm, 0),
        ];
        ctx.save();
        tracePoly(ctx, uLeftQuad, rect);
        ctx.fillStyle = 'rgba(245, 158, 11, 0.13)';
        ctx.fill();
        tracePoly(ctx, uRightQuad, rect);
        ctx.fill();
        ctx.restore();

        if (box.frontClearanceQuad) {
          ctx.save();
          tracePoly(ctx, box.frontClearanceQuad, rect);
          ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
          ctx.fill();
          drawDiagonalHatch(ctx, box.frontClearanceQuad, rect, 'rgba(56, 189, 248, 0.36)', 12);
          tracePoly(ctx, box.frontClearanceQuad, rect);
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
          ctx.lineWidth = 1.25;
          ctx.setLineDash([5, 4]);
          ctx.stroke();
          ctx.restore();

          const apX =
            rx +
            ((box.frontClearanceQuad[2].x + box.frontClearanceQuad[3].x) * 0.5) * rw;
          const apY =
            ry +
            ((box.frontClearanceQuad[2].y + box.frontClearanceQuad[3].y) * 0.5) * rh -
            6;
          drawPillTag(
            ctx,
            clamp(apX, rx + 70, rx + rw - 70),
            clamp(apY, ry + 40, ry + rh - 16),
            `前净空 +${activeProduct.clearance.frontCm}cm`,
            'rgba(10, 29, 44, 0.9)',
            'rgba(56, 189, 248, 0.65)',
            '#BAE6FD',
            9.5
          );
        }

        ctx.save();
        tracePoly(ctx, box.floorFootprint, rect);
        ctx.fillStyle = sideTint;
        ctx.fill();

        tracePoly(ctx, box.backFace, rect);
        ctx.strokeStyle = `${verdictColor}88`;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 3]);
        ctx.stroke();
        ctx.setLineDash([]);

        const topFace = [box.backFace[0], box.backFace[1], box.frontFace[1], box.frontFace[0]];
        tracePoly(ctx, topFace, rect);
        ctx.fillStyle = sideTint;
        ctx.fill();
        ctx.strokeStyle = `${verdictColor}BB`;
        ctx.lineWidth = 1.35;
        ctx.stroke();

        const leftFace = [box.backFace[0], box.frontFace[0], box.frontFace[3], box.backFace[3]];
        const rightFace = [box.backFace[1], box.frontFace[1], box.frontFace[2], box.backFace[2]];
        tracePoly(ctx, leftFace, rect);
        ctx.fillStyle = sideTint;
        ctx.fill();
        ctx.strokeStyle = `${verdictColor}99`;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        tracePoly(ctx, rightFace, rect);
        ctx.fill();
        ctx.stroke();

        tracePoly(ctx, box.frontFace, rect);
        ctx.fillStyle = verdictFill;
        ctx.fill();
        ctx.strokeStyle = verdictColor;
        ctx.lineWidth = isDraggingBox ? 3 : 2.3;
        ctx.stroke();
        ctx.restore();

        drawCategorySilhouette(ctx, box.frontFace, rect, activeProduct.category, `${verdictColor}CC`);

        const fCenterX = rx + ((box.frontFace[0].x + box.frontFace[2].x) * 0.5) * rw;
        const fCenterY = ry + ((box.frontFace[0].y + box.frontFace[2].y) * 0.5) * rh;
        const fTopY = ry + ((box.frontFace[0].y + box.frontFace[1].y) * 0.5) * rh;

        drawPillTag(
          ctx,
          clamp(fCenterX, rx + 76, rx + rw - 76),
          clamp(fTopY + 18, ry + 48, ry + rh - 36),
          `${activeProduct.widthCm}×${activeProduct.heightCm}×${activeProduct.depthCm} cm`,
          'rgba(9, 11, 14, 0.92)',
          verdictColor,
          '#F8FAFC',
          11
        );

        drawPillTag(
          ctx,
          clamp(fCenterX, rx + 64, rx + rw - 64),
          clamp(fCenterY + 6, ry + 72, ry + rh - 24),
          isDraggingBox ? '松手锁定位置' : '⇄ 拖动试摆',
          'rgba(17, 20, 25, 0.88)',
          'rgba(255, 255, 255, 0.24)',
          '#E2E8F0',
          10
        );

        const measureYCm = Math.min(activeProduct.heightCm * 0.52, 68);
        const wallLeftMid = worldToImage(calibration.H, 0, measureYCm);
        const effLeftMid = worldToImage(calibration.H, evaluation.effectiveLeftCm, measureYCm);
        const effRightMid = worldToImage(calibration.H, evaluation.effectiveRightCm, measureYCm);
        const wallRightMid = worldToImage(calibration.H, wallW, measureYCm);

        const drawLeader = (a: Point2D, b: Point2D, marginVal: number) => {
          const [ax, ay] = toScreen(a);
          const [bx, by] = toScreen(b);
          const color = marginVal < 0 ? '#FB7185' : marginVal < uncertaintyCm ? '#FBBF24' : '#34D399';
          ctx.save();
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(bx, by);
          ctx.stroke();
          ctx.restore();

          const label = marginVal >= 0 ? `+${marginVal}cm` : `${marginVal}cm`;
          drawPillTag(
            ctx,
            clamp((ax + bx) * 0.5, rx + 34, rx + rw - 34),
            clamp((ay + by) * 0.5 - 12, ry + 42, ry + rh - 22),
            label,
            'rgba(9, 11, 14, 0.92)',
            color,
            color,
            10
          );
        };

        drawLeader(wallLeftMid, effLeftMid, evaluation.leftMarginCm);
        drawLeader(effRightMid, wallRightMid, evaluation.rightMarginCm);
      } else {
        const quad = room.refQuad;

        ctx.save();
        tracePoly(ctx, quad, rect);
        ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
        ctx.fill();
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.restore();

        const fY = ry + room.floorBaselineNormY * rh;
        const wlX = rx + room.wallLeftNormX * rw;
        const wrX = rx + room.wallRightNormX * rw;

        ctx.save();
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(rx, fY);
        ctx.lineTo(rx + rw, fY);
        ctx.stroke();
        ctx.restore();
        drawPillTag(
          ctx,
          clamp((wlX + wrX) * 0.5, rx + 58, rx + rw - 58),
          clamp(fY + 14, ry + 26, ry + rh - 14),
          '↕ 拖动对齐地面踢脚线',
          'rgba(10, 29, 44, 0.95)',
          '#38BDF8',
          '#E0F2FE',
          10
        );

        ctx.save();
        ctx.strokeStyle = '#A78BFA';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(wlX, ry);
        ctx.lineTo(wlX, ry + rh);
        ctx.moveTo(wrX, ry);
        ctx.lineTo(wrX, ry + rh);
        ctx.stroke();
        ctx.restore();

        drawPillTag(
          ctx,
          clamp(wlX + 26, rx + 32, rx + rw - 32),
          ry + rh * 0.32,
          '⇄ 左墙界',
          'rgba(30, 20, 56, 0.94)',
          '#A78BFA',
          '#EDE9FE',
          10
        );
        drawPillTag(
          ctx,
          clamp(wrX - 26, rx + 32, rx + rw - 32),
          ry + rh * 0.32,
          '右墙界 ⇄',
          'rgba(30, 20, 56, 0.94)',
          '#A78BFA',
          '#EDE9FE',
          10
        );

        const cornerNames = ['左上', '右上', '右下', '左下'];
        quad.forEach((pt, idx) => {
          const [cx, cy] = toScreen(pt);
          const isHot = activeCornerIdx === idx;
          ctx.save();
          ctx.beginPath();
          ctx.arc(cx, cy, isHot ? 14 : 11, 0, Math.PI * 2);
          ctx.fillStyle = isHot ? 'rgba(245, 158, 11, 0.36)' : 'rgba(9, 11, 14, 0.8)';
          ctx.fill();
          ctx.strokeStyle = isHot ? '#FDE68A' : '#F59E0B';
          ctx.lineWidth = 2.2;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(cx, cy, 2.6, 0, Math.PI * 2);
          ctx.fillStyle = '#FBBF24';
          ctx.fill();
          ctx.restore();

          const offX = idx === 0 || idx === 3 ? -22 : 22;
          const offY = idx === 0 || idx === 1 ? -16 : 16;
          drawPillTag(
            ctx,
            clamp(cx + offX, rx + 24, rx + rw - 24),
            clamp(cy + offY, ry + 20, ry + rh - 14),
            cornerNames[idx],
            'rgba(15, 18, 24, 0.9)',
            'rgba(245, 158, 11, 0.65)',
            '#FDE68A',
            9.5
          );
        });

        if (activeCornerIdx !== null && img && imgLoadedUrl === room.imageUrl) {
          const targetPt = quad[activeCornerIdx];
          const loupeR = 64;
          const placeOnLeft = targetPt.x > 0.48;
          const loupeCx = placeOnLeft ? rx + loupeR + 14 : rx + rw - loupeR - 14;
          const loupeCy = ry + loupeR + 14;
          const zoom = 2.6;

          ctx.save();
          ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
          ctx.shadowBlur = 18;
          ctx.beginPath();
          ctx.arc(loupeCx, loupeCy, loupeR, 0, Math.PI * 2);
          ctx.fillStyle = '#090B0E';
          ctx.fill();
          ctx.restore();

          ctx.save();
          ctx.beginPath();
          ctx.arc(loupeCx, loupeCy, loupeR, 0, Math.PI * 2);
          ctx.clip();

          const srcX = targetPt.x * img.naturalWidth;
          const srcY = targetPt.y * img.naturalHeight;
          const srcSpan = (loupeR * 2) / zoom * (img.naturalWidth / Math.max(1, rw));
          ctx.drawImage(
            img,
            srcX - srcSpan * 0.5,
            srcY - srcSpan * 0.5,
            srcSpan,
            srcSpan,
            loupeCx - loupeR,
            loupeCy - loupeR,
            loupeR * 2,
            loupeR * 2
          );

          ctx.strokeStyle = 'rgba(245, 158, 11, 0.92)';
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(loupeCx - loupeR, loupeCy);
          ctx.lineTo(loupeCx - 8, loupeCy);
          ctx.moveTo(loupeCx + 8, loupeCy);
          ctx.lineTo(loupeCx + loupeR, loupeCy);
          ctx.moveTo(loupeCx, loupeCy - loupeR);
          ctx.lineTo(loupeCx, loupeCy - 8);
          ctx.moveTo(loupeCx, loupeCy + 8);
          ctx.lineTo(loupeCx, loupeCy + loupeR);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(loupeCx, loupeCy, 5, 0, Math.PI * 2);
          ctx.strokeStyle = '#FDE68A';
          ctx.stroke();
          ctx.restore();

          ctx.save();
          ctx.beginPath();
          ctx.arc(loupeCx, loupeCy, loupeR, 0, Math.PI * 2);
          ctx.strokeStyle = '#F59E0B';
          ctx.lineWidth = 2.5;
          ctx.stroke();
          drawPillTag(
            ctx,
            loupeCx,
            loupeCy + loupeR - 6,
            `2.6× 光学对角 · ${cornerNames[activeCornerIdx]}`,
            'rgba(9, 11, 14, 0.95)',
            '#F59E0B',
            '#FDE68A',
            9.5
          );
          ctx.restore();
        }
      }

      ctx.restore();
      ctx.restore();
    }, [
      activeCornerIdx,
      activeProduct,
      calibration,
      evaluation,
      ghostProduct,
      ghostXCm,
      imgLoadedUrl,
      isDraggingBox,
      mode,
      placementXCm,
      room,
      showGhost,
      showGrid,
      uncertaintyCm,
      viewportSize,
    ]);

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      const norm = getCanvasNormFromEvent(e);
      const rect = imgRectRef.current;
      const px = norm.x * rect.w;
      const py = norm.y * rect.h;

      if (mode === 'calibrate') {
        for (let i = 0; i < 4; i += 1) {
          const cx = room.refQuad[i].x * rect.w;
          const cy = room.refQuad[i].y * rect.h;
          if (Math.hypot(px - cx, py - cy) <= 28) {
            dragRef.current = { type: 'corner', index: i as 0 | 1 | 2 | 3 };
            setActiveCornerIdx(i);
            e.currentTarget.setPointerCapture(e.pointerId);
            return;
          }
        }
        if (Math.abs(py - room.floorBaselineNormY * rect.h) <= 20) {
          dragRef.current = { type: 'floor' };
          e.currentTarget.setPointerCapture(e.pointerId);
          return;
        }
        if (Math.abs(px - room.wallLeftNormX * rect.w) <= 22) {
          dragRef.current = { type: 'wallLeft' };
          e.currentTarget.setPointerCapture(e.pointerId);
          return;
        }
        if (Math.abs(px - room.wallRightNormX * rect.w) <= 22) {
          dragRef.current = { type: 'wallRight' };
          e.currentTarget.setPointerCapture(e.pointerId);
          return;
        }
        return;
      }

      const worldPt = imageToWorld(calibration.Hinv, norm.x, norm.y);
      dragRef.current = {
        type: 'furniture',
        startWorldX: worldPt.xCm,
        initialPlacementX: placementXCm,
      };
      setIsDraggingBox(true);
      e.currentTarget.setPointerCapture(e.pointerId);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
      const drag = dragRef.current;
      if (!drag) return;
      const norm = getCanvasNormFromEvent(e);

      if (drag.type === 'furniture') {
        const worldPt = imageToWorld(calibration.Hinv, norm.x, norm.y);
        const delta = worldPt.xCm - drag.startWorldX;
        const minDrag = -Math.max(25, activeProduct.widthCm * 0.35);
        const maxDrag = calibration.wallBounds.rightCm - activeProduct.widthCm * 0.45;
        const nextX = round1(clamp(drag.initialPlacementX + delta, minDrag, maxDrag));
        onPlacementChange(nextX);
        return;
      }

      if (drag.type === 'corner') {
        const nextQuad: [Point2D, Point2D, Point2D, Point2D] = [
          { ...room.refQuad[0] },
          { ...room.refQuad[1] },
          { ...room.refQuad[2] },
          { ...room.refQuad[3] },
        ];
        nextQuad[drag.index] = {
          x: clamp(norm.x, 0.02, 0.98),
          y: clamp(norm.y, 0.02, 0.98),
        };
        onUpdateCalibration({ refQuad: nextQuad });
        return;
      }

      if (drag.type === 'floor') {
        onUpdateCalibration({ floorBaselineNormY: clamp(norm.y, 0.45, 0.96) });
        return;
      }

      if (drag.type === 'wallLeft') {
        onUpdateCalibration({
          wallLeftNormX: clamp(norm.x, 0.02, room.wallRightNormX - 0.14),
        });
        return;
      }

      if (drag.type === 'wallRight') {
        onUpdateCalibration({
          wallRightNormX: clamp(norm.x, room.wallLeftNormX + 0.14, 0.98),
        });
      }
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (dragRef.current) {
        dragRef.current = null;
        setActiveCornerIdx(null);
        setIsDraggingBox(false);
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      }
    };

    const verdictStyle =
      evaluation.verdict === 'safe'
        ? {
            badgeBg: 'border-emerald-500/45 bg-[#091A14]/90 text-emerald-300',
            dot: 'bg-emerald-400',
            text: '稳妥放行',
          }
        : evaluation.verdict === 'borderline'
          ? {
              badgeBg: 'border-amber-500/50 bg-[#1F1709]/90 text-amber-300',
              dot: 'bg-amber-400',
              text: '临界高危',
            }
          : {
              badgeBg: 'border-rose-500/55 bg-[#230B12]/90 text-rose-300',
              dot: 'bg-rose-400',
              text: '碰撞劝退',
            };

    const refSpec = REF_OBJECT_SPECS[room.refType];

    return (
      <section
        ref={containerRef}
        aria-label="实景激光试摆画布"
        className="darkroom-grid relative flex-1 overflow-hidden select-none"
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`h-full w-full touch-none ${
            mode === 'calibrate'
              ? 'cursor-crosshair'
              : isDraggingBox
                ? 'cursor-grabbing'
                : 'cursor-grab'
          }`}
        />

        <div className="pointer-events-none absolute inset-x-3 top-2.5 z-20 flex flex-wrap items-center justify-between gap-2">
          <div className="pointer-events-auto flex items-center gap-1.5">
            {mode === 'fit' ? (
              <>
                <div
                  className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold shadow-lg backdrop-blur-md ${verdictStyle.badgeBg}`}
                >
                  <span className={`h-2 w-2 rounded-full ${verdictStyle.dot}`} aria-hidden="true" />
                  <span>{verdictStyle.text}</span>
                  <span className="font-mono-tech opacity-85">{evaluation.fitScore}分</span>
                </div>

                <button
                  type="button"
                  onClick={() => onModeChange('calibrate')}
                  className="btn-press flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#111419]/90 px-2.5 py-1 text-[11px] font-medium text-slate-200 shadow-lg backdrop-blur-md hover:border-amber-400/45"
                  title="点击进入 4 角透视标定与参照物精度调整"
                >
                  <Crosshair className="h-3 w-3 text-amber-400" aria-hidden="true" />
                  <span>{refSpec.shortLabel}</span>
                  <span className="font-mono-tech text-amber-300">±{uncertaintyCm}cm</span>
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2 rounded-lg border border-amber-500/45 bg-[#1C1509]/95 px-2.5 py-1 text-xs font-medium text-amber-200 shadow-lg backdrop-blur-md">
                <Crosshair className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                <span>4 角透视标定中 · 拖角点自动唤起 2.6× 放大镜</span>
              </div>
            )}
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            {mode === 'fit' ? (
              <>
                <button
                  type="button"
                  onClick={onToggleGrid}
                  aria-pressed={showGrid}
                  className={`btn-press flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium backdrop-blur-md ${
                    showGrid
                      ? 'border-amber-500/45 bg-amber-500/20 text-amber-200'
                      : 'border-white/[0.1] bg-[#111419]/85 text-slate-300 hover:bg-[#1A2029]'
                  }`}
                  title="开关透视厘米网格"
                >
                  <Grid3x3 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">网格</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleGhost}
                  aria-pressed={showGhost}
                  className={`btn-press flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium backdrop-blur-md ${
                    showGhost
                      ? 'border-emerald-500/45 bg-emerald-500/20 text-emerald-200'
                      : 'border-white/[0.1] bg-[#111419]/85 text-slate-300 hover:bg-[#1A2029]'
                  }`}
                  title="开启/关闭双品同屏叠影 PK"
                >
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>叠影PK</span>
                </button>

                <button
                  type="button"
                  onClick={onAutoAvoid}
                  className="btn-press flex items-center gap-1 rounded-lg border border-sky-500/35 bg-sky-500/15 px-2 py-1 text-[11px] font-medium text-sky-200 backdrop-blur-md hover:bg-sky-500/25"
                  title="自动搜寻最优避障位置"
                >
                  <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>一键避障</span>
                </button>

                <button
                  type="button"
                  onClick={() => onModeChange('calibrate')}
                  className="btn-press flex items-center gap-1 rounded-lg border border-white/[0.12] bg-[#111419]/85 px-2 py-1 text-[11px] font-medium text-slate-200 backdrop-blur-md hover:border-amber-400/45"
                  title="微调 4 角标定与墙面障碍"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">校准</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onResetRoomCalibration}
                  className="btn-press flex items-center gap-1 rounded-lg border border-white/15 bg-[#111419]/90 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:bg-white/10"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>复位</span>
                </button>
                <button
                  type="button"
                  onClick={() => onModeChange('fit')}
                  className="btn-press flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1 text-xs font-bold text-slate-950 shadow-lg hover:bg-amber-400"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>锁定标定</span>
                </button>
              </>
            )}
          </div>
        </div>

        {mode === 'calibrate' && (
          <div className="absolute inset-x-3 bottom-2.5 z-20 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/12 bg-[#111419]/95 px-3 py-2 shadow-2xl backdrop-blur-md">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-slate-400">参照物:</span>
              {(['a4', 'switch86', 'door'] as RefObjectType[]).map((type) => {
                const spec = REF_OBJECT_SPECS[type];
                const active = room.refType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => onUpdateCalibration({ refType: type })}
                    className={`btn-press rounded-lg border px-2 py-1 text-[11px] font-medium ${
                      active
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                    }`}
                  >
                    {spec.shortLabel}
                    <span className="ml-1 font-mono-tech text-[10px] opacity-75">
                      {spec.widthCm}×{spec.heightCm}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-slate-400">标障碍:</span>
              <button
                type="button"
                onClick={() => onAddObstacle('outlet')}
                className="btn-press flex items-center gap-1 rounded-lg border border-sky-500/35 bg-sky-500/12 px-2 py-1 text-[11px] font-medium text-sky-200 hover:bg-sky-500/20"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                <span>插座</span>
              </button>
              <button
                type="button"
                onClick={() => onAddObstacle('door_swing')}
                className="btn-press flex items-center gap-1 rounded-lg border border-amber-500/35 bg-amber-500/12 px-2 py-1 text-[11px] font-medium text-amber-200 hover:bg-amber-500/20"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                <span>内开门</span>
              </button>
              <button
                type="button"
                onClick={() => onAddObstacle('faucet')}
                className="btn-press flex items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/12 px-2 py-1 text-[11px] font-medium text-rose-200 hover:bg-rose-500/20"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                <span>水阀</span>
              </button>
              {room.obstacles.length > 0 && (
                <button
                  type="button"
                  onClick={onClearCustomObstacles}
                  className="btn-press flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1 text-[11px] text-slate-400 hover:text-rose-300"
                  title="清空当前墙面障碍标记"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        )}
      </section>
    );
  }
);

SpatialViewport.displayName = 'SpatialViewport';
