# 尺间 · 86 激光试摆仪 (Chijian Spatial Ruler)

> **拍带 A4 纸 / 86 开关的实景墙面 → 丢进淘宝/京东商品详情截图 → 实景等比 3D 拖拽 + 门扇/插座/散热缝碰撞预警 + 双品同屏叠影 PK。**

## 为什么做这个工具？

网购大件家具家电（书桌、冰箱、洗衣机、餐边柜）最大的退货坑，不是商品不好，而是**“标称宽度看起来塞得进，到货才发现盖死 86 插座 / 撞内开门 / 没算冰箱左右 5cm 散热缝”**。通用聊天 AI 无法直接从单张斜拍照片精确换算几何透视，更无法把 3 个候选商品同屏贴墙拖拽比对。

**尺间**把 **3×3 平面单应性透视矩阵 (DLT Homography)** 与 **多模态电商识图** 融合成一台暗房光学精密激光试摆仪：

- **4 角透视标定 + 2.6× 光学对角放大镜**：支持墙面贴标准 A4 纸（`21×29.7cm`，`±2.2%` 高精度）、中国通用 86 型插座面板（`8.6×8.6cm`，`±4.8%` 便捷标定）与标准室内门框（`85×205cm`，`±2.8%`），拖拽角点时自动在斜对角弹出 2.6× 十字准星放大镜，消除斜拍透视变形。
- **诚实物理误差带 (`±cm`)**：不装“100% 精准”，按参照物与像素占比动态计算物理误差带。当剩余边距落入误差临界区时，强制降级为 **🟡 临界高危** 并提醒卷尺复测或选窄一号。
- **商品详情截图 AI 提取 + 隐形净空补齐**：上传淘宝/京东/宜家商品详情图（或粘贴尺寸文本），自动换算 `mm / 米 -> cm`，并自动叠加隐形占位（普通冰箱左右 5cm 散热 + 55cm 开门、滚筒开门 48cm、书桌人体工学椅后撤 60cm）。
- **双品同屏叠影 PK + 一键避障 + 高清决策单 PNG**：把两个候选款以透明 3D 线框直接叠在同一个房间里看宽度差与安全余量，一键自动平移搜寻无碰撞黄金位置，并导出高清《实景试摆决策单》PNG 分享给家人或下单前留档。

## 技术架构

- **前端**：React 18 + TypeScript + Vite + Tailwind CSS + Retina Canvas 2D
- **核心引擎**：
  - `src/engine/homography.ts`：8 自由度高斯消元 DLT 单应矩阵求解、`worldToImage / imageToWorld` 双向映射、3D 家具投影盒、诚实物理误差模型
  - `src/engine/collisionEngine.ts`：墙界溢出、隐形净空、86 插座 / 内开门扇 / 阳台水阀碰撞判定、邻近障碍误差降级与 `1cm` 步进全局最优避障搜索
  - `src/engine/visionService.ts`：多模态商品详情识图、房间照片初标定与零延迟离线中文尺寸文本解析
  - `src/utils/roomSceneRenderer.ts`：3D 针孔相机精确投影生成的 3 个高频翻车样板间（卧室门后书桌 / 厨房 72cm 冰箱凹槽 / 阳台洗衣机拐角）
  - `src/utils/verdictPoster.ts`：按需动态加载的高清蓝图风格 PNG 决策单生成器
- **后端代理 (`server.py`)**：Python 3 标准库 `ThreadingHTTPServer`，提供静态资源服务及 `/api/ai/status`、`/api/ai/chat/completions` 服务端反向代理（API Key 仅保存在服务端未追踪的 `.env.server` 中，不暴露到前端构建产物）。

## 本地运行

```bash
npm install
npm run dev
```

生产构建与服务端启动：

```bash
npm run build
# 配置环境变量（可选，用于开启内置服务端多模态识图代理）
cat > .env.server << 'EOF'
PORT=8081
OPENCODE_API_KEY=your_api_key_here
OPENCODE_BASE_URL=https://opencode.ai/inference/go/openai/v1
OPENCODE_MODEL=minimax-m3.1-flash
EOF
python3 server.py
```

访问 `http://localhost:8081/` 即可体验。
