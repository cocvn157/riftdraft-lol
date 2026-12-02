import { CHAMPIONS, getChampionById } from '../data/champions';
import {
  Champion,
  CompProfile,
  DraftSlot,
  DraftStep,
  MatchSeries,
  RecommendationItem,
  Role,
  Side,
} from '../types/lol';
import { flexPickEntropy } from './statistics';

/**
 * Official 20-step competitive LoL tournament draft order:
 * Phase 1 Bans: B1, R1, B2, R2, B3, R3
 * Phase 1 Picks: B1, R1, R2, B2, B3, R3
 * Phase 2 Bans: R4, B4, R5, B5
 * Phase 2 Picks: R4, B4, B5, R5
 */
export const DRAFT_STEPS: DraftStep[] = [
  { stepIndex: 0, side: 'BLUE', action: 'BAN', phase: 1, slotOrder: 1, label: 'Blue Ban 1' },
  { stepIndex: 1, side: 'RED', action: 'BAN', phase: 1, slotOrder: 1, label: 'Red Ban 1' },
  { stepIndex: 2, side: 'BLUE', action: 'BAN', phase: 1, slotOrder: 2, label: 'Blue Ban 2' },
  { stepIndex: 3, side: 'RED', action: 'BAN', phase: 1, slotOrder: 2, label: 'Red Ban 2' },
  { stepIndex: 4, side: 'BLUE', action: 'BAN', phase: 1, slotOrder: 3, label: 'Blue Ban 3' },
  { stepIndex: 5, side: 'RED', action: 'BAN', phase: 1, slotOrder: 3, label: 'Red Ban 3' },

  { stepIndex: 6, side: 'BLUE', action: 'PICK', phase: 1, slotOrder: 1, label: 'Blue Pick 1' },
  { stepIndex: 7, side: 'RED', action: 'PICK', phase: 1, slotOrder: 1, label: 'Red Pick 1' },
  { stepIndex: 8, side: 'RED', action: 'PICK', phase: 1, slotOrder: 2, label: 'Red Pick 2' },
  { stepIndex: 9, side: 'BLUE', action: 'PICK', phase: 1, slotOrder: 2, label: 'Blue Pick 2' },
  { stepIndex: 10, side: 'BLUE', action: 'PICK', phase: 1, slotOrder: 3, label: 'Blue Pick 3' },
  { stepIndex: 11, side: 'RED', action: 'PICK', phase: 1, slotOrder: 3, label: 'Red Pick 3' },

  { stepIndex: 12, side: 'RED', action: 'BAN', phase: 2, slotOrder: 4, label: 'Red Ban 4' },
  { stepIndex: 13, side: 'BLUE', action: 'BAN', phase: 2, slotOrder: 4, label: 'Blue Ban 4' },
  { stepIndex: 14, side: 'RED', action: 'BAN', phase: 2, slotOrder: 5, label: 'Red Ban 5' },
  { stepIndex: 15, side: 'BLUE', action: 'BAN', phase: 2, slotOrder: 5, label: 'Blue Ban 5' },

  { stepIndex: 16, side: 'RED', action: 'PICK', phase: 2, slotOrder: 4, label: 'Red Pick 4' },
  { stepIndex: 17, side: 'BLUE', action: 'PICK', phase: 2, slotOrder: 4, label: 'Blue Pick 4' },
  { stepIndex: 18, side: 'BLUE', action: 'PICK', phase: 2, slotOrder: 5, label: 'Blue Pick 5' },
  { stepIndex: 19, side: 'RED', action: 'PICK', phase: 2, slotOrder: 5, label: 'Red Pick 5' },
];

export interface FearlessDraftState {
  seriesId: string;
  gameNumber: number;
  maxGames: number;
  blueTeam: string;
  redTeam: string;
  fearlessLockedIds: string[];
  slots: DraftSlot[];
  cursor: number; // 0..20 (20 = draft complete)
  history: number[]; // stepIndices applied in chronological order
}

