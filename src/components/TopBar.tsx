import React from 'react';
import { Camera, ChevronDown, Ruler, Sparkles } from 'lucide-react';
import { RoomScene, ServerProxyInfo } from '../types';

interface TopBarProps {
  rooms: RoomScene[];
  activeRoom: RoomScene;
  proxyInfo: ServerProxyInfo;
  hasCustomKey: boolean;
  onSelectRoom: (id: string) => void;
  onOpenRooms: () => void;
  onQuickUploadRoom: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  rooms,
  activeRoom,
  proxyInfo,
  hasCustomKey,
  onSelectRoom,
  onOpenRooms,
  onQuickUploadRoom,
}) => {
  const aiReady = proxyInfo.configured || hasCustomKey;

  return (
    <header className="z-30 flex h-[52px] shrink-0 items-center justify-between gap-3 bg-[#17324D] px-3.5 text-[#F9FAFC] sm:px-5">
      {/* Brand mark */}
      <div className="flex min-w-0 items-center gap-2.5">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-white/25 bg-white/10 text-white">
          <Ruler className="h-4 w-4" aria-hidden="true" />
        </div>
        <div className="flex min-w-0 items-baseline gap-2">
          <h1 className="truncate text-[15px] font-semibold tracking-[0.04em] text-white">尺间</h1>
          <span className="hidden text-xs font-normal text-[#B8CADC] md:inline">
            实景尺寸试摆交底仪
          </span>
        </div>
      </div>

      {/* Desktop direct room switcher tabs (<=4 choices, instant 1-tap scene swap) */}
      <nav
        aria-label="样板间快速切换"
        className="hidden items-center gap-1 rounded-lg bg-[#10253B] p-1 lg:flex"
      >
        {rooms.slice(0, 4).map((r) => {
          const active = r.id === activeRoom.id;
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => onSelectRoom(r.id)}
              className={`btn-press rounded-md px-3 py-1 text-xs font-medium ${
                active
                  ? 'bg-[#F9FAFC] text-[#17324D]'
                  : 'text-[#C5D5E6] hover:bg-white/10 hover:text-white'
              }`}
            >
              {r.shortName}
            </button>
          );
        })}
      </nav>

      {/* Mobile compact room dropdown trigger */}
      <button
        type="button"
        onClick={onOpenRooms}
        className="btn-press flex max-w-[44vw] items-center gap-1.5 rounded-lg border border-white/20 bg-[#10253B] px-2.5 py-1.5 text-xs font-medium text-white lg:hidden"
        aria-label="切换实景房间或上传实拍图"
      >
        <span className="truncate">{activeRoom.shortName}</span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#B8CADC]" aria-hidden="true" />
      </button>

      {/* Right actions */}
      <div className="flex shrink-0 items-center gap-2">
        <div
          className={`hidden items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium xl:flex ${
            aiReady
              ? 'border-white/20 bg-white/10 text-[#DCE7F3]'
              : 'border-white/15 bg-transparent text-[#A0B7CE]'
          }`}
          title={
            aiReady
              ? `多模态识图引擎已就绪（${hasCustomKey ? '自定义 Key' : proxyInfo.model || 'minimax-m3.1-flash'}）`
              : '未连接云端识图，支持离线文本解析与手动尺寸录入'
          }
        >
          <Sparkles className="h-3 w-3 text-[#7DD3FC]" aria-hidden="true" />
          <span>{aiReady ? 'AI 识图就绪' : '离线模式'}</span>
        </div>

        <button
          type="button"
          onClick={onQuickUploadRoom}
          className="btn-press flex items-center gap-1.5 rounded-lg bg-[#F9FAFC] px-3 py-1.5 text-xs font-semibold text-[#17324D] hover:bg-white"
        >
          <Camera className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">拍我家墙面</span>
          <span className="sm:hidden">传实景</span>
        </button>
      </div>
    </header>
  );
};
