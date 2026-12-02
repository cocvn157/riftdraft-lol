# Devpost Submission — RiftDraft Pro

## Category & Track
- **Primary Category:** Category 2 — League of Legends Macro Scouting & Fearless Draft Management System (`$6,000` 1st / `$2,000` 2nd)
- **Bonus Track:** JetBrains AI & WebStorm Bonus (`$1,000`)

## Elevator Pitch
**RiftDraft Pro** is a deterministic Fearless Draft war room, Summoner's Rift macro replay board, and opponent pool pinch simulator built for Cloud9 coaching staff ahead of Game 4–5 Bo5 pressure situations.

## Inspiration & Problem
Modern pro League of Legends Bo5 series under **Fearless Draft** lock out 20–40 champions by Games 3–5. Coaches have less than 60 seconds between picks to track carryover locks, spot opponent comfort-pool collapse, evaluate AP/AD & Early/Mid/Late composition curves, and review opponent jungle pathing around Voidgrubs, Atakhan, and Baron. Spreadsheets and static match logs break down when 40 champions vanish from the board.

## What RiftDraft Pro Does
1. **20-Step Fearless Draft State Machine**: Enforces official tournament draft order, tracks cumulative locks across Games 1–5 (`computeFearlessLocks`, `advanceToNextGame`), rejects illegal picks/bans, and recommends optimal unlocked picks/bans with transparent win-delta and synergy/flex rationales.
2. **Summoner's Rift 2D Macro Replay**: Synchronizes jungle pathing trails, ward vision zones, objective swings (Voidgrubs, Dragon, Herald, Atakhan, Baron), and the Gold-Diff curve on a scrubbable `0:00–32:00` timeline.
3. **Fearless Pinch Simulator (95% Wilson CI & Shannon Entropy)**: Simulates up to 3 Phase-1 target bans on top of Fearless carryover locks to quantify opponent pool collapse (`%`) and projected win-rate degradation with exact binomial confidence intervals and clickable match citations.
4. **GRID / Scrim CSV Telemetry Validator & SHA-256 Draft Book**: Imports GRID `seriesState` JSON or Scrim CSV with line-level diagnostics and signs exported Coach Draft Books using a pure-TypeScript FIPS 180-4 SHA-256 verifier.

## JetBrains WebStorm & Junie Workflow Story (`$1,000` Bonus)
- Configured reproducible JetBrains project metadata (`.idea/misc.xml`, `.idea/modules.xml`, `.idea/vcs.xml`, `.idea/riftdraft-lol.iml`) and one-click WebStorm run configurations (`Dev Server`, `Run Vitest Suite`) in `.idea/runConfigurations/`.
- Authored `.junie/guidelines.md` encoding pure-engine boundaries (`src/engine/` isolated from React DOM), Fearless Draft invariants, Wilson CI constraints, and verification commands so JetBrains Junie / WebStorm AI Assistant can safely refactor or extend draft heuristics and immediately validate with the Vitest suite.

## Built With
React 19, TypeScript 5.7, Vite 6, Vitest 3, React Testing Library, Lucide React, JetBrains WebStorm & Junie guidelines.

## Links
- **GitHub Repository:** https://github.com/cocvn157/riftdraft-lol
- **Live Interactive Demo (GitHub Pages):** https://cocvn157.github.io/riftdraft-lol/
- **HD Demo Video (Direct CDN):** https://cdn.jsdelivr.net/gh/cocvn157/riftdraft-lol@c8d8ca33a362be4079c019ceb3331b357d703003/riftdraft-lol-demo.mp4
