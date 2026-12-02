# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary users**: Chinese urban renters, newlywed homebuyers, and solo dwellers shopping online (Taobao, JD, Pinduoduo, IKEA) for bulky furniture and appliances (desks, refrigerators, washing machines, cabinets) who fear ordering the wrong size and paying costly reverse-logistics return fees.
- **Secondary evaluators**: Judges and visitors at the Alipay "Agent Emergence Award 2026" (支付宝「智能体涌现奖」2026 — AI 消费新体验赛道) testing the mobile/desktop web app with zero login in under 60 seconds.

## Product Purpose

Let shoppers verify whether candidate furniture/appliances physically fit their real wall space — including hidden operational clearances (fridge cooling gaps, door swings, chair pullback) and wall obstacles (Chinese 86-type outlets, inward-opening doors, laundry faucets) — directly from a single room photo and e-commerce product screenshots, before placing an order.

Success means a first-time visitor immediately understands within 5 seconds whether a candidate fits or collides, compares multiple cross-platform candidates on the same wall, experiences real multimodal AI product-spec extraction without needing to hunt for screenshots, and trusts the honest physical uncertainty band (`±cm`).

## Positioning

Unlike single-platform 3D AR viewers (IKEA Place / Taobao 3D, which only work for select modeled SKUs and ignore outlets/clearances) or phone LiDAR tape apps (which require being physically in the room with a native app), **尺间 (Chijian)** works asynchronously from a single room photo with a household scale anchor (A4 paper / 86-type Chinese wall switch / door frame), combines 3×3 planar Homography with multimodal AI e-commerce screenshot parsing, highlights invisible clearance & obstacle clashes, overlays two candidates side-by-side (Ghost PK), and enforces an honest `±cm` error-band downgrade rather than faking millimeter precision.

## Operating Context

- Used in bright daytime indoor settings (standing by a wall taking a photo) or relaxed evening sofa/office browsing while comparing Taobao/JD tabs on mobile or desktop.
- Evaluated both on desktop browsers and mobile viewports (including Alipay in-app WebView context).
- Requires zero account signup and instant interactive demonstration via realistic sample rooms and sample e-commerce product specs.

## Capabilities and Constraints

- **Implemented core engines (preserve intact)**:
  - 3×3 DLT planar Homography calibration (`src/engine/homography.ts`) supporting A4 (`21×29.7cm`, ±2.2%), Chinese 86-type switch (`8.6×8.6cm`, ±4.8%), and standard door (`85×205cm`, ±2.8%) with 4-corner alignment and 2.6× optical corner magnifier loupe.
  - Physical collision + hidden clearance + uncertainty-band engine (`src/engine/collisionEngine.ts`) with 1cm-step auto-avoid optimal placement and multi-candidate PK ranking.
  - Multimodal AI vision extraction (`src/engine/visionService.ts`) via server-side proxy (`server.py`, OpenCode Go `minimax-m3.1-flash`) + instant offline Chinese text parser.
  - High-resolution PNG decision sheet export (`src/utils/verdictPoster.ts`).
- **Constraints**:
  - Live deployment runs on `0.0.0.0:8081` alongside unaffected sibling service on `:8080`.
  - API keys stay strictly in gitignored `.env.server`; never exposed to client bundle or GitHub.
  - Must avoid medical/financial/legal definitive claims; always state `±cm` single-photo uncertainty honestly.
  - Built-in sample rooms must use genuinely realistic, high-resolution interior room photography (eliminating flat procedural Canvas 2D clip-art rooms).

## Brand Commitments

- **Product name**: 尺间（副标：实景尺寸试摆仪 / 86 开关标定）
- **Incumbent anti-reference (explicitly rejected by user)**: Generic dark-mode "AI admin dashboard" shell (`#090B0E` gray cards + neon amber buttons + stacked opaque pill badges) and flat synthetic Canvas-drawn room backgrounds.
- **Desired standing**: Refined, trustworthy architectural & home-living product feel appropriate for real interior decision-making and Alipay 2026 contest presentation.

## Evidence on Hand

- Working React 18 + TypeScript + Vite + Tailwind CSS codebase in `/home/ai-hacks/chijian-ruler`.
- Verified mathematical & collision test suite passing 100% (`< 1e-4 cm` DLT homography round-trip).
- Verified live server proxy (`minimax-m3.1-flash`) responding 200 OK.
- **Asset gap to resolve**: Replace the 3 procedural Canvas 2D room scenes (`bedroom-desk`, `kitchen-fridge`, `balcony-washer`) with genuine photorealistic high-resolution interior room images, and provide built-in e-commerce detail sample cards so evaluators can trigger live AI spec extraction in one tap.

## Product Principles

1. **The room photograph is the hero**: Never bury the real room under opaque badges, heavy chrome, or gloomy dark-dashboard widgets.
2. **Honest physical precision**: Always surface the `±cm` confidence envelope and downgrade tight gaps to borderline warnings instead of feigning laser perfection.
3. **Zero-friction comparison**: Let users compare 2–3 cross-platform products on the exact same wall with one tap and export a clear decision sheet for partners/family.
4. **Show AI value immediately**: Make multimodal product-detail parsing and room analysis effortless to try even if the evaluator has no screenshot handy on their phone.

## Accessibility & Inclusion

- WCAG AA contrast (≥ 4.5:1 body text, ≥ 3:1 large text and active UI controls).
- Full keyboard focus visibility, `Escape` modal dismissal, proper `lang="zh-CN"` CLREQ Chinese typography rules, and `prefers-reduced-motion` support.
- Meaning never conveyed by color alone (every safe / borderline / collision state carries clear icon + Chinese label + exact cm figure).
