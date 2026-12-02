import { findChampionByNameOrId } from '../data/champions';
import {
  MatchGame,
  MatchSeries,
  Role,
  Side,
  TelemetryDiagnostic,
  TelemetryParseResult,
} from '../types/lol';

const ROLES: Role[] = ['TOP', 'JGL', 'MID', 'BOT', 'SUP'];

export const SAMPLE_GRID_JSON = JSON.stringify(
  {
    seriesState: {
      id: 'grid-c9-100t-scrim',
      title: 'Cloud9 vs 100 Thieves — GRID SeriesState Scrim',
      tournament: 'LTA Scrim Feed',
      patch: '26.04',
      teams: [
        { code: 'C9', name: 'Cloud9' },
        { code: '100T', name: '100 Thieves' },
      ],
      games: [
        {
          sequenceNumber: 1,
          blueTeam: 'C9',
          redTeam: '100T',
          winner: 'BLUE',
          durationMinutes: 28,
          blueBans: ['Jayce', 'Zyra', 'Kalista', 'Poppy', 'Yone'],
          redBans: ['Sejuani', 'Corki', 'Ashe', 'Renata Glasc', 'Ambessa'],
          bluePicks: [
            { role: 'TOP', champion: "K'Sante", player: 'Thanatos' },
            { role: 'JGL', champion: 'Skarner', player: 'Blaber' },
            { role: 'MID', champion: 'Azir', player: 'Loki' },
            { role: 'BOT', champion: 'Varus', player: 'Zven' },
            { role: 'SUP', champion: 'Rell', player: 'Vulcan' },
          ],
          redPicks: [
            { role: 'TOP', champion: 'Rumble', player: 'Sniper' },
            { role: 'JGL', champion: 'Vi', player: 'River' },
            { role: 'MID', champion: 'Aurora', player: 'Quid' },
            { role: 'BOT', champion: "Kai'Sa", player: 'FBI' },
            { role: 'SUP', champion: 'Nautilus', player: 'Eyla' },
          ],
        },
        {
          sequenceNumber: 2,
          blueTeam: '100T',
          redTeam: 'C9',
          winner: 'RED',
          durationMinutes: 30,
          blueBans: ['Jayce', 'Zyra', 'Corki', 'Poppy', 'Taliyah'],
          redBans: ['Viego', 'Lee Sin', 'Syndra', 'Jhin', 'Alistar'],
          bluePicks: [
            { role: 'TOP', champion: 'Gnar', player: 'Sniper' },
            { role: 'JGL', champion: 'Sejuani', player: 'River' },
            { role: 'MID', champion: 'Yone', player: 'Quid' },
            { role: 'BOT', champion: 'Kalista', player: 'FBI' },
            { role: 'SUP', champion: 'Renata Glasc', player: 'Eyla' },
          ],
          redPicks: [
            { role: 'TOP', champion: 'Ambessa', player: 'Thanatos' },
            { role: 'JGL', champion: 'Maokai', player: 'Blaber' },
            { role: 'MID', champion: 'Orianna', player: 'Loki' },
            { role: 'BOT', champion: 'Ashe', player: 'Zven' },
            { role: 'SUP', champion: 'Braum', player: 'Vulcan' },
          ],
        },
      ],
    },
  },
  null,
  2
);

export const SAMPLE_SCRIM_CSV = [
  'series_id,game,blue_team,red_team,winner,duration,blue_bans,red_bans,blue_picks,red_picks',
  'scrim-c9-sr,1,C9,SR,BLUE,29,jayce|zyra|kalista|poppy|yone,sejuani|corki|ashe|renata|ambessa,ksante|skarner|azir|varus|rell,rumble|vi|aurora|kaisa|nautilus',
  'scrim-c9-sr,2,SR,C9,RED,31,jayce|zyra|corki|poppy|taliyah,viego|leesin|syndra|jhin|alistar,gnar|sejuani|yone|kalista|renata,ambessa|maokai|ori|ashe|braum',
].join('\n');

