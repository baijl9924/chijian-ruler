import {
  AiConfig,
  CandidateProduct,
  Point2D,
  ProductCategory,
  RefObjectType,
  RoomObstacle,
  ServerProxyInfo,
} from '../types';
import { defaultClearanceForCategory, PRODUCT_ACCENTS } from '../data/presets';

const STORAGE_KEY = 'chijian_ai_config_v1';

export const AI_PROVIDER_PRESETS = [
  {
    id: 'opencode-go',
    label: 'OpenCode Go（默认内置视觉引擎）',
    baseUrl: 'https://opencode.ai/inference/go/openai/v1',
    model: 'minimax-m3.1-flash',
  },
  {
    id: 'openai',
    label: 'OpenAI GPT-4o-mini',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
  },
  {
    id: 'dashscope',
    label: '通义千问 Qwen-VL',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    model: 'qwen-vl-max',
  },
];

export function loadAiConfig(): AiConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        baseUrl: typeof parsed.baseUrl === 'string' ? parsed.baseUrl : AI_PROVIDER_PRESETS[0].baseUrl,
        apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
        model: typeof parsed.model === 'string' ? parsed.model : AI_PROVIDER_PRESETS[0].model,
      };
    }
  } catch {
    // ignore storage failures
  }
  return {
    baseUrl: AI_PROVIDER_PRESETS[0].baseUrl,
    apiKey: '',
    model: AI_PROVIDER_PRESETS[0].model,
  };
}

export function saveAiConfig(cfg: AiConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore
  }
}

export async function detectServerAiProxy(): Promise<ServerProxyInfo> {
  try {
    const res = await fetch('./api/ai/status', { method: 'GET' });
    if (!res.ok) return { configured: false, provider: '', model: '' };
    const data = await res.json();
    return {
      configured: Boolean(data?.configured),
      provider: typeof data?.provider === 'string' ? data.provider : 'OpenCode Go',
      model: typeof data?.model === 'string' ? data.model : 'minimax-m3.1-flash',
    };
  } catch {
    return { configured: false, provider: '', model: '' };
  }
}

function extractJsonObject(text: string): Record<string, unknown> | null {
  const cleaned = text
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

async function callVisionChat(
  messages: unknown[],
  config: AiConfig,
  useServerProxy: boolean
): Promise<string> {
  const hasCustomKey = Boolean(config.apiKey.trim());
  const endpoint =
    useServerProxy && !hasCustomKey
      ? './api/ai/chat/completions'
      : `${config.baseUrl.replace(/\/+$/, '')}/chat/completions`;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (hasCustomKey) {
    headers.Authorization = `Bearer ${config.apiKey.trim()}`;
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 26000);

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        model: hasCustomKey ? config.model : 'minimax-m3.1-flash',
        temperature: 0.15,
        max_tokens: 700,
        messages,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`AI 服务响应 ${res.status}${errText ? `: ${errText.slice(0, 120)}` : ''}`);
    }

    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) {
      throw new Error('AI 未返回有效结构化文本');
    }
    return content;
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Resize large uploaded images on client side before sending to vision API
 * to keep payload well under proxy limits and accelerate extraction.
 */
export async function compressImageDataUrl(
  file: File,
  maxSide = 1280,
  quality = 0.86
): Promise<{ dataUrl: string; aspect: number }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('无法解码图片格式'));
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ dataUrl: String(reader.result), aspect: img.width / Math.max(1, img.height) });
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve({
          dataUrl: canvas.toDataURL('image/jpeg', quality),
          aspect: w / h,
        });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function inferCategoryFromText(text: string): ProductCategory {
  const lower = text.toLowerCase();
  if (/冰箱|冷柜|冰柜|fridge|零嵌/.test(lower)) return 'fridge';
  if (/洗衣机|烘干机|洗烘|滚筒|波轮|washer/.test(lower)) return 'washer';
  if (/桌|书桌|电脑桌|电竞桌|升降桌|化妆台|desk/.test(lower)) return 'desk';
  if (/猫爬架|猫树|猫窝|cat/.test(lower)) return 'cat_tree';
  if (/柜|衣柜|餐边柜|书柜|鞋柜|斗柜|架|cabinet/.test(lower)) return 'cabinet';
  return 'general';
}

/**
 * Fast zero-latency offline parser for Chinese e-commerce pasted text or spec lines.
 * Supports formats like "宽120 高75 深60", "120*60*75cm", "1.2米*60cm", "¥899", etc.
 */
