import { Point2D, RefObjectSpec, RefObjectType, WallBoundsCm, WorldPoint } from '../types';

export type Mat3 = [
  number, number, number,
  number, number, number,
  number, number, number
];

export const REF_OBJECT_SPECS: Record<RefObjectType, RefObjectSpec> = {
  a4: {
    id: 'a4',
    label: '标准 A4 纸',
    shortLabel: 'A4纸',
    widthCm: 21.0,
    heightCm: 29.7,
    baseErrorRatio: 0.022,
    precisionBadge: '高精度 ±2.2%',
    hint: '将白纸平贴在待测墙面，拉齐四角可同步消除斜拍透视变形',
  },
  switch86: {
    id: 'switch86',
    label: '86 型开关/插座',
    shortLabel: '86开关',
    widthCm: 8.6,
    heightCm: 8.6,
    baseErrorRatio: 0.048,
    precisionBadge: '便捷 ±4.8%',
    hint: '中国家庭通用 8.6×8.6cm 面板，请用放大镜紧贴外框四边对齐',
  },
  door: {
    id: 'door',
    label: '标准室内门框',
    shortLabel: '标准门',
    widthCm: 85.0,
    heightCm: 205.0,
    baseErrorRatio: 0.028,
    precisionBadge: '高稳 ±2.8%',
    hint: '通用室内单扇门内净约 85×205cm，适合大墙面长距离标定',
  },
};

/**
 * Solve an N×N linear system Ax = b via Gaussian elimination with partial pivoting.
 */
function solveLinearSystem(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col += 1) {
    let pivotRow = col;
    let maxAbs = Math.abs(M[col][col]);
    for (let r = col + 1; r < n; r += 1) {
      const val = Math.abs(M[r][col]);
      if (val > maxAbs) {
        maxAbs = val;
        pivotRow = r;
      }
    }
    if (maxAbs < 1e-11) return null;

    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }

    const pivot = M[col][col];
    for (let j = col; j <= n; j += 1) {
      M[col][j] /= pivot;
    }

    for (let r = 0; r < n; r += 1) {
      if (r === col) continue;
      const factor = M[r][col];
      if (Math.abs(factor) < 1e-14) continue;
      for (let j = col; j <= n; j += 1) {
        M[r][j] -= factor * M[col][j];
      }
    }
  }

  return M.map((row) => row[n]);
}

/**
 * Direct Linear Transform (DLT) solver for a 3×3 planar Homography matrix H
 * mapping 4 world points (x, y) -> 4 image points (u, v).
 */
export function computeHomography(
  src: [WorldPoint, WorldPoint, WorldPoint, WorldPoint],
  dst: [Point2D, Point2D, Point2D, Point2D]
): Mat3 | null {
  const A: number[][] = [];
  const b: number[] = [];

  for (let i = 0; i < 4; i += 1) {
    const X = src[i].xCm;
    const Y = src[i].yCm;
    const u = dst[i].x;
    const v = dst[i].y;

    A.push([X, Y, 1, 0, 0, 0, -u * X, -u * Y]);
    b.push(u);

    A.push([0, 0, 0, X, Y, 1, -v * X, -v * Y]);
    b.push(v);
  }

  const h = solveLinearSystem(A, b);
  if (!h) return null;

  return [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1];
}

export function invertMat3(m: Mat3): Mat3 | null {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h;
  const B = -(d * i - f * g);
  const C = d * h - e * g;
  const D = -(b * i - c * h);
  const E = a * i - c * g;
  const F = -(a * h - b * g);
  const G = b * f - c * e;
  const H = -(a * f - c * d);
  const I = a * e - b * d;

  const det = a * A + b * B + c * C;
  if (Math.abs(det) < 1e-14) return null;
  const inv = 1 / det;

  return [
    A * inv, D * inv, G * inv,
    B * inv, E * inv, H * inv,
    C * inv, F * inv, I * inv,
  ];
}

export function worldToImage(H: Mat3, xCm: number, yCm: number): Point2D {
  const w = H[6] * xCm + H[7] * yCm + H[8];
  const safeW = Math.abs(w) < 1e-9 ? 1e-9 : w;
  return {
    x: (H[0] * xCm + H[1] * yCm + H[2]) / safeW,
    y: (H[3] * xCm + H[4] * yCm + H[5]) / safeW,
  };
}

export function imageToWorld(Hinv: Mat3, u: number, v: number): WorldPoint {
  const w = Hinv[6] * u + Hinv[7] * v + Hinv[8];
  const safeW = Math.abs(w) < 1e-9 ? 1e-9 : w;
  return {
    xCm: (Hinv[0] * u + Hinv[1] * v + Hinv[2]) / safeW,
    yCm: (Hinv[3] * u + Hinv[4] * v + Hinv[5]) / safeW,
  };
}

