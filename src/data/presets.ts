import { CandidateProduct, ProductCategory, ProductClearance, RoomScene } from '../types';
import { renderBuiltinRoomScene } from '../utils/roomSceneRenderer';

export interface ClearancePreset {
  id: string;
  label: string;
  category: ProductCategory;
  clearance: ProductClearance;
}

export const CLEARANCE_PRESETS: ClearancePreset[] = [
  {
    id: 'desk-chair',
    label: '书桌椅子净空',
    category: 'desk',
    clearance: { leftCm: 0, rightCm: 0, topCm: 0, frontCm: 60, label: '人体工学椅后撤 60cm' },
  },
  {
    id: 'fridge-std',
    label: '普通冰箱散热',
    category: 'fridge',
    clearance: { leftCm: 5, rightCm: 5, topCm: 5, frontCm: 55, label: '左右散热 5cm + 开门 55cm' },
  },
  {
    id: 'fridge-zero',
    label: '零嵌冰箱微缝',
    category: 'fridge',
    clearance: { leftCm: 2, rightCm: 2, topCm: 3, frontCm: 50, label: '底部散热留缝 2cm + 开门 50cm' },
  },
  {
    id: 'washer-drum',
    label: '滚筒洗衣开门',
    category: 'washer',
    clearance: { leftCm: 1, rightCm: 1, topCm: 2, frontCm: 48, label: '前门开启 48cm + 机身减震缝' },
  },
  {
    id: 'cabinet-door',
    label: '柜体平开门',
    category: 'cabinet',
    clearance: { leftCm: 0, rightCm: 0, topCm: 0, frontCm: 45, label: '柜门/抽屉拉开 45cm' },
  },
  {
    id: 'zero',
    label: '零净空紧贴',
    category: 'general',
    clearance: { leftCm: 0, rightCm: 0, topCm: 0, frontCm: 0, label: '紧贴摆放无额外净空' },
  },
];

export const PRODUCT_ACCENTS = [
  '#F59E0B',
  '#38BDF8',
  '#A78BFA',
  '#34D399',
  '#FB7185',
  '#FBBF24',
];

export function defaultClearanceForCategory(category: ProductCategory): ProductClearance {
  switch (category) {
    case 'fridge':
      return { leftCm: 5, rightCm: 5, topCm: 5, frontCm: 55, label: '冰箱散热 5cm + 开门 55cm' };
    case 'washer':
      return { leftCm: 1, rightCm: 1, topCm: 2, frontCm: 48, label: '滚筒开门 48cm + 减震缝' };
    case 'desk':
      return { leftCm: 0, rightCm: 0, topCm: 0, frontCm: 60, label: '椅子后撤净空 60cm' };
    case 'cabinet':
      return { leftCm: 0, rightCm: 0, topCm: 0, frontCm: 45, label: '柜门/抽屉开启 45cm' };
    case 'cat_tree':
      return { leftCm: 3, rightCm: 3, topCm: 10, frontCm: 30, label: '猫咪起跳缓冲净空' };
    default:
      return { leftCm: 0, rightCm: 0, topCm: 0, frontCm: 35, label: '前方操作通道 35cm' };
  }
}

