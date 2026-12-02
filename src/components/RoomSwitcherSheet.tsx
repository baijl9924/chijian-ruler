import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Loader2,
  Settings2,
  Sparkles,
  X,
} from 'lucide-react';
import { AiConfig, RefObjectType, RoomScene, ServerProxyInfo } from '../types';
import { REF_OBJECT_SPECS } from '../engine/homography';
import {
  AI_PROVIDER_PRESETS,
  analyzeRoomPhoto,
  compressImageDataUrl,
  saveAiConfig,
} from '../engine/visionService';

interface RoomSwitcherSheetProps {
  open: boolean;
  rooms: RoomScene[];
  activeRoomId: string;
  aiConfig: AiConfig;
  proxyInfo: ServerProxyInfo;
  onSelectRoom: (id: string) => void;
  onCreateCustomRoom: (room: RoomScene) => void;
  onAiConfigChange: (cfg: AiConfig) => void;
  onClose: () => void;
  onNotify: (tone: 'info' | 'success' | 'warn', text: string) => void;
}

export const RoomSwitcherSheet: React.FC<RoomSwitcherSheetProps> = ({
  open,
  rooms,
  activeRoomId,
  aiConfig,
  proxyInfo,
  onSelectRoom,
  onCreateCustomRoom,
  onAiConfigChange,
  onClose,
  onNotify,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadRefType, setUploadRefType] = useState<RefObjectType>('a4');
  const [analyzing, setAnalyzing] = useState(false);
  const [showAiPanel, setShowAiPanel] = useState(false);

  const [draftBaseUrl, setDraftBaseUrl] = useState(aiConfig.baseUrl);
  const [draftApiKey, setDraftApiKey] = useState(aiConfig.apiKey);
  const [draftModel, setDraftModel] = useState(aiConfig.model);

  useEffect(() => {
    setDraftBaseUrl(aiConfig.baseUrl);
    setDraftApiKey(aiConfig.apiKey);
    setDraftModel(aiConfig.model);
  }, [aiConfig]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleRoomUpload = async (file: File) => {
    setAnalyzing(true);
    try {
      const { dataUrl, aspect } = await compressImageDataUrl(file, 1440, 0.88);
      const analysis = await analyzeRoomPhoto(
        dataUrl,
        uploadRefType,
        aiConfig,
        proxyInfo.configured
      );

      const currentRoom = rooms.find((r) => r.id === activeRoomId) || rooms[0];
      const customRoom: RoomScene = {
        id: `custom-room-${Date.now()}`,
        name: `我家实拍墙面（${REF_OBJECT_SPECS[uploadRefType].shortLabel}标定）`,
        shortName: '实拍墙面',
        tag: `${REF_OBJECT_SPECS[uploadRefType].label} · 自定义实景`,
        summary: analysis.summary,
        imageUrl: dataUrl,
        imageAspect: aspect,
        refType: uploadRefType,
        refQuad: analysis.refQuad,
        refElevationCm: 60,
        wallLeftNormX: analysis.wallLeftNormX,
        wallRightNormX: analysis.wallRightNormX,
        floorBaselineNormY: analysis.floorBaselineNormY,
        depthExtrusionVec: { dxPerCm: -0.0005, dyPerCm: 0.0014 },
        obstacles: analysis.obstacles,
        candidates: currentRoom.candidates.map((c) => ({ ...c })),
        defaultActiveId: currentRoom.candidates[0]?.id || '',
        defaultGhostId: currentRoom.candidates[2]?.id || currentRoom.candidates[1]?.id || null,
        isCustomUpload: true,
      };

      onCreateCustomRoom(customRoom);
      onClose();
      onNotify(
        analysis.aiDetected ? 'success' : 'info',
        analysis.aiDetected
          ? 'AI 已初标参照物，请拖动 4 个黄色角点（自带 2.6× 放大镜）精确贴边后锁定！'
          : '已载入实拍图！请拖动 4 个黄色角点紧贴参照物边缘，再点击「锁定标定」。'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : '图片加载失败，请更换照片重试';
      onNotify('warn', msg);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSaveAiConfig = () => {
    const next: AiConfig = {
      baseUrl: draftBaseUrl.trim() || AI_PROVIDER_PRESETS[0].baseUrl,
      apiKey: draftApiKey.trim(),
      model: draftModel.trim() || AI_PROVIDER_PRESETS[0].model,
    };
    saveAiConfig(next);
    onAiConfigChange(next);
    onNotify('success', next.apiKey ? '已保存自定义视觉模型配置' : '已切换回内置默认 AI 视觉引擎');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="room-sheet-title"
      className="sheet-backdrop fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="sheet-panel scroll-thin max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-white/[0.12] bg-[#11151D] p-4 shadow-2xl sm:rounded-2xl sm:p-5"
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
          <div>
            <h2 id="room-sheet-title" className="text-base font-bold text-slate-50">
              实景空间库 · 拍我家墙面
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              上传你家带 A4 纸 / 86 开关 / 门框的照片，或切换典型家庭翻车场景
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭空间切换"
            className="btn-press rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.08] hover:text-slate-100"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 rounded-xl border border-amber-500/35 bg-amber-500/[0.06] p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-amber-200">
            <Camera className="h-4 w-4 text-amber-400" aria-hidden="true" />
            <span>拍摄 / 上传我家实景照片</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-300">
            先选好你照片里包含的标尺参照物（推荐墙面贴一张 A4 白纸，误差可压至 ±2.2%）：
          </p>

          <div className="mt-2.5 grid grid-cols-3 gap-1.5">
            {(['a4', 'switch86', 'door'] as RefObjectType[]).map((rt) => {
              const spec = REF_OBJECT_SPECS[rt];
              const selected = uploadRefType === rt;
              return (
                <button
                  key={rt}
                  type="button"
                  onClick={() => setUploadRefType(rt)}
                  className={`btn-press rounded-lg border px-2 py-2 text-left ${
                    selected
                      ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                      : 'border-white/10 bg-[#161B24] text-slate-300 hover:border-white/20'
                  }`}
                >
                  <div className="text-xs font-bold">{spec.shortLabel}</div>
                  <div className="font-mono-tech mt-0.5 text-[10px] text-amber-300/90">
                    {spec.precisionBadge}
                  </div>
                </button>
              );
            })}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleRoomUpload(file);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            disabled={analyzing}
            onClick={() => fileInputRef.current?.click()}
            className="btn-press mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 py-2.5 text-xs font-bold text-slate-950 shadow-lg hover:bg-amber-400 disabled:opacity-65"
          >
            {analyzing ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Camera className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {analyzing ? 'AI 正在定位墙面与参照物...' : '选择手机相册 / 立即拍摄墙面'}
            </span>
          </button>
        </div>

        <div className="mt-4">
          <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            精选高频翻车实景样板间（开箱即测）
          </div>
          <div className="space-y-2">
            {rooms.map((room) => {
              const isSelected = room.id === activeRoomId;
              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => {
                    onSelectRoom(room.id);
                    onClose();
                  }}
                  className={`btn-press flex w-full items-center gap-3 rounded-xl border p-2.5 text-left ${
                    isSelected
                      ? 'border-amber-400/70 bg-[#1B202B]'
                      : 'border-white/[0.08] bg-[#161A22] hover:border-white/[0.16]'
                  }`}
                >
                  <img
                    src={room.imageUrl}
                    alt={room.name}
                    className="h-16 w-12 shrink-0 rounded-lg border border-white/10 object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-bold text-slate-100">{room.name}</span>
                      {isSelected && (
                        <span className="flex shrink-0 items-center gap-0.5 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                          <Check className="h-3 w-3" aria-hidden="true" />
                          当前
                        </span>
                      )}
                    </div>
                    <div className="font-mono-tech mt-0.5 text-[10px] text-amber-300/90">
                      {room.tag}
                    </div>
                    <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-400">
                      {room.summary}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4 border-t border-white/[0.08] pt-3">
          <button
            type="button"
            onClick={() => setShowAiPanel((v) => !v)}
            className="flex w-full items-center justify-between rounded-lg px-1 py-1 text-xs text-slate-400 hover:text-slate-200"
          >
            <span className="flex items-center gap-1.5">
              <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>AI 视觉识图引擎设置</span>
              {proxyInfo.configured && !aiConfig.apiKey && (
                <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-300">
                  <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                  内置托管已就绪
                </span>
              )}
            </span>
            {showAiPanel ? (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          {showAiPanel && (
            <div className="mt-2.5 space-y-2.5 rounded-xl border border-white/[0.08] bg-[#151922] p-3">
              <p className="text-[11px] leading-relaxed text-slate-400">
                {proxyInfo.configured
                  ? `当前服务端已内置 ${proxyInfo.provider} (${proxyInfo.model}) 代理，开箱免费可用。如需覆盖为自己的 OpenAI / 通义千问 Key，可在下方填写（仅存本地浏览器）。`
                  : '如需开启商品详情图 AI 识别，请填写兼容 OpenAI Vision 的接口地址与 Key（仅保存在当前浏览器本地）。'}
              </p>

              <div className="flex flex-wrap gap-1.5">
                {AI_PROVIDER_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setDraftBaseUrl(p.baseUrl);
                      setDraftModel(p.model);
                    }}
                    className="btn-press rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 text-[10px] text-slate-300 hover:border-amber-400/40"
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="space-y-2">
                <input
                  type="url"
                  value={draftBaseUrl}
                  onChange={(e) => setDraftBaseUrl(e.target.value)}
                  placeholder="API Base URL"
                  aria-label="API Base URL"
                  className="font-mono-tech w-full rounded-lg border border-white/10 bg-[#0D1016] px-2.5 py-1.5 text-[11px] text-slate-200 focus:border-amber-400/60 focus:outline-none"
                />
                <input
                  type="text"
                  value={draftModel}
                  onChange={(e) => setDraftModel(e.target.value)}
                  placeholder="Model ID (如 minimax-m3.1-flash / gpt-4o-mini)"
                  aria-label="模型名称"
                  className="font-mono-tech w-full rounded-lg border border-white/10 bg-[#0D1016] px-2.5 py-1.5 text-[11px] text-slate-200 focus:border-amber-400/60 focus:outline-none"
                />
                <input
                  type="password"
                  value={draftApiKey}
                  onChange={(e) => setDraftApiKey(e.target.value)}
                  placeholder="留空则使用默认内置代理，或填入自定义 API Key"
                  aria-label="自定义 API Key"
                  className="font-mono-tech w-full rounded-lg border border-white/10 bg-[#0D1016] px-2.5 py-1.5 text-[11px] text-slate-200 focus:border-amber-400/60 focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={handleSaveAiConfig}
                className="btn-press w-full rounded-lg border border-amber-500/40 bg-amber-500/15 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/25"
              >
                保存引擎设置
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
