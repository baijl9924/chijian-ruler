import { CandidateProduct, ProductCategory, ProductClearance, RoomScene } from '../types';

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
  '#17324D',
  '#1D5AE0',
  '#147A52',
  '#A85E08',
  '#C23127',
  '#475569',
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
  const aspect = 896 / 1200;

  // Scene 1: bedroom-desk.jpg (real 896x1200 photo)
  // Door right trim x=0.165, right wall corner x=0.885, floor baseboard y=0.816
  // Chinese 86-type outlet exact plate: x=0.660..0.703 (0.043), y=0.689..0.721 (0.0321)
  // Computed wall width = (0.720 / 0.043) * 8.6 = 144.0cm; outlet at x=99..107.6cm, y=25.5..34.1cm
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
      accentColor: '#C23127',
      notes: '双电机升降宽桌面，但放进 144cm 墙段会同时撞左侧内开门扇并盖死右下 86 插座。',
    },
    {
      id: 'desk-82',
      name: '源氏木语 82cm 白橡木书桌',
      brand: '源氏木语',
      price: 1080,
      sourceTag: '天猫旗舰',
      category: 'desk',
      widthCm: 82,
      heightCm: 75,
      depthCm: 56,
      clearance: { leftCm: 0, rightCm: 0, topCm: 0, frontCm: 55, label: '椅子后撤 55cm' },
      accentColor: '#A85E08',
      notes: '刚好卡在门扇净空与 86 插座之间（单侧间隙约 1cm），落入 86 开关标定误差带，建议卷尺复测。',
    },
    {
      id: 'desk-72',
      name: '林氏家居 72cm 小户型书桌',
      brand: '林氏家居',
      price: 529,
      sourceTag: '淘宝好价',
      category: 'desk',
      widthCm: 72,
      heightCm: 75,
      depthCm: 52,
      clearance: { leftCm: 0, rightCm: 0, topCm: 0, frontCm: 55, label: '椅子后撤 55cm' },
      accentColor: '#147A52',
      notes: '小卧室黄金尺寸，内开门完全敞开且右侧 86 插座插拔无阻，单侧富裕 +6cm 稳妥过审。',
    },
  ];

  // Scene 2: kitchen-fridge.jpg (real 896x1200 photo)
  // Left cabinet inner face x=0.340, right tiled corner x=0.692, floor baseline y=0.838
  // Taped white A4 sheet (21x29.7cm): x=0.461..0.567 (0.106), y=0.358..0.470 (0.112)
  // Computed alcove width = (0.352 / 0.106) * 21.0 = 69.7cm; outlet at x=48.7..57.3cm, y=22..30.6cm
  const kitchenCandidates: CandidateProduct[] = [
    {
      id: 'fridge-68',
      name: '海尔 460L 法式四门冰箱',
      brand: '海尔 Haier',
      price: 3499,
      sourceTag: '京东自营',
      category: 'fridge',
      widthCm: 68,
      heightCm: 176,
      depthCm: 64,
      clearance: { leftCm: 5, rightCm: 5, topCm: 5, frontCm: 55, label: '两侧散热 5cm + 开门 55cm' },
      accentColor: '#C23127',
      notes: '经典两侧散热款，标宽 68cm 看似塞得进 70cm 凹槽，加上左右散热缝实际要 78cm，且高度撞吊柜！',
    },
    {
      id: 'fridge-60',
      name: '美的 320L 零嵌超薄冰箱',
      brand: '美的 Midea',
      price: 3599,
      sourceTag: '天猫旗舰',
      category: 'fridge',
      widthCm: 60,
      heightCm: 150,
      depthCm: 58,
      clearance: { leftCm: 2, rightCm: 2, topCm: 3, frontCm: 50, label: '底部散热 2cm + 开门 50cm' },
      accentColor: '#A85E08',
      notes: '底部前置散热且 150cm 高度可进吊柜下方，但右侧机身会擦到 86 专用插座，需配超薄弯头插排。',
    },
    {
      id: 'fridge-44',
      name: '美菱 180L 超窄租房双门冰箱',
      brand: '美菱 Meiling',
      price: 1499,
      sourceTag: '拼多多百亿',
      category: 'fridge',
      widthCm: 44,
      heightCm: 142,
      depthCm: 49,
      clearance: { leftCm: 2, rightCm: 2, topCm: 4, frontCm: 44, label: '微缝散热 2cm + 开门 44cm' },
      accentColor: '#147A52',
      notes: '44cm 极窄机身贴左摆放，彻底避让右侧 86 插座且轻松钻进吊柜下方，A4 标定下稳妥放行。',
    },
  ];

  // Scene 3: balcony-washer.jpg (real 896x1200 photo)
  // Left tiled corner x=0.268, right tiled corner x=0.734, floor tile line y=0.806
  // White 86 square plate (8.6x8.6cm): x=0.476..0.530 (0.054), y=0.314..0.3543 (0.0403)
  // Computed niche width = (0.466 / 0.054) * 8.6 = 74.2cm; outlet at x=33.1..41.7, y=96.4..105; PVC/faucet x=64..74.2, y=0..56
  const balconyCandidates: CandidateProduct[] = [
    {
      id: 'washer-stack',
      name: '海尔双擎洗烘套装（叠放）',
      brand: '海尔 Haier',
      price: 6899,
      sourceTag: '京东自营',
      category: 'washer',
      widthCm: 60,
      heightCm: 168,
      depthCm: 58,
      clearance: { leftCm: 1, rightCm: 1, topCm: 2, frontCm: 48, label: '前门开启 48cm' },
      accentColor: '#C23127',
      notes: '洗+烘叠放高达 168cm，直接正面封死 96cm 高位防溅水 86 插座，必须改水电或换单机。',
    },
    {
      id: 'washer-595',
      name: '小天鹅 10kg 滚筒洗烘一体',
      brand: '小天鹅',
      price: 2999,
      sourceTag: '天猫旗舰',
      category: 'washer',
      widthCm: 59.5,
      heightCm: 85,
      depthCm: 56,
      clearance: { leftCm: 1, rightCm: 1, topCm: 2, frontCm: 48, label: '前门开启 48cm' },
      accentColor: '#A85E08',
      notes: '85cm 机身轻松避开高位防溅插座，但 59.5cm 宽机身距右侧 PVC 下水管仅剩约 2cm，落入误差临界带。',
    },
    {
      id: 'washer-52',
      name: '松下 8kg 纤薄窄体滚筒',
      brand: '松下 Panasonic',
      price: 2699,
      sourceTag: '京东自营',
      category: 'washer',
      widthCm: 52,
      heightCm: 84,
      depthCm: 48,
      clearance: { leftCm: 1, rightCm: 1, topCm: 2, frontCm: 45, label: '前门开启 45cm' },
      accentColor: '#147A52',
      notes: '小阳台救星：上避高位防溅 86 插座、右避水龙头与 PVC 下水立管，左右均留足安全余量。',
    },
  ];

  return [
    {
      id: 'bedroom-desk',
      name: '卧室门后书桌位',
      shortName: '卧室书桌',
      tag: '86 开关标定 · 约 144cm 墙段',
      summary: '左侧原木内开门 + 右下 86 五孔插座实景夹击，一拖即知 140cm 电竞桌 vs 72cm 小书桌能否无损落地。',
      imageUrl: './rooms/bedroom-desk.jpg',
      imageAspect: aspect,
      refType: 'switch86',
      refQuad: [
        { x: 0.66, y: 0.6889 },
        { x: 0.703, y: 0.6889 },
        { x: 0.703, y: 0.721 },
        { x: 0.66, y: 0.721 },
      ],
      refElevationCm: 25.5,
      wallLeftNormX: 0.165,
      wallRightNormX: 0.885,
      floorBaselineNormY: 0.816,
      depthExtrusionVec: { dxPerCm: -0.00045, dyPerCm: 0.00145 },
      obstacles: [
        {
          id: 'bd-outlet',
          kind: 'outlet',
          label: '右下 86 五孔插座',
          xCm: 99,
          yCm: 25.5,
          widthCm: 8.6,
          heightCm: 8.6,
          severity: 'block',
        },
        {
          id: 'bd-door',
          kind: 'door_swing',
          label: '左侧内开门扇净空',
          xCm: 0,
          yCm: 0,
          widthCm: 15,
          heightCm: 205,
          depthIntrusionCm: 75,
          severity: 'block',
        },
      ],
      candidates: bedroomCandidates,
      defaultActiveId: 'desk-140',
      defaultGhostId: 'desk-72',
    },
    {
      id: 'kitchen-fridge',
      name: '厨房 70cm 冰箱凹槽',
      shortName: '厨房冰箱',
      tag: 'A4 白纸高精度 · 约 70cm 槽位',
      summary: '凹槽墙面实贴标准 A4 纸标定（误差仅 ±1.5cm），直击“冰箱标称宽度不含散热缝 + 吊柜限高”双重隐形坑。',
      imageUrl: './rooms/kitchen-fridge.jpg',
      imageAspect: aspect,
      refType: 'a4',
      refQuad: [
        { x: 0.461, y: 0.358 },
        { x: 0.567, y: 0.358 },
        { x: 0.567, y: 0.47 },
        { x: 0.461, y: 0.47 },
      ],
      refElevationCm: 97.6,
      wallLeftNormX: 0.34,
      wallRightNormX: 0.692,
      floorBaselineNormY: 0.838,
      depthExtrusionVec: { dxPerCm: -0.00035, dyPerCm: 0.0015 },
      obstacles: [
        {
          id: 'kf-outlet',
          kind: 'outlet',
          label: '冰箱专用 86 插座',
          xCm: 48.7,
          yCm: 22,
          widthCm: 8.6,
          heightCm: 8.6,
          severity: 'warn',
        },
      ],
      candidates: kitchenCandidates,
      defaultActiveId: 'fridge-68',
      defaultGhostId: 'fridge-44',
    },
    {
      id: 'balcony-washer',
      name: '阳台洗衣机拐角',
      shortName: '阳台洗衣机',
      tag: '防溅 86 插座 · 约 74cm 窄槽',
      summary: '96cm 高位防溅水 86 插座 + 右侧洗衣机水阀与 PVC 下水立管实景，一眼揪出洗烘叠放翻车风险。',
      imageUrl: './rooms/balcony-washer.jpg',
      imageAspect: aspect,
      refType: 'switch86',
      refQuad: [
        { x: 0.476, y: 0.314 },
        { x: 0.53, y: 0.314 },
        { x: 0.53, y: 0.3543 },
        { x: 0.476, y: 0.3543 },
      ],
      refElevationCm: 96.4,
      wallLeftNormX: 0.268,
      wallRightNormX: 0.734,
      floorBaselineNormY: 0.806,
      depthExtrusionVec: { dxPerCm: -0.0003, dyPerCm: 0.00165 },
      obstacles: [
        {
          id: 'bw-faucet',
          kind: 'faucet',
          label: '右侧水龙头与 PVC 立管',
          xCm: 64,
          yCm: 0,
          widthCm: 10.2,
          heightCm: 58,
          severity: 'block',
        },
        {
          id: 'bw-outlet',
          kind: 'outlet',
          label: '高位防溅水 86 插座',
          xCm: 33.1,
          yCm: 96.4,
          widthCm: 8.6,
          heightCm: 17,
          severity: 'block',
        },
      ],
      candidates: balconyCandidates,
      defaultActiveId: 'washer-stack',
      defaultGhostId: 'washer-52',
    },
  ];
}