function buildFallbackGameMetrics(
  gameNumber: number,
  blueTeam: string,
  redTeam: string,
  winner: Side,
  durationMinutes: number
): Pick<MatchGame, 'goldTimeline' | 'objectives' | 'junglePath' | 'wards' | 'coachNote'> {
  const sign = winner === 'BLUE' ? 1 : -1;
  return {
    goldTimeline: [0, 8, 16, 24, durationMinutes].map((minute, idx, arr) => ({
      minute,
      blueGoldDiff:
        minute === 0 ? 0 : Math.round(sign * 5600 * (idx / (arr.length - 1))),
    })),
    objectives: [
      {
        id: `imp-g${gameNumber}-grubs`,
        minute: 6,
        timeLabel: '06:20',
        kind: 'VOIDGRUBS',
        name: 'Voidgrubs (3)',
        side: winner,
        x: 34,
        y: 34,
        goldSwing: sign * 650,
        note: `${winner === 'BLUE' ? blueTeam : redTeam} secured top river Voidgrubs.`,
      },
      {
        id: `imp-g${gameNumber}-baron`,
        minute: Math.min(25, durationMinutes),
        timeLabel: '25:15',
        kind: 'BARON',
        name: 'Baron Nashor',
        side: winner,
        x: 34,
        y: 34,
        goldSwing: sign * 3200,
        note: `Imported Baron objective swing.`,
      },
    ],
    junglePath: [
      { minute: 4, side: 'BLUE', x: 27, y: 48, camp: 'Blue Quadrant' },
      { minute: 14, side: 'BLUE', x: 35, y: 35, camp: 'Top River' },
      { minute: 4, side: 'RED', x: 70, y: 52, camp: 'Red Quadrant' },
      { minute: 14, side: 'RED', x: 64, y: 64, camp: 'Bot River' },
    ],
    wards: [
      {
        id: `imp-g${gameNumber}-w1`,
        side: winner,
        x: 38,
        y: 41,
        radius: 8,
        minuteStart: 5,
        minuteEnd: durationMinutes,
        label: 'River Control Ward',
      },
    ],
    coachNote: `Imported game ${gameNumber}: ${winner === 'BLUE' ? blueTeam : redTeam} won in ${durationMinutes}m.`,
  };
}

function resolveChampList(
  names: unknown,
  expectedCount: number,
  contextLabel: string,
  diagnostics: TelemetryDiagnostic[]
): string[] {
  if (!Array.isArray(names) || names.length !== expectedCount) {
    diagnostics.push({
      field: contextLabel,
      message: `${contextLabel} must contain exactly ${expectedCount} champions.`,
    });
    return [];
  }
  const resolved: string[] = [];
  names.forEach((raw, idx) => {
    const champ = typeof raw === 'string' ? findChampionByNameOrId(raw) : undefined;
    if (!champ) {
      diagnostics.push({
        field: `${contextLabel}[${idx}]`,
        message: `Unknown champion "${String(raw)}" in ${contextLabel}.`,
      });
    } else {
      resolved.push(champ.id);
    }
  });
  return resolved;
}

function validateFearlessSeries(
  series: MatchSeries,
  diagnostics: TelemetryDiagnostic[]
): void {
  const usedInPriorGames = new Set<string>();
  for (const game of series.games) {
    const gamePicks = [
      ...game.bluePicks.map((p) => p.championId),
      ...game.redPicks.map((p) => p.championId),
    ];
    for (const champId of gamePicks) {
      if (usedInPriorGames.has(champId)) {
        diagnostics.push({
          field: `games[${game.gameNumber - 1}]`,
          message: `Fearless Draft violation in Game ${game.gameNumber}: "${champId}" was already picked in an earlier game.`,
        });
      }
    }
    for (const champId of gamePicks) {
      usedInPriorGames.add(champId);
    }
  }
}