export interface DraftActionResult {
  ok: boolean;
  state: FearlessDraftState;
  error?: string;
}

/**
 * Computes cumulative Fearless Draft carryover locks from Games 1..(gameNumber - 1).
 */
export function computeFearlessLocks(
  series: MatchSeries,
  gameNumber: number,
  extraSessionLocks: string[] = []
): string[] {
  const locked = new Set<string>();
  for (const game of series.games) {
    if (game.gameNumber < gameNumber) {
      for (const pick of game.bluePicks) locked.add(pick.championId);
      for (const pick of game.redPicks) locked.add(pick.championId);
    }
  }
  for (const id of extraSessionLocks) {
    locked.add(id);
  }
  return Array.from(locked);
}

export function createEmptySlots(): DraftSlot[] {
  return DRAFT_STEPS.map((step) => ({
    stepIndex: step.stepIndex,
    side: step.side,
    action: step.action,
    phase: step.phase,
    slotOrder: step.slotOrder,
    championId: null,
  }));
}

export function createDraftState(
  series: MatchSeries,
  gameNumber: number,
  extraSessionLocks: string[] = []
): FearlessDraftState {
  const game = series.games.find((g) => g.gameNumber === gameNumber) ?? series.games[0];
  return {
    seriesId: series.id,
    gameNumber,
    maxGames: 5,
    blueTeam: game?.blueTeam ?? series.blueTeamCode,
    redTeam: game?.redTeam ?? series.redTeamCode,
    fearlessLockedIds: computeFearlessLocks(series, gameNumber, extraSessionLocks),
    slots: createEmptySlots(),
    cursor: 0,
    history: [],
  };
}

/**
 * Populates a FearlessDraftState with the historical 10 bans + 10 picks from a recorded game.
 */
export function loadHistoricalDraftState(
  series: MatchSeries,
  gameNumber: number
): FearlessDraftState {
  const base = createDraftState(series, gameNumber);
  const game = series.games.find((g) => g.gameNumber === gameNumber);
  if (!game) return base;

  let current = base;
  for (const step of DRAFT_STEPS) {
    let championId: string | undefined;
    if (step.action === 'BAN') {
      championId =
        step.side === 'BLUE'
          ? game.blueBans[step.slotOrder - 1]
          : game.redBans[step.slotOrder - 1];
    } else {
      championId =
        step.side === 'BLUE'
          ? game.bluePicks[step.slotOrder - 1]?.championId
          : game.redPicks[step.slotOrder - 1]?.championId;
    }

    if (!championId) break;
    const res = applyDraftAction(current, championId);
    if (!res.ok) break;
    current = res.state;
  }

  return current;
}

export function getUsedChampionIds(state: FearlessDraftState): Set<string> {
  const used = new Set<string>();
  for (const slot of state.slots) {
    if (slot.championId) used.add(slot.championId);
  }
  return used;
}

export function getSideSlots(
  state: FearlessDraftState,
  side: Side,
  action: 'BAN' | 'PICK'
): DraftSlot[] {
  return state.slots
    .filter((s) => s.side === side && s.action === action)
    .sort((a, b) => a.slotOrder - b.slotOrder);
}

/**
 * Applies a single ban or pick to the active draft cursor.
 * Strictly forbids Fearless-locked champions, duplicate bans/picks, or out-of-order writes.
 */
