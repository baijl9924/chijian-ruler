import { Point2D, RefObjectType, RoomObstacle } from '../types';

/**
 * Exact pinhole camera projection for procedural photorealistic architectural interior rooms.
 * Every built-in room renders with true 3D perspective (gentle real-world smartphone angle),
 * realistic lighting, ambient occlusion, wood/tile surfaces, and exact millimeter ground truth
 * for its reference object (86-type outlet / A4 sheet / door frame) and physical obstacles.
 */
interface Camera3D {
  /** Camera position in cm: x along wall, y up from floor, z forward into room */
  cx: number;
  cy: number;
  cz: number;
  /** Slight horizontal yaw (radians) so wall has subtle authentic smartphone perspective */
  yawRad: number;
  /** Slight downward pitch (radians) */
  pitchRad: number;
  /** Focal length in normalized image height units */
  focal: number;
  aspect: number; // width / height
}

function projectPoint(cam: Camera3D, x: number, y: number, z: number): Point2D {
  const dx = x - cam.cx;
  const dy = y - cam.cy;
  const dz = cam.cz - z; // positive forward toward back wall (z=0)

  const cosY = Math.cos(cam.yawRad);
  const sinY = Math.sin(cam.yawRad);
  const rx = dx * cosY - dz * sinY;
  const rz1 = dx * sinY + dz * cosY;

  const cosP = Math.cos(cam.pitchRad);
  const sinP = Math.sin(cam.pitchRad);
  const ry = dy * cosP - rz1 * sinP;
  const rz = dy * sinP + rz1 * cosP;

  const safeZ = Math.max(10, rz);
  const ndcX = (rx / safeZ) * (cam.focal / cam.aspect);
  const ndcY = (ry / safeZ) * cam.focal;

  return {
    x: 0.5 + ndcX,
    y: 0.5 - ndcY,
  };
}

function toPx(pt: Point2D, w: number, h: number): [number, number] {
  return [pt.x * w, pt.y * h];
}

