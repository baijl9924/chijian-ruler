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
        depthExtrusionVec: { dxPerCm: -0.0004, dyPerCm: 0.00145 },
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
          ? 'AI 已初定位参照物，按住 4 个蓝圈角点（自带 2.6× 放大镜）对齐边缘后点「锁定标定」'
          : '已载入实拍图！拖动 4 个蓝圈紧贴参照物边缘，再点击「锁定标定」'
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
    onNotify('success', next.apiKey ? '已保存自定义视觉模型配置' : '已切换回默认内置 AI 识图引擎');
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
        className="sheet-panel scroll-thin max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-[#F9FAFC] p-5 shadow-[0_20px_50px_rgba(23,30,42,0.22)] sm:rounded-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#D6DEE8] pb-3.5">
          <div>
            <h2 id="room-sheet-title" className="text-base font-bold text-[#151D26]">
              实景空间库 · 拍我家墙面
            </h2>
            <p className="mt-0.5 text-xs text-[#4D5968]">
              上传带 A4 纸 / 86 开关 / 门框的实拍墙面，或切换实景样板间
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭空间切换"
            className="btn-press rounded-lg p-1.5 text-[#687687] hover:bg-[#E6EBF1] hover:text-[#151D26]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Upload Own Room Photo */}
        <div className="mt-4 rounded-xl border border-[#BCC7D6] bg-white p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#17324D]">
            <Camera className="h-4 w-4" aria-hidden="true" />
            <span>拍摄 / 上传我家实景照片</span>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-[#4D5968]">
            选择照片里包含的标尺参照物（推荐墙面贴一张 A4 白纸，误差可压至 ±2.2%）：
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
                  className={`btn-press rounded-lg border px-2.5 py-2 text-left ${
                    selected
                      ? 'border-[#17324D] bg-[#17324D] text-white'
                      : 'border-[#D6DEE8] bg-[#F9FAFC] text-[#151D26] hover:border-[#7F8E9F]'
                  }`}
                >
                  <div className="text-xs font-semibold">{spec.shortLabel}</div>
                  <div
                    className={`font-mono-tech mt-0.5 text-[11px] ${
                      selected ? 'text-[#B8CADC]' : 'text-[#A85E08]'
                    }`}
                  >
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
            className="btn-press mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[#17324D] py-2.5 text-xs font-semibold text-white hover:bg-[#204468] disabled:opacity-65"
          >
            {analyzing ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Camera className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {analyzing ? 'AI 正在初标墙面与参照物...' : '选择手机相册 / 立即拍摄墙面'}
            </span>
          </button>
        </div>

        {/* Built-in Photorealistic Sample Rooms */}
        <div className="mt-4">
          <div className="mb-2 text-xs font-semibold text-[#151D26]">
            高频翻车实景样板间（开箱即测）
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
                      ? 'border-[#17324D] bg-white'
                      : 'border-[#D6DEE8] bg-white/70 hover:border-[#7F8E9F] hover:bg-white'
                  }`}
                >
                  <img
                    src={room.imageUrl}
                    alt={room.name}
                    className="h-16 w-12 shrink-0 rounded-lg border border-[#D6DEE8] object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[13px] font-bold text-[#151D26]">{room.name}</span>
                      {isSelected && (
                        <span className="flex shrink-0 items-center gap-0.5 rounded bg-[#17324D] px-1.5 py-0.5 text-[11px] font-semibold text-white">
                          <Check className="h-3 w-3" aria-hidden="true" />
                          当前
                        </span>
                      )}
                    </div>
                    <div className="font-mono-tech mt-0.5 text-[11px] font-medium text-[#1D5AE0]">
                      {room.tag}
                    </div>
                    <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[#4D5968]">
                      {room.summary}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Collapsible AI Engine Settings */}
        <div className="mt-4 border-t border-[#D6DEE8] pt-3">
          <button
            type="button"
            onClick={() => setShowAiPanel((v) => !v)}
            className="flex w-full items-center justify-between rounded-lg px-1 py-1 text-xs text-[#4D5968] hover:text-[#151D26]"
          >
            <span className="flex items-center gap-1.5">
              <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>AI 多模态识图引擎设置</span>
              {proxyInfo.configured && !aiConfig.apiKey && (
                <span className="inline-flex items-center gap-1 rounded border border-[#B6DEC9] bg-[#EAF5EF] px-1.5 py-0.5 text-[11px] font-medium text-[#147A52]">
                  <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                  内置代理已就绪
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
            <div className="mt-2.5 space-y-2.5 rounded-xl border border-[#D6DEE8] bg-white p-3">
              <p className="text-[11px] leading-relaxed text-[#4D5968]">
                {proxyInfo.configured
                  ? `当前服务端已内置 ${proxyInfo.provider} (${proxyInfo.model}) 代理，开箱免费可用。如需覆盖为自己的 OpenAI / 通义千问 Key，可在下方填写（仅存当前浏览器本地）。`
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
                    className="btn-press rounded-md border border-[#D6DEE8] bg-[#F9FAFC] px-2 py-1 text-[11px] text-[#4D5968] hover:border-[#17324D] hover:text-[#17324D]"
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
                  className="font-mono-tech w-full rounded-lg border border-[#BCC7D6] bg-[#F9FAFC] px-2.5 py-1.5 text-[11px] text-[#151D26] placeholder:text-[#596676] focus:border-[#17324D]"
                />
                <input
                  type="text"
                  value={draftModel}
                  onChange={(e) => setDraftModel(e.target.value)}
                  placeholder="Model ID (如 minimax-m3.1-flash / gpt-4o-mini)"
                  aria-label="模型名称"
                  className="font-mono-tech w-full rounded-lg border border-[#BCC7D6] bg-[#F9FAFC] px-2.5 py-1.5 text-[11px] text-[#151D26] placeholder:text-[#596676] focus:border-[#17324D]"
                />
                <input
                  type="password"
                  value={draftApiKey}
                  onChange={(e) => setDraftApiKey(e.target.value)}
                  placeholder="留空使用内置代理，或填入自定义 API Key"
                  aria-label="自定义 API Key"
                  className="font-mono-tech w-full rounded-lg border border-[#BCC7D6] bg-[#F9FAFC] px-2.5 py-1.5 text-[11px] text-[#151D26] placeholder:text-[#596676] focus:border-[#17324D]"
                />
              </div>

              <button
                type="button"
                onClick={handleSaveAiConfig}
                className="btn-press w-full rounded-lg bg-[#17324D] py-1.5 text-xs font-semibold text-white hover:bg-[#204468]"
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
