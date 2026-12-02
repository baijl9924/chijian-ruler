import React, { useEffect, useRef, useState } from 'react';
import {
  ImagePlus,
  Loader2,
  Sparkles,
  TextCursorInput,
  X,
} from 'lucide-react';
import { AiConfig, CandidateProduct, ProductCategory, ProductClearance } from '../types';
import { CLEARANCE_PRESETS, PRODUCT_ACCENTS } from '../data/presets';
import {
  compressImageDataUrl,
  extractProductFromImage,
  parseProductFromText,
} from '../engine/visionService';

interface AddProductSheetProps {
  open: boolean;
  aiConfig: AiConfig;
  useServerProxy: boolean;
  colorIndex: number;
  onClose: () => void;
  onAddProduct: (product: CandidateProduct) => void;
  onNotify: (tone: 'info' | 'success' | 'warn', text: string) => void;
}

export const AddProductSheet: React.FC<AddProductSheetProps> = ({
  open,
  aiConfig,
  useServerProxy,
  colorIndex,
  onClose,
  onAddProduct,
  onNotify,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [quickText, setQuickText] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [extracting, setExtracting] = useState(false);

  const [name, setName] = useState('');
  const [brand, setBrand] = useState('电商候选');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState<ProductCategory>('desk');
  const [widthCm, setWidthCm] = useState('100');
  const [heightCm, setHeightCm] = useState('75');
  const [depthCm, setDepthCm] = useState('60');
  const [clearance, setClearance] = useState<ProductClearance>(CLEARANCE_PRESETS[0].clearance);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleImageFile = async (file: File) => {
    setExtracting(true);
    try {
      const { dataUrl } = await compressImageDataUrl(file, 1280, 0.85);
      setPreviewUrl(dataUrl);

      if (!useServerProxy && !aiConfig.apiKey.trim()) {
        onNotify('warn', '当前处于离线模式，已载入截图，请直接在下方填写宽/高/深尺寸。');
        return;
      }

      const extracted = await extractProductFromImage(dataUrl, aiConfig, useServerProxy, colorIndex);
      setName(extracted.name);
      setBrand(extracted.brand);
      setPrice(extracted.price ? String(extracted.price) : '');
      setCategory(extracted.category);
      setWidthCm(String(extracted.widthCm));
      setHeightCm(String(extracted.heightCm));
      setDepthCm(String(extracted.depthCm));
      setClearance(extracted.clearance);
      setNotes(extracted.notes);
      onNotify(
        'success',
        `AI 已识别：${extracted.name}（${extracted.widthCm}×${extracted.heightCm}×${extracted.depthCm}cm）`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : '识图超时，请手动确认下方尺寸';
      onNotify('warn', msg);
    } finally {
      setExtracting(false);
    }
  };

  const handleQuickParseText = () => {
    const parsed = parseProductFromText(quickText, colorIndex);
    if (!parsed) {
      onNotify('warn', '未识别到有效尺寸，试试输入如「源氏木语书桌 110*60*75cm ¥999」');
      return;
    }
    setName(parsed.name);
    setBrand(parsed.brand);
    setPrice(parsed.price ? String(parsed.price) : '');
    setCategory(parsed.category);
    setWidthCm(String(parsed.widthCm));
    setHeightCm(String(parsed.heightCm));
    setDepthCm(String(parsed.depthCm));
    setClearance(parsed.clearance);
    setNotes(parsed.notes);
    onNotify('success', `已解析 ${parsed.widthCm}×${parsed.heightCm}×${parsed.depthCm}cm 并自动匹配净空`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const w = Math.max(12, Math.min(360, Number(widthCm) || 80));
    const h = Math.max(12, Math.min(280, Number(heightCm) || 75));
    const d = Math.max(10, Math.min(160, Number(depthCm) || 55));

    const product: CandidateProduct = {
      id: `custom-${Date.now()}`,
      name: name.trim() || `候选商品 ${w}cm`,
      brand: brand.trim() || '自定义候选',
      price: Math.max(0, Math.round(Number(price) || 0)),
      sourceTag: previewUrl ? '详情图识别' : quickText.trim() ? '文本导入' : '手动录入',
      category,
      widthCm: Math.round(w * 10) / 10,
      heightCm: Math.round(h * 10) / 10,
      depthCm: Math.round(d * 10) / 10,
      clearance,
      accentColor: PRODUCT_ACCENTS[colorIndex % PRODUCT_ACCENTS.length],
      notes: notes.trim() || '已添加至当前实景画布，可直接拖拽测碰撞并叠影 PK。',
      thumbnailUrl: previewUrl || undefined,
    };

    onAddProduct(product);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-product-title"
      className="sheet-backdrop fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="sheet-panel scroll-thin max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-white/[0.12] bg-[#11151D] p-4 shadow-2xl sm:rounded-2xl sm:p-5"
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
          <div>
            <h2 id="add-product-title" className="text-base font-bold text-slate-50">
              导入候选商品做实景 PK
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              传淘宝/京东/宜家详情截图自动抠尺寸，或粘贴文案秒提取
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭弹窗"
            className="btn-press rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.08] hover:text-slate-100"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleImageFile(file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            disabled={extracting}
            onClick={() => fileInputRef.current?.click()}
            className="btn-press flex w-full items-center gap-3 rounded-xl border border-dashed border-amber-500/45 bg-amber-500/[0.07] p-3.5 text-left hover:bg-amber-500/[0.12] disabled:opacity-65"
          >
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="商品详情截图预览"
                className="h-14 w-14 shrink-0 rounded-lg border border-white/15 object-cover"
              />
            ) : (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
                {extracting ? (
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                ) : (
                  <ImagePlus className="h-5 w-5" aria-hidden="true" />
                )}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-200">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {extracting
                    ? '多模态 AI 正在识别尺寸与散热净空...'
                    : previewUrl
                      ? '重新上传商品详情/尺寸表截图'
                      : '上传淘宝/京东/宜家商品详情图（AI 自动提取）'}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                自动把 mm / 米 换算为 cm，并补齐冰箱散热缝、滚筒开门等隐形占位
              </p>
            </div>
          </button>
        </div>

        <div className="mt-3.5">
          <label
            htmlFor="quick-spec-text"
            className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-slate-300"
          >
            <TextCursorInput className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
            <span>或直接粘贴商品标题 / 尺寸参数（本地秒解析）</span>
          </label>
          <div className="flex gap-2">
            <input
              id="quick-spec-text"
              type="text"
              value={quickText}
              onChange={(e) => setQuickText(e.target.value)}
              placeholder="例：美的零嵌冰箱 595*600*1780mm ¥3299"
              className="min-w-0 flex-1 rounded-xl border border-white/[0.1] bg-[#181D26] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400/60 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleQuickParseText}
              className="btn-press shrink-0 rounded-xl border border-sky-500/40 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/25"
            >
              秒解析
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3 border-t border-white/[0.08] pt-3.5">
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label htmlFor="prod-name" className="mb-1 block text-[11px] font-medium text-slate-400">
                商品简称
              </label>
              <input
                id="prod-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="例：宜家 105cm 白色书桌"
                className="w-full rounded-lg border border-white/[0.1] bg-[#181D26] px-2.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400/60 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="prod-price" className="mb-1 block text-[11px] font-medium text-slate-400">
                价格 (¥ 选填)
              </label>
              <input
                id="prod-price"
                type="number"
                inputMode="numeric"
                min={0}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="699"
                className="font-mono-tech w-full rounded-lg border border-white/[0.1] bg-[#181D26] px-2.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400/60 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label htmlFor="prod-w" className="mb-1 block text-[11px] font-medium text-amber-300">
                宽 W (cm)
              </label>
              <input
                id="prod-w"
                type="number"
                step="0.5"
                min={12}
                max={360}
                required
                value={widthCm}
                onChange={(e) => setWidthCm(e.target.value)}
                className="font-mono-tech w-full rounded-lg border border-amber-500/35 bg-[#181D26] px-2.5 py-2 text-sm font-bold text-slate-50 focus:border-amber-400 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="prod-h" className="mb-1 block text-[11px] font-medium text-slate-300">
                高 H (cm)
              </label>
              <input
                id="prod-h"
                type="number"
                step="0.5"
                min={12}
                max={280}
                required
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                className="font-mono-tech w-full rounded-lg border border-white/[0.12] bg-[#181D26] px-2.5 py-2 text-sm font-bold text-slate-50 focus:border-amber-400 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="prod-d" className="mb-1 block text-[11px] font-medium text-slate-300">
                深 D (cm)
              </label>
              <input
                id="prod-d"
                type="number"
                step="0.5"
                min={10}
                max={160}
                required
                value={depthCm}
                onChange={(e) => setDepthCm(e.target.value)}
                className="font-mono-tech w-full rounded-lg border border-white/[0.12] bg-[#181D26] px-2.5 py-2 text-sm font-bold text-slate-50 focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-300">
                隐形预留净空（决定会不会“标称放得下、实装塞不进”）
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {CLEARANCE_PRESETS.map((preset) => {
                const selected =
                  clearance.leftCm === preset.clearance.leftCm &&
                  clearance.frontCm === preset.clearance.frontCm &&
                  category === preset.category;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setCategory(preset.category);
                      setClearance({ ...preset.clearance });
                    }}
                    className={`btn-press rounded-lg border px-2 py-1 text-[11px] font-medium ${
                      selected
                        ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                        : 'border-white/10 bg-[#181D26] text-slate-300 hover:border-white/20'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
            <p className="font-mono-tech mt-1.5 text-[11px] text-sky-300/90">
              当前净空：左 +{clearance.leftCm}cm · 右 +{clearance.rightCm}cm · 顶 +{clearance.topCm}cm · 前方 +{clearance.frontCm}cm（{clearance.label}）
            </p>
          </div>

          <button
            type="submit"
            className="btn-press mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 py-3 text-sm font-bold text-slate-950 shadow-lg hover:bg-amber-400"
          >
            <span>放进实景画布 · 立即激光试摆</span>
          </button>
        </form>
      </div>
    </div>
  );
};
