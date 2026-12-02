import {
  CandidateProduct,
  FitConflict,
  FitEvaluation,
  FitVerdict,
  RankedCandidate,
  RoomObstacle,
  WallBoundsCm,
} from '../types';

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function rectsOverlap(
  ax1: number,
  ay1: number,
  ax2: number,
  ay2: number,
  bx1: number,
  by1: number,
  bx2: number,
  by2: number
): boolean {
  return ax1 < bx2 && ax2 > bx1 && ay1 < by2 && ay2 > by1;
}

export function evaluateCandidateFit(
  product: CandidateProduct,
  placementXCm: number,
  placementYCm: number,
  wallBounds: WallBoundsCm,
  obstacles: RoomObstacle[],
  uncertaintyCm: number
): FitEvaluation {
  const effLeft = round1(placementXCm - product.clearance.leftCm);
  const effRight = round1(placementXCm + product.widthCm + product.clearance.rightCm);
  const effTop = round1(placementYCm + product.heightCm + product.clearance.topCm);
  const effWidth = round1(product.widthCm + product.clearance.leftCm + product.clearance.rightCm);

  const leftMarginCm = round1(effLeft - wallBounds.leftCm);
  const rightMarginCm = round1(wallBounds.rightCm - effRight);
  const topMarginCm = round1(wallBounds.heightCm - effTop);

  // Track tightest horizontal clearance against both walls and adjacent blocking obstacles
  let nearestBlockingObsGapCm = Number.POSITIVE_INFINITY;
  let nearestBlockingObsLabel = '';

  const conflicts: FitConflict[] = [];

  // 1. Left / right wall boundary overflow
  if (leftMarginCm < 0) {
    conflicts.push({
      id: 'wall-left',
      code: 'wall_left_overflow',
      severity: 'collision',
      title: `左边界超出 ${Math.abs(leftMarginCm)} cm`,
      detail:
        product.clearance.leftCm > 0
          ? `含左侧预留净空 ${product.clearance.leftCm}cm 后超出左墙界/门框 ${Math.abs(leftMarginCm)}cm。`
          : `机身超出左墙界/门框 ${Math.abs(leftMarginCm)}cm，根本塞不进。`,
    });
  }

  if (rightMarginCm < 0) {
    conflicts.push({
      id: 'wall-right',
      code: 'wall_right_overflow',
      severity: 'collision',
      title: `右边界超出 ${Math.abs(rightMarginCm)} cm`,
      detail:
        product.clearance.rightCm > 0
          ? `含右侧预留净空 ${product.clearance.rightCm}cm 后超出右墙角 ${Math.abs(rightMarginCm)}cm。`
          : `机身超出右墙角 ${Math.abs(rightMarginCm)}cm，建议换更窄尺寸。`,
    });
  }

  if (topMarginCm < 0) {
    conflicts.push({
      id: 'ceiling',
      code: 'ceiling_overflow',
      severity: 'collision',
      title: `高度超限 ${Math.abs(topMarginCm)} cm`,
      detail: `含顶部散热/预留空间共 ${effTop}cm，超出可用墙高 ${wallBounds.heightCm}cm。`,
    });
  }

  // 2. Physical obstacle collisions (outlet, inward door swing, faucet, window sill)
  for (const obs of obstacles) {
    const obsRight = obs.xCm + obs.widthCm;
    const obsTop = obs.yCm + obs.heightCm;
    const overlapsBody = rectsOverlap(
      placementXCm,
      placementYCm,
      placementXCm + product.widthCm,
      placementYCm + product.heightCm,
      obs.xCm,
      obs.yCm,
      obsRight,
      obsTop
    );

    if (!overlapsBody) {
      // If vertically overlapping a blocking obstacle, measure horizontal safety clearance to it
      const verticalOverlap =
        placementYCm < obsTop && placementYCm + product.heightCm > obs.yCm;
      if (verticalOverlap && obs.severity === 'block') {
        if (obsRight <= placementXCm) {
          const gap = round1(placementXCm - obsRight);
          if (gap < nearestBlockingObsGapCm) {
            nearestBlockingObsGapCm = gap;
            nearestBlockingObsLabel = obs.label;
          }
        } else if (obs.xCm >= placementXCm + product.widthCm) {
          const gap = round1(obs.xCm - (placementXCm + product.widthCm));
          if (gap < nearestBlockingObsGapCm) {
            nearestBlockingObsGapCm = gap;
            nearestBlockingObsLabel = obs.label;
          }
        }
      }
      continue;
    }

    if (obs.kind === 'outlet') {
      const overlapX = round1(
        Math.min(placementXCm + product.widthCm, obsRight) - Math.max(placementXCm, obs.xCm)
      );
      conflicts.push({
        id: `obs-${obs.id}`,
        code: 'blocked_outlet',
        severity: obs.severity === 'block' ? 'collision' : 'borderline',
        title: `遮挡「${obs.label}」（重叠 ${overlapX} cm）`,
        detail:
          obs.severity === 'block'
            ? `家具背部直接盖死 ${obs.label}，插头无法插入或会被顶出导致靠墙留缝。`
            : `边缘擦到 ${obs.label}，如强行摆放需配超薄 L 型弯头插排。`,
        obstacleId: obs.id,
      });
    } else if (obs.kind === 'door_swing') {
      const overlapX = round1(
        Math.min(placementXCm + product.widthCm, obsRight) - Math.max(placementXCm, obs.xCm)
      );
      conflicts.push({
        id: `obs-${obs.id}`,
        code: 'door_swing_clash',
        severity: 'collision',
        title: `与「${obs.label}」碰撞（侵入 ${overlapX} cm）`,
        detail: `房门向内推开时会直接撞击该家具侧角，导致门无法完全打开！`,
        obstacleId: obs.id,
      });
    } else if (obs.kind === 'faucet') {
      conflicts.push({
        id: `obs-${obs.id}`,
        code: 'faucet_clash',
        severity: 'collision',
        title: `顶撞「${obs.label}」`,
        detail: `机身与墙面水龙头/进水阀冲突，机身将被迫前凸且影响开关水阀。`,
        obstacleId: obs.id,
      });
    } else if (obs.kind === 'window_sill') {
      conflicts.push({
        id: `obs-${obs.id}`,
        code: 'window_sill_clash',
        severity: 'borderline',
        title: `高度越过「${obs.label}」`,
        detail: `家具顶部高于窗台底沿，可能遮挡采光或阻碍内开窗扇。`,
        obstacleId: obs.id,
      });
    }
  }

  // 3. Honest geometric uncertainty band check (both walls and adjacent blocking obstacles)
  const minHorizontalMarginCm = round1(
    Math.min(leftMarginCm, rightMarginCm, nearestBlockingObsGapCm)
  );
  const totalAvailableSpan = round1(wallBounds.rightCm - wallBounds.leftCm);
  const totalSlackCm = round1(totalAvailableSpan - effWidth);
  const hasHardCollision = conflicts.some((c) => c.severity === 'collision');

  if (!hasHardCollision && (minHorizontalMarginCm < uncertaintyCm || totalSlackCm < uncertaintyCm * 1.35)) {
    const tightTarget =
      nearestBlockingObsGapCm < Math.min(leftMarginCm, rightMarginCm) && nearestBlockingObsLabel
        ? `距离「${nearestBlockingObsLabel}」仅 +${Math.max(0, nearestBlockingObsGapCm)}cm`
        : `当前最近墙边距仅 +${Math.max(0, minHorizontalMarginCm)}cm`;
    conflicts.push({
      id: 'uncertainty-band',
      code: 'uncertainty_risk',
      severity: 'borderline',
      title: `落入 ±${uncertaintyCm}cm 拍照误差临界区`,
      detail: `${tightTarget}，小于当前参照物置信误差带 ±${uncertaintyCm}cm，极可能差 2~4cm 塞不进或蹭到障碍物，建议用实体卷尺复核或选窄一号！`,
    });
  }

  let verdict: FitVerdict = 'safe';
  if (conflicts.some((c) => c.severity === 'collision')) {
    verdict = 'collision';
  } else if (conflicts.length > 0) {
    verdict = 'borderline';
  }

  // Deterministic Fit Score (0..100) for PK ranking
  let score = 95;
  for (const c of conflicts) {
    if (c.severity === 'collision') score -= 42;
    else score -= 20;
  }
  if (verdict === 'safe') {
    const comfortBonus = Math.min(5, Math.floor(Math.max(0, minHorizontalMarginCm - uncertaintyCm) / 4));
    score = Math.min(100, 90 + comfortBonus);
  } else {
    score = Math.max(8, Math.min(verdict === 'borderline' ? 74 : 46, score));
  }

  // Actionable 1-line headline + concrete move/swap suggestion
  let headline = `稳妥放行 · 最窄空隙 +${minHorizontalMarginCm}cm（高于 ±${uncertaintyCm}cm 误差带）`;
  let actionTip =
    product.clearance.frontCm > 0
      ? `靠墙无阻挡，另请确认前方地面预留 ≥${product.depthCm + product.clearance.frontCm}cm（含${product.clearance.label}）。`
      : '墙宽与障碍物全部避让成功，放心下单不踩坑。';

  if (verdict === 'collision') {
    const topIssue = conflicts.find((c) => c.severity === 'collision') || conflicts[0];
    headline = `别买这款 · ${topIssue.title}`;
    if (totalSlackCm < 0) {
      actionTip = `墙面总净宽仅 ${totalAvailableSpan}cm，此款含净空需 ${effWidth}cm（硬超 ${Math.abs(
        totalSlackCm
      )}cm），必须换宽 ≤ ${Math.floor(totalAvailableSpan - product.clearance.leftCm - product.clearance.rightCm - uncertaintyCm)}cm 的款式。`;
    } else if (topIssue.code === 'blocked_outlet' || topIssue.code === 'door_swing_clash') {
      actionTip = '试试点击「一键避障」自动平移寻找无冲突位置，或直接切换对比更窄候选款。';
    } else {
      actionTip = topIssue.detail;
    }
  } else if (verdict === 'borderline') {
    const topWarn = conflicts[0];
    headline = `临界高危 · ${topWarn.title}`;
    actionTip = '处于单图测量误差带内，强烈建议对比窄一号候选款，或拿实体卷尺复测墙角净宽后再下单。';
  }

  return {
    verdict,
    fitScore: Math.round(score),
    placementXCm: round1(placementXCm),
    placementYCm: round1(placementYCm),
    effectiveLeftCm: effLeft,
    effectiveRightCm: effRight,
    effectiveWidthCm: effWidth,
    leftMarginCm,
    rightMarginCm,
    topMarginCm,
    minHorizontalMarginCm,
    uncertaintyCm,
    conflicts,
    headline,
    actionTip,
  };
}

