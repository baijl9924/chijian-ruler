export interface Point2D {
  /** Normalized image X in [0..1] */
  x: number;
  /** Normalized image Y in [0..1] */
  y: number;
}

export interface WorldPoint {
  /** Horizontal cm along wall (left to right) */
  xCm: number;
  /** Vertical cm up from floor baseline (0 = floor) */
  yCm: number;
}

export type RefObjectType = 'a4' | 'switch86' | 'door';

export interface RefObjectSpec {
  id: RefObjectType;
  label: string;
  shortLabel: string;
  widthCm: number;
  heightCm: number;
  /** Baseline relative uncertainty ratio (e.g. 0.022 = ±2.2%) */
  baseErrorRatio: number;
  precisionBadge: string;
  hint: string;
}

export type ObstacleKind = 'outlet' | 'door_swing' | 'faucet' | 'window_sill';

export interface RoomObstacle {
  id: string;
  kind: ObstacleKind;
  label: string;
  /** Left edge in wall cm */
  xCm: number;
  /** Bottom edge in wall cm (0 = floor) */
  yCm: number;
  widthCm: number;
  heightCm: number;
  /** Optional depth intrusion in cm (e.g. inward door swing radius) */
  depthIntrusionCm?: number;
  severity: 'block' | 'warn';
}

export interface ProductClearance {
  leftCm: number;
  rightCm: number;
  topCm: number;
  frontCm: number;
  label: string;
}

export type ProductCategory = 'desk' | 'fridge' | 'washer' | 'cabinet' | 'cat_tree' | 'general';

export interface CandidateProduct {
  id: string;
  name: string;
  brand: string;
  price: number;
  sourceTag: string;
  category: ProductCategory;
  widthCm: number;
  heightCm: number;
  depthCm: number;
  clearance: ProductClearance;
  accentColor: string;
  notes: string;
  thumbnailUrl?: string;
}

export type FitVerdict = 'safe' | 'borderline' | 'collision';

export interface FitConflict {
  id: string;
  code:
    | 'wall_left_overflow'
    | 'wall_right_overflow'
    | 'ceiling_overflow'
    | 'blocked_outlet'
    | 'door_swing_clash'
    | 'faucet_clash'
    | 'window_sill_clash'
    | 'uncertainty_risk';
  severity: 'collision' | 'borderline';
  title: string;
  detail: string;
  obstacleId?: string;
}

export interface FitEvaluation {
  verdict: FitVerdict;
  fitScore: number;
  placementXCm: number;
  placementYCm: number;
  effectiveLeftCm: number;
  effectiveRightCm: number;
  effectiveWidthCm: number;
  leftMarginCm: number;
  rightMarginCm: number;
  topMarginCm: number;
  minHorizontalMarginCm: number;
  uncertaintyCm: number;
  conflicts: FitConflict[];
  headline: string;
  actionTip: string;
}

export interface RankedCandidate {
  product: CandidateProduct;
  optimalXCm: number;
  evaluation: FitEvaluation;
  rank: number;
}

export interface WallBoundsCm {
  leftCm: number;
  rightCm: number;
  heightCm: number;
}

export interface RoomScene {
  id: string;
  name: string;
  shortName: string;
  tag: string;
  summary: string;
  imageUrl: string;
  imageAspect: number; // width / height
  refType: RefObjectType;
  /** Reference 4 corners in normalized [0..1] image coords: [TL, TR, BR, BL] */
  refQuad: [Point2D, Point2D, Point2D, Point2D];
  /** Distance from floor baseline to reference bottom edge in cm */
  refElevationCm: number;
  /** Wall horizontal origin offset relative to reference left edge */
  wallLeftNormX: number;
  wallRightNormX: number;
  floorBaselineNormY: number;
  /** Physical depth cue scale factor for 3D extrusion projection */
  depthExtrusionVec: { dxPerCm: number; dyPerCm: number };
  obstacles: RoomObstacle[];
  candidates: CandidateProduct[];
  defaultActiveId: string;
  defaultGhostId: string | null;
  isCustomUpload?: boolean;
}

export interface AiConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
}

export interface ServerProxyInfo {
  configured: boolean;
  provider: string;
  model: string;
}