export function parseProductFromText(
  rawText: string,
  colorIndex = 0
): Omit<CandidateProduct, 'id'> | null {
  const text = rawText.trim();
  if (!text) return null;

  const category = inferCategoryFromText(text);
  const clearance = defaultClearanceForCategory(category);

  // Extract explicit labeled dimensions first (in cm, converting mm or m)
  const extractLabeled = (patterns: RegExp[]): number | null => {
    for (const pat of patterns) {
      const m = text.match(pat);
      if (m && m[1]) {
        const num = parseFloat(m[1]);
        if (!Number.isFinite(num) || num <= 0) continue;
        const unit = (m[2] || '').toLowerCase();
        if (unit === 'mm' || unit === '毫米') return round1(num / 10);
        if (unit === 'm' || unit === '米') return round1(num * 100);
        // Heuristic: >= 320 without unit is almost certainly mm in Chinese appliance specs
        if (!unit && num >= 320) return round1(num / 10);
        return round1(num);
      }
    }
    return null;
  };

  let widthCm = extractLabeled([
    /(?:宽|宽度|长|长度|面宽|桌面长)\s*[:：约]?\s*(\d+(?:\.\d+)?)\s*(mm|毫米|cm|厘米|m|米)?/i,
  ]);
  let heightCm = extractLabeled([
    /(?:高|高度|总高)\s*[:：约]?\s*(\d+(?:\.\d+)?)\s*(mm|毫米|cm|厘米|m|米)?/i,
  ]);
  let depthCm = extractLabeled([
    /(?:深|深度|厚|厚度|进深|桌深)\s*[:：约]?\s*(\d+(?:\.\d+)?)\s*(mm|毫米|cm|厘米|m|米)?/i,
  ]);

  // Try triple shorthand e.g. 120*60*75 or 595×600×850mm
  if (!widthCm || !heightCm || !depthCm) {
    const triple = text.match(
      /(\d+(?:\.\d+)?)\s*[*×xX]\s*(\d+(?:\.\d+)?)\s*[*×xX]\s*(\d+(?:\.\d+)?)\s*(mm|毫米|cm|厘米|m|米)?/i
    );
    if (triple) {
      const unit = (triple[4] || '').toLowerCase();
      const conv = (s: string) => {
        const v = parseFloat(s);
        if (unit === 'mm' || unit === '毫米') return round1(v / 10);
        if (unit === 'm' || unit === '米') return round1(v * 100);
        if (!unit && v >= 320) return round1(v / 10);
        return round1(v);
      };
      const a = conv(triple[1]);
      const b = conv(triple[2]);
      const c = conv(triple[3]);
      if (category === 'fridge' || category === 'washer' || category === 'cabinet') {
        widthCm = widthCm ?? a;
        depthCm = depthCm ?? b;
        heightCm = heightCm ?? c;
      } else {
        widthCm = widthCm ?? a;
        depthCm = depthCm ?? b;
        heightCm = heightCm ?? c;
      }
    }
  }

  // Try double shorthand e.g. 120*60
  if (!widthCm) {
    const pair = text.match(
      /(\d+(?:\.\d+)?)\s*[*×xX]\s*(\d+(?:\.\d+)?)\s*(mm|毫米|cm|厘米|m|米)?/i
    );
    if (pair) {
      const unit = (pair[3] || '').toLowerCase();
      const conv = (s: string) => {
        const v = parseFloat(s);
        if (unit === 'mm' || unit === '毫米') return round1(v / 10);
        if (unit === 'm' || unit === '米') return round1(v * 100);
        if (!unit && v >= 320) return round1(v / 10);
        return round1(v);
      };
      widthCm = conv(pair[1]);
      depthCm = depthCm ?? conv(pair[2]);
    }
  }

  if (!widthCm) return null;

  // Smart fallback for missing height/depth based on category
  if (!heightCm) {
    heightCm =
      category === 'fridge' ? 178 : category === 'washer' ? 85 : category === 'cabinet' ? 120 : 75;
  }
  if (!depthCm) {
    depthCm = category === 'fridge' ? 62 : category === 'washer' ? 56 : 60;
  }

  // Price extraction
  const priceMatch = text.match(/(?:¥|￥|到手价?|价格|现价)\s*(\d+(?:\.\d+)?)/i);
  const price = priceMatch ? Math.round(parseFloat(priceMatch[1])) : 0;

  // Zero-gap fridge override
  if (category === 'fridge' && /零嵌|超薄平嵌|底部散热/.test(text)) {
    clearance.leftCm = 2;
    clearance.rightCm = 2;
    clearance.topCm = 3;
    clearance.label = '零嵌底部散热留缝 2cm + 开门 50cm';
  }

  // Clean concise product title from first line
  const firstLine = text.split(/\r?\n/)[0].trim();
  const cleanName = firstLine.replace(/[¥￥]\s*\d+(\.\d+)?/g, '').trim().slice(0, 22) || '自定义候选商品';

  return {
    name: cleanName,
    brand: '文本解析',
    price,
    sourceTag: '快速导入',
    category,
    widthCm: clamp(widthCm, 12, 360),
    heightCm: clamp(heightCm, 12, 280),
    depthCm: clamp(depthCm, 10, 160),
    clearance,
    accentColor: PRODUCT_ACCENTS[colorIndex % PRODUCT_ACCENTS.length],
    notes: '从商品描述文本自动提取尺寸并匹配隐形净空，支持在画布上随时拖拽试摆。',
  };
}

