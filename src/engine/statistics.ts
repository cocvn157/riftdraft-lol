import { getChampionById } from '../data/champions';
import {
  MatchSeries,
  PinchReport,
  PlayerChampionStat,
  Role,
  WilsonInterval,
} from '../types/lol';

/**
 * Exact 95% Wilson score confidence interval for binomial proportions.
 */
export function wilsonInterval(
  wins: number,
  total: number,
  z = 1.96
): WilsonInterval {
  if (total <= 0) {
    return { wins: 0, total: 0, rate: 0, lower: 0, upper: 0 };
  }
  const clampedWins = Math.max(0, Math.min(wins, total));
  const p = clampedWins / total;
  const z2 = z * z;
  const denom = 1 + z2 / total;
  const center = (p + z2 / (2 * total)) / denom;
  const margin =
    (z * Math.sqrt((p * (1 - p) + z2 / (4 * total)) / total)) / denom;

  return {
    wins: clampedWins,
    total,
    rate: Number(p.toFixed(4)),
    lower: Number(Math.max(0, center - margin).toFixed(4)),
    upper: Number(Math.min(1, center + margin).toFixed(4)),
  };
}

/**
 * Shannon entropy (in bits) of a champion's role appearance counts.
 * Higher entropy means stronger multi-role flex ambiguity in draft.
 */
export function flexPickEntropy(roleCounts: Partial<Record<Role, number>>): number {
  const counts = Object.values(roleCounts).filter(
    (v): v is number => typeof v === 'number' && v > 0
  );
  const total = counts.reduce((sum, v) => sum + v, 0);
  if (total <= 0 || counts.length <= 1) return 0;

  let entropy = 0;
  for (const count of counts) {
    const p = count / total;
    entropy -= p * Math.log2(p);
  }
  return Number(entropy.toFixed(4));
}

export interface PinchSimulatorInput {
  allSeries: MatchSeries[];
  teamCode: string;
  role: Role;
  fearlessLockedIds: string[];
  targetBanIds: string[];
}

/**
 * Models how sharply an opponent player's effective pool and expected win rate
 * collapse by Game 4-5 after Fearless carryover locks + up to 3 target bans.
 */
export function computeFearlessPinch(input: PinchSimulatorInput): PinchReport {
  const { allSeries, teamCode, role, fearlessLockedIds, targetBanIds } = input;
  const lockSet = new Set(fearlessLockedIds);
  const banSet = new Set(targetBanIds.slice(0, 3));

  const champAgg = new Map<
    string,
    {
      games: number;
      wins: number;
      citations: { seriesId: string; gameNumber: number; label: string }[];
    }
  >();

  let playerName = `${teamCode} ${role}`;
  const roleDistribution: Partial<Record<Role, number>> = {};

  for (const series of allSeries) {
    for (const game of series.games) {
      const isBlue = game.blueTeam === teamCode;
      const isRed = game.redTeam === teamCode;
      if (!isBlue && !isRed) continue;

      const picks = isBlue ? game.bluePicks : game.redPicks;
      const won =
        (isBlue && game.winner === 'BLUE') || (isRed && game.winner === 'RED');

      const rolePick = picks.find((p) => p.role === role);
      if (!rolePick) continue;

      playerName = rolePick.player;
      roleDistribution[role] = (roleDistribution[role] ?? 0) + 1;

      const champMeta = getChampionById(rolePick.championId);
      if (champMeta) {
        for (const r of champMeta.roles) {
          roleDistribution[r] = (roleDistribution[r] ?? 0) + (r === role ? 1 : 0.45);
        }
      }

      const prev = champAgg.get(rolePick.championId) ?? {
        games: 0,
        wins: 0,
        citations: [],
      };
      prev.games += 1;
      if (won) prev.wins += 1;
      prev.citations.push({
        seriesId: series.id,
        gameNumber: game.gameNumber,
        label: `${series.id.toUpperCase()} G${game.gameNumber}`,
      });
      champAgg.set(rolePick.championId, prev);
    }
  }

  const champions: PlayerChampionStat[] = Array.from(champAgg.entries())
    .map(([championId, agg]) => {
      const meta = getChampionById(championId);
      return {
        championId,
        championName: meta?.name ?? championId,
        gamesPlayed: agg.games,
        wins: agg.wins,
        wilson: wilsonInterval(agg.wins, agg.games),
        fearlessLocked: lockSet.has(championId),
        targetBanned: banSet.has(championId),
        gameCitations: agg.citations,
      };
    })
    .sort((a, b) => b.gamesPlayed - a.gamesPlayed || b.wins - a.wins);

  const totalPoolCount = champions.length;
  const availableChamps = champions.filter(
    (c) => !c.fearlessLocked && !c.targetBanned
  );
  const availablePoolCount = availableChamps.length;
  const lockedOrBannedCount = totalPoolCount - availablePoolCount;

  const totalGames = champions.reduce((s, c) => s + c.gamesPlayed, 0);
  const totalWins = champions.reduce((s, c) => s + c.wins, 0);
  const baselineWinRate = wilsonInterval(totalWins, totalGames);

  const poolCollapsePct =
    totalPoolCount > 0
      ? Number(((lockedOrBannedCount / totalPoolCount) * 100).toFixed(1))
      : 0;

  // Projected win rate uses remaining pool performance adjusted by comfort-deprivation penalty.
  const availGames = availableChamps.reduce((s, c) => s + c.gamesPlayed, 0);
  const availWins = availableChamps.reduce((s, c) => s + c.wins, 0);
  const collapsePenalty = (poolCollapsePct / 100) * 0.16;

  let projectedWins = availGames > 0 ? availWins : totalWins;
  let projectedTotal = availGames > 0 ? availGames : Math.max(1, totalGames);

  if (availablePoolCount === 0 && totalPoolCount > 0) {
    // Forced onto untested pocket pick outside historical pool
    projectedWins = Math.max(0, Math.round(totalGames * 0.25));
    projectedTotal = Math.max(1, totalGames);
  } else if (collapsePenalty > 0 && projectedTotal > 0) {
    const rawRate = projectedWins / projectedTotal;
    const adjustedRate = Math.max(0.18, rawRate - collapsePenalty);
    projectedWins = Math.round(adjustedRate * projectedTotal);
  }

  const projectedWinRate = wilsonInterval(projectedWins, projectedTotal);

  const flexEntropyBits = flexPickEntropy(roleDistribution);
  const pinchIndex = Math.min(
    100,
    Math.round(
      poolCollapsePct * 0.72 +
        Math.max(0, baselineWinRate.rate - projectedWinRate.rate) * 140 +
        (availablePoolCount <= 1 ? 18 : 0)
    )
  );

  return {
    player: playerName,
    role,
    teamCode,
    totalPoolCount,
    availablePoolCount,
    lockedOrBannedCount,
    poolCollapsePct,
    baselineWinRate,
    projectedWinRate,
    pinchIndex,
    flexEntropyBits,
    champions,
  };
}
