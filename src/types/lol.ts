export type Role = 'TOP' | 'JGL' | 'MID' | 'BOT' | 'SUP';

export type DamageType = 'AD' | 'AP' | 'HYBRID' | 'UTILITY';

export type Side = 'BLUE' | 'RED';

export type DraftActionType = 'BAN' | 'PICK';

export interface Champion {
  id: string;
  name: string;
  roles: Role[];
  primaryRole: Role;
  damageType: DamageType;
  engage: number; // 0..10
  frontline: number; // 0..10
  poke: number; // 0..10
  objectiveBurn: number; // 0..10
  earlyPower: number; // 0..10
  midPower: number; // 0..10
  latePower: number; // 0..10
  baseWinRate: number; // 0..1
  counters: string[]; // champion IDs this champ is strong into
  synergies: string[]; // champion IDs this champ pairs well with
}

export interface DraftSlot {
  stepIndex: number; // 0..19
  side: Side;
  action: DraftActionType;
  phase: 1 | 2;
  slotOrder: number; // 1..5 within team's bans or picks
  championId: string | null;
}

export interface DraftStep {
  stepIndex: number;
  side: Side;
  action: DraftActionType;
  phase: 1 | 2;
  slotOrder: number;
  label: string;
}

export type ObjectiveKind = 'VOIDGRUBS' | 'DRAGON' | 'HERALD' | 'ATAKHAN' | 'BARON';

export interface ObjectiveEvent {
  id: string;
  minute: number;
  timeLabel: string;
  kind: ObjectiveKind;
  name: string;
  side: Side;
  x: number; // 0..100
  y: number; // 0..100
  goldSwing: number;
  note: string;
}

export interface JunglePoint {
  minute: number;
  side: Side;
  x: number; // 0..100
  y: number; // 0..100
  camp: string;
}

export interface WardZone {
  id: string;
  side: Side;
  x: number; // 0..100
  y: number; // 0..100
  radius: number; // SVG units on 0..100 scale
  minuteStart: number;
  minuteEnd: number;
  label: string;
}

export interface GoldDiffPoint {
  minute: number;
  blueGoldDiff: number; // positive = Blue ahead
}

export interface MatchGame {
  gameNumber: number; // 1..5
  blueTeam: string;
  redTeam: string;
  winner: Side;
  durationMinutes: number;
  blueBans: string[]; // 5 champion IDs
  redBans: string[]; // 5 champion IDs
  bluePicks: { role: Role; championId: string; player: string }[]; // 5 picks
  redPicks: { role: Role; championId: string; player: string }[]; // 5 picks
  goldTimeline: GoldDiffPoint[];
  objectives: ObjectiveEvent[];
  junglePath: JunglePoint[];
  wards: WardZone[];
  coachNote: string;
}

export interface MatchSeries {
  id: string;
  title: string;
  tournament: string;
  patch: string;
  format: 'Bo5';
  blueTeamCode: string;
  redTeamCode: string;
  blueTeamName: string;
  redTeamName: string;
  finalScore: string;
  games: MatchGame[];
}

export interface WilsonInterval {
  wins: number;
  total: number;
  rate: number;
  lower: number;
  upper: number;
}

export interface CompProfile {
  side: Side;
  engage: number;
  frontline: number;
  poke: number;
  objectiveBurn: number;
  earlyPower: number;
  midPower: number;
  latePower: number;
  adCount: number;
  apCount: number;
  hybridOrUtilCount: number;
  damageBalanceScore: number; // 0..10
}

export interface RecommendationItem {
  championId: string;
  name: string;
  primaryRole: Role;
  roles: Role[];
  score: number;
  winDeltaPct: number;
  pinchImpact: number;
  flexBonus: number;
  synergyDelta: number;
  rationale: string;
}

export interface PlayerChampionStat {
  championId: string;
  championName: string;
  gamesPlayed: number;
  wins: number;
  wilson: WilsonInterval;
  fearlessLocked: boolean;
  targetBanned: boolean;
  gameCitations: { seriesId: string; gameNumber: number; label: string }[];
}

export interface PinchReport {
  player: string;
  role: Role;
  teamCode: string;
  totalPoolCount: number;
  availablePoolCount: number;
  lockedOrBannedCount: number;
  poolCollapsePct: number;
  baselineWinRate: WilsonInterval;
  projectedWinRate: WilsonInterval;
  pinchIndex: number; // 0..100 severity
  flexEntropyBits: number;
  champions: PlayerChampionStat[];
}

export interface TelemetryDiagnostic {
  line?: number;
  column?: number;
  field?: string;
  message: string;
}

export interface TelemetryParseResult {
  ok: boolean;
  format: 'GRID_SERIES_STATE' | 'GRID_LOL_V1' | 'SCRIM_CSV' | 'UNKNOWN';
  series: MatchSeries | null;
  diagnostics: TelemetryDiagnostic[];
  summary: string;
}

export interface SignedDraftBook {
  schemaVersion: 'riftdraft-book-v1';
  generatedAtIso: string;
  seriesId: string;
  seriesTitle: string;
  gameNumber: number;
  fearlessLockedIds: string[];
  blueBans: string[];
  redBans: string[];
  bluePicks: string[];
  redPicks: string[];
  markdown: string;
  sha256: string;
}