/**
 * Extract structured product dimensions + hidden clearances from a Taobao/JD/IKEA detail screenshot.
 */
export async function extractProductFromImage(
  imageDataUrl: string,
  config: AiConfig,
  useServerProxy: boolean,
  colorIndex = 0
): Promise<Omit<CandidateProduct, 'id'>> {
  const systemPrompt = `你是中国家居电商商品参数提取专家。用户上传淘宝/京东/拼多多/宜家的商品详情页或尺寸参数截图。
请精确识别商品尺寸并换算为厘米(cm，例如 595mm 换算为 59.5，1.2米 换算为 120)，并判断隐形预留净空（普通冰箱左右散热各5cm+开门55cm；零嵌/底部散热冰箱左右各2cm+开门50cm；滚筒洗衣机开门48cm；书桌椅子后撤60cm；柜子开门45cm）。
严格只输出一个 JSON 对象，不要包含 markdown 或任何额外解释：
{
  "name": "简短商品名称(14字内)",
  "brand": "品牌名(未知写电商好物)",
  "price": 0,
  "category": "desk|fridge|washer|cabinet|cat_tree|general",
  "widthCm": 80,
  "heightCm": 75,
  "depthCm": 60,
  "clearanceLeftCm": 0,
  "clearanceRightCm": 0,
  "clearanceTopCm": 0,
  "clearanceFrontCm": 50,
  "clearanceLabel": "简短净空说明",
  "notes": "一句购前尺寸避坑提醒(28字内)"
}`;

  const raw = await callVisionChat(
    [
      { role: 'system', content: systemPrompt },
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text: '请提取这张商品详情截图的宽/高/深(cm)、价格与隐形散热/开门净空，仅返回 JSON。',
          },
          {
            type: 'image_url',
            image_url: { url: imageDataUrl },
          },
        ],
      },
    ],
    config,
    useServerProxy
  );

  const obj = extractJsonObject(raw);
  if (!obj) {
    throw new Error('截图未能识别出清晰尺寸数字，请改用更清晰的参数图或直接手输尺寸');
  }

  const validCats: ProductCategory[] = ['desk', 'fridge', 'washer', 'cabinet', 'cat_tree', 'general'];
  const catRaw = String(obj.category || 'general') as ProductCategory;
  const category: ProductCategory = validCats.includes(catRaw) ? catRaw : 'general';
  const fallbackClear = defaultClearanceForCategory(category);

  const widthCm = clamp(round1(Number(obj.widthCm) || 80), 12, 360);
  const heightCm = clamp(round1(Number(obj.heightCm) || 80), 12, 280);
  const depthCm = clamp(round1(Number(obj.depthCm) || 55), 10, 160);

  return {
    name: String(obj.name || '截图识别商品').slice(0, 22),
    brand: String(obj.brand || '详情页识别').slice(0, 14),
    price: Math.max(0, Math.round(Number(obj.price) || 0)),
    sourceTag: 'AI 识图',
    category,
    widthCm,
    heightCm,
    depthCm,
    clearance: {
      leftCm: clamp(round1(Number(obj.clearanceLeftCm ?? fallbackClear.leftCm)), 0, 30),
      rightCm: clamp(round1(Number(obj.clearanceRightCm ?? fallbackClear.rightCm)), 0, 30),
      topCm: clamp(round1(Number(obj.clearanceTopCm ?? fallbackClear.topCm)), 0, 30),
      frontCm: clamp(round1(Number(obj.clearanceFrontCm ?? fallbackClear.frontCm)), 0, 100),
      label: String(obj.clearanceLabel || fallbackClear.label).slice(0, 24),
    },
    accentColor: PRODUCT_ACCENTS[colorIndex % PRODUCT_ACCENTS.length],
    notes: String(obj.notes || '已由多模态视觉引擎自动解析商品尺寸与隐形净空。').slice(0, 56),
    thumbnailUrl: imageDataUrl,
  };
}

export interface RoomPhotoPreAnalysis {
  refQuad: [Point2D, Point2D, Point2D, Point2D];
  wallLeftNormX: number;
  wallRightNormX: number;
  floorBaselineNormY: number;
  obstacles: RoomObstacle[];
  aiDetected: boolean;
  summary: string;
}

