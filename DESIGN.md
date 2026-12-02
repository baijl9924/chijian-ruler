---
name: 尺间 · 实景尺寸试摆交底仪
description: Daylight Architectural Site-Acceptance Inspection Ledger — Prussian blueprint navy rail over cool studio drafting stone, framing real room photography with 1px CAD dimension lines and translucent vellum overlays.
colors:
  prussian-navy: "#17324D"
  prussian-hover: "#204468"
  ground-stone: "#F4F6F9"
  surface-paper: "#F9FAFC"
  surface-plate: "#FFFFFF"
  stage-recessed: "#E6EBF1"
  ink-primary: "#151D26"
  ink-secondary: "#4D5968"
  ink-muted: "#596676"
  line-hairline: "#D6DEE8"
  line-strong: "#BCC7D6"
  semantic-safe: "#147A52"
  tint-safe: "#EAF5EF"
  border-safe: "#B6DEC9"
  semantic-warn: "#A85E08"
  tint-warn: "#FDF5E6"
  border-warn: "#EBD1A0"
  semantic-clash: "#C23127"
  tint-clash: "#FDEEEC"
  border-clash: "#F1B9B4"
  semantic-clearance: "#1D5AE0"
  tint-clearance: "#EDF3FF"
typography:
  headline:
    fontFamily: "'HarmonyOS Sans SC', 'PingFang SC', 'Hiragino Sans GB', 'Noto Sans SC', 'Microsoft YaHei', system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: "0.02em"
  body:
    fontFamily: "'HarmonyOS Sans SC', 'PingFang SC', 'Hiragino Sans GB', 'Noto Sans SC', 'Microsoft YaHei', system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.65
    letterSpacing: "0em"
  measurement:
    fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.2
    fontFeature: '"tnum" 1'
rounded:
  sm: "6px"
  md: "10px"
  lg: "12px"
  sheet: "16px"
spacing:
  xs: "6px"
  sm: "10px"
  md: "14px"
  lg: "18px"
components:
  button-primary:
    backgroundColor: "{colors.prussian-navy}"
    textColor: "{colors.surface-plate}"
    rounded: "{rounded.lg}"
    padding: "10px 14px"
  button-primary-hover:
    backgroundColor: "{colors.prussian-hover}"
  button-secondary:
    backgroundColor: "{colors.surface-plate}"
    textColor: "{colors.prussian-navy}"
    rounded: "{rounded.lg}"
    padding: "10px 14px"
  header-rail:
    backgroundColor: "{colors.prussian-navy}"
    textColor: "{colors.surface-paper}"
    height: "52px"
---

## Overview

**尺间** adopts a daylight **Custom Cabinetry Site-Acceptance Inspection Ledger** visual world (`全屋定制现场交底单`). Rather than dressing a home-shopping spatial tool in a dark developer dashboard, the shell uses a crisp cool architectural drafting ground (`#F4F6F9` / `#E6EBF1`) anchored by a committed **Prussian Blueprint Navy (`#17324D`)** header and primary CTA, so warm sunlit interior photographs sit untinted inside a studio mat and immediately command attention.

## Colors

- **Structural Anchor**: Prussian Navy (`#17324D`, hover `#204468`) owns the 52px top rail, active segmented toggles, focus outlines, and primary actions.
- **Drafting Surfaces**: Cool architectural stone (`#F4F6F9`) for the ledger sidebar, bright drafting paper (`#F9FAFC`) for inspection headers and sheets, recessed light-table surround (`#E6EBF1`) behind the photo plate, pure studio white (`#FFFFFF`) for the photo mat and active candidate row, divided cleanly by `1px` hairlines (`#D6DEE8`).
- **Semantic Drafting Inks**:
  - **Safe (`#147A52` / `#EAF5EF`)**: Pass stamp, Ghost PK comparison wireframe, and comfortable wall/obstacle margins.
  - **Borderline / Uncertainty (`#A85E08` / `#FDF5E6`)**: Honest `±cm` physical confidence stipple band and caution warnings.
  - **Collision (`#C23127` / `#FDEEEC`)**: Hard wall overflow and diagonal 45° hatched obstacle clashes.
  - **Hidden Clearance (`#1D5AE0` / `#EDF3FF`)**: Diagonal hatched fridge cooling seams, front operational aprons, and 4-corner calibration controls.