export function buildBuiltinRoomScenes(): RoomScene[] {
  const bedroom = renderBuiltinRoomScene('bedroom-desk');
  const kitchen = renderBuiltinRoomScene('kitchen-fridge');
  const balcony = renderBuiltinRoomScene('balcony-washer');

  const bedroomCandidates: CandidateProduct[] = [
    {
      id: 'desk-140',
      name: '乐歌 140cm 电竞升降桌',
      brand: '乐歌 Loctek',
      price: 1299,
      sourceTag: '京东自营',
      category: 'desk',
      widthCm: 140,
      heightCm: 75,
      depthCm: 65,
      clearance: { leftCm: 0, rightCm: 0, topCm: 0, frontCm: 60, label: '椅子后撤 60cm' },
      accentColor: '#F59E0B',
      notes: '双电机电动升降，140cm 宽大桌面可放双屏，但极易撞内开门扇并盖死 86 插座。',
    },
    {
      id: 'desk-98',
      name: '源氏木语 98cm 纯实木书桌',
      brand: '源氏木语',
      price: 1080,
      sourceTag: '天猫旗舰',
      category: 'desk',
      widthCm: 98,
      heightCm: 75,
      depthCm: 58,
      clearance: { leftCm: 0, rightCm: 0, topCm: 0, frontCm: 55, label: '椅子后撤 55cm' },
      accentColor: '#38BDF8',
      notes: '北美白橡木材质，刚好卡在门扇与插座之间（左右余量约 1cm），落入 86 开关标定误差临界带。',
    },
    {
      id: 'desk-84',
      name: '林氏家居 84cm 小户型书桌',
      brand: '林氏家居',
      price: 529,
      sourceTag: '淘宝好价',
      category: 'desk',
      widthCm: 84,
      heightCm: 75,
      depthCm: 55,
      clearance: { leftCm: 0, rightCm: 0, topCm: 0, frontCm: 55, label: '椅子后撤 55cm' },
      accentColor: '#10B981',
      notes: '小卧室黄金宽度，门扇完全敞开且右侧 86 插座插拔无阻，单侧富裕 +8cm 稳妥过审。',
    },
  ];

  const kitchenCandidates: CandidateProduct[] = [
    {
      id: 'fridge-68',
      name: '海尔 460L 法式四门冰箱',
      brand: '海尔 Haier',
      price: 3499,
      sourceTag: '京东自营',
      category: 'fridge',
      widthCm: 68,
      heightCm: 180,
      depthCm: 66,
      clearance: { leftCm: 5, rightCm: 5, topCm: 5, frontCm: 55, label: '两侧散热 5cm + 开门 55cm' },
      accentColor: '#F59E0B',
      notes: '经典两侧散热机型，机身 68cm 看似小于 72cm 凹槽，加上左右 5cm 散热后实际需要 78cm！',
    },
    {
      id: 'fridge-62',
      name: '美的 420L 零嵌超薄冰箱',
      brand: '美的 Midea',
      price: 3999,
      sourceTag: '天猫旗舰',
      category: 'fridge',
      widthCm: 62,
      heightCm: 178,
      depthCm: 60,
      clearance: { leftCm: 2, rightCm: 2, topCm: 3, frontCm: 50, label: '底部散热留缝 2cm + 开门 50cm' },
      accentColor: '#38BDF8',
      notes: '底部前置散热省出两侧空间，但机身右侧会压到冰箱专用 86 插座，需额外改超薄弯头插排。',
    },
    {
      id: 'fridge-52',
      name: '容声 318L 纤薄三门冰箱',
      brand: '容声 Ronshen',
      price: 2199,
      sourceTag: '拼多多百亿',
      category: 'fridge',
      widthCm: 52,
      heightCm: 172,
      depthCm: 56,
      clearance: { leftCm: 2, rightCm: 2, topCm: 5, frontCm: 48, label: '微缝散热 2cm + 开门 48cm' },
      accentColor: '#10B981',
      notes: '52cm 极窄机身完美贴左橱柜，彻底避让右侧 86 专用插座，A4 纸标定下稳妥放行。',
    },
  ];

  const balconyCandidates: CandidateProduct[] = [
    {
      id: 'washer-stack',
      name: '海尔双擎洗烘套装（叠放）',
      brand: '海尔 Haier',
      price: 6899,
      sourceTag: '京东自营',
      category: 'washer',
      widthCm: 60,
      heightCm: 170,
      depthCm: 60,
      clearance: { leftCm: 1, rightCm: 1, topCm: 2, frontCm: 50, label: '前门开启 50cm' },
      accentColor: '#F59E0B',
      notes: '10kg 洗+烘叠放高度达 170cm，直接正面封死 122cm 处防溅水 86 插座，必须改线或换单机。',
    },
    {
      id: 'washer-62',
      name: '小天鹅 12kg 宽体洗烘一体',
      brand: '小天鹅',
      price: 3199,
      sourceTag: '天猫旗舰',
      category: 'washer',
      widthCm: 62,
      heightCm: 85,
      depthCm: 60,
      clearance: { leftCm: 1, rightCm: 1, topCm: 2, frontCm: 48, label: '前门开启 48cm' },
      accentColor: '#38BDF8',
      notes: '85cm 机身轻松避开高位防溅插座，但 62cm 宽机身贴近右侧水龙头下水管，处于误差临界带。',
    },
    {
      id: 'washer-54',
      name: '松下 8kg 纤薄滚筒洗烘一体',
      brand: '松下 Panasonic',
      price: 2799,
      sourceTag: '京东自营',
      category: 'washer',
      widthCm: 54,
      heightCm: 84,
      depthCm: 49,
      clearance: { leftCm: 1, rightCm: 1, topCm: 2, frontCm: 45, label: '前门开启 45cm' },
      accentColor: '#10B981',
      notes: '超薄小阳台神器，上避防溅插座、右避洗衣机水阀与 PVC 下水管，两边均留足安全余量。',
    },
  ];

  return [
    {
      id: 'bedroom-desk',
      name: '卧室门后书桌位',
      shortName: '卧室书桌',
      tag: '86 开关标定 · 144cm 墙段',
      summary: '左侧内开门扇 + 右下 86 插座夹击，实测 140cm 电竞桌 vs 84cm 小书桌谁能无损放进。',
      imageUrl: bedroom.imageUrl,
      imageAspect: bedroom.aspect,
      refType: bedroom.refType,
      refQuad: bedroom.refQuad,
      refElevationCm: bedroom.refElevationCm,
      wallLeftNormX: bedroom.wallLeftNormX,
      wallRightNormX: bedroom.wallRightNormX,
      floorBaselineNormY: bedroom.floorBaselineNormY,
      depthExtrusionVec: bedroom.depthExtrusionVec,
      obstacles: bedroom.obstacles,
      candidates: bedroomCandidates,
      defaultActiveId: 'desk-140',
      defaultGhostId: 'desk-84',
    },
    {
      id: 'kitchen-fridge',
      name: '厨房 72cm 冰箱凹槽',
      shortName: '厨房冰箱',
      tag: 'A4 白纸高精度 · 72cm 槽位',
      summary: '墙面贴标准 A4 纸标定（误差仅 ±1.5cm），一眼看穿“冰箱标称宽度不含散热缝”隐形坑。',
      imageUrl: kitchen.imageUrl,
      imageAspect: kitchen.aspect,
      refType: kitchen.refType,
      refQuad: kitchen.refQuad,
      refElevationCm: kitchen.refElevationCm,
      wallLeftNormX: kitchen.wallLeftNormX,
      wallRightNormX: kitchen.wallRightNormX,
      floorBaselineNormY: kitchen.floorBaselineNormY,
      depthExtrusionVec: kitchen.depthExtrusionVec,
      obstacles: kitchen.obstacles,
      candidates: kitchenCandidates,
      defaultActiveId: 'fridge-68',
      defaultGhostId: 'fridge-52',
    },
    {
      id: 'balcony-washer',
      name: '阳台洗衣机拐角',
      shortName: '阳台洗衣机',
      tag: '防溅 86 插座 · 78cm 窄角',
      summary: '122cm 高位防溅插座 + 右侧水龙头与 PVC 下水管双重夹角，洗烘叠放套装直接翻车预警。',
      imageUrl: balcony.imageUrl,
      imageAspect: balcony.aspect,
      refType: balcony.refType,
      refQuad: balcony.refQuad,
      refElevationCm: balcony.refElevationCm,
      wallLeftNormX: balcony.wallLeftNormX,
      wallRightNormX: balcony.wallRightNormX,
      floorBaselineNormY: balcony.floorBaselineNormY,
      depthExtrusionVec: balcony.depthExtrusionVec,
      obstacles: balcony.obstacles,
      candidates: balconyCandidates,
      defaultActiveId: 'washer-stack',
      defaultGhostId: 'washer-54',
    },
  ];
}