/** Shoelace polygon area in normalized [0..1]^2 image space */
export function quadAreaNorm(quad: [Point2D, Point2D, Point2D, Point2D]): number {
  let sum = 0;
  for (let i = 0; i < 4; i += 1) {
    const p1 = quad[i];
    const p2 = quad[(i + 1) % 4];
    sum += p1.x * p2.y - p2.x * p1.y;
  }
  return Math.abs(sum) * 0.5;
}

export interface WallCalibration {
  H: Mat3;
  Hinv: Mat3;
  refType: RefObjectType;
  refSpec: RefObjectSpec;
  quadAreaRatio: number;
  wallBounds: WallBoundsCm;
  /** Reference bottom-left world coordinates after aligning wall left edge to x=0 and floor to y=0 */
  refOriginWorld: WorldPoint;
  /** Depth extrusion per cm in normalized image space */
  depthVec: { dxPerCm: number; dyPerCm: number };
  /** Valid calibration flag */
  isValid: boolean;
}

/**
 * Compute full planar wall calibration from 4 user-aligned reference corners + floor baseline + left/right wall boundaries.
 * The resulting world frame places:
 *   xCm = 0 at the usable wall's LEFT boundary, increasing rightward
 *   yCm = 0 at the floor-wall baseboard baseline, increasing upward
 */
export function buildWallCalibration(
  refQuad: [Point2D, Point2D, Point2D, Point2D],
  refType: RefObjectType,
  wallLeftNormX: number,
  wallRightNormX: number,
  floorBaselineNormY: number,
  depthExtrusionVec?: { dxPerCm: number; dyPerCm: number }
): WallCalibration {
  const refSpec = REF_OBJECT_SPECS[refType];
  const area = quadAreaNorm(refQuad);

  // Step 1: initial homography with reference BL=(0,0), TL=(0,H), TR=(W,H), BR=(W,0)
  const rawWorld: [WorldPoint, WorldPoint, WorldPoint, WorldPoint] = [
    { xCm: 0, yCm: refSpec.heightCm },
    { xCm: refSpec.widthCm, yCm: refSpec.heightCm },
    { xCm: refSpec.widthCm, yCm: 0 },
    { xCm: 0, yCm: 0 },
  ];

  const Hraw = computeHomography(rawWorld, refQuad);
  const HrawInv = Hraw ? invertMat3(Hraw) : null;

  if (!Hraw || !HrawInv || area < 0.00025) {
    // Graceful non-degenerate fallback
    const fallbackH: Mat3 = [0.0045, 0, 0.14, 0, -0.0034, 0.78, 0, 0, 1];
    const fallbackInv = invertMat3(fallbackH)!;
    return {
      H: fallbackH,
      Hinv: fallbackInv,
      refType,
      refSpec,
      quadAreaRatio: area,
      wallBounds: { leftCm: 0, rightCm: 150, heightCm: 220 },
      refOriginWorld: { xCm: 80, yCm: 35 },
      depthVec: depthExtrusionVec || { dxPerCm: -0.0006, dyPerCm: 0.0014 },
      isValid: false,
    };
  }

  // Step 2: measure where the floor baseline & left/right wall boundaries sit in raw reference cm
  const leftFloorRaw = imageToWorld(HrawInv, wallLeftNormX, floorBaselineNormY);
  const rightFloorRaw = imageToWorld(HrawInv, wallRightNormX, floorBaselineNormY);
  const topWallRaw = imageToWorld(
    HrawInv,
    (wallLeftNormX + wallRightNormX) * 0.5,
    0.04
  );

  const shiftX = leftFloorRaw.xCm;
  const shiftY = (leftFloorRaw.yCm + rightFloorRaw.yCm) * 0.5;

  // Step 3: rebuild clean world homography where wallLeft = 0 and floor = 0
  const alignedWorld: [WorldPoint, WorldPoint, WorldPoint, WorldPoint] = [
    { xCm: -shiftX, yCm: refSpec.heightCm - shiftY },
    { xCm: refSpec.widthCm - shiftX, yCm: refSpec.heightCm - shiftY },
    { xCm: refSpec.widthCm - shiftX, yCm: -shiftY },
    { xCm: -shiftX, yCm: -shiftY },
  ];

  const H = computeHomography(alignedWorld, refQuad) || Hraw;
  const Hinv = invertMat3(H) || HrawInv;

  const spanWidth = Math.max(30, Math.min(600, Math.round((rightFloorRaw.xCm - shiftX) * 10) / 10));
  const wallHeight = Math.max(120, Math.min(350, Math.round((topWallRaw.yCm - shiftY) * 10) / 10));

  // Estimate gentle forward-and-downward 3D depth extrusion vector from local vertical scale if none supplied
  const sampleBottom = worldToImage(H, spanWidth * 0.5, 0);
  const sampleUp = worldToImage(H, spanWidth * 0.5, 50);
  const pxPerCmY = Math.max(0.0012, Math.abs(sampleBottom.y - sampleUp.y) / 50);
  const autoDepthVec = depthExtrusionVec || {
    dxPerCm: -pxPerCmY * 0.16,
    dyPerCm: pxPerCmY * 0.34,
  };

  return {
    H,
    Hinv,
    refType,
    refSpec,
    quadAreaRatio: area,
    wallBounds: {
      leftCm: 0,
      rightCm: spanWidth,
      heightCm: wallHeight,
    },
    refOriginWorld: {
      xCm: Math.round(-shiftX * 10) / 10,
      yCm: Math.round(-shiftY * 10) / 10,
    },
    depthVec: autoDepthVec,
    isValid: true,
  };
}