function parseJsonTelemetry(raw: string): TelemetryParseResult {
  const diagnostics: TelemetryDiagnostic[] = [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid JSON syntax';
    const lineMatch = msg.match(/line\s+(\d+)/i);
    return {
      ok: false,
      format: 'UNKNOWN',
      series: null,
      diagnostics: [
        {
          line: lineMatch ? Number(lineMatch[1]) : 1,
          message: `JSON parse error: ${msg}`,
        },
      ],
      summary: 'Telemetry rejected due to malformed JSON.',
    };
  }

  const root = parsed as Record<string, unknown>;
  const dataObj = (root?.data as Record<string, unknown> | undefined) ?? root;
  const isGridSeriesState = Boolean(dataObj?.seriesState);
  const format: TelemetryParseResult['format'] = isGridSeriesState
    ? 'GRID_SERIES_STATE'
    : root?.format === 'grid-lol-v1'
      ? 'GRID_LOL_V1'
      : 'UNKNOWN';

  if (format === 'UNKNOWN') {
    return {
      ok: false,
      format: 'UNKNOWN',
      series: null,
      diagnostics: [
        {
          field: 'root',
          message:
            'Unrecognized JSON schema. Expected GRID `seriesState` or `format: "grid-lol-v1"`.',
        },
      ],
      summary: 'Unsupported JSON telemetry schema.',
    };
  }

  const payload = (isGridSeriesState
    ? dataObj.seriesState
    : root) as Record<string, unknown>;

  const rawGames = payload.games;
  if (!Array.isArray(rawGames) || rawGames.length === 0) {
    return {
      ok: false,
      format,
      series: null,
      diagnostics: [{ field: 'games', message: 'Expected a non-empty `games` array.' }],
      summary: 'No games found in JSON telemetry.',
    };
  }

  const teams = Array.isArray(payload.teams)
    ? (payload.teams as { code?: string; name?: string }[])
    : [];
  const blueCode = teams[0]?.code ?? 'C9';
  const redCode = teams[1]?.code ?? 'OPP';

  const games: MatchGame[] = rawGames.map((gRaw, idx) => {
    const g = gRaw as Record<string, unknown>;
    const gameNumber = Number(g.sequenceNumber ?? g.gameNumber ?? idx + 1);
    const blueTeam = String(g.blueTeam ?? blueCode);
    const redTeam = String(g.redTeam ?? redCode);
    const winnerRaw = String(g.winner ?? 'BLUE').toUpperCase();
    const winner: Side = winnerRaw === 'RED' ? 'RED' : 'BLUE';
    if (winnerRaw !== 'BLUE' && winnerRaw !== 'RED') {
      diagnostics.push({
        field: `games[${idx}].winner`,
        message: `Invalid winner "${String(g.winner)}"; expected BLUE or RED.`,
      });
    }

    const durationMinutes = Number(g.durationMinutes ?? 30);
    const blueBans = resolveChampList(
      g.blueBans,
      5,
      `games[${idx}].blueBans`,
      diagnostics
    );
    const redBans = resolveChampList(
      g.redBans,
      5,
      `games[${idx}].redBans`,
      diagnostics
    );

    const parsePicks = (rawPicks: unknown, sideLabel: string) => {
      if (!Array.isArray(rawPicks) || rawPicks.length !== 5) {
        diagnostics.push({
          field: `games[${idx}].${sideLabel}`,
          message: `${sideLabel} must contain 5 picks.`,
        });
        return [];
      }
      return rawPicks.map((pRaw, pIdx) => {
        const p = pRaw as Record<string, unknown>;
        const role = String(p.role ?? ROLES[pIdx]).toUpperCase() as Role;
        if (!ROLES.includes(role)) {
          diagnostics.push({
            field: `games[${idx}].${sideLabel}[${pIdx}].role`,
            message: `Invalid role "${String(p.role)}".`,
          });
        }
        const champInput = String(p.champion ?? p.championId ?? '');
        const champ = findChampionByNameOrId(champInput);
        if (!champ) {
          diagnostics.push({
            field: `games[${idx}].${sideLabel}[${pIdx}].champion`,
            message: `Unknown champion "${champInput}".`,
          });
        }
        return {
          role: ROLES.includes(role) ? role : ROLES[pIdx],
          championId: champ?.id ?? champInput.toLowerCase(),
          player: String(p.player ?? `${sideLabel} ${ROLES[pIdx]}`),
        };
      });
    };

    const bluePicks = parsePicks(g.bluePicks, 'bluePicks');
    const redPicks = parsePicks(g.redPicks, 'redPicks');
    const fallback = buildFallbackGameMetrics(
      gameNumber,
      blueTeam,
      redTeam,
      winner,
      durationMinutes
    );

    return {
      gameNumber,
      blueTeam,
      redTeam,
      winner,
      durationMinutes,
      blueBans,
      redBans,
      bluePicks,
      redPicks,
      ...fallback,
    };
  });

  const series: MatchSeries = {
    id: String(payload.id ?? 'imported-series'),
    title: String(payload.title ?? `${blueCode} vs ${redCode} — Imported Series`),
    tournament: String(payload.tournament ?? 'Imported Telemetry'),
    patch: String(payload.patch ?? '26.04'),
    format: 'Bo5',
    blueTeamCode: blueCode,
    redTeamCode: redCode,
    blueTeamName: teams[0]?.name ?? blueCode,
    redTeamName: teams[1]?.name ?? redCode,
    finalScore: `${games.filter((g) => g.winner === 'BLUE').length}-${games.filter((g) => g.winner === 'RED').length}`,
    games,
  };

  if (diagnostics.length === 0) {
    validateFearlessSeries(series, diagnostics);
  }

  return {
    ok: diagnostics.length === 0,
    format,
    series: diagnostics.length === 0 ? series : null,
    diagnostics,
    summary:
      diagnostics.length === 0
        ? `Validated ${format} series "${series.title}" (${series.games.length} games).`
        : `Found ${diagnostics.length} validation issue(s) in ${format}.`,
  };
}

