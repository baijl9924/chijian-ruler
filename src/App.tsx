import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AiConfig,
  CandidateProduct,
  ObstacleKind,
  Point2D,
  RefObjectType,
  RoomObstacle,
  RoomScene,
  ServerProxyInfo,
} from './types';
import { buildBuiltinRoomScenes } from './data/presets';
import { buildWallCalibration, computeUncertaintyCm } from './engine/homography';
import {
  evaluateCandidateFit,
  findOptimalPlacementX,
  rankAllCandidates,
} from './engine/collisionEngine';
import { detectServerAiProxy, loadAiConfig } from './engine/visionService';
import { TopBar } from './components/TopBar';
import { SpatialViewport, SpatialViewportHandle } from './components/SpatialViewport';
import { CandidateDock } from './components/CandidateDock';
import { Toast, ToastMessage } from './components/Toast';

const AddProductSheet = lazy(() =>
  import('./components/AddProductSheet').then((m) => ({ default: m.AddProductSheet }))
);
const ComparisonVerdictSheet = lazy(() =>
  import('./components/ComparisonVerdictSheet').then((m) => ({
    default: m.ComparisonVerdictSheet,
  }))
);
const RoomSwitcherSheet = lazy(() =>
  import('./components/RoomSwitcherSheet').then((m) => ({ default: m.RoomSwitcherSheet }))
);

interface RoomUiState {
  activeId: string;
  ghostId: string | null;
  placements: Record<string, number>;
}

