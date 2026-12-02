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

/** Crisp architectural bare label with subtle warm-paper halo — zero clunky black pills */
function drawDraftingText(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  inkColor: string,
  fontSize = 11,
  align: CanvasTextAlign = 'center',
  weight: '500' | '600' | '700' = '600'
) {
  ctx.save();
  ctx.font = `${weight} ${fontSize}px "JetBrains Mono", "PingFang SC", "Microsoft YaHei", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = 'rgba(249, 250, 252, 0.95)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = inkColor;
  ctx.fillText(text, x, y);
  ctx.restore();
}

/** Crisp light-paper architectural flag reserved strictly for hard clash callouts & top span */
function drawDraftingFlag(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  bgColor: string,
  borderColor: string,
  textColor: string,
  fontSize = 10.5
) {
  ctx.save();
  ctx.font = `600 ${fontSize}px "JetBrains Mono", "PingFang SC", sans-serif`;
  const metrics = ctx.measureText(text);
  const padX = 7;
  const boxW = metrics.width + padX * 2;
  const boxH = fontSize + 8;
  const rx = x - boxW * 0.5;
  const ry = y - boxH * 0.5;

  ctx.beginPath();
  ctx.roundRect(rx, ry, boxW, boxH, 4);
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

/** 45-degree architectural drafting tick mark on a 1px dimension line */
function drawArchTick(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  size = 4
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x - size, y + size);
  ctx.lineTo(x + size, y - size);
  ctx.stroke();
  ctx.restore();
}

/** Registration crosshair (+) outside the four plate corners */
function drawRegistrationCross(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color = 'rgba(23, 50, 77, 0.34)',
  arm = 5
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - arm, y);
  ctx.lineTo(x + arm, y);
  ctx.moveTo(x, y - arm);
  ctx.lineTo(x, y + arm);
  ctx.stroke();
  ctx.restore();
}

function tracePoly(ctx: CanvasRenderingContext2D, pts: Point2D[], rect: Rect) {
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
  spacing = 9,
  lineWidth = 1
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
  ctx.lineWidth = lineWidth;
  const span = maxY - minY;
  ctx.beginPath();
  for (let x = minX - span; x < maxX + span; x += spacing) {
    ctx.moveTo(x, minY);
    ctx.lineTo(x + span, maxY);
  }
  ctx.stroke();
  ctx.restore();
}

/** Subtle architectural stipple dot pattern for honest ±cm physical uncertainty band */
function drawDottedStipple(
  ctx: CanvasRenderingContext2D,
  pts: Point2D[],
  rect: Rect,
  dotColor: string,
  step = 7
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

  ctx.fillStyle = dotColor;
  for (let x = Math.floor(minX); x <= maxX; x += step) {
    for (let y = Math.floor(minY); y <= maxY; y += step) {
      ctx.fillRect(x, y, 1.4, 1.4);
    }
  }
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
  ctx.lineWidth = 1.1;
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
    const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>({ w: 680, h: 600 });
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
      const aspect =
        img && img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : room.imageAspect;

      // Generous architectural mat framing around the real interior plate
      const padTop = 16;
      const padBottom = mode === 'calibrate' ? 76 : 16;
      const padSide = 18;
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

      // Crisp architectural specimen mat (6px white frame + soft directional offset shadow)
      const mat = 6;
      ctx.save();
      ctx.shadowColor = 'rgba(28, 27, 25, 0.12)';
      ctx.shadowBlur = 22;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 8;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(rx - mat, ry - mat, rw + mat * 2, rh + mat * 2);
      ctx.restore();

      // Registration crosshairs at 4 outer mat corners
      drawRegistrationCross(ctx, rx - mat - 6, ry - mat - 6);
      drawRegistrationCross(ctx, rx + rw + mat + 6, ry - mat - 6);
      drawRegistrationCross(ctx, rx - mat - 6, ry + rh + mat + 6);
      drawRegistrationCross(ctx, rx + rw + mat + 6, ry + rh + mat + 6);

      if (img && imgLoadedUrl === room.imageUrl) {
        ctx.drawImage(img, rx, ry, rw, rh);
      } else {
        ctx.fillStyle = '#E6EBF1';
        ctx.fillRect(rx, ry, rw, rh);
      }

      // Crisp 1px inner plate edge
      ctx.strokeStyle = 'rgba(28, 27, 25, 0.14)';
      ctx.lineWidth = 1;
      ctx.strokeRect(rx + 0.5, ry + 0.5, rw - 1, rh - 1);

      // Clip architectural annotations to image plate
      ctx.save();
      ctx.beginPath();
      ctx.rect(rx, ry, rw, rh);
      ctx.clip();

      const wallW = calibration.wallBounds.rightCm;
      const wallH = calibration.wallBounds.heightCm;
      const toScreen = (pt: Point2D): [number, number] => [rx + pt.x * rw, ry + pt.y * rh];

      // 1. Optional 1px Architectural Perspective Cm Grid
      if (showGrid && calibration.isValid) {
        ctx.save();
        const step = 10;
        for (let xCm = 0; xCm <= wallW; xCm += step) {
          const isMajor = xCm % 50 === 0;
          const p0 = worldToImage(calibration.H, xCm, 0);
          const p1 = worldToImage(calibration.H, xCm, Math.min(wallH, 210));
          const [x0, y0] = toScreen(p0);
          const [x1, y1] = toScreen(p1);
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.strokeStyle = isMajor ? 'rgba(23, 50, 77, 0.34)' : 'rgba(23, 50, 77, 0.12)';
          ctx.lineWidth = isMajor ? 1 : 0.65;
          ctx.stroke();

          if (isMajor && xCm > 0 && xCm < wallW - 10) {
            drawDraftingText(ctx, x0, y0 + 12, `${xCm}`, '#17324D', 9.5, 'center', '600');
          }
        }
        for (let yCm = 0; yCm <= Math.min(wallH, 200); yCm += step) {
          const isMajor = yCm % 50 === 0;
          const p0 = worldToImage(calibration.H, 0, yCm);
          const p1 = worldToImage(calibration.H, wallW, yCm);
          const [x0, y0] = toScreen(p0);
          const [x1, y1] = toScreen(p1);
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.strokeStyle = isMajor ? 'rgba(23, 50, 77, 0.30)' : 'rgba(23, 50, 77, 0.10)';
          ctx.lineWidth = isMajor ? 1 : 0.65;
          ctx.stroke();
        }
        ctx.restore();
      }

      // 2. Wall boundary 1px Prussian CAD extension lines + floor datum
      const bLeft0 = worldToImage(calibration.H, 0, 0);
      const bLeft1 = worldToImage(calibration.H, 0, Math.min(wallH, 210));
      const bRight0 = worldToImage(calibration.H, wallW, 0);
      const bRight1 = worldToImage(calibration.H, wallW, Math.min(wallH, 210));
      const [lx0, ly0] = toScreen(bLeft0);
      const [lx1, ly1] = toScreen(bLeft1);
      const [rx0, ry0] = toScreen(bRight0);
      const [rx1, ry1] = toScreen(bRight1);

      ctx.save();
      ctx.strokeStyle = 'rgba(23, 50, 77, 0.55)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(lx0, ly0);
      ctx.lineTo(lx1, ly1);
      ctx.moveTo(rx0, ry0);
      ctx.lineTo(rx1, ry1);
      ctx.stroke();

      // Floor baseline datum
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(23, 50, 77, 0.72)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(lx0, ly0);
      ctx.lineTo(rx0, ry0);
      ctx.stroke();
      ctx.restore();

      // Clean architectural top span dimension line with 45° ticks
      const spanY = Math.max(ry + 20, Math.min(ly1, ry1) + 18);
      ctx.save();
      ctx.strokeStyle = '#17324D';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(lx0, spanY);
      ctx.lineTo(rx0, spanY);
      ctx.stroke();
      drawArchTick(ctx, lx0, spanY, '#17324D', 4);
      drawArchTick(ctx, rx0, spanY, '#17324D', 4);
      ctx.restore();
      drawDraftingFlag(
        ctx,
        (lx0 + rx0) * 0.5,
        spanY,
        `可用净宽 ${wallW} cm`,
        'rgba(249, 250, 252, 0.95)',
        '#17324D',
        '#17324D',
        10.5
      );

      // 3. Room Obstacles (whisper-thin when clear; architectural vermilion hatch when hit)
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
          ctx.fillStyle = 'rgba(194, 49, 39, 0.18)';
          ctx.fill();
          drawDiagonalHatch(ctx, quad, rect, 'rgba(194, 49, 39, 0.72)', 7, 1.15);
          tracePoly(ctx, quad, rect);
          ctx.strokeStyle = '#C23127';
          ctx.lineWidth = 1.8;
          ctx.stroke();
        } else {
          ctx.fillStyle =
            obs.kind === 'door_swing'
              ? 'rgba(168, 94, 8, 0.08)'
              : 'rgba(29, 90, 224, 0.08)';
          ctx.fill();
          if (obs.kind === 'door_swing') {
            drawDiagonalHatch(ctx, quad, rect, 'rgba(168, 94, 8, 0.28)', 11, 0.85);
          }
          tracePoly(ctx, quad, rect);
          ctx.strokeStyle =
            obs.kind === 'door_swing'
              ? 'rgba(168, 94, 8, 0.62)'
              : 'rgba(29, 90, 224, 0.62)';
          ctx.lineWidth = 1;
          ctx.setLineDash([3, 3]);
          ctx.stroke();
        }
        ctx.restore();

        const cx = rx + ((oTL.x + oBR.x) * 0.5) * rw;
        const cy = ry + ((oTL.y + oBR.y) * 0.5) * rh;
        const shortObs =
          obs.kind === 'outlet'
            ? isHit
              ? '× 遮挡86插座'
              : '86插座'
            : obs.kind === 'door_swing'
              ? isHit
                ? '× 撞内开门'
                : '内开门净空'
              : obs.kind === 'faucet'
                ? isHit
                  ? '× 顶撞水阀'
                  : '水阀/立管'
                : '窗台禁区';

        if (isHit) {
          drawDraftingFlag(
            ctx,
            clamp(cx, rx + 46, rx + rw - 46),
            clamp(cy, ry + 36, ry + rh - 20),
            shortObs,
            'rgba(253, 238, 236, 0.96)',
            '#C23127',
            '#A32219',
            10
          );
        } else {
          drawDraftingText(
            ctx,
            clamp(cx, rx + 36, rx + rw - 36),
            clamp(cy, ry + 34, ry + rh - 18),
            shortObs,
            obs.kind === 'door_swing' ? '#8F4E06' : '#17324D',
            10.5,
            'center',
            '600'
          );
        }
      }

      if (mode === 'fit') {
        // 4. Ghost PK Tracing-Vellum Overlay (clean botanical jade dashed wireframe)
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
          ctx.fillStyle = 'rgba(20, 122, 82, 0.08)';
          ctx.fill();

          tracePoly(ctx, gBox.frontFace, rect);
          ctx.fillStyle = 'rgba(20, 122, 82, 0.10)';
          ctx.fill();
          ctx.strokeStyle = '#147A52';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([5, 4]);
          ctx.stroke();

          for (let i = 0; i < 4; i += 1) {
            const [bx, by] = toScreen(gBox.backFace[i]);
            const [fx, fy] = toScreen(gBox.frontFace[i]);
            ctx.beginPath();
            ctx.moveTo(bx, by);
            ctx.lineTo(fx, fy);
            ctx.strokeStyle = 'rgba(20, 122, 82, 0.42)';
            ctx.lineWidth = 1;
            ctx.stroke();
          }
          ctx.restore();

          const gTopMidX = rx + ((gBox.frontFace[0].x + gBox.frontFace[1].x) * 0.5) * rw;
          const gTopMidY = ry + Math.min(gBox.frontFace[0].y, gBox.frontFace[1].y) * rh - 12;
          const deltaW = round1(activeProduct.widthCm - ghostProduct.widthCm);
          const deltaLabel =
            deltaW > 0
              ? `对照款 ${ghostProduct.widthCm}cm（窄${deltaW}cm）`
              : deltaW < 0
                ? `对照款 ${ghostProduct.widthCm}cm（宽${Math.abs(deltaW)}cm）`
                : `对照款 ${ghostProduct.widthCm}cm`;
          drawDraftingText(
            ctx,
            clamp(gTopMidX, rx + 76, rx + rw - 76),
            clamp(gTopMidY, ry + 38, ry + rh - 22),
            deltaLabel,
            '#0E6242',
            10.5,
            'center',
            '700'
          );
        }

        // 5. Active 3D Projected Vellum Prism & Clearance Overlays
        const verdictInk =
          evaluation.verdict === 'safe'
            ? '#147A52'
            : evaluation.verdict === 'borderline'
              ? '#A85E08'
              : '#C23127';
        const vellumFill =
          evaluation.verdict === 'safe'
            ? 'rgba(20, 122, 82, 0.14)'
            : evaluation.verdict === 'borderline'
              ? 'rgba(182, 106, 11, 0.15)'
              : 'rgba(194, 49, 39, 0.16)';
        const depthFill =
          evaluation.verdict === 'safe'
            ? 'rgba(20, 122, 82, 0.08)'
            : evaluation.verdict === 'borderline'
              ? 'rgba(182, 106, 11, 0.09)'
              : 'rgba(194, 49, 39, 0.10)';

        const box = project3DBoxOnWall(
          calibration,
          placementXCm,
          0,
          activeProduct.widthCm,
          activeProduct.heightCm,
          activeProduct.depthCm,
          activeProduct.clearance.frontCm
        );

        // 5a. Hidden side cooling clearances -> blueprint cobalt 1px diagonal hatch
        if (activeProduct.clearance.leftCm > 0) {
          const lQuad = [
            worldToImage(calibration.H, placementXCm - activeProduct.clearance.leftCm, activeProduct.heightCm),
            worldToImage(calibration.H, placementXCm, activeProduct.heightCm),
            worldToImage(calibration.H, placementXCm, 0),
            worldToImage(calibration.H, placementXCm - activeProduct.clearance.leftCm, 0),
          ];
          tracePoly(ctx, lQuad, rect);
          ctx.fillStyle = 'rgba(29, 90, 224, 0.10)';
          ctx.fill();
          drawDiagonalHatch(ctx, lQuad, rect, 'rgba(29, 90, 224, 0.65)', 6, 1);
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
          ctx.fillStyle = 'rgba(29, 90, 224, 0.10)';
          ctx.fill();
          drawDiagonalHatch(ctx, rQuad, rect, 'rgba(29, 90, 224, 0.65)', 6, 1);
        }

        // 5b. Honest ±uncertaintyCm envelope -> subtle ochre dotted stipple band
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
        drawDottedStipple(ctx, uLeftQuad, rect, 'rgba(168, 94, 8, 0.45)', 7);
        drawDottedStipple(ctx, uRightQuad, rect, 'rgba(168, 94, 8, 0.45)', 7);

        // 5c. Front operational clearance floor apron -> cobalt diagonal hatch + single bare label
        if (box.frontClearanceQuad) {
          ctx.save();
          tracePoly(ctx, box.frontClearanceQuad, rect);
          ctx.fillStyle = 'rgba(29, 90, 224, 0.07)';
          ctx.fill();
          drawDiagonalHatch(ctx, box.frontClearanceQuad, rect, 'rgba(29, 90, 224, 0.34)', 10, 0.9);
          tracePoly(ctx, box.frontClearanceQuad, rect);
          ctx.strokeStyle = 'rgba(29, 90, 224, 0.62)';
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 3]);
          ctx.stroke();
          ctx.restore();

          const apX =
            rx +
            ((box.frontClearanceQuad[2].x + box.frontClearanceQuad[3].x) * 0.5) * rw;
          const apY =
            ry +
            ((box.frontClearanceQuad[2].y + box.frontClearanceQuad[3].y) * 0.5) * rh -
            8;
          drawDraftingText(
            ctx,
            clamp(apX, rx + 56, rx + rw - 56),
            clamp(apY, ry + 40, ry + rh - 14),
            `前净空 +${activeProduct.clearance.frontCm}cm`,
            '#1D5AE0',
            10,
            'center',
            '600'
          );
        }

        // 5d. 3D Prism Faces (clean architectural vellum)
        ctx.save();
        tracePoly(ctx, box.floorFootprint, rect);
        ctx.fillStyle = depthFill;
        ctx.fill();

        tracePoly(ctx, box.backFace, rect);
        ctx.strokeStyle = `${verdictInk}77`;
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.stroke();
        ctx.setLineDash([]);

        const topFace = [box.backFace[0], box.backFace[1], box.frontFace[1], box.frontFace[0]];
        tracePoly(ctx, topFace, rect);
        ctx.fillStyle = depthFill;
        ctx.fill();
        ctx.strokeStyle = `${verdictInk}AA`;
        ctx.lineWidth = 1.1;
        ctx.stroke();

        const leftFace = [box.backFace[0], box.frontFace[0], box.frontFace[3], box.backFace[3]];
        const rightFace = [box.backFace[1], box.frontFace[1], box.frontFace[2], box.backFace[2]];
        tracePoly(ctx, leftFace, rect);
        ctx.fillStyle = depthFill;
        ctx.fill();
        ctx.strokeStyle = `${verdictInk}88`;
        ctx.lineWidth = 1;
        ctx.stroke();

        tracePoly(ctx, rightFace, rect);
        ctx.fill();
        ctx.stroke();

        tracePoly(ctx, box.frontFace, rect);
        ctx.fillStyle = vellumFill;
        ctx.fill();
        ctx.strokeStyle = verdictInk;
        ctx.lineWidth = isDraggingBox ? 2.6 : 2;
        ctx.stroke();
        ctx.restore();

        drawCategorySilhouette(ctx, box.frontFace, rect, activeProduct.category, `${verdictInk}AA`);

        // 5e. Single concise dimension label positioned cleanly to avoid colliding with mid-height leaders or ghost badges
        const fCenterX = rx + ((box.frontFace[0].x + box.frontFace[2].x) * 0.5) * rw;
        const fCenterY = ry + ((box.frontFace[0].y + box.frontFace[2].y) * 0.5) * rh;
        const fTopY = ry + Math.min(box.frontFace[0].y, box.frontFace[1].y) * rh;
        const fBotY = ry + Math.max(box.frontFace[2].y, box.frontFace[3].y) * rh;
        const isTallItem = activeProduct.heightCm > 110;
        const dimY = isTallItem
          ? clamp(Math.max(spanY + 26, fTopY + 22), ry + 48, ry + rh - 44)
          : clamp(fCenterY - 8, ry + 48, ry + rh - 36);
        const hintY = isTallItem
          ? clamp(fBotY - 16, dimY + 22, ry + rh - 16)
          : clamp(fCenterY + 13, ry + 66, ry + rh - 16);

        const dimLabel = `${activeProduct.widthCm} × ${activeProduct.heightCm} × ${activeProduct.depthCm} cm`;
        drawDraftingFlag(
          ctx,
          clamp(fCenterX, rx + 76, rx + rw - 76),
          dimY,
          dimLabel,
          'rgba(255, 255, 255, 0.95)',
          verdictInk,
          verdictInk,
          10.5
        );
        drawDraftingText(
          ctx,
          clamp(fCenterX, rx + 58, rx + rw - 58),
          hintY,
          isDraggingBox ? '松手锁定' : '⇄ 左右拖拽试摆',
          '#17324D',
          10.5,
          'center',
          '600'
        );

        // 5f. Crisp 1px CAD Left & Right Margin Leader Lines with outboard placement on narrow gaps
        const measureYCm = Math.min(activeProduct.heightCm * 0.45, 58);
        const wallLeftMid = worldToImage(calibration.H, 0, measureYCm);
        const effLeftMid = worldToImage(calibration.H, evaluation.effectiveLeftCm, measureYCm);
        const effRightMid = worldToImage(calibration.H, evaluation.effectiveRightCm, measureYCm);
        const wallRightMid = worldToImage(calibration.H, wallW, measureYCm);

        const drawLeader = (
          a: Point2D,
          b: Point2D,
          marginVal: number,
          side: 'left' | 'right'
        ) => {
          const [ax, ay] = toScreen(a);
          const [bx, by] = toScreen(b);
          const ink =
            marginVal < 0 ? '#C23127' : marginVal < uncertaintyCm ? '#A85E08' : '#147A52';
          ctx.save();
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(bx, by);
          ctx.stroke();
          drawArchTick(ctx, ax, ay, ink, 3.5);
          drawArchTick(ctx, bx, by, ink, 3.5);
          ctx.restore();

          const label = marginVal >= 0 ? `+${marginVal}cm` : `${marginVal}cm`;
          const spanPx = Math.abs(bx - ax);
          const midY = clamp((ay + by) * 0.5 - 11, ry + 38, ry + rh - 20);
          if (spanPx < 46) {
            if (side === 'left') {
              drawDraftingText(
                ctx,
                clamp(Math.min(ax, bx) - 6, rx + 42, rx + rw - 42),
                midY,
                label,
                ink,
                10.5,
                'right',
                '700'
              );
            } else {
              drawDraftingText(
                ctx,
                clamp(Math.max(ax, bx) + 6, rx + 42, rx + rw - 42),
                midY,
                label,
                ink,
                10.5,
                'left',
                '700'
              );
            }
          } else {
            drawDraftingText(
              ctx,
              clamp((ax + bx) * 0.5, rx + 28, rx + rw - 28),
              midY,
              label,
              ink,
              10.5,
              'center',
              '700'
            );
          }
        };

        drawLeader(wallLeftMid, effLeftMid, evaluation.leftMarginCm, 'left');
        drawLeader(effRightMid, wallRightMid, evaluation.rightMarginCm, 'right');
      } else {
        // CALIBRATE MODE: crisp 4-corner handles + floor/wall rails + 2.6× optical magnifier loupe
        const quad = room.refQuad;

        ctx.save();
        tracePoly(ctx, quad, rect);
        ctx.fillStyle = 'rgba(29, 90, 224, 0.14)';
        ctx.fill();
        ctx.strokeStyle = '#1D5AE0';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();

        const fY = ry + room.floorBaselineNormY * rh;
        const wlX = rx + room.wallLeftNormX * rw;
        const wrX = rx + room.wallRightNormX * rw;

        // Floor baseline rail
        ctx.save();
        ctx.strokeStyle = '#17324D';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(rx, fY);
        ctx.lineTo(rx + rw, fY);
        ctx.stroke();
        ctx.restore();
        drawDraftingFlag(
          ctx,
          clamp((wlX + wrX) * 0.5, rx + 60, rx + rw - 60),
          clamp(fY + 14, ry + 26, ry + rh - 14),
          '↕ 拖动对齐地面踢脚线',
          'rgba(255, 255, 255, 0.96)',
          '#17324D',
          '#17324D',
          10
        );

        // Wall left/right rails
        ctx.save();
        ctx.strokeStyle = '#1D5AE0';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(wlX, ry);
        ctx.lineTo(wlX, ry + rh);
        ctx.moveTo(wrX, ry);
        ctx.lineTo(wrX, ry + rh);
        ctx.stroke();
        ctx.restore();

        drawDraftingFlag(
          ctx,
          clamp(wlX + 28, rx + 34, rx + rw - 34),
          ry + rh * 0.3,
          '⇄ 左墙界',
          'rgba(255, 255, 255, 0.96)',
          '#1D5AE0',
          '#1D5AE0',
          10
        );
        drawDraftingFlag(
          ctx,
          clamp(wrX - 28, rx + 34, rx + rw - 34),
          ry + rh * 0.3,
          '右墙界 ⇄',
          'rgba(255, 255, 255, 0.96)',
          '#1D5AE0',
          '#1D5AE0',
          10
        );

        const cornerNames = ['左上', '右上', '右下', '左下'];
        quad.forEach((pt, idx) => {
          const [cx, cy] = toScreen(pt);
          const isHot = activeCornerIdx === idx;
          ctx.save();
          ctx.beginPath();
          ctx.arc(cx, cy, isHot ? 14 : 10.5, 0, Math.PI * 2);
          ctx.fillStyle = isHot ? 'rgba(29, 90, 224, 0.25)' : 'rgba(255, 255, 255, 0.9)';
          ctx.fill();
          ctx.strokeStyle = isHot ? '#C23127' : '#1D5AE0';
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
          ctx.fillStyle = isHot ? '#C23127' : '#17324D';
          ctx.fill();
          ctx.restore();

          const offX = idx === 0 || idx === 3 ? -22 : 22;
          const offY = idx === 0 || idx === 1 ? -16 : 16;
          drawDraftingText(
            ctx,
            clamp(cx + offX, rx + 22, rx + rw - 22),
            clamp(cy + offY, ry + 18, ry + rh - 14),
            cornerNames[idx],
            '#17324D',
            10.5,
            'center',
            '700'
          );
        });

        // 2.6× Optical Crosshair Magnifier Loupe
        if (activeCornerIdx !== null && img && imgLoadedUrl === room.imageUrl) {
          const targetPt = quad[activeCornerIdx];
          const loupeR = 64;
          const placeOnLeft = targetPt.x > 0.48;
          const loupeCx = placeOnLeft ? rx + loupeR + 14 : rx + rw - loupeR - 14;
          const loupeCy = ry + loupeR + 14;
          const zoom = 2.6;

          ctx.save();
          ctx.shadowColor = 'rgba(23, 50, 77, 0.28)';
          ctx.shadowBlur = 18;
          ctx.shadowOffsetY = 6;
          ctx.beginPath();
          ctx.arc(loupeCx, loupeCy, loupeR, 0, Math.PI * 2);
          ctx.fillStyle = '#FFFFFF';
          ctx.fill();
          ctx.restore();

          ctx.save();
          ctx.beginPath();
          ctx.arc(loupeCx, loupeCy, loupeR, 0, Math.PI * 2);
          ctx.clip();

          const srcX = targetPt.x * img.naturalWidth;
          const srcY = targetPt.y * img.naturalHeight;
          const srcSpan = ((loupeR * 2) / zoom) * (img.naturalWidth / Math.max(1, rw));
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

          ctx.strokeStyle = '#C23127';
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(loupeCx - loupeR, loupeCy);
          ctx.lineTo(loupeCx - 7, loupeCy);
          ctx.moveTo(loupeCx + 7, loupeCy);
          ctx.lineTo(loupeCx + loupeR, loupeCy);
          ctx.moveTo(loupeCx, loupeCy - loupeR);
          ctx.lineTo(loupeCx, loupeCy - 7);
          ctx.moveTo(loupeCx, loupeCy + 7);
          ctx.lineTo(loupeCx, loupeCy + loupeR);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(loupeCx, loupeCy, 5, 0, Math.PI * 2);
          ctx.strokeStyle = '#17324D';
          ctx.stroke();
          ctx.restore();

          ctx.save();
          ctx.beginPath();
          ctx.arc(loupeCx, loupeCy, loupeR, 0, Math.PI * 2);
          ctx.strokeStyle = '#17324D';
          ctx.lineWidth = 2.5;
          ctx.stroke();
          drawDraftingFlag(
            ctx,
            loupeCx,
            loupeCy + loupeR - 4,
            `2.6× 光学对角 · ${cornerNames[activeCornerIdx]}`,
            '#17324D',
            '#17324D',
            '#FFFFFF',
            10.5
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

    const refSpec = REF_OBJECT_SPECS[room.refType];

    return (
      <section
        aria-label="实景试摆标定画布"
        className="plate-stage flex min-h-0 flex-1 flex-col overflow-hidden select-none"
      >
        {/* Clean Architectural Sub-Toolbar — single compact row on 390px mobile & desktop */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#D6DEE8] bg-[#F9FAFC] px-3 py-1.5 sm:px-4 sm:py-2">
          {mode === 'fit' ? (
            <button
              type="button"
              onClick={() => onModeChange('calibrate')}
              className="btn-press flex shrink-0 items-center gap-1.5 rounded-md border border-[#D6DEE8] bg-white px-2 py-1 text-[11px] font-medium text-[#151D26] hover:border-[#17324D] sm:px-2.5"
              title="点击微调 4 角参照物标定"
            >
              <Crosshair className="h-3.5 w-3.5 text-[#17324D]" aria-hidden="true" />
              <span className="hidden sm:inline">{refSpec.label}标定</span>
              <span className="sm:hidden">{refSpec.shortLabel}</span>
              <span className="font-mono-tech text-[#A85E08]">±{uncertaintyCm}cm</span>
            </button>
          ) : (
            <div className="flex min-w-0 items-center gap-1.5 truncate text-xs font-semibold text-[#17324D]">
              <Crosshair className="h-3.5 w-3.5 shrink-0 text-[#1D5AE0]" aria-hidden="true" />
              <span className="truncate">4 角校准 · 拖蓝圈唤起 2.6× 放大镜</span>
            </div>
          )}

          <div className="flex shrink-0 items-center gap-1.5">
            {mode === 'fit' ? (
              <>
                <button
                  type="button"
                  onClick={onToggleGrid}
                  aria-pressed={showGrid}
                  aria-label="切换透视厘米网格"
                  className={`btn-press flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium sm:px-2.5 ${
                    showGrid
                      ? 'border-[#17324D] bg-[#17324D] text-white'
                      : 'border-[#D6DEE8] bg-white text-[#4D5968] hover:border-[#7F8E9F] hover:text-[#151D26]'
                  }`}
                >
                  <Grid3x3 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">网格</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleGhost}
                  aria-pressed={showGhost}
                  className={`btn-press flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium sm:px-2.5 ${
                    showGhost
                      ? 'border-[#B6DEC9] bg-[#EAF5EF] text-[#147A52]'
                      : 'border-[#D6DEE8] bg-white text-[#4D5968] hover:border-[#7F8E9F] hover:text-[#151D26]'
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>叠影PK</span>
                </button>

                <button
                  type="button"
                  onClick={onAutoAvoid}
                  className="btn-press flex items-center gap-1 rounded-md border border-[#C7DAFC] bg-[#EDF3FF] px-2 py-1 text-[11px] font-semibold text-[#1D5AE0] hover:bg-[#E1ECFF] sm:px-2.5"
                >
                  <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>一键避障</span>
                </button>

                <button
                  type="button"
                  onClick={() => onModeChange('calibrate')}
                  aria-label="进入 4 角透视校准"
                  className="btn-press flex items-center gap-1 rounded-md border border-[#D6DEE8] bg-white px-2 py-1 text-[11px] font-medium text-[#151D26] hover:border-[#17324D] sm:px-2.5"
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
                  className="btn-press flex items-center gap-1 rounded-md border border-[#D6DEE8] bg-white px-2.5 py-1 text-[11px] font-medium text-[#4D5968] hover:text-[#151D26]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>复位</span>
                </button>
                <button
                  type="button"
                  onClick={() => onModeChange('fit')}
                  className="btn-press flex items-center gap-1 rounded-md bg-[#17324D] px-3 py-1 text-xs font-semibold text-white hover:bg-[#204468]"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>锁定标定</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Photographic Plate Canvas Container */}
        <div ref={containerRef} className="relative min-h-0 flex-1 overflow-hidden">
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

          {/* Compact Bottom Calibration Strip (only in calibrate mode; shadow-only elevation) */}
          {mode === 'calibrate' && (
            <div className="absolute inset-x-3 bottom-2.5 z-20 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F9FAFC]/95 px-3 py-2 shadow-[0_10px_28px_rgba(23,30,42,0.16)]">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-[#4D5968]">参照物：</span>
                {(['a4', 'switch86', 'door'] as RefObjectType[]).map((type) => {
                  const spec = REF_OBJECT_SPECS[type];
                  const active = room.refType === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => onUpdateCalibration({ refType: type })}
                      className={`btn-press rounded-md border px-2 py-1 text-[11px] font-medium ${
                        active
                          ? 'border-[#17324D] bg-[#17324D] text-white'
                          : 'border-[#D6DEE8] bg-white text-[#151D26] hover:border-[#7F8E9F]'
                      }`}
                    >
                      {spec.shortLabel}
                      <span className="font-mono-tech ml-1 text-[11px] opacity-85">
                        {spec.widthCm}×{spec.heightCm}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-[#4D5968]">标障碍：</span>
                <button
                  type="button"
                  onClick={() => onAddObstacle('outlet')}
                  className="btn-press flex items-center gap-1 rounded-md border border-[#C7DAFC] bg-[#EDF3FF] px-2 py-1 text-[11px] font-medium text-[#1D5AE0]"
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                  <span>插座</span>
                </button>
                <button
                  type="button"
                  onClick={() => onAddObstacle('door_swing')}
                  className="btn-press flex items-center gap-1 rounded-md border border-[#EBD1A0] bg-[#FDF5E6] px-2 py-1 text-[11px] font-medium text-[#A85E08]"
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                  <span>内开门</span>
                </button>
                <button
                  type="button"
                  onClick={() => onAddObstacle('faucet')}
                  className="btn-press flex items-center gap-1 rounded-md border border-[#F1B9B4] bg-[#FDEEEC] px-2 py-1 text-[11px] font-medium text-[#C23127]"
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                  <span>水阀</span>
                </button>
                {room.obstacles.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearCustomObstacles}
                    className="btn-press rounded-md border border-[#D6DEE8] bg-white p-1 text-[#687687] hover:text-[#C23127]"
                    title="清空当前墙面障碍标记"
                    aria-label="清空当前墙面障碍标记"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </section>
    );
  }
);

SpatialViewport.displayName = 'SpatialViewport';