/**
 * Honest physical uncertainty band (±cm) based on reference object type,
 * apparent pixel area of the reference quad, and target furniture width.
 */
export function computeUncertaintyCm(
  refType: RefObjectType,
  targetWidthCm: number,
  quadAreaRatio: number
): number {
  const spec = REF_OBJECT_SPECS[refType];
  // Smaller reference patch in photo => slightly higher corner quantization amplification
  const areaBoost =
    refType === 'switch86'
      ? quadAreaRatio < 0.0022
        ? 1.25
        : 1.0
      : quadAreaRatio < 0.012
        ? 1.18
        : 1.0;

  const raw = targetWidthCm * spec.baseErrorRatio * areaBoost;
  return Math.max(1.5, Math.min(12, Math.round(raw * 10) / 10));
}

export interface Projected3DBox {
  /** Back face resting flush against wall [TL, TR, BR, BL] */
  backFace: [Point2D, Point2D, Point2D, Point2D];
  /** Front face extruded into the room [TL, TR, BR, BL] */
  frontFace: [Point2D, Point2D, Point2D, Point2D];
  /** Floor footprint polygon [backL, backR, frontR, frontL] */
  floorFootprint: [Point2D, Point2D, Point2D, Point2D];
  /** Optional operational clearance apron extending forward on floor [frontL, frontR, clearR, clearL] */
  frontClearanceQuad: [Point2D, Point2D, Point2D, Point2D] | null;
}

/**
 * Project a 3D furniture box (widthCm × heightCm × depthCm) plus optional front operational clearance
 * onto the calibrated room photo using the wall homography + depth extrusion vector.
 */
export function project3DBoxOnWall(
  cal: WallCalibration,
  xCm: number,
  yCm: number,
  widthCm: number,
  heightCm: number,
  depthCm: number,
  frontClearanceCm = 0
): Projected3DBox {
  const backTL = worldToImage(cal.H, xCm, yCm + heightCm);
  const backTR = worldToImage(cal.H, xCm + widthCm, yCm + heightCm);
  const backBR = worldToImage(cal.H, xCm + widthCm, yCm);
  const backBL = worldToImage(cal.H, xCm, yCm);

  // Subtle perspective convergence toward center when extruding forward into the room
  const extrude = (pt: Point2D, dCm: number): Point2D => {
    const centerBias = (pt.x - 0.5) * 0.0014 * dCm;
    return {
      x: pt.x + cal.depthVec.dxPerCm * dCm + centerBias,
      y: pt.y + cal.depthVec.dyPerCm * dCm,
    };
  };

  const frontTL = extrude(backTL, depthCm);
  const frontTR = extrude(backTR, depthCm);
  const frontBR = extrude(backBR, depthCm);
  const frontBL = extrude(backBL, depthCm);

  const frontClearanceQuad: [Point2D, Point2D, Point2D, Point2D] | null =
    frontClearanceCm > 0
      ? [
          frontBL,
          frontBR,
          extrude(backBR, depthCm + frontClearanceCm),
          extrude(backBL, depthCm + frontClearanceCm),
        ]
      : null;

  return {
    backFace: [backTL, backTR, backBR, backBL],
    frontFace: [frontTL, frontTR, frontBR, frontBL],
    floorFootprint: [backBL, backBR, frontBR, frontBL],
    frontClearanceQuad,
  };
}
