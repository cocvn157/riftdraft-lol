# RiftDraft Pro — Cloud9 Fearless Draft & Macro Scouting System

Built for **Cloud9 × JetBrains: Sky's The Limit Hackathon 2026** (Category 2: League of Legends Macro Scouting & Fearless Draft Management).

## Key Capabilities
1. **Fearless Draft Room (`src/engine/fearlessDraft.ts`)**
   - Full 20-step competitive Bo3/Bo5 draft state machine (`6` P1 Bans -> `6` P1 Picks -> `4` P2 Bans -> `4` P2 Picks).
   - Automatic cumulative Fearless Carryover Locks from Games `1..(N-1)` with strict rejection of locked or duplicate champions.
   - Real-time **Coach Draft Recommender** scoring unlocked candidates by win delta, opponent pool pinch impact, Shannon flex-pick entropy, and comp synergy.
   - Live Composition Profile comparison and **Early / Mid / Late Power-Spike SVG Chart**.

2. **Rift Macro Replay (`src/components/RiftMacroView.tsx`)**
   - Interactive Summoner's Rift 2D SVG map (`600×600` coordinate system) with scrubbable `0:00 -> 32:00` timeline playback (`Play/Pause`, `1x/2x`).
   - Toggleable layers for **Jungle Pathing**, **Vision Zones**, and **Objective Timings** (Voidgrubs, Dragons, Rift Herald, Atakhan, Baron Nashor) synchronized with the **Gold Differential Timeline**.

3. **Scouting, GRID/CSV Importer & SHA-256 Draft Book (`src/engine/statistics.ts`, `src/engine/telemetryImporter.ts`, `src/engine/integrity.ts`)**
   - **Fearless Pinch Simulator**: models opponent pool collapse and win-rate drop using exact **95% Wilson score confidence intervals** and **Shannon flex-pick entropy** under Fearless locks + up to 3 target bans, with clickable game citations.
   - **Unified Telemetry Importer**: validates GRID `seriesState` JSON, `grid-lol-v1` JSON, and Tactical Scrim CSV with line/column diagnostics and Fearless invariant enforcement.
   - **FIPS 180-4 SHA-256 Signed Draft Book**: exports Coach Draft Books in Markdown and verifiable JSON with a built-in live tamper verification drill.

## Tech Stack
- React 19 + TypeScript 5.7 (`strict: true`) + Vite 6 (`base: './'`)
- Vitest 3 + React Testing Library 16 + Lucide React

## Live Links
- **Live App:** https://cocvn157.github.io/riftdraft-lol/
- **Demo Video:** https://cdn.jsdelivr.net/gh/cocvn157/riftdraft-lol@c8d8ca33a362be4079c019ceb3331b357d703003/riftdraft-lol-demo.mp4

## Commands
```bash
npm install
npx tsc --noEmit
npm test -- --run
npm run build
```
