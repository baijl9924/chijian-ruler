import React from 'react';
import { Camera, ChevronDown, Crosshair, Sparkles } from 'lucide-react';
import { RoomScene, ServerProxyInfo } from '../types';

interface TopBarProps {
  activeRoom: RoomScene;
  proxyInfo: ServerProxyInfo;
  hasCustomKey: boolean;
  onOpenRooms: () => void;
  onQuickUploadRoom: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeRoom,
  proxyInfo,
  hasCustomKey,
  onOpenRooms,
  onQuickUploadRoom,
}) => {
  const aiReady = proxyInfo.configured || hasCustomKey;

  return (
    <header className="z-30 flex h-12 shrink-0 items-center justify-between gap-2 border-b border-white/[0.08] bg-[#0D1015]/95 px-3 backdrop-blur-md sm:px-4">
      <div className="flex min-w-0 items-center gap-2.5">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-amber-500/35 bg-amber-500/15 text-amber-400">
          <Crosshair className="h-4 w-4" aria-hidden="true" />
        </div>
        <div className="flex min-w-0 items-baseline gap-1.5">
          <h1 className="truncate text-sm font-bold tracking-tight text-slate-50">尺间</h1>
          <span className="hidden text-[11px] font-medium tracking-wide text-slate-400 sm:inline">
            86 激光试摆仪
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={onOpenRooms}
        className="btn-press hover-surface flex max-w-[46vw] items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#161B23] px-2.5 py-1.5 text-xs font-medium text-slate-100 sm:max-w-xs"
        aria-label="切换实景房间或上传实拍图"
      >
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" aria-hidden="true" />
        <span className="truncate">{activeRoom.name}</span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
      </button>

      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={onQuickUploadRoom}
          className="btn-press flex items-center gap-1.5 rounded-lg border border-amber-500/35 bg-amber-500/15 px-2.5 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
        >
          <Camera className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">拍我家墙面</span>
          <span className="sm:hidden">传实景</span>
        </button>

        <div
          className={`hidden items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-medium md:flex ${
            aiReady
              ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300'
              : 'border-white/10 bg-white/[0.04] text-slate-400'
          }`}
          title={
            aiReady
              ? `视觉识图已就绪（${hasCustomKey ? '自定义 Key' : proxyInfo.model || 'minimax-m3.1-flash'}）`
              : '未连接云端视觉模型，支持本地文本解析与手动尺寸录入'
          }
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              aiReady ? 'beacon-dot bg-emerald-400' : 'bg-slate-500'
            }`}
            aria-hidden="true"
          />
          <Sparkles className="h-3 w-3" aria-hidden="true" />
          <span>{aiReady ? 'AI 识图就绪' : '离线模式'}</span>
        </div>
      </div>
    </header>
  );
};
