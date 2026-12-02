import { describe, expect, it } from 'vitest';
import { MATCH_SERIES } from '../data/series';
import {
  evaluateCompProfiles,
  loadHistoricalDraftState,
} from '../engine/fearlessDraft';
import {
  buildDraftBookMarkdown,
  buildSignedDraftBookJson,
  sha256Hex,
  verifyDraftBookDigest,
} from '../engine/integrity';
import {
  computeFearlessPinch,
  flexPickEntropy,
  wilsonInterval,
} from '../engine/statistics';
import {
  SAMPLE_GRID_JSON,
  SAMPLE_SCRIM_CSV,
  validateAndParseLoLTelemetry,
} from '../engine/telemetryImporter';

describe('Statistics: Wilson CI, Flex Entropy & Fearless Pinch', () => {
  it('handles zero total games safely', () => {
    const ci = wilsonInterval(0, 0);
    expect(ci).toEqual({ wins: 0, total: 0, rate: 0, lower: 0, upper: 0 });
  });

  it('computes exact 95% Wilson score bounds', () => {
    const ci = wilsonInterval(8, 10, 1.96);
    expect(ci.rate).toBe(0.8);
    expect(ci.lower).toBeGreaterThan(0.49);
    expect(ci.lower).toBeLessThan(0.5);
    expect(ci.upper).toBeGreaterThan(0.94);
    expect(ci.upper).toBeLessThan(0.95);
  });

  it('computes Shannon entropy 0 for single-role picks and >0 for multi-role flex', () => {
    expect(flexPickEntropy({ MID: 5 })).toBe(0);
    const balancedFlex = flexPickEntropy({ TOP: 4, MID: 4 });
    expect(balancedFlex).toBeCloseTo(1, 3);
    const triFlex = flexPickEntropy({ TOP: 2, JGL: 2, SUP: 2 });
    expect(triFlex).toBeGreaterThan(1.5);
  });

  it('models Fearless pool collapse and target-ban pinch impact', () => {
    const baseline = computeFearlessPinch({
      allSeries: MATCH_SERIES,
      teamCode: 'FLY',
      role: 'JGL',
      fearlessLockedIds: [],
      targetBanIds: [],
    });
    expect(baseline.player).toBe('Inspired');
    expect(baseline.totalPoolCount).toBe(5);
    expect(baseline.poolCollapsePct).toBe(0);

    const pinched = computeFearlessPinch({
      allSeries: MATCH_SERIES,
      teamCode: 'FLY',
      role: 'JGL',
      fearlessLockedIds: ['vi', 'sejuani'],
      targetBanIds: ['viego', 'nidalee'],
    });
    expect(pinched.availablePoolCount).toBe(1);
    expect(pinched.poolCollapsePct).toBe(80);
    expect(pinched.pinchIndex).toBeGreaterThan(baseline.pinchIndex);
    expect(pinched.projectedWinRate.rate).toBeLessThanOrEqual(
      pinched.baselineWinRate.rate
    );
  });
});