export default function App() {
  const initialRoomsRef = useRef<RoomScene[] | null>(null);
  if (!initialRoomsRef.current) {
    initialRoomsRef.current = buildBuiltinRoomScenes();
  }

  const [rooms, setRooms] = useState<RoomScene[]>(() => initialRoomsRef.current!);
  const [activeRoomId, setActiveRoomId] = useState<string>(() => initialRoomsRef.current![0].id);

  const [roomStates, setRoomStates] = useState<Record<string, RoomUiState>>(() => {
    const map: Record<string, RoomUiState> = {};
    for (const r of initialRoomsRef.current!) {
      map[r.id] = {
        activeId: r.defaultActiveId,
        ghostId: r.defaultGhostId,
        placements: {},
      };
    }
    return map;
  });

  const [mode, setMode] = useState<'fit' | 'calibrate'>('fit');
  const [showGrid, setShowGrid] = useState<boolean>(false);
  const [showGhost, setShowGhost] = useState<boolean>(true);

  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [verdictSheetOpen, setVerdictSheetOpen] = useState(false);
  const [roomSheetOpen, setRoomSheetOpen] = useState(false);

  const [aiConfig, setAiConfig] = useState<AiConfig>(() => loadAiConfig());
  const [proxyInfo, setProxyInfo] = useState<ServerProxyInfo>({
    configured: false,
    provider: '',
    model: '',
  });

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const viewportRef = useRef<SpatialViewportHandle | null>(null);

  const notify = useCallback((tone: 'info' | 'success' | 'warn', text: string) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), tone, text });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3400);
  }, []);

  useEffect(() => {
    detectServerAiProxy().then((info) => {
      setProxyInfo(info);
    });
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const activeRoom = useMemo(
    () => rooms.find((r) => r.id === activeRoomId) || rooms[0],
    [rooms, activeRoomId]
  );

  const currentUiState = useMemo<RoomUiState>(() => {
    const found = roomStates[activeRoom.id];
    if (found) return found;
    return {
      activeId: activeRoom.candidates[0]?.id || '',
      ghostId: activeRoom.candidates[1]?.id || null,
      placements: {},
    };
  }, [roomStates, activeRoom]);

  const activeProduct = useMemo<CandidateProduct>(() => {
    return (
      activeRoom.candidates.find((c) => c.id === currentUiState.activeId) ||
      activeRoom.candidates[0]
    );
  }, [activeRoom.candidates, currentUiState.activeId]);

  const ghostProduct = useMemo<CandidateProduct | null>(() => {
    if (!currentUiState.ghostId) return null;
    return activeRoom.candidates.find((c) => c.id === currentUiState.ghostId) || null;
  }, [activeRoom.candidates, currentUiState.ghostId]);

  const calibration = useMemo(
    () =>
      buildWallCalibration(
        activeRoom.refQuad,
        activeRoom.refType,
        activeRoom.wallLeftNormX,
        activeRoom.wallRightNormX,
        activeRoom.floorBaselineNormY,
        activeRoom.depthExtrusionVec
      ),
    [
      activeRoom.refQuad,
      activeRoom.refType,
      activeRoom.wallLeftNormX,
      activeRoom.wallRightNormX,
      activeRoom.floorBaselineNormY,
      activeRoom.depthExtrusionVec,
    ]
  );

  const uncertaintyCm = useMemo(
    () =>
      computeUncertaintyCm(
        activeRoom.refType,
        activeProduct.widthCm,
        calibration.quadAreaRatio
      ),
    [activeRoom.refType, activeProduct.widthCm, calibration.quadAreaRatio]
  );

  const optimalActiveX = useMemo(
    () =>
      findOptimalPlacementX(
        activeProduct,
        calibration.wallBounds,
        activeRoom.obstacles,
        uncertaintyCm,
        0
      ),
    [activeProduct, calibration.wallBounds, activeRoom.obstacles, uncertaintyCm]
  );

  const placementXCm =
    currentUiState.placements[activeProduct.id] !== undefined
      ? currentUiState.placements[activeProduct.id]
      : optimalActiveX;

  const ghostXCm = useMemo(() => {
    if (!ghostProduct) return 0;
    const saved = currentUiState.placements[ghostProduct.id];
    if (saved !== undefined) return saved;
    const gUnc = computeUncertaintyCm(
      activeRoom.refType,
      ghostProduct.widthCm,
      calibration.quadAreaRatio
    );
    return findOptimalPlacementX(
      ghostProduct,
      calibration.wallBounds,
      activeRoom.obstacles,
      gUnc,
      0
    );
  }, [
    ghostProduct,
    currentUiState.placements,
    activeRoom.refType,
    calibration.quadAreaRatio,
    calibration.wallBounds,
    activeRoom.obstacles,
  ]);

  const evaluation = useMemo(
    () =>
      evaluateCandidateFit(
        activeProduct,
        placementXCm,
        0,
        calibration.wallBounds,
        activeRoom.obstacles,
        uncertaintyCm
      ),
    [activeProduct, placementXCm, calibration.wallBounds, activeRoom.obstacles, uncertaintyCm]
  );

  const ranked = useMemo(() => {
    const avgWidth =
      activeRoom.candidates.reduce((sum, c) => sum + c.widthCm, 0) /
      Math.max(1, activeRoom.candidates.length);
    const roomUnc = computeUncertaintyCm(
      activeRoom.refType,
      avgWidth,
      calibration.quadAreaRatio
    );
    return rankAllCandidates(
      activeRoom.candidates,
      calibration.wallBounds,
      activeRoom.obstacles,
      roomUnc
    );
  }, [activeRoom.candidates, activeRoom.refType, activeRoom.obstacles, calibration]);

  const updateCurrentUiState = useCallback(
    (updater: (prev: RoomUiState) => RoomUiState) => {
      setRoomStates((prev) => {
        const cur = prev[activeRoom.id] || {
          activeId: activeRoom.candidates[0]?.id || '',
          ghostId: activeRoom.candidates[1]?.id || null,
          placements: {},
        };
        return { ...prev, [activeRoom.id]: updater(cur) };
      });
    },
    [activeRoom.id, activeRoom.candidates]
  );

  const handlePlacementChange = useCallback(
    (xCm: number) => {
      updateCurrentUiState((prev) => ({
        ...prev,
        placements: { ...prev.placements, [activeProduct.id]: xCm },
      }));
    },
    [activeProduct.id, updateCurrentUiState]
  );

  const handleAutoAvoid = useCallback(() => {
    const bestX = findOptimalPlacementX(
      activeProduct,
      calibration.wallBounds,
      activeRoom.obstacles,
      uncertaintyCm,
      0
    );
    updateCurrentUiState((prev) => ({
      ...prev,
      placements: { ...prev.placements, [activeProduct.id]: bestX },
    }));
    const ev = evaluateCandidateFit(
      activeProduct,
      bestX,
      0,
      calibration.wallBounds,
      activeRoom.obstacles,
      uncertaintyCm
    );
    if (ev.verdict === 'safe') {
      notify('success', `已自动平移至最优避障位（最窄安全余量 +${ev.minHorizontalMarginCm}cm）`);
    } else if (ev.verdict === 'borderline') {
      notify('warn', `已找最佳避让位，但仍处于 ±${uncertaintyCm}cm 误差临界区，建议对比更窄款式`);
    } else {
      notify('warn', '该尺寸在整面墙均无法完全避开障碍或墙界，建议切换更窄候选款');
    }
  }, [
    activeProduct,
    calibration.wallBounds,
    activeRoom.obstacles,
    uncertaintyCm,
    updateCurrentUiState,
    notify,
  ]);

  const handleSelectActive = useCallback(
    (id: string) => {
      updateCurrentUiState((prev) => ({
        ...prev,
        activeId: id,
        ghostId: prev.ghostId === id ? prev.activeId : prev.ghostId,
      }));
    },
    [updateCurrentUiState]
  );

  const handlePinGhost = useCallback(
    (id: string) => {
      setShowGhost(true);
      updateCurrentUiState((prev) => ({
        ...prev,
        ghostId: prev.ghostId === id ? null : id,
      }));
      notify('info', '已切换同屏绿色叠影对照款');
    },
    [updateCurrentUiState, notify]
  );

  const handleRemoveCandidate = useCallback(
    (id: string) => {
      setRooms((prev) =>
        prev.map((r) => {
          if (r.id !== activeRoom.id) return r;
          if (r.candidates.length <= 1) return r;
          return { ...r, candidates: r.candidates.filter((c) => c.id !== id) };
        })
      );
      updateCurrentUiState((prev) => {
        const remaining = activeRoom.candidates.filter((c) => c.id !== id);
        return {
          ...prev,
          activeId: prev.activeId === id ? remaining[0]?.id || '' : prev.activeId,
          ghostId: prev.ghostId === id ? null : prev.ghostId,
        };
      });
    },
    [activeRoom.id, activeRoom.candidates, updateCurrentUiState]
  );

  const handleAddProduct = useCallback(
    (product: CandidateProduct) => {
      setRooms((prev) =>
        prev.map((r) =>
          r.id === activeRoom.id ? { ...r, candidates: [product, ...r.candidates] } : r
        )
      );
      updateCurrentUiState((prev) => ({
        ...prev,
        ghostId: prev.activeId,
        activeId: product.id,
      }));
      setShowGhost(true);
      setMode('fit');
      notify('success', `已将「${product.name}」加入实景画布并开启叠影 PK`);
    },
    [activeRoom.id, updateCurrentUiState, notify]
  );

  const handleUpdateCalibration = useCallback(
    (patch: {
      refType?: RefObjectType;
      refQuad?: [Point2D, Point2D, Point2D, Point2D];
      wallLeftNormX?: number;
      wallRightNormX?: number;
      floorBaselineNormY?: number;
    }) => {
      setRooms((prev) =>
        prev.map((r) => (r.id === activeRoom.id ? { ...r, ...patch } : r))
      );
    },
    [activeRoom.id]
  );

  const handleAddObstacle = useCallback(
    (kind: ObstacleKind) => {
      const wallW = calibration.wallBounds.rightCm;
      let newObs: RoomObstacle;
      if (kind === 'outlet') {
        newObs = {
          id: `custom-obs-${Date.now()}`,
          kind: 'outlet',
          label: '标记 86 插座',
          xCm: Math.round(wallW * 0.72),
          yCm: 32,
          widthCm: 8.6,
          heightCm: 8.6,
          severity: 'block',
        };
      } else if (kind === 'door_swing') {
        newObs = {
          id: `custom-obs-${Date.now()}`,
          kind: 'door_swing',
          label: '左侧内开门扇',
          xCm: 0,
          yCm: 0,
          widthCm: 16,
          heightCm: 205,
          depthIntrusionCm: 75,
          severity: 'block',
        };
      } else {
        newObs = {
          id: `custom-obs-${Date.now()}`,
          kind: 'faucet',
          label: '右侧水阀与立管',
          xCm: Math.max(0, Math.round(wallW - 12)),
          yCm: 0,
          widthCm: 12,
          heightCm: 65,
          severity: 'block',
        };
      }
      setRooms((prev) =>
        prev.map((r) =>
          r.id === activeRoom.id ? { ...r, obstacles: [...r.obstacles, newObs] } : r
        )
      );
      notify('info', `已标记「${newObs.label}」，锁定标定后自动参与碰撞校验`);
    },
    [activeRoom.id, calibration.wallBounds.rightCm, notify]
  );

  const handleClearCustomObstacles = useCallback(() => {
    setRooms((prev) =>
      prev.map((r) => (r.id === activeRoom.id ? { ...r, obstacles: [] } : r))
    );
    notify('info', '已清空当前墙面障碍物标记');
  }, [activeRoom.id, notify]);

  const handleResetRoomCalibration = useCallback(() => {
    const orig = initialRoomsRef.current?.find((r) => r.id === activeRoom.id);
    if (!orig) {
      notify('info', '自定义实景图请拖动角点手动微调对齐');
      return;
    }
    setRooms((prev) =>
      prev.map((r) =>
        r.id === activeRoom.id
          ? {
              ...r,
              refType: orig.refType,
              refQuad: orig.refQuad,
              wallLeftNormX: orig.wallLeftNormX,
              wallRightNormX: orig.wallRightNormX,
              floorBaselineNormY: orig.floorBaselineNormY,
              obstacles: orig.obstacles,
            }
          : r
      )
    );
    notify('success', '已恢复样板间精确标定');
  }, [activeRoom.id, notify]);

  const handleSelectRoom = useCallback((id: string) => {
    setActiveRoomId(id);
    setMode('fit');
  }, []);

  const handleCreateCustomRoom = useCallback((newRoom: RoomScene) => {
    setRooms((prev) => [newRoom, ...prev]);
    setRoomStates((prev) => ({
      ...prev,
      [newRoom.id]: {
        activeId: newRoom.defaultActiveId,
        ghostId: newRoom.defaultGhostId,
        placements: {},
      },
    }));
    setActiveRoomId(newRoom.id);
    setMode('calibrate');
  }, []);

  const captureSnapshot = useCallback(
    () => viewportRef.current?.captureSnapshot() || null,
    []
  );

  return (
    <div className="flex h-[100dvh] w-screen flex-col overflow-hidden bg-[#F4F6F9] text-[#151D26]">
      <Toast toast={toast} />

      <TopBar
        rooms={rooms}
        activeRoom={activeRoom}
        proxyInfo={proxyInfo}
        hasCustomKey={Boolean(aiConfig.apiKey.trim())}
        onSelectRoom={handleSelectRoom}
        onOpenRooms={() => setRoomSheetOpen(true)}
        onQuickUploadRoom={() => setRoomSheetOpen(true)}
      />

      <main className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <SpatialViewport
          ref={viewportRef}
          room={activeRoom}
          calibration={calibration}
          activeProduct={activeProduct}
          ghostProduct={ghostProduct}
          placementXCm={placementXCm}
          ghostXCm={ghostXCm}
          evaluation={evaluation}
          uncertaintyCm={uncertaintyCm}
          mode={mode}
          showGrid={showGrid}
          showGhost={showGhost}
          onModeChange={(nextMode) => {
            setMode(nextMode);
            if (nextMode === 'fit') {
              notify(
                'success',
                `标定已锁定（可用净宽 ${calibration.wallBounds.rightCm}cm，误差带 ±${uncertaintyCm}cm）`
              );
            }
          }}
          onToggleGrid={() => setShowGrid((v) => !v)}
          onToggleGhost={() => setShowGhost((v) => !v)}
          onPlacementChange={handlePlacementChange}
          onAutoAvoid={handleAutoAvoid}
          onUpdateCalibration={handleUpdateCalibration}
          onAddObstacle={handleAddObstacle}
          onClearCustomObstacles={handleClearCustomObstacles}
          onResetRoomCalibration={handleResetRoomCalibration}
        />

        <CandidateDock
          candidates={activeRoom.candidates}
          ranked={ranked}
          activeId={activeProduct.id}
          ghostId={currentUiState.ghostId}
          showGhost={showGhost}
          mode={mode}
          evaluation={evaluation}
          wallWidthCm={calibration.wallBounds.rightCm}
          onSelectActive={handleSelectActive}
          onPinGhost={handlePinGhost}
          onRemoveCandidate={handleRemoveCandidate}
          onOpenAddProduct={() => setAddSheetOpen(true)}
          onOpenVerdictSheet={() => setVerdictSheetOpen(true)}
        />
      </main>

      <Suspense fallback={null}>
        <AddProductSheet
          open={addSheetOpen}
          aiConfig={aiConfig}
          useServerProxy={proxyInfo.configured}
          colorIndex={activeRoom.candidates.length}
          onClose={() => setAddSheetOpen(false)}
          onAddProduct={handleAddProduct}
          onNotify={notify}
        />
        <ComparisonVerdictSheet
          open={verdictSheetOpen}
          room={activeRoom}
          calibration={calibration}
          ranked={ranked}
          uncertaintyCm={uncertaintyCm}
          captureSnapshot={captureSnapshot}
          onSelectActive={handleSelectActive}
          onPinGhost={handlePinGhost}
          onClose={() => setVerdictSheetOpen(false)}
          onNotify={notify}
        />
        <RoomSwitcherSheet
          open={roomSheetOpen}
          rooms={rooms}
          activeRoomId={activeRoom.id}
          aiConfig={aiConfig}
          proxyInfo={proxyInfo}
          onSelectRoom={handleSelectRoom}
          onCreateCustomRoom={handleCreateCustomRoom}
          onAiConfigChange={setAiConfig}
          onClose={() => setRoomSheetOpen(false)}
          onNotify={notify}
        />
      </Suspense>
    </div>
  );
}
