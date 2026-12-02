import { describe, expect, it } from 'vitest';
import { CHAMPIONS, getChampionById } from '../data/champions';
import { MATCH_SERIES } from '../data/series';
import {
  DRAFT_STEPS,
  advanceToNextGame,
  applyDraftAction,
  computeFearlessLocks,
  createDraftState,
  evaluateCompProfiles,
  loadHistoricalDraftState,
  recommendDraftOptions,
  resetDraftState,
  undoDraftAction,
} from '../engine/fearlessDraft';

describe('Champion Roster & Series Dataset Integrity', () => {
  it('contains at least 40 champions including all core pro-meta staples', () => {
    expect(CHAMPIONS.length).toBeGreaterThanOrEqual(40);
    const requiredIds = [
      'jayce', 'ksante', 'rumble', 'gnar', 'ambessa', 'jax', 'renekton',
      'sejuani', 'vi', 'maokai', 'viego', 'skarner', 'leesin', 'xin', 'zyra',
      'azir', 'ori', 'corki', 'yone', 'ahri', 'syndra', 'taliyah', 'aurora', 'hwei',
      'varus', 'kaisa', 'kalista', 'ashe', 'ezreal', 'jhin', 'xayah', 'ziggs',
      'nautilus', 'rell', 'renata', 'alistar', 'leona', 'braum', 'rakan', 'poppy',
    ];
    for (const id of requiredIds) {
      expect(getChampionById(id)).toBeDefined();
    }
  });

  it('contains 3 Bo5 series totaling 14 games', () => {
    expect(MATCH_SERIES).toHaveLength(3);
    const totalGames = MATCH_SERIES.reduce((sum, s) => sum + s.games.length, 0);
    expect(totalGames).toBe(14);
  });

  it('enforces zero duplicate picked champions across different games of the same series', () => {
    for (const series of MATCH_SERIES) {
      const seenPicks = new Set<string>();
      for (const game of series.games) {
        expect(game.blueBans).toHaveLength(5);
        expect(game.redBans).toHaveLength(5);
        expect(game.bluePicks).toHaveLength(5);
        expect(game.redPicks).toHaveLength(5);

        const gameBans = [...game.blueBans, ...game.redBans];
        const gamePicks = [
          ...game.bluePicks.map((p) => p.championId),
          ...game.redPicks.map((p) => p.championId),
        ];

        // 10 unique bans and 10 unique picks within the game
        expect(new Set(gameBans).size).toBe(10);
        expect(new Set(gamePicks).size).toBe(10);

        // No ban overlaps with current game picks or prior Fearless-locked champs
        for (const banId of gameBans) {
          expect(getChampionById(banId)).toBeDefined();
          expect(gamePicks).not.toContain(banId);
          expect(seenPicks.has(banId)).toBe(false);
        }

        // No pick was already picked in an earlier game of the same series
        for (const pickId of gamePicks) {
          expect(getChampionById(pickId)).toBeDefined();
          expect(seenPicks.has(pickId)).toBe(false);
        }

        for (const pickId of gamePicks) {
          seenPicks.add(pickId);
        }
      }
    }
  });

  it('includes complete gold timeline, jungle pathing, wards, and objectives per game', () => {
    for (const series of MATCH_SERIES) {
      for (const game of series.games) {
        expect(game.goldTimeline.length).toBeGreaterThanOrEqual(5);
        expect(game.objectives.length).toBeGreaterThanOrEqual(6);
        expect(game.junglePath.length).toBeGreaterThanOrEqual(10);
        expect(game.wards.length).toBeGreaterThanOrEqual(3);
      }
    }
  });
});

