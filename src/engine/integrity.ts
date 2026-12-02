import { getChampionById } from '../data/champions';
import {
  CompProfile,
  PinchReport,
  SignedDraftBook,
} from '../types/lol';
import { FearlessDraftState, getSideSlots } from './fearlessDraft';

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
  0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
  0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rotr(x: number, n: number): number {
  return (x >>> n) | (x << (32 - n));
}

/**
 * Pure TypeScript FIPS 180-4 SHA-256 digest over UTF-8 encoded input.
 */
export function sha256Hex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const bitLen = bytes.length * 8;

  // Pad to 512-bit (64-byte) blocks: +1 byte (0x80), zeros, +8-byte big-endian length
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;

  const view = new DataView(padded.buffer);
  const highBits = Math.floor(bitLen / 0x100000000);
  const lowBits = bitLen >>> 0;
  view.setUint32(paddedLen - 8, highBits, false);
  view.setUint32(paddedLen - 4, lowBits, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((val) => val.toString(16).padStart(8, '0'))
    .join('');
}

function champNames(ids: string[]): string {
  if (ids.length === 0) return 'None';
  return ids.map((id) => getChampionById(id)?.name ?? id).join(', ');
}

export function buildDraftBookMarkdown(params: {
  seriesTitle: string;
  draftState: FearlessDraftState;
  blueComp: CompProfile;
  redComp: CompProfile;
  pinchReport?: PinchReport;
}): string {
  const { seriesTitle, draftState, blueComp, redComp, pinchReport } = params;
  const blueBans = getSideSlots(draftState, 'BLUE', 'BAN')
    .map((s) => s.championId)
    .filter((id): id is string => Boolean(id));
  const redBans = getSideSlots(draftState, 'RED', 'BAN')
    .map((s) => s.championId)
    .filter((id): id is string => Boolean(id));
  const bluePicks = getSideSlots(draftState, 'BLUE', 'PICK')
    .map((s) => s.championId)
    .filter((id): id is string => Boolean(id));
  const redPicks = getSideSlots(draftState, 'RED', 'PICK')
    .map((s) => s.championId)
    .filter((id): id is string => Boolean(id));

  const lines = [
    `# RiftDraft Pro — Coach Draft Book`,
    `- Series: ${seriesTitle}`,
    `- Game: ${draftState.gameNumber} of ${draftState.maxGames} (${draftState.blueTeam} Blue vs ${draftState.redTeam} Red)`,
    `- Fearless Carryover Locks (${draftState.fearlessLockedIds.length}): ${champNames(draftState.fearlessLockedIds)}`,
    ``,
    `## Draft Board`,
    `- ${draftState.blueTeam} Bans: ${champNames(blueBans)}`,
    `- ${draftState.redTeam} Bans: ${champNames(redBans)}`,
    `- ${draftState.blueTeam} Picks: ${champNames(bluePicks)}`,
    `- ${draftState.redTeam} Picks: ${champNames(redPicks)}`,
    ``,
    `## Composition Profile`,
    `- ${draftState.blueTeam} (Blue): Engage ${blueComp.engage} | Frontline ${blueComp.frontline} | Obj Burn ${blueComp.objectiveBurn} | Early/Mid/Late ${blueComp.earlyPower}/${blueComp.midPower}/${blueComp.latePower}`,
    `- ${draftState.redTeam} (Red): Engage ${redComp.engage} | Frontline ${redComp.frontline} | Obj Burn ${redComp.objectiveBurn} | Early/Mid/Late ${redComp.earlyPower}/${redComp.midPower}/${redComp.latePower}`,
  ];

  if (pinchReport) {
    lines.push(
      ``,
      `## Fearless Pinch Brief (${pinchReport.player} — ${pinchReport.role})`,
      `- Pool Collapse: ${pinchReport.poolCollapsePct}% (${pinchReport.availablePoolCount}/${pinchReport.totalPoolCount} remaining)`,
      `- Baseline WR: ${(pinchReport.baselineWinRate.rate * 100).toFixed(1)}% [95% Wilson CI ${(pinchReport.baselineWinRate.lower * 100).toFixed(1)}%–${(pinchReport.baselineWinRate.upper * 100).toFixed(1)}%]`,
      `- Projected Pinched WR: ${(pinchReport.projectedWinRate.rate * 100).toFixed(1)}% [95% Wilson CI ${(pinchReport.projectedWinRate.lower * 100).toFixed(1)}%–${(pinchReport.projectedWinRate.upper * 100).toFixed(1)}%]`
    );
  }

  return lines.join('\n');
}

function canonicalPayloadForDigest(
  book: Omit<SignedDraftBook, 'sha256'>
): string {
  return JSON.stringify({
    schemaVersion: book.schemaVersion,
    generatedAtIso: book.generatedAtIso,
    seriesId: book.seriesId,
    seriesTitle: book.seriesTitle,
    gameNumber: book.gameNumber,
    fearlessLockedIds: book.fearlessLockedIds,
    blueBans: book.blueBans,
    redBans: book.redBans,
    bluePicks: book.bluePicks,
    redPicks: book.redPicks,
    markdown: book.markdown,
  });
}

export function buildSignedDraftBookJson(params: {
  seriesTitle: string;
  draftState: FearlessDraftState;
  blueComp: CompProfile;
  redComp: CompProfile;
  pinchReport?: PinchReport;
  generatedAtIso?: string;
}): SignedDraftBook {
  const markdown = buildDraftBookMarkdown(params);
  const blueBans = getSideSlots(params.draftState, 'BLUE', 'BAN')
    .map((s) => s.championId)
    .filter((id): id is string => Boolean(id));
  const redBans = getSideSlots(params.draftState, 'RED', 'BAN')
    .map((s) => s.championId)
    .filter((id): id is string => Boolean(id));
  const bluePicks = getSideSlots(params.draftState, 'BLUE', 'PICK')
    .map((s) => s.championId)
    .filter((id): id is string => Boolean(id));
  const redPicks = getSideSlots(params.draftState, 'RED', 'PICK')
    .map((s) => s.championId)
    .filter((id): id is string => Boolean(id));

  const unsigned: Omit<SignedDraftBook, 'sha256'> = {
    schemaVersion: 'riftdraft-book-v1',
    generatedAtIso: params.generatedAtIso ?? '2026-12-02T09:00:00.000Z',
    seriesId: params.draftState.seriesId,
    seriesTitle: params.seriesTitle,
    gameNumber: params.draftState.gameNumber,
    fearlessLockedIds: [...params.draftState.fearlessLockedIds],
    blueBans,
    redBans,
    bluePicks,
    redPicks,
    markdown,
  };

  return {
    ...unsigned,
    sha256: sha256Hex(canonicalPayloadForDigest(unsigned)),
  };
}

export function verifyDraftBookDigest(book: SignedDraftBook): {
  valid: boolean;
  expectedSha256: string;
  actualSha256: string;
} {
  const { sha256, ...unsigned } = book;
  const actual = sha256Hex(canonicalPayloadForDigest(unsigned));
  return {
    valid: actual === sha256,
    expectedSha256: sha256,
    actualSha256: actual,
  };
}