export function applyDraftAction(
  state: FearlessDraftState,
  championId: string
): DraftActionResult {
  if (state.cursor >= DRAFT_STEPS.length) {
    return {
      ok: false,
      state,
      error: 'Draft is already complete (20/20 steps locked).',
    };
  }

  const champ = getChampionById(championId);
  if (!champ) {
    return {
      ok: false,
      state,
      error: `Unknown champion ID: "${championId}".`,
    };
  }

  if (state.fearlessLockedIds.includes(championId)) {
    return {
      ok: false,
      state,
      error: `${champ.name} is Fearless-locked from an earlier game in this series.`,
    };
  }

  const used = getUsedChampionIds(state);
  if (used.has(championId)) {
    return {
      ok: false,
      state,
      error: `${champ.name} is already banned or picked in Game ${state.gameNumber}.`,
    };
  }

  const nextSlots = state.slots.map((slot, idx) =>
    idx === state.cursor ? { ...slot, championId } : slot
  );

  return {
    ok: true,
    state: {
      ...state,
      slots: nextSlots,
      cursor: state.cursor + 1,
      history: [...state.history, state.cursor],
    },
  };
}

export function undoDraftAction(state: FearlessDraftState): FearlessDraftState {
  if (state.cursor <= 0) return state;
  const targetIndex = state.cursor - 1;
  const nextSlots = state.slots.map((slot, idx) =>
    idx === targetIndex ? { ...slot, championId: null } : slot
  );
  return {
    ...state,
    slots: nextSlots,
    cursor: targetIndex,
    history: state.history.slice(0, -1),
  };
}

export function resetDraftState(state: FearlessDraftState): FearlessDraftState {
  return {
    ...state,
    slots: createEmptySlots(),
    cursor: 0,
    history: [],
  };
}

/**
 * Advances to Game N+1 in the Bo5 while carrying over all picked champions
 * from the current draft board into the new Fearless Lock set.
 */
export function advanceToNextGame(
  series: MatchSeries,
  currentState: FearlessDraftState
): FearlessDraftState {
  const nextGameNumber = Math.min(currentState.maxGames, currentState.gameNumber + 1);
  if (nextGameNumber === currentState.gameNumber) {
    return currentState;
  }

  const currentPicks = currentState.slots
    .filter((s) => s.action === 'PICK' && s.championId !== null)
    .map((s) => s.championId as string);

  const carriedLocks = Array.from(
    new Set([...currentState.fearlessLockedIds, ...currentPicks])
  );

  const nextGameMeta = series.games.find((g) => g.gameNumber === nextGameNumber);
  // Alternate side selection if no explicit game entry exists
  const swappedBlue = nextGameMeta?.blueTeam ?? currentState.redTeam;
  const swappedRed = nextGameMeta?.redTeam ?? currentState.blueTeam;

  return {
    seriesId: series.id,
    gameNumber: nextGameNumber,
    maxGames: currentState.maxGames,
    blueTeam: swappedBlue,
    redTeam: swappedRed,
    fearlessLockedIds: carriedLocks,
    slots: createEmptySlots(),
    cursor: 0,
    history: [],
  };
}

function avgMetric(champs: Champion[], key: keyof Champion): number {
  if (champs.length === 0) return 0;
  const sum = champs.reduce((acc, c) => acc + Number(c[key]), 0);
  return Number((sum / champs.length).toFixed(1));
}

export function evaluateSideComp(side: Side, championIds: string[]): CompProfile {
  const champs = championIds
    .map((id) => getChampionById(id))
    .filter((c): c is Champion => Boolean(c));

  let adCount = 0;
  let apCount = 0;
  let hybridOrUtilCount = 0;

  for (const c of champs) {
    if (c.damageType === 'AD') adCount += 1;
    else if (c.damageType === 'AP') apCount += 1;
    else hybridOrUtilCount += 1;
  }

  let damageBalanceScore = 5;
  if (champs.length > 0) {
    const hasAd = adCount > 0 || hybridOrUtilCount > 0;
    const hasAp = apCount > 0 || hybridOrUtilCount > 0;
    if (hasAd && hasAp) {
      const diff = Math.abs(adCount - apCount);
      damageBalanceScore = Math.max(4, 10 - diff * 1.5);
    } else {
      damageBalanceScore = 3;
    }
  }

  return {
    side,
    engage: avgMetric(champs, 'engage'),
    frontline: avgMetric(champs, 'frontline'),
    poke: avgMetric(champs, 'poke'),
    objectiveBurn: avgMetric(champs, 'objectiveBurn'),
    earlyPower: avgMetric(champs, 'earlyPower'),
    midPower: avgMetric(champs, 'midPower'),
    latePower: avgMetric(champs, 'latePower'),
    adCount,
    apCount,
    hybridOrUtilCount,
    damageBalanceScore: Number(damageBalanceScore.toFixed(1)),
  };
}