describe('Fearless Draft 20-Step State Machine', () => {
  const c9Fly = MATCH_SERIES[0];

  it('computes cumulative Fearless locks 0, 10, 20, 30, 40 across Games 1..5', () => {
    expect(computeFearlessLocks(c9Fly, 1)).toHaveLength(0);
    expect(computeFearlessLocks(c9Fly, 2)).toHaveLength(10);
    expect(computeFearlessLocks(c9Fly, 3)).toHaveLength(20);
    expect(computeFearlessLocks(c9Fly, 4)).toHaveLength(30);
    expect(computeFearlessLocks(c9Fly, 5)).toHaveLength(40);
  });

  it('follows the official 20-step LoL pro draft sequence', () => {
    expect(DRAFT_STEPS).toHaveLength(20);
    // First 6 are Phase 1 bans alternating BLUE/RED
    expect(DRAFT_STEPS.slice(0, 6).every((s) => s.action === 'BAN' && s.phase === 1)).toBe(true);
    // Next 6 are Phase 1 picks (B-R-R-B-B-R)
    expect(DRAFT_STEPS.slice(6, 12).map((s) => s.side)).toEqual([
      'BLUE', 'RED', 'RED', 'BLUE', 'BLUE', 'RED',
    ]);
    // Next 4 are Phase 2 bans (R-B-R-B)
    expect(DRAFT_STEPS.slice(12, 16).map((s) => s.side)).toEqual([
      'RED', 'BLUE', 'RED', 'BLUE',
    ]);
    // Final 4 are Phase 2 picks (R-B-B-R)
    expect(DRAFT_STEPS.slice(16, 20).map((s) => s.side)).toEqual([
      'RED', 'BLUE', 'BLUE', 'RED',
    ]);
  });

  it('loads all 20 steps of historical pro games cleanly', () => {
    for (const gameNum of [1, 2, 3, 4, 5]) {
      const state = loadHistoricalDraftState(c9Fly, gameNum);
      expect(state.cursor).toBe(20);
      expect(state.slots.every((s) => s.championId !== null)).toBe(true);
    }
  });

  it('rejects Fearless-locked champions in Game 2+', () => {
    const g2 = createDraftState(c9Fly, 2);
    // 'ksante' was picked in Game 1
    const attempt = applyDraftAction(g2, 'ksante');
    expect(attempt.ok).toBe(false);
    expect(attempt.error).toContain('Fearless-locked');
    expect(attempt.state.cursor).toBe(0);
  });

  it('rejects duplicate champion within the same game and unknown IDs', () => {
    const g1 = createDraftState(c9Fly, 1);
    const first = applyDraftAction(g1, 'jayce');
    expect(first.ok).toBe(true);

    const dup = applyDraftAction(first.state, 'jayce');
    expect(dup.ok).toBe(false);
    expect(dup.error).toContain('already banned or picked');

    const unknown = applyDraftAction(first.state, 'nonexistent');
    expect(unknown.ok).toBe(false);
  });

  it('supports undo, reset, and Game N -> N+1 carryover lock progression', () => {
    const g1 = createDraftState(c9Fly, 1);
    const s1 = applyDraftAction(g1, 'jayce').state;
    const s2 = applyDraftAction(s1, 'zyra').state;
    expect(s2.cursor).toBe(2);

    const undone = undoDraftAction(s2);
    expect(undone.cursor).toBe(1);
    expect(undone.slots[1].championId).toBeNull();

    const reset = resetDraftState(undone);
    expect(reset.cursor).toBe(0);
    expect(reset.slots.every((s) => s.championId === null)).toBe(true);

    // Load full G1 and advance to G2 -> 10 picks carried over
    const fullG1 = loadHistoricalDraftState(c9Fly, 1);
    const nextG2 = advanceToNextGame(c9Fly, fullG1);
    expect(nextG2.gameNumber).toBe(2);
    expect(nextG2.fearlessLockedIds).toHaveLength(10);
    expect(nextG2.cursor).toBe(0);
  });

  it('computes deterministic comp profiles and valid unlocked recommendations', () => {
    const g1 = loadHistoricalDraftState(c9Fly, 1);
    const blueIds = g1.slots
      .filter((s) => s.side === 'BLUE' && s.action === 'PICK')
      .map((s) => s.championId as string);
    const redIds = g1.slots
      .filter((s) => s.side === 'RED' && s.action === 'PICK')
      .map((s) => s.championId as string);

    const profiles = evaluateCompProfiles(blueIds, redIds);
    expect(profiles.blue.frontline).toBeGreaterThan(0);
    expect(profiles.blue.engage).toBeGreaterThan(0);
    expect(profiles.red.objectiveBurn).toBeGreaterThan(0);

    const g5Empty = createDraftState(c9Fly, 5);
    const recsA = recommendDraftOptions(g5Empty, ['skarner', 'vi', 'jarvan'], 5);
    const recsB = recommendDraftOptions(g5Empty, ['skarner', 'vi', 'jarvan'], 5);
    expect(recsA).toEqual(recsB);
    expect(recsA.length).toBeGreaterThan(0);
    for (const rec of recsA) {
      expect(g5Empty.fearlessLockedIds).not.toContain(rec.championId);
    }
  });
});