## Typography

- **Chinese UI & Editorial Voice**: `'HarmonyOS Sans SC', 'PingFang SC', 'Hiragino Sans GB', 'Noto Sans SC', 'Microsoft YaHei', system-ui, sans-serif` with strict W3C CLREQ baseline (`line-break: strict`, `word-break: normal`, `text-wrap: balance` on headings, `text-wrap: pretty` on body tips, zero negative tracking on Chinese headlines).
- **Measurement & Dimension Readouts**: Self-hosted variable `JetBrains Mono` (`src/assets/fonts/jetbrains-mono-latin*.woff2`) with `font-variant-numeric: tabular-nums` on every cm value, score, and price so dragged coordinates never jitter horizontally.

## Layout

- **Desktop (`≥ 1024px`)**: Full-viewport `100dvh` 2-column architectural workbench — 52px Prussian top rail with direct 1-tap room tabs, left 68% light-table canvas plate (with non-overlapping sub-toolbar above the photograph), right 392px inspection ledger sidebar.
- **Mobile (`< 1024px`)**: Full-bleed vertical stack — compact 52px header with room switcher pill, upper live photographic plate with above-frame optical toolbar, thumb-reachable bottom verdict stamp + horizontal candidate rail + dual action bar.

## Elevation & Depth

- Elevation is declared once per surface: crisp `1px` architectural hairlines (`#D6DEE8`) separate regions on the workbench; soft directional offset shadows (`0 8px 22px rgba(28, 27, 25, 0.12)`) are reserved exclusively for the mounted photographic plate mat, the 2.6× calibration magnifier loupe, floating toasts, and modal sheets.

## Shapes

- Radii stay disciplined (`6px` compact drafting controls, `10–12px` candidate rows and primary actions, `16px` modal sheets). No oversized pill clutter over photographs; canvas readouts use bare haloed drafting numerals and 1px CAD lines with 45° architectural ticks (`/`).

## Components

- **Canvas Plate (`SpatialViewport`)**: Untinted real room photograph framed by a 6px white studio mat and four subtle Prussian outer corner registration crosshairs (`+`). Uses fill-pattern semantic grammar: translucent solid vellum for body, 45° diagonal cobalt hatch for hidden clearances, ochre dotted stipple for `±cm` uncertainty, and crimson diagonal hatch for hit obstacles.
- **Inspection Ledger (`CandidateDock`)**: Top acceptance verdict banner + single-row 4-column hairline specification strip (`可用墙宽 | 含净空宽 | 最窄余量 | 物理误差`) + focus-quieted candidate rows (active row lifts to `#FFFFFF` with full `1px` `#17324D` border; no one-sided accent bars).
- **Interactive Sheets (`AddProductSheet`, `ComparisonVerdictSheet`, `RoomSwitcherSheet`)**: `@starting-style` drawer motion (`260ms cubic-bezier(0.32, 0.72, 0, 1)`), Escape-key dismissal, `overscroll-behavior: contain`, and 1-tap built-in sample e-commerce spec sheets for instant live AI vision testing.

## Do's and Don'ts

- **Do** keep the real room photograph untinted and unobstructed; keep utility controls on the top sub-toolbar above the plate.
- **Do** encode every collision/caution/safe state with icon + Chinese label + exact cm figure + fill pattern (never color alone).
- **Don't** add opaque dark pill stacks over the room photo, boxed 4-card KPI grids, one-sided left accent bars, or `transition: all`.
