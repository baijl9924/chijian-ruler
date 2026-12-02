/**
 * Generates realistic high-contrast Chinese e-commerce product dimension sheet PNGs
 * so evaluators and first-time users can test live multimodal AI extraction in 1 tap
 * even without a Taobao/JD screenshot saved on their device.
 */
export interface BuiltinSpecSample {
  id: string;
  label: string;
  subtitle: string;
  generateDataUrl: () => string;
}

function renderSpecCard(opts: {
  platform: string;
  title: string;
  price: string;
  specs: Array<[string, string]>;
  note: string;
  accent: string;
}): string {
  const W = 720;
  const H = 560;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  // Top header strip
  ctx.fillStyle = opts.accent;
  ctx.fillRect(0, 0, W, 64);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 24px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(opts.platform, 28, 41);

  ctx.textAlign = 'right';
  ctx.font = '600 20px "PingFang SC", sans-serif';
  ctx.fillText('商品规格参数表', W - 28, 40);
  ctx.textAlign = 'left';

  // Product title & price
  ctx.fillStyle = '#1C1B19';
  ctx.font = '700 28px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(opts.title, 28, 114);

  ctx.fillStyle = '#C23127';
  ctx.font = '700 30px ui-monospace, Menlo, monospace';
  ctx.fillText(opts.price, 28, 156);

  // Spec table
  let y = 188;
  opts.specs.forEach(([k, v], idx) => {
    ctx.fillStyle = idx % 2 === 0 ? '#F6F4EF' : '#FFFFFF';
    ctx.fillRect(28, y, W - 56, 52);
    ctx.strokeStyle = '#DDD8CE';
    ctx.lineWidth = 1;
    ctx.strokeRect(28, y, W - 56, 52);

    ctx.fillStyle = '#5C5852';
    ctx.font = '600 20px "PingFang SC", sans-serif';
    ctx.fillText(k, 46, y + 33);

    ctx.fillStyle = '#17324D';
    ctx.font = '700 22px ui-monospace, Menlo, "PingFang SC", sans-serif';
    ctx.fillText(v, 240, y + 33);
    y += 52;
  });

  // Bottom installation tip
  ctx.fillStyle = '#EDF3FF';
  ctx.fillRect(28, y + 16, W - 56, 56);
  ctx.strokeStyle = '#B8D0FA';
  ctx.strokeRect(28, y + 16, W - 56, 56);
  ctx.fillStyle = '#17324D';
  ctx.font = '600 18px "PingFang SC", sans-serif';
  ctx.fillText(`安装提醒：${opts.note}`, 44, y + 51);

  return canvas.toDataURL('image/png');
}

export const BUILTIN_SPEC_SAMPLES: BuiltinSpecSample[] = [
  {
    id: 'sample-jd-fridge',
    label: '试测样图：海尔 405L 零嵌冰箱详情图',
    subtitle: '含 mm 单位与底部散热参数，实测 AI 自动换算',
    generateDataUrl: () =>
      renderSpecCard({
        platform: '京东自营 · 旗舰参数',
        title: '海尔 405L 零距离自由嵌入式超薄冰箱',
        price: '¥ 3,299',
        specs: [
          ['品牌型号', '海尔 Haier BCD-405WGHTD'],
          ['机身尺寸 (宽×深×高)', '595mm × 594mm × 1775mm'],
          ['散热方式', '底部前置散热（两侧仅需预留 20mm）'],
          ['开门方式', '90° 直角开门（前方需留 500mm）'],
          ['适用空间', '小户型厨房 / 餐边柜嵌入式'],
        ],
        note: '机身宽 595mm，两侧各预留 2cm 微缝，背部请避让凸起插座。',
        accent: '#17324D',
      }),
  },
  {
    id: 'sample-tb-desk',
    label: '试测样图：宜家 90cm 实木书桌参数图',
    subtitle: '含桌宽/高/深与椅子净空，测试 AI 识图',
    generateDataUrl: () =>
      renderSpecCard({
        platform: '天猫家居 · 官方尺寸图',
        title: '宜家 IKEA 90cm 极简实木小户型电脑桌',
        price: '¥ 699',
        specs: [
          ['品牌款式', '宜家 IKEA LISABO 90'],
          ['桌面宽度', '90 cm'],
          ['桌身高度', '74 cm'],
          ['桌面进深', '50 cm'],
          ['座椅空间', '建议桌前预留 55cm 座椅后撤通道'],
        ],
        note: '适合卧室门后与窄墙段，靠墙摆放请避开底墙五孔插座。',
        accent: '#2A435C',
      }),
  },
];