describe('Telemetry Importer (GRID JSON & Scrim CSV)', () => {
  it('parses valid GRID seriesState JSON cleanly', () => {
    const res = validateAndParseLoLTelemetry(SAMPLE_GRID_JSON);
    expect(res.ok).toBe(true);
    expect(res.format).toBe('GRID_SERIES_STATE');
    expect(res.series?.games).toHaveLength(2);
    expect(res.diagnostics).toHaveLength(0);
  });

  it('parses valid Scrim CSV cleanly', () => {
    const res = validateAndParseLoLTelemetry(SAMPLE_SCRIM_CSV);
    expect(res.ok).toBe(true);
    expect(res.format).toBe('SCRIM_CSV');
    expect(res.series?.games).toHaveLength(2);
  });

  it('parses native grid-lol-v1 JSON format', () => {
    const payload = JSON.stringify({
      format: 'grid-lol-v1',
      id: 'c9-custom-v1',
      title: 'Cloud9 vs NRG — Custom Test',
      games: [
        {
          gameNumber: 1,
          blueTeam: 'C9',
          redTeam: 'NRG',
          winner: 'BLUE',
          durationMinutes: 27,
          blueBans: ['jayce', 'zyra', 'kalista', 'poppy', 'yone'],
          redBans: ['sejuani', 'corki', 'ashe', 'renata', 'ambessa'],
          bluePicks: [
            { role: 'TOP', champion: 'ksante', player: 'Thanatos' },
            { role: 'JGL', champion: 'skarner', player: 'Blaber' },
            { role: 'MID', champion: 'azir', player: 'Loki' },
            { role: 'BOT', champion: 'varus', player: 'Zven' },
            { role: 'SUP', champion: 'rell', player: 'Vulcan' },
          ],
          redPicks: [
            { role: 'TOP', champion: 'rumble', player: 'Dhokla' },
            { role: 'JGL', champion: 'vi', player: 'Contractz' },
            { role: 'MID', champion: 'aurora', player: 'Palafox' },
            { role: 'BOT', champion: 'kaisa', player: 'FBI' },
            { role: 'SUP', champion: 'nautilus', player: 'huhi' },
          ],
        },
      ],
    });
    const res = validateAndParseLoLTelemetry(payload);
    expect(res.ok).toBe(true);
    expect(res.format).toBe('GRID_LOL_V1');
  });

  it('reports line-level diagnostics for bad CSV rows, unknown champions, and Fearless violations', () => {
    const badCsv = [
      'series_id,game,blue_team,red_team,winner,duration,blue_bans,red_bans,blue_picks,red_picks',
      'bad-1,1,C9,SR,BLUE,29,jayce|zyra|kalista|poppy|yone,sejuani|corki|ashe|renata|ambessa,ksante|skarner|azir|varus|rell,rumble|vi|aurora|kaisa|nautilus',
      'bad-1,2,SR,C9,INVALID,29,jayce|zyra|kalista|poppy|unknownchamp,sejuani|corki|ashe|renata|ambessa,ksante|skarner|azir|varus|rell,gnar|maokai|ori|ashe|braum',
    ].join('\n');

    const res = validateAndParseLoLTelemetry(badCsv);
    expect(res.ok).toBe(false);
    expect(res.diagnostics.some((d) => d.line === 3)).toBe(true);
    expect(
      res.diagnostics.some((d) => d.message.includes('unknownchamp'))
    ).toBe(true);
  });

  it('rejects Fearless duplicate picks across games in imported telemetry', () => {
    const duplicateCsv = [
      'series_id,game,blue_team,red_team,winner,duration,blue_bans,red_bans,blue_picks,red_picks',
      'dup-1,1,C9,SR,BLUE,29,jayce|zyra|kalista|poppy|yone,sejuani|corki|ashe|renata|ambessa,ksante|skarner|azir|varus|rell,rumble|vi|aurora|kaisa|nautilus',
      'dup-1,2,SR,C9,RED,30,jayce|zyra|corki|poppy|taliyah,viego|leesin|syndra|jhin|alistar,ksante|sejuani|yone|kalista|renata,ambessa|maokai|ori|ashe|braum',
    ].join('\n');

    const res = validateAndParseLoLTelemetry(duplicateCsv);
    expect(res.ok).toBe(false);
    expect(
      res.diagnostics.some((d) => d.message.includes('Fearless Draft violation'))
    ).toBe(true);
  });
});

describe('FIPS 180-4 SHA-256 & Draft Book Integrity', () => {
  it('matches NIST FIPS 180-4 test vectors for "abc" and empty string', () => {
    expect(sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    );
    expect(sha256Hex('')).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
    );
  });

  it('builds verifiable signed draft books and catches tampering', () => {
    const series = MATCH_SERIES[0];
    const draftState = loadHistoricalDraftState(series, 3);
    const profiles = evaluateCompProfiles(
      ['jayce', 'zyra', 'corki', 'jhin', 'leona'],
      ['jax', 'viego', 'taliyah', 'ezreal', 'alistar']
    );

    const md = buildDraftBookMarkdown({
      seriesTitle: series.title,
      draftState,
      blueComp: profiles.blue,
      redComp: profiles.red,
    });
    expect(md).toContain('Fearless Carryover Locks (20)');

    const signed = buildSignedDraftBookJson({
      seriesTitle: series.title,
      draftState,
      blueComp: profiles.blue,
      redComp: profiles.red,
    });
    expect(verifyDraftBookDigest(signed).valid).toBe(true);

    const tampered = { ...signed, bluePicks: ['teemo'] };
    expect(verifyDraftBookDigest(tampered).valid).toBe(false);
  });
});