export function evaluateCompProfiles(
  bluePickIds: string[],
  redPickIds: string[]
): { blue: CompProfile; red: CompProfile } {
  return {
    blue: evaluateSideComp('BLUE', bluePickIds),
    red: evaluateSideComp('RED', redPickIds),
  };
}

function inferMissingRoles(pickedIds: string[]): Role[] {
  const allRoles: Role[] = ['TOP', 'JGL', 'MID', 'BOT', 'SUP'];
  const covered = new Set<Role>();
  for (const id of pickedIds) {
    const champ = getChampionById(id);
    if (!champ) continue;
    const target = champ.roles.find((r) => !covered.has(r)) ?? champ.primaryRole;
    covered.add(target);
  }
  return allRoles.filter((r) => !covered.has(r));
}

/**
 * Deterministic coach draft recommender for the active ban/pick cursor.
 * Ranks unlocked, unused champions by win-delta, opponent pool pinch impact,
 * multi-role flex value, and comp synergy/counter fit.
 */
export function recommendDraftOptions(
  state: FearlessDraftState,
  opponentPoolIds: string[] = [],
  limit = 6
): RecommendationItem[] {
  if (state.cursor >= DRAFT_STEPS.length) return [];

  const step = DRAFT_STEPS[state.cursor];
  const lockSet = new Set(state.fearlessLockedIds);
  const usedSet = getUsedChampionIds(state);
  const opponentPoolSet = new Set(opponentPoolIds);

  const allies = getSideSlots(state, step.side, 'PICK')
    .map((s) => s.championId)
    .filter((id): id is string => Boolean(id));
  const enemies = getSideSlots(state, step.side === 'BLUE' ? 'RED' : 'BLUE', 'PICK')
    .map((s) => s.championId)
    .filter((id): id is string => Boolean(id));

  const missingAllyRoles = inferMissingRoles(allies);
  const missingEnemyRoles = inferMissingRoles(enemies);
  const allyChamps = allies
    .map((id) => getChampionById(id))
    .filter((c): c is Champion => Boolean(c));

  const allyHasAp = allyChamps.some((c) => c.damageType === 'AP');
  const allyHasAd = allyChamps.some((c) => c.damageType === 'AD');
  const allyFrontlineAvg = avgMetric(allyChamps, 'frontline');

  const candidates = CHAMPIONS.filter(
    (c) => !lockSet.has(c.id) && !usedSet.has(c.id)
  );

  const scored: RecommendationItem[] = candidates.map((champ) => {
    const roleCounts: Partial<Record<Role, number>> = {};
    champ.roles.forEach((r, idx) => {
      roleCounts[r] = idx === 0 ? 3 : 1.5;
    });
    const entropy = flexPickEntropy(roleCounts);
    const flexBonus = Number((entropy * 2.2).toFixed(2));

    let synergyHits = 0;
    for (const allyId of allies) {
      const ally = getChampionById(allyId);
      if (champ.synergies.includes(allyId) || ally?.synergies.includes(champ.id)) {
        synergyHits += 1;
      }
    }
    const synergyDelta = Number((synergyHits * 1.4).toFixed(2));

    let counterHits = 0;
    for (const enemyId of enemies) {
      if (champ.counters.includes(enemyId)) counterHits += 1;
    }

    const inOpponentComfort = opponentPoolSet.has(champ.id);
    const pinchImpact = Number(
      (
        (inOpponentComfort ? 2.4 : 0.4) +
        (state.fearlessLockedIds.length >= 20 ? 1.1 : 0)
      ).toFixed(2)
    );

    if (step.action === 'BAN') {
      const targetRoleFit = champ.roles.some((r) => missingEnemyRoles.includes(r))
        ? 1.5
        : 0.3;
      const metaThreat = (champ.baseWinRate - 0.5) * 80;
      const counterThreat = allies.filter((a) => champ.counters.includes(a)).length * 1.8;
      const totalScore = Number(
        (metaThreat + pinchImpact * 1.6 + flexBonus + targetRoleFit + counterThreat).toFixed(2)
      );
      const winDeltaPct = Number(Math.min(4.8, Math.max(0.6, totalScore * 0.42)).toFixed(1));

      const reasonParts: string[] = [];
      if (inOpponentComfort) reasonParts.push('targets opponent comfort pool');
      if (counterThreat > 0) reasonParts.push('protects drafted core');
      if (champ.roles.length > 1) reasonParts.push(`denies ${champ.roles.join('/')} flex`);
      if (reasonParts.length === 0) reasonParts.push('high-priority meta threat in current Fearless pool');

      return {
        championId: champ.id,
        name: champ.name,
        primaryRole: champ.primaryRole,
        roles: champ.roles,
        score: totalScore,
        winDeltaPct,
        pinchImpact,
        flexBonus,
        synergyDelta,
        rationale: `Ban ${champ.name}: ${reasonParts.join('; ')}.`,
      };
    }

    // PICK mode
    const fillsRole = champ.roles.some((r) => missingAllyRoles.includes(r));
    if (!fillsRole && missingAllyRoles.length > 0) {
      return {
        championId: champ.id,
        name: champ.name,
        primaryRole: champ.primaryRole,
        roles: champ.roles,
        score: -10,
        winDeltaPct: -1.5,
        pinchImpact: 0,
        flexBonus: 0,
        synergyDelta: 0,
        rationale: `Role conflict: ${champ.roles.join('/')} already covered in draft.`,
      };
    }

    let damageFit = 0;
    if (allies.length >= 2) {
      if (!allyHasAp && champ.damageType === 'AP') damageFit = 1.6;
      if (!allyHasAd && champ.damageType === 'AD') damageFit = 1.6;
    }

    const frontlineNeed =
      allies.length >= 2 && allyFrontlineAvg < 4 && champ.frontline >= 7 ? 1.5 : 0;

    const metaBonus = (champ.baseWinRate - 0.5) * 90;
    const totalScore = Number(
      (
        metaBonus +
        synergyDelta +
        flexBonus +
        counterHits * 1.5 +
        damageFit +
        frontlineNeed +
        pinchImpact * 0.5
      ).toFixed(2)
    );
    const winDeltaPct = Number(Math.min(5.4, Math.max(0.5, totalScore * 0.45)).toFixed(1));

    const reasonParts: string[] = [];
    if (synergyHits > 0) reasonParts.push(`synergizes with ${allies.length} drafted ally core`);
    if (counterHits > 0) reasonParts.push(`counters ${counterHits} enemy pick(s)`);
    if (damageFit > 0) reasonParts.push(`balances ${champ.damageType} damage profile`);
    if (frontlineNeed > 0) reasonParts.push('adds primary frontline engage');
    if (champ.roles.length > 1) reasonParts.push(`preserves ${champ.roles.join('/')} flex`);
    if (reasonParts.length === 0) reasonParts.push(`strong ${champ.primaryRole} value in unlocked pool`);

    return {
      championId: champ.id,
      name: champ.name,
      primaryRole: champ.primaryRole,
      roles: champ.roles,
      score: totalScore,
      winDeltaPct,
      pinchImpact,
      flexBonus,
      synergyDelta,
      rationale: `${champ.name} (${champ.primaryRole}): ${reasonParts.join(', ')}.`,
    };
  });

  return scored
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .slice(0, limit);
}