export function buildDefaultFallbackRoomCalibration(refType: RefObjectType): RoomPhotoPreAnalysis {
  const halfW = refType === 'door' ? 0.14 : refType === 'a4' ? 0.08 : 0.045;
  const halfH = refType === 'door' ? 0.28 : refType === 'a4' ? 0.11 : 0.045;
  const cx = 0.52;
  const cy = refType === 'door' ? 0.48 : 0.56;

  return {
    refQuad: [
      { x: cx - halfW, y: cy - halfH },
      { x: cx + halfW, y: cy - halfH },
      { x: cx + halfW, y: cy + halfH },
      { x: cx - halfW, y: cy + halfH },
    ],
    wallLeftNormX: 0.14,
    wallRightNormX: 0.86,
    floorBaselineNormY: 0.78,
    obstacles: [],
    aiDetected: false,
    summary: '请拖动 4 个黄色角点贴紧墙面参照物边缘，再拖动蓝线对齐踢脚线地面与左右墙界。',
  };
}

/**
 * Ask multimodal AI to provide an initial coarse estimate for reference object quad & wall bounds
 * on a user's real smartphone photo, which the user then fine-tunes with the 2.5× optical loupe.
 */
export async function analyzeRoomPhoto(
  imageDataUrl: string,
  refType: RefObjectType,
  config: AiConfig,
  useServerProxy: boolean
): Promise<RoomPhotoPreAnalysis> {
  const fallback = buildDefaultFallbackRoomCalibration(refType);
  if (!useServerProxy && !config.apiKey.trim()) {
    return fallback;
  }

  const refDesc =
    refType === 'a4'
      ? '贴在墙上的白色 A4 纸 (21×29.7cm)'
      : refType === 'switch86'
        ? '墙面上的 86 型方形开关或五孔插座面板 (8.6×8.6cm)'
        : '室内单扇门框 (85×205cm)';

  const systemPrompt = `你是室内空间透视标定助手。用户在实拍房间照片里准备使用「${refDesc}」作为参照物。
请给出该参照物在图片归一化坐标 [0..1] 中的大致矩形边界框（左上 TL、右上 TR、右下 BR、左下 BL），以及待摆放墙面的左界 wallLeftNormX、右界 wallRightNormX、墙地交界线 floorBaselineNormY。
严格只输出一个 JSON 对象，不要包含 markdown：
{
  "foundRef": true,
  "tl": {"x": 0.45, "y": 0.45},
  "tr": {"x": 0.55, "y": 0.45},
  "br": {"x": 0.55, "y": 0.55},
  "bl": {"x": 0.45, "y": 0.55},
  "wallLeftNormX": 0.15,
  "wallRightNormX": 0.85,
  "floorBaselineNormY": 0.78,
  "summary": "简短说明识别到的墙面与参照物位置(26字内)"
}`;

  try {
    const raw = await callVisionChat(
      [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: `请定位这张实拍房间照片里的${refDesc}与可用墙面范围，仅返回 JSON。`,
            },
            {
              type: 'image_url',
              image_url: { url: imageDataUrl },
            },
          ],
        },
      ],
      config,
      useServerProxy
    );

    const obj = extractJsonObject(raw);
    if (!obj || obj.foundRef === false) return fallback;

    const parsePt = (v: unknown, fb: Point2D): Point2D => {
      if (!v || typeof v !== 'object') return fb;
      const p = v as Record<string, unknown>;
      const x = Number(p.x);
      const y = Number(p.y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return fb;
      return { x: clamp(x, 0.04, 0.96), y: clamp(y, 0.04, 0.94) };
    };

    const tl = parsePt(obj.tl, fallback.refQuad[0]);
    const tr = parsePt(obj.tr, fallback.refQuad[1]);
    const br = parsePt(obj.br, fallback.refQuad[2]);
    const bl = parsePt(obj.bl, fallback.refQuad[3]);

    // Sanity check: avoid inverted or degenerate boxes
    if (tr.x <= tl.x + 0.015 || bl.y <= tl.y + 0.015) {
      return fallback;
    }

    const wallLeft = clamp(Number(obj.wallLeftNormX) || 0.14, 0.03, 0.45);
    const wallRight = clamp(Number(obj.wallRightNormX) || 0.86, wallLeft + 0.2, 0.97);
    const floorY = clamp(Number(obj.floorBaselineNormY) || 0.78, 0.45, 0.95);

    return {
      refQuad: [tl, tr, br, bl],
      wallLeftNormX: wallLeft,
      wallRightNormX: wallRight,
      floorBaselineNormY: floorY,
      obstacles: [],
      aiDetected: true,
      summary: String(obj.summary || 'AI 已初定位参照物，请用 2.5× 放大镜微调四个角点以锁定精度。').slice(
        0,
        48
      ),
    };
  } catch {
    return fallback;
  }
}
