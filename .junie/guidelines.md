# RiftDraft Pro — Junie Project Guidelines

## Architecture & Pure Engine Boundaries
- `src/types/lol.ts`: Strict TypeScript interfaces for champions, 20-step Fearless draft slots, macro timelines, Wilson confidence intervals, Fearless pinch reports, telemetry diagnostics, and signed draft books.
- `src/data/champions.ts` & `src/data/series.ts`: Immutable competitive LoL roster (65 champions across `TOP`, `JGL`, `MID`, `BOT`, `SUP`) and 3 Fearless Bo5 series (14 total games).
- `src/engine/`: Pure deterministic TypeScript modules with zero React/DOM imports:
  - `fearlessDraft.ts`: 20-step official Bo3/Bo5 Fearless Draft state machine, cumulative carryover locks across Games 1–5, composition profile evaluator, and deterministic coach recommender.
  - `statistics.ts`: Exact 95% Wilson score confidence intervals (`wilsonInterval`), Shannon flex-pick entropy (`flexPickEntropy`), and opponent pool collapse simulator (`computeFearlessPinch`).
  - `telemetryImporter.ts`: Strict schema validator & parser for GRID `seriesState` JSON, `grid-lol-v1` JSON, and Tactical Scrim CSV with line/column diagnostics and Fearless duplicate checks.
  - `integrity.ts`: Pure TypeScript FIPS 180-4 SHA-256 implementation (`sha256Hex`), Coach Draft Book Markdown generator, and tamper verification.
- `src/components/`: React 19 UI layer consuming pure engine functions.

## Critical Invariants
1. **Fearless Draft Integrity**: No champion picked in Games `1..(N-1)` of a Bo5 series may be picked or banned in Game `N`. Every game in `MATCH_SERIES` must contain 10 unique bans and 10 unique picks with zero cross-game pick repetition within the same series.
2. **20-Step Draft Order**: `6` Phase-1 Bans -> `6` Phase-1 Picks -> `4` Phase-2 Bans -> `4` Phase-2 Picks (`DRAFT_STEPS`).
3. **Wilson Score CI**: `wilsonInterval(wins, total, 1.96)` must always satisfy `0 <= lower <= rate <= upper <= 1` and return zeroed bounds when `total <= 0`.
4. **SVG Sizing**: All custom SVG charts and maps must declare explicit integer `width`, `height`, and `viewBox` attributes (never `height="auto"`).

## Verification Commands
Run inside `cloud9-riftdraft-lol/`:
- TypeScript check: `npx tsc --noEmit` (Windows PowerShell: `npx.cmd tsc --noEmit`)
- Test suite: `npm test -- --run` (Windows PowerShell: `npm.cmd test -- --run`)
- Production build: `npm run build` (Windows PowerShell: `npm.cmd run build`)