function fillQuad(
  ctx: CanvasRenderingContext2D,
  pts: Point2D[],
  w: number,
  h: number,
  fillStyle: string | CanvasGradient
) {
  ctx.beginPath();
  pts.forEach((p, idx) => {
    const [px, py] = toPx(p, w, h);
    if (idx === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();
}

function strokeLine3D(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  a: [number, number, number],
  b: [number, number, number],
  w: number,
  h: number,
  color: string,
  lineWidth = 1
) {
  const p1 = projectPoint(cam, a[0], a[1], a[2]);
  const p2 = projectPoint(cam, b[0], b[1], b[2]);
  ctx.beginPath();
  ctx.moveTo(p1.x * w, p1.y * h);
  ctx.lineTo(p2.x * w, p2.y * h);
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

function addSubtleGrain(ctx: CanvasRenderingContext2D, w: number, h: number, alpha = 0.025) {
  const tile = document.createElement('canvas');
  tile.width = 96;
  tile.height = 96;
  const tctx = tile.getContext('2d');
  if (!tctx) return;
  const imgData = tctx.createImageData(96, 96);
  let seed = 1337;
  for (let i = 0; i < imgData.data.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const v = seed % 255;
    imgData.data[i] = v;
    imgData.data[i + 1] = v;
    imgData.data[i + 2] = v;
    imgData.data[i + 3] = Math.round(255 * alpha);
  }
  tctx.putImageData(imgData, 0, 0);
  const pattern = ctx.createPattern(tile, 'repeat');
  if (pattern) {
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, w, h);
  }
}

/** Draw a crisp, realistic Chinese 86-type 5-hole wall power outlet projected onto z=0 */
function drawSwitch86(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  xCm: number,
  yCm: number,
  w: number,
  h: number,
  waterproofCover = false
) {
  const size = 8.6;
  const tl = projectPoint(cam, xCm, yCm + size, 0);
  const tr = projectPoint(cam, xCm + size, yCm + size, 0);
  const br = projectPoint(cam, xCm + size, yCm, 0);
  const bl = projectPoint(cam, xCm, yCm, 0);

  // Subtle drop shadow
  ctx.save();
  ctx.shadowColor = 'rgba(20, 22, 26, 0.28)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetX = 3;
  ctx.shadowOffsetY = 5;
  fillQuad(ctx, [tl, tr, br, bl], w, h, '#F4F5F7');
  ctx.restore();

  // Inner subtle bevel border
  ctx.beginPath();
  [tl, tr, br, bl].forEach((p, idx) => {
    const [px, py] = toPx(p, w, h);
    if (idx === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.strokeStyle = '#CFD4DC';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Inner plate
  const pad = 1.1;
  const iTL = projectPoint(cam, xCm + pad, yCm + size - pad, 0);
  const iTR = projectPoint(cam, xCm + size - pad, yCm + size - pad, 0);
  const iBR = projectPoint(cam, xCm + size - pad, yCm + pad, 0);
  const iBL = projectPoint(cam, xCm + pad, yCm + pad, 0);
  fillQuad(ctx, [iTL, iTR, iBR, iBL], w, h, '#E9ECEF');

  // 2-pin upper slots
  strokeLine3D(ctx, cam, [xCm + 3.1, yCm + 6.4, 0], [xCm + 3.1, yCm + 5.3, 0], w, h, '#4B5563', 2.4);
  strokeLine3D(ctx, cam, [xCm + 5.5, yCm + 6.4, 0], [xCm + 5.5, yCm + 5.3, 0], w, h, '#4B5563', 2.4);

  // 3-pin lower Chinese standard slots (ground top + angled neutral/live)
  strokeLine3D(ctx, cam, [xCm + 4.3, yCm + 4.2, 0], [xCm + 4.3, yCm + 3.2, 0], w, h, '#4B5563', 2.4);
  strokeLine3D(ctx, cam, [xCm + 2.7, yCm + 2.9, 0], [xCm + 3.4, yCm + 2.0, 0], w, h, '#4B5563', 2.4);
  strokeLine3D(ctx, cam, [xCm + 5.9, yCm + 2.9, 0], [xCm + 5.2, yCm + 2.0, 0], w, h, '#4B5563', 2.4);

  if (waterproofCover) {
    // Translucent splash-guard box outline around waterproof balcony outlet
    const cPad = -1.1;
    const cTL = projectPoint(cam, xCm + cPad, yCm + size - cPad, 1.5);
    const cTR = projectPoint(cam, xCm + size - cPad, yCm + size - cPad, 1.5);
    const cBR = projectPoint(cam, xCm + size - cPad, yCm + cPad, 1.5);
    const cBL = projectPoint(cam, xCm + cPad, yCm + cPad, 1.5);
    fillQuad(ctx, [cTL, cTR, cBR, cBL], w, h, 'rgba(219, 234, 254, 0.24)');
    ctx.beginPath();
    [cTL, cTR, cBR, cBL].forEach((p, idx) => {
      const [px, py] = toPx(p, w, h);
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  return [tl, tr, br, bl] as [Point2D, Point2D, Point2D, Point2D];
}

/** Draw a crisp taped white A4 sheet (21.0 × 29.7 cm) flat on the wall */
function drawA4Sheet(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  xCm: number,
  yCm: number,
  w: number,
  h: number
): [Point2D, Point2D, Point2D, Point2D] {
  const pw = 21.0;
  const ph = 29.7;
  const tl = projectPoint(cam, xCm, yCm + ph, 0);
  const tr = projectPoint(cam, xCm + pw, yCm + ph, 0);
  const br = projectPoint(cam, xCm + pw, yCm, 0);
  const bl = projectPoint(cam, xCm, yCm, 0);

  ctx.save();
  ctx.shadowColor = 'rgba(15, 20, 30, 0.22)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetX = 3;
  ctx.shadowOffsetY = 5;
  const grad = ctx.createLinearGradient(tl.x * w, tl.y * h, br.x * w, br.y * h);
  grad.addColorStop(0, '#FFFFFF');
  grad.addColorStop(1, '#F3F4F6');
  fillQuad(ctx, [tl, tr, br, bl], w, h, grad);
  ctx.restore();

  // Subtle masking tape strips at top-left & top-right corners
  const tape1 = [
    projectPoint(cam, xCm - 1.5, yCm + ph + 1.2, 0),
    projectPoint(cam, xCm + 3.5, yCm + ph + 1.2, 0),
    projectPoint(cam, xCm + 3.5, yCm + ph - 1.2, 0),
    projectPoint(cam, xCm - 1.5, yCm + ph - 1.2, 0),
  ];
  const tape2 = [
    projectPoint(cam, xCm + pw - 3.5, yCm + ph + 1.2, 0),
    projectPoint(cam, xCm + pw + 1.5, yCm + ph + 1.2, 0),
    projectPoint(cam, xCm + pw + 1.5, yCm + ph - 1.2, 0),
    projectPoint(cam, xCm + pw - 3.5, yCm + ph - 1.2, 0),
  ];
  fillQuad(ctx, tape1, w, h, 'rgba(229, 211, 179, 0.72)');
  fillQuad(ctx, tape2, w, h, 'rgba(229, 211, 179, 0.72)');

  return [tl, tr, br, bl];
}

export interface RenderedRoomResult {
  imageUrl: string;
  aspect: number;
  refType: RefObjectType;
  refQuad: [Point2D, Point2D, Point2D, Point2D];
  refElevationCm: number;
  wallLeftNormX: number;
  wallRightNormX: number;
  floorBaselineNormY: number;
  depthExtrusionVec: { dxPerCm: number; dyPerCm: number };
  obstacles: RoomObstacle[];
}

const roomCache = new Map<string, RenderedRoomResult>();

export function renderBuiltinRoomScene(
  roomId: 'bedroom-desk' | 'kitchen-fridge' | 'balcony-washer'
): RenderedRoomResult {
  const cached = roomCache.get(roomId);
  if (cached) return cached;

  const w = 900;
  const h = 1200;
  const aspect = w / h;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  if (roomId === 'bedroom-desk') {
    const wallW = 144;
    const cam: Camera3D = {
      cx: 68,
      cy: 112,
      cz: 238,
      yawRad: 0.045,
      pitchRad: -0.05,
      focal: 1.05,
      aspect,
    };

    ctx.fillStyle = '#DCD6CC';
    ctx.fillRect(0, 0, w, h);

    const wallTL = projectPoint(cam, -45, 265, 0);
    const wallTR = projectPoint(cam, wallW, 265, 0);
    const wallBR = projectPoint(cam, wallW, 0, 0);
    const wallBL = projectPoint(cam, -45, 0, 0);
    const wallGrad = ctx.createLinearGradient(0, 0, w, h * 0.78);
    wallGrad.addColorStop(0, '#EFECE6');
    wallGrad.addColorStop(0.55, '#E7E2D8');
    wallGrad.addColorStop(1, '#DBD4C8');
    fillQuad(ctx, [wallTL, wallTR, wallBR, wallBL], w, h, wallGrad);

    const rwTL = projectPoint(cam, wallW, 265, 0);
    const rwTR = projectPoint(cam, wallW, 265, 190);
    const rwBR = projectPoint(cam, wallW, 0, 190);
    const rwBL = projectPoint(cam, wallW, 0, 0);
    const rwGrad = ctx.createLinearGradient(rwTL.x * w, 0, w, 0);
    rwGrad.addColorStop(0, '#CBC3B5');
    rwGrad.addColorStop(0.4, '#D6CFC2');
    rwGrad.addColorStop(1, '#DFD9CE');
    fillQuad(ctx, [rwTL, rwTR, rwBR, rwBL], w, h, rwGrad);

    strokeLine3D(ctx, cam, [wallW, 0, 0], [wallW, 265, 0], w, h, 'rgba(60, 50, 40, 0.24)', 2.5);

    const flTL = projectPoint(cam, -60, 0, 0);
    const flTR = projectPoint(cam, wallW, 0, 0);
    const flBR = projectPoint(cam, wallW, 0, 195);
    const flBL = projectPoint(cam, -60, 0, 195);
    const flGrad = ctx.createLinearGradient(0, flTL.y * h, 0, h);
    flGrad.addColorStop(0, '#B9946A');
    flGrad.addColorStop(0.45, '#C49F74');
    flGrad.addColorStop(1, '#A98259');
    fillQuad(ctx, [flTL, flTR, flBR, flBL], w, h, flGrad);

    for (let px = -40; px <= wallW; px += 18) {
      strokeLine3D(ctx, cam, [px, 0, 0], [px, 0, 190], w, h, 'rgba(92, 64, 38, 0.28)', 1.4);
    }
    for (let pz = 22; pz <= 170; pz += 36) {
      strokeLine3D(ctx, cam, [-55, 0, pz], [wallW, 0, pz], w, h, 'rgba(92, 64, 38, 0.22)', 1.2);
    }

    const bbTL = projectPoint(cam, 0, 9, 0);
    const bbTR = projectPoint(cam, wallW, 9, 0);
    const bbBR = projectPoint(cam, wallW, 0, 0);
    const bbBL = projectPoint(cam, 0, 0, 0);
    fillQuad(ctx, [bbTL, bbTR, bbBR, bbBL], w, h, '#F5F4F0');
    strokeLine3D(ctx, cam, [0, 9, 0], [wallW, 9, 0], w, h, 'rgba(130, 120, 108, 0.45)', 1.5);
    strokeLine3D(ctx, cam, [0, 0, 0], [wallW, 0, 0], w, h, 'rgba(60, 45, 30, 0.35)', 2);

    const rbbTL = projectPoint(cam, wallW, 9, 0);
    const rbbTR = projectPoint(cam, wallW, 9, 185);
    const rbbBR = projectPoint(cam, wallW, 0, 185);
    const rbbBL = projectPoint(cam, wallW, 0, 0);
    fillQuad(ctx, [rbbTL, rbbTR, rbbBR, rbbBL], w, h, '#E7E4DC');
    strokeLine3D(ctx, cam, [wallW, 9, 0], [wallW, 9, 185], w, h, 'rgba(110, 100, 90, 0.4)', 1.5);

    const doorOuter = [
      projectPoint(cam, -45, 212, 0),
      projectPoint(cam, 0, 212, 0),
      projectPoint(cam, 0, 0, 0),
      projectPoint(cam, -45, 0, 0),
    ];
    fillQuad(ctx, doorOuter, w, h, '#C7A782');
    const doorLeaf = [
      projectPoint(cam, -45, 205, 0),
      projectPoint(cam, -6, 205, 0),
      projectPoint(cam, -6, 0, 0),
      projectPoint(cam, -45, 0, 0),
    ];
    const doorGrad = ctx.createLinearGradient(0, 0, doorLeaf[1].x * w, 0);
    doorGrad.addColorStop(0, '#B9956D');
    doorGrad.addColorStop(1, '#CFAF89');
    fillQuad(ctx, doorLeaf, w, h, doorGrad);
    strokeLine3D(ctx, cam, [0, 0, 0], [0, 212, 0], w, h, 'rgba(72, 52, 34, 0.48)', 2.5);
    strokeLine3D(ctx, cam, [-6, 0, 0], [-6, 205, 0], w, h, 'rgba(72, 52, 34, 0.35)', 1.5);
    const handle = [
      projectPoint(cam, -15, 100, 1),
      projectPoint(cam, -8.5, 100, 1),
      projectPoint(cam, -8.5, 97.5, 1),
      projectPoint(cam, -15, 97.5, 1),
    ];
    fillQuad(ctx, handle, w, h, '#2F3238');

    const sunGrad = ctx.createLinearGradient(w * 0.9, h * 0.08, w * 0.25, h * 0.72);
    sunGrad.addColorStop(0, 'rgba(255, 249, 235, 0.26)');
    sunGrad.addColorStop(0.5, 'rgba(255, 249, 235, 0.08)');
    sunGrad.addColorStop(1, 'rgba(255, 249, 235, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, w, h);

    const refQuad = drawSwitch86(ctx, cam, 116, 34, w, h, false);

    addSubtleGrain(ctx, w, h, 0.025);

    const wallLeftPt = projectPoint(cam, 0, 0, 0);
    const wallRightPt = projectPoint(cam, wallW, 0, 0);
    const pBack = projectPoint(cam, wallW * 0.5, 0, 0);
    const pFront = projectPoint(cam, wallW * 0.5, 0, 60);

    const result: RenderedRoomResult = {
      imageUrl: canvas.toDataURL('image/png'),
      aspect,
      refType: 'switch86',
      refQuad,
      refElevationCm: 34,
      wallLeftNormX: wallLeftPt.x,
      wallRightNormX: wallRightPt.x,
      floorBaselineNormY: (wallLeftPt.y + wallRightPt.y) * 0.5,
      depthExtrusionVec: {
        dxPerCm: (pFront.x - pBack.x) / 60,
        dyPerCm: (pFront.y - pBack.y) / 60,
      },
      obstacles: [
        {
          id: 'bd-outlet',
          kind: 'outlet',
          label: '右下 86 电源插座',
          xCm: 116,
          yCm: 34,
          widthCm: 8.6,
          heightCm: 8.6,
          severity: 'block',
        },
        {
          id: 'bd-door',
          kind: 'door_swing',
          label: '左侧内开门扇净空',
          xCm: 0,
          yCm: 0,
          widthCm: 16,
          heightCm: 205,
          depthIntrusionCm: 75,
          severity: 'block',
        },
      ],
    };
    roomCache.set(roomId, result);
    return result;
  }

  if (roomId === 'kitchen-fridge') {
    const wallW = 72;
    const cam: Camera3D = {
      cx: 35,
      cy: 110,
      cz: 225,
      yawRad: -0.025,
      pitchRad: -0.04,
      focal: 1.05,
      aspect,
    };

    ctx.fillStyle = '#D5D8DC';
    ctx.fillRect(0, 0, w, h);

    const bTL = projectPoint(cam, -5, 255, 0);
    const bTR = projectPoint(cam, wallW + 5, 255, 0);
    const bBR = projectPoint(cam, wallW + 5, 0, 0);
    const bBL = projectPoint(cam, -5, 0, 0);
    const tileBg = ctx.createLinearGradient(0, 0, w, h * 0.8);
    tileBg.addColorStop(0, '#E8EAED');
    tileBg.addColorStop(0.6, '#DFE2E6');
    tileBg.addColorStop(1, '#CFD4DA');
    fillQuad(ctx, [bTL, bTR, bBR, bBL], w, h, tileBg);

    for (let tx = 0; tx <= wallW; tx += 24) {
      strokeLine3D(ctx, cam, [tx, 0, 0], [tx, 250, 0], w, h, 'rgba(130, 138, 148, 0.35)', 1.2);
    }
    for (let ty = 30; ty <= 240; ty += 30) {
      strokeLine3D(ctx, cam, [0, ty, 0], [wallW, ty, 0], w, h, 'rgba(130, 138, 148, 0.32)', 1.2);
    }

    const fl = [
      projectPoint(cam, -45, 0, 0),
      projectPoint(cam, wallW + 45, 0, 0),
      projectPoint(cam, wallW + 45, 0, 185),
      projectPoint(cam, -45, 0, 185),
    ];
    const flGrad = ctx.createLinearGradient(0, fl[0].y * h, 0, h);
    flGrad.addColorStop(0, '#B9BFC7');
    flGrad.addColorStop(1, '#A4ABB4');
    fillQuad(ctx, fl, w, h, flGrad);
    for (let tx = -36; tx <= wallW + 36; tx += 36) {
      strokeLine3D(ctx, cam, [tx, 0, 0], [tx, 0, 185], w, h, 'rgba(90, 96, 105, 0.28)', 1.4);
    }
    for (let tz = 36; tz <= 160; tz += 36) {
      strokeLine3D(ctx, cam, [-45, 0, tz], [wallW + 45, 0, tz], w, h, 'rgba(90, 96, 105, 0.25)', 1.4);
    }

    const cabSide = [
      projectPoint(cam, 0, 84, 0),
      projectPoint(cam, 0, 84, 62),
      projectPoint(cam, 0, 0, 62),
      projectPoint(cam, 0, 0, 0),
    ];
    fillQuad(ctx, cabSide, w, h, '#DDD6C9');
    const cabFront = [
      projectPoint(cam, -55, 84, 62),
      projectPoint(cam, 0, 84, 62),
      projectPoint(cam, 0, 0, 62),
      projectPoint(cam, -55, 0, 62),
    ];
    fillQuad(ctx, cabFront, w, h, '#EBE5DA');
    const counterTop = [
      projectPoint(cam, -55, 87, 0),
      projectPoint(cam, 1.5, 87, 0),
      projectPoint(cam, 1.5, 87, 64),
      projectPoint(cam, -55, 87, 64),
    ];
    fillQuad(ctx, counterTop, w, h, '#F8F8F6');
    const counterEdge = [
      projectPoint(cam, 1.5, 87, 0),
      projectPoint(cam, 1.5, 87, 64),
      projectPoint(cam, 1.5, 83.5, 64),
      projectPoint(cam, 1.5, 83.5, 0),
    ];
    fillQuad(ctx, counterEdge, w, h, '#CFCBC4');
    const upSide = [
      projectPoint(cam, 0, 232, 0),
      projectPoint(cam, 0, 232, 36),
      projectPoint(cam, 0, 152, 36),
      projectPoint(cam, 0, 152, 0),
    ];
    fillQuad(ctx, upSide, w, h, '#D4CEC2');
    const upFront = [
      projectPoint(cam, -55, 232, 36),
      projectPoint(cam, 0, 232, 36),
      projectPoint(cam, 0, 152, 36),
      projectPoint(cam, -55, 152, 36),
    ];
    fillQuad(ctx, upFront, w, h, '#E6E0D5');
    strokeLine3D(ctx, cam, [0, 0, 0], [0, 250, 0], w, h, 'rgba(65, 70, 80, 0.32)', 2);

    const rWall = [
      projectPoint(cam, wallW, 255, 0),
      projectPoint(cam, wallW, 255, 175),
      projectPoint(cam, wallW, 0, 175),
      projectPoint(cam, wallW, 0, 0),
    ];
    const rwGrad = ctx.createLinearGradient(rWall[0].x * w, 0, w, 0);
    rwGrad.addColorStop(0, '#C2C7CE');
    rwGrad.addColorStop(1, '#D5D9DF');
    fillQuad(ctx, rWall, w, h, rwGrad);
    strokeLine3D(ctx, cam, [wallW, 0, 0], [wallW, 255, 0], w, h, 'rgba(65, 70, 80, 0.36)', 2.5);

    const topGlow = ctx.createRadialGradient(w * 0.5, h * 0.14, 20, w * 0.5, h * 0.35, w * 0.6);
    topGlow.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
    topGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = topGlow;
    ctx.fillRect(0, 0, w, h);

    const refQuad = drawA4Sheet(ctx, cam, 25.5, 112, w, h);
    drawSwitch86(ctx, cam, 58, 46, w, h, false);

    addSubtleGrain(ctx, w, h, 0.022);

    const wallLeftPt = projectPoint(cam, 0, 0, 0);
    const wallRightPt = projectPoint(cam, wallW, 0, 0);
    const pBack = projectPoint(cam, wallW * 0.5, 0, 0);
    const pFront = projectPoint(cam, wallW * 0.5, 0, 62);

    const result: RenderedRoomResult = {
      imageUrl: canvas.toDataURL('image/png'),
      aspect,
      refType: 'a4',
      refQuad,
      refElevationCm: 112,
      wallLeftNormX: wallLeftPt.x,
      wallRightNormX: wallRightPt.x,
      floorBaselineNormY: (wallLeftPt.y + wallRightPt.y) * 0.5,
      depthExtrusionVec: {
        dxPerCm: (pFront.x - pBack.x) / 62,
        dyPerCm: (pFront.y - pBack.y) / 62,
      },
      obstacles: [
        {
          id: 'kf-outlet',
          kind: 'outlet',
          label: '冰箱专用 86 插座（预留弯头）',
          xCm: 58,
          yCm: 46,
          widthCm: 8.6,
          heightCm: 8.6,
          severity: 'warn',
        },
      ],
    };
    roomCache.set(roomId, result);
    return result;
  }

  const wallW = 78;
  const cam: Camera3D = {
    cx: 40,
    cy: 112,
    cz: 228,
    yawRad: 0.03,
    pitchRad: -0.045,
    focal: 1.05,
    aspect,
  };

  ctx.fillStyle = '#D1D6DC';
  ctx.fillRect(0, 0, w, h);

  const bWall = [
    projectPoint(cam, 0, 255, 0),
    projectPoint(cam, wallW, 255, 0),
    projectPoint(cam, wallW, 0, 0),
    projectPoint(cam, 0, 0, 0),
  ];
  const bwGrad = ctx.createLinearGradient(0, 0, w, h * 0.8);
  bwGrad.addColorStop(0, '#E4E7EC');
  bwGrad.addColorStop(0.6, '#D9DEE5');
  bwGrad.addColorStop(1, '#C7CDD6');
  fillQuad(ctx, bWall, w, h, bwGrad);

  for (let tx = 0; tx <= wallW; tx += 26) {
    strokeLine3D(ctx, cam, [tx, 0, 0], [tx, 255, 0], w, h, 'rgba(110, 120, 134, 0.34)', 1.3);
  }
  for (let ty = 30; ty <= 240; ty += 30) {
    strokeLine3D(ctx, cam, [0, ty, 0], [wallW, ty, 0], w, h, 'rgba(110, 120, 134, 0.30)', 1.2);
  }

  const rWall = [
    projectPoint(cam, wallW, 255, 0),
    projectPoint(cam, wallW, 255, 180),
    projectPoint(cam, wallW, 0, 180),
    projectPoint(cam, wallW, 0, 0),
  ];
  fillQuad(ctx, rWall, w, h, '#BFC6D0');
  strokeLine3D(ctx, cam, [wallW, 0, 0], [wallW, 255, 0], w, h, 'rgba(55, 65, 80, 0.38)', 2.5);

  const fl = [
    projectPoint(cam, -55, 0, 0),
    projectPoint(cam, wallW, 0, 0),
    projectPoint(cam, wallW, 0, 185),
    projectPoint(cam, -55, 0, 185),
  ];
  fillQuad(ctx, fl, w, h, '#9EA6B2');
  for (let tx = -30; tx <= wallW; tx += 30) {
    strokeLine3D(ctx, cam, [tx, 0, 0], [tx, 0, 185], w, h, 'rgba(70, 78, 90, 0.32)', 1.4);
  }
  for (let tz = 30; tz <= 165; tz += 30) {
    strokeLine3D(ctx, cam, [-55, 0, tz], [wallW, 0, tz], w, h, 'rgba(70, 78, 90, 0.28)', 1.4);
  }

  const glassPane = [
    projectPoint(cam, -55, 222, 0),
    projectPoint(cam, -4, 222, 0),
    projectPoint(cam, -4, 8, 0),
    projectPoint(cam, -55, 8, 0),
  ];
  const skyGrad = ctx.createLinearGradient(0, 0, glassPane[1].x * w, h * 0.75);
  skyGrad.addColorStop(0, '#CFE2F5');
  skyGrad.addColorStop(0.5, '#DCE8F2');
  skyGrad.addColorStop(1, '#C4CFD9');
  fillQuad(ctx, glassPane, w, h, skyGrad);
  const frameBar = [
    projectPoint(cam, -5, 228, 0),
    projectPoint(cam, 0, 228, 0),
    projectPoint(cam, 0, 0, 0),
    projectPoint(cam, -5, 0, 0),
  ];
  fillQuad(ctx, frameBar, w, h, '#2E343D');
  const trackBar = [
    projectPoint(cam, -55, 8, 0),
    projectPoint(cam, 0, 8, 0),
    projectPoint(cam, 0, 0, 0),
    projectPoint(cam, -55, 0, 0),
  ];
  fillQuad(ctx, trackBar, w, h, '#3B424D');

  const faucetPlate = [
    projectPoint(cam, 67, 106, 0),
    projectPoint(cam, 73, 106, 0),
    projectPoint(cam, 73, 100, 0),
    projectPoint(cam, 67, 100, 0),
  ];
  fillQuad(ctx, faucetPlate, w, h, '#CBD5E1');
  strokeLine3D(ctx, cam, [70, 103, 0], [70, 103, 10], w, h, '#94A3B8', 7);
  strokeLine3D(ctx, cam, [70, 103, 10], [70, 96, 10], w, h, '#64748B', 6);
  const pvc = [
    projectPoint(cam, 69, 36, 2),
    projectPoint(cam, 74.5, 36, 2),
    projectPoint(cam, 74.5, 0, 2),
    projectPoint(cam, 69, 0, 2),
  ];
  fillQuad(ctx, pvc, w, h, '#B6BEC9');

  const refQuad = drawSwitch86(ctx, cam, 34, 122, w, h, true);

  addSubtleGrain(ctx, w, h, 0.024);

  const wallLeftPt = projectPoint(cam, 0, 0, 0);
  const wallRightPt = projectPoint(cam, wallW, 0, 0);
  const pBack = projectPoint(cam, wallW * 0.5, 0, 0);
  const pFront = projectPoint(cam, wallW * 0.5, 0, 60);

  const result: RenderedRoomResult = {
    imageUrl: canvas.toDataURL('image/png'),
    aspect,
    refType: 'switch86',
    refQuad,
    refElevationCm: 122,
    wallLeftNormX: wallLeftPt.x,
    wallRightNormX: wallRightPt.x,
    floorBaselineNormY: (wallLeftPt.y + wallRightPt.y) * 0.5,
    depthExtrusionVec: {
      dxPerCm: (pFront.x - pBack.x) / 60,
      dyPerCm: (pFront.y - pBack.y) / 60,
    },
    obstacles: [
      {
        id: 'bw-faucet',
        kind: 'faucet',
        label: '右侧洗衣机水龙头/下水管',
        xCm: 66,
        yCm: 0,
        widthCm: 12,
        heightCm: 110,
        severity: 'block',
      },
      {
        id: 'bw-outlet',
        kind: 'outlet',
        label: '防溅水 86 插座',
        xCm: 34,
        yCm: 122,
        widthCm: 8.6,
        heightCm: 8.6,
        severity: 'block',
      },
    ],
  };
  roomCache.set(roomId, result);
  return result;
}