function parseCsvTelemetry(raw: string): TelemetryParseResult {
  const diagnostics: TelemetryDiagnostic[] = [];
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    return {
      ok: false,
      format: 'SCRIM_CSV',
      series: null,
      diagnostics: [
        {
          line: 1,
          column: 1,
          message: 'CSV requires a header row plus at least 1 game data row.',
        },
      ],
      summary: 'CSV input has no game rows.',
    };
  }

  const expectedCols = [
    'series_id',
    'game',
    'blue_team',
    'red_team',
    'winner',
    'duration',
    'blue_bans',
    'red_bans',
    'blue_picks',
    'red_picks',
  ];
  const headerCols = lines[0].split(',').map((h) => h.trim().toLowerCase());
  for (let i = 0; i < expectedCols.length; i += 1) {
    if (headerCols[i] !== expectedCols[i]) {
      diagnostics.push({
        line: 1,
        column: i + 1,
        message: `Expected CSV header column #${i + 1} "${expectedCols[i]}", found "${headerCols[i] ?? 'missing'}".`,
      });
    }
  }

  if (diagnostics.length > 0) {
    return {
      ok: false,
      format: 'SCRIM_CSV',
      series: null,
      diagnostics,
      summary: 'CSV header mismatch.',
    };
  }

  const games: MatchGame[] = [];
  let seriesId = 'imported-csv';
  let firstBlue = 'C9';
  let firstRed = 'OPP';

  for (let r = 1; r < lines.length; r += 1) {
    const lineNum = r + 1;
    const cols = lines[r].split(',').map((c) => c.trim());
    if (cols.length !== 10) {
      diagnostics.push({
        line: lineNum,
        column: cols.length,
        message: `Row ${lineNum} has ${cols.length} columns; expected 10.`,
      });
      continue;
    }

    const [
      rowSeriesId,
      gameStr,
      blueTeam,
      redTeam,
      winnerStr,
      durationStr,
      blueBansStr,
      redBansStr,
      bluePicksStr,
      redPicksStr,
    ] = cols;

    if (r === 1) {
      seriesId = rowSeriesId;
      firstBlue = blueTeam;
      firstRed = redTeam;
    }

    const gameNumber = Number(gameStr);
    if (!Number.isInteger(gameNumber) || gameNumber < 1 || gameNumber > 5) {
      diagnostics.push({
        line: lineNum,
        column: 2,
        message: `Invalid game number "${gameStr}" on line ${lineNum} (expected 1..5).`,
      });
    }

    const winnerUpper = winnerStr.toUpperCase();
    if (winnerUpper !== 'BLUE' && winnerUpper !== 'RED') {
      diagnostics.push({
        line: lineNum,
        column: 5,
        message: `Invalid winner "${winnerStr}" on line ${lineNum} (expected BLUE or RED).`,
      });
    }

    const durationMinutes = Number(durationStr);
    if (!Number.isFinite(durationMinutes) || durationMinutes < 15 || durationMinutes > 70) {
      diagnostics.push({
        line: lineNum,
        column: 6,
        message: `Invalid duration "${durationStr}" on line ${lineNum} (expected 15..70).`,
      });
    }

    const parsePipeChamps = (str: string, colIdx: number, label: string) => {
      const items = str.split('|').map((s) => s.trim()).filter(Boolean);
      if (items.length !== 5) {
        diagnostics.push({
          line: lineNum,
          column: colIdx,
          message: `Column "${label}" on line ${lineNum} must have 5 pipe-delimited champions.`,
        });
        return [];
      }
      return items.map((token) => {
        const found = findChampionByNameOrId(token);
        if (!found) {
          diagnostics.push({
            line: lineNum,
            column: colIdx,
            message: `Unknown champion "${token}" in ${label} on line ${lineNum}.`,
          });
          return token.toLowerCase();
        }
        return found.id;
      });
    };

    const blueBans = parsePipeChamps(blueBansStr, 7, 'blue_bans');
    const redBans = parsePipeChamps(redBansStr, 8, 'red_bans');
    const bluePickIds = parsePipeChamps(bluePicksStr, 9, 'blue_picks');
    const redPickIds = parsePipeChamps(redPicksStr, 10, 'red_picks');

    const winner: Side = winnerUpper === 'RED' ? 'RED' : 'BLUE';
    const fallback = buildFallbackGameMetrics(
      gameNumber || r,
      blueTeam,
      redTeam,
      winner,
      Number.isFinite(durationMinutes) ? durationMinutes : 30
    );

    games.push({
      gameNumber: gameNumber || r,
      blueTeam,
      redTeam,
      winner,
      durationMinutes: Number.isFinite(durationMinutes) ? durationMinutes : 30,
      blueBans,
      redBans,
      bluePicks: bluePickIds.map((championId, idx) => ({
        role: ROLES[idx],
        championId,
        player: `${blueTeam} ${ROLES[idx]}`,
      })),
      redPicks: redPickIds.map((championId, idx) => ({
        role: ROLES[idx],
        championId,
        player: `${redTeam} ${ROLES[idx]}`,
      })),
      ...fallback,
    });
  }

  const series: MatchSeries = {
    id: seriesId,
    title: `${firstBlue} vs ${firstRed} — Scrim CSV`,
    tournament: 'Scrim Telemetry Import',
    patch: '26.04',
    format: 'Bo5',
    blueTeamCode: firstBlue,
    redTeamCode: firstRed,
    blueTeamName: firstBlue,
    redTeamName: firstRed,
    finalScore: `${games.filter((g) => g.winner === 'BLUE').length}-${games.filter((g) => g.winner === 'RED').length}`,
    games,
  };

  if (diagnostics.length === 0) {
    validateFearlessSeries(series, diagnostics);
  }

  return {
    ok: diagnostics.length === 0,
    format: 'SCRIM_CSV',
    series: diagnostics.length === 0 ? series : null,
    diagnostics,
    summary:
      diagnostics.length === 0
        ? `Validated Scrim CSV "${series.title}" (${games.length} games).`
        : `CSV import failed with ${diagnostics.length} diagnostic(s).`,
  };
}

/**
 * Unified validator & parser supporting GRID seriesState JSON, grid-lol-v1 JSON, and Tactical Scrim CSV.
 */
export function validateAndParseLoLTelemetry(rawInput: string): TelemetryParseResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      ok: false,
      format: 'UNKNOWN',
      series: null,
      diagnostics: [{ line: 1, column: 1, message: 'Telemetry payload is empty.' }],
      summary: 'Empty telemetry payload.',
    };
  }

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    return parseJsonTelemetry(trimmed);
  }
  return parseCsvTelemetry(trimmed);
}