/**
 * Search along the wall in 1cm increments for the horizontal position maximizing fitScore & safety margin.
 */
export function findOptimalPlacementX(
  product: CandidateProduct,
  wallBounds: WallBoundsCm,
  obstacles: RoomObstacle[],
  uncertaintyCm: number,
  placementYCm = 0
): number {
  const minX = wallBounds.leftCm + product.clearance.leftCm;
  const maxX = wallBounds.rightCm - product.widthCm - product.clearance.rightCm;

  if (maxX <= minX) {
    // Overflowing item: center symmetrically so user clearly sees overflow on both/right sides
    const span = wallBounds.rightCm - wallBounds.leftCm;
    return round1(wallBounds.leftCm + (span - product.widthCm) * 0.5);
  }

  let bestX = round1((minX + maxX) * 0.5);
  let bestMetric = Number.NEGATIVE_INFINITY;

  const steps = Math.max(1, Math.ceil(maxX - minX));
  for (let i = 0; i <= steps; i += 1) {
    const x = minX + (i / steps) * (maxX - minX);
    const ev = evaluateCandidateFit(product, x, placementYCm, wallBounds, obstacles, uncertaintyCm);
    // Prefer higher fitScore first, then balanced margin away from edges/obstacles
    const centerDist = Math.abs(x - (minX + maxX) * 0.5);
    const metric = ev.fitScore * 100 + ev.minHorizontalMarginCm * 2 - centerDist * 0.08;
    if (metric > bestMetric) {
      bestMetric = metric;
      bestX = round1(x);
    }
  }

  return bestX;
}

export function rankAllCandidates(
  candidates: CandidateProduct[],
  wallBounds: WallBoundsCm,
  obstacles: RoomObstacle[],
  uncertaintyCm: number
): RankedCandidate[] {
  const evaluated = candidates.map((product) => {
    const optimalXCm = findOptimalPlacementX(product, wallBounds, obstacles, uncertaintyCm, 0);
    const evaluation = evaluateCandidateFit(
      product,
      optimalXCm,
      0,
      wallBounds,
      obstacles,
      uncertaintyCm
    );
    return { product, optimalXCm, evaluation, rank: 1 };
  });

  evaluated.sort((a, b) => {
    if (b.evaluation.fitScore !== a.evaluation.fitScore) {
      return b.evaluation.fitScore - a.evaluation.fitScore;
    }
    return b.evaluation.minHorizontalMarginCm - a.evaluation.minHorizontalMarginCm;
  });

  return evaluated.map((item, idx) => ({ ...item, rank: idx + 1 }));
}
