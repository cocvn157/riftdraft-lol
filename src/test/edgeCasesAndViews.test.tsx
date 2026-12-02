import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from '../App';
import { findChampionByNameOrId } from '../data/champions';
import { MATCH_SERIES } from '../data/series';
import {
  applyDraftAction,
  createDraftState,
  evaluateCompProfiles,
  loadHistoricalDraftState,
  recommendDraftOptions,
} from '../engine/fearlessDraft';
import { computeFearlessPinch, flexPickEntropy, wilsonInterval } from '../engine/statistics';
import { validateAndParseLoLTelemetry } from '../engine/telemetryImporter';

describe('Champion Lookup & Comp Evaluator Edge Cases', () => {
  it('normalizes punctuation and spaces in findChampionByNameOrId', () => {
    expect(findChampionByNameOrId("K'Sante")?.id).toBe('ksante');
    expect(findChampionByNameOrId("Kai'Sa")?.id).toBe('kaisa');
    expect(findChampionByNameOrId('Lee Sin')?.id).toBe('leesin');
    expect(findChampionByNameOrId('Renata Glasc')?.id).toBe('renata');
    expect(findChampionByNameOrId('   ')).toBeUndefined();
  });

  it('scores mixed AP/AD comps higher than all-AD comps', () => {
    const balanced = evaluateCompProfiles(
      ['ksante', 'skarner', 'azir', 'varus', 'rell'],
      ['jayce', 'vi', 'corki', 'kalista', 'poppy']
    );
    expect(balanced.blue.damageBalanceScore).toBeGreaterThan(
      balanced.red.damageBalanceScore
    );
  });

  it('handles empty comps gracefully in evaluateCompProfiles', () => {
    const empty = evaluateCompProfiles([], []);
    expect(empty.blue.engage).toBe(0);
    expect(empty.red.latePower).toBe(0);
  });

  it('recommends valid picks during Phase 1 Pick steps avoiding role conflicts', () => {
    let state = createDraftState(MATCH_SERIES[0], 1);
    const sixBans = ['jayce', 'sejuani', 'zyra', 'corki', 'kalista', 'ashe'];
    for (const id of sixBans) {
      state = applyDraftAction(state, id).state;
    }
    expect(state.cursor).toBe(6); // Blue Pick 1
    const recs = recommendDraftOptions(state, ['vi', 'aurora'], 6);
    expect(recs.length).toBeGreaterThan(0);
    expect(recs.every((r) => !sixBans.includes(r.championId))).toBe(true);
  });

  it('loads every historical game across all 3 series without errors', () => {
    for (const series of MATCH_SERIES) {
      for (const game of series.games) {
        const st = loadHistoricalDraftState(series, game.gameNumber);
        expect(st.cursor).toBe(20);
      }
    }
  });
});

describe('Statistics & Telemetry Edge Cases', () => {
  it('computes wilsonInterval for 0% and 100% edge proportions', () => {
    const zero = wilsonInterval(0, 5);
    expect(zero.rate).toBe(0);
    expect(zero.lower).toBe(0);
    expect(zero.upper).toBeGreaterThan(0);

    const full = wilsonInterval(5, 5);
    expect(full.rate).toBe(1);
    expect(full.upper).toBe(1);
    expect(full.lower).toBeGreaterThan(0.5);
  });

  it('returns 0 entropy for empty roleCounts', () => {
    expect(flexPickEntropy({})).toBe(0);
  });

  it('computes Fearless Pinch across all 5 roles for Gen.G', () => {
    for (const role of ['TOP', 'JGL', 'MID', 'BOT', 'SUP'] as const) {
      const report = computeFearlessPinch({
        allSeries: MATCH_SERIES,
        teamCode: 'GEN',
        role,
        fearlessLockedIds: ['aurora', 'skarner'],
        targetBanIds: ['corki'],
      });
      expect(report.totalPoolCount).toBeGreaterThanOrEqual(4);
      expect(report.champions.length).toBe(report.totalPoolCount);
    }
  });

  it('rejects empty telemetry payload', () => {
    const res = validateAndParseLoLTelemetry('   ');
    expect(res.ok).toBe(false);
    expect(res.diagnostics[0].message).toContain('empty');
  });

  it('rejects malformed JSON syntax cleanly', () => {
    const res = validateAndParseLoLTelemetry('{ "seriesState": ');
    expect(res.ok).toBe(false);
    expect(res.diagnostics[0].message).toContain('JSON parse error');
  });

  it('rejects unrecognized JSON root schema', () => {
    const res = validateAndParseLoLTelemetry(JSON.stringify({ hello: 'world' }));
    expect(res.ok).toBe(false);
    expect(res.diagnostics[0].message).toContain('Unrecognized JSON schema');
  });

  it('rejects CSV with wrong header columns', () => {
    const res = validateAndParseLoLTelemetry('wrong,col,header\n1,2,3');
    expect(res.ok).toBe(false);
    expect(res.diagnostics.length).toBeGreaterThan(0);
  });

  it('rejects CSV row with wrong column count and invalid duration', () => {
    const csv = [
      'series_id,game,blue_team,red_team,winner,duration,blue_bans,red_bans,blue_picks,red_picks',
      'x,1,C9,TL,BLUE,99,jayce|zyra|kalista|poppy|yone,sejuani|corki|ashe|renata|ambessa,ksante|skarner|azir|varus|rell,rumble|vi|aurora|kaisa|nautilus',
      'x,2,TL,C9',
    ].join('\n');
    const res = validateAndParseLoLTelemetry(csv);
    expect(res.ok).toBe(false);
    expect(res.diagnostics.some((d) => d.line === 2)).toBe(true);
    expect(res.diagnostics.some((d) => d.line === 3)).toBe(true);
  });
});

describe('Interactive Macro Replay & Citation Navigation', () => {
  it('toggles macro map overlays, speed 1x/2x, and timeline slider', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Rift Macro Replay/i }));

    const speedBtn = screen.getByRole('button', { name: '1x' });
    fireEvent.click(speedBtn);
    expect(screen.getByRole('button', { name: '2x' })).toBeInTheDocument();

    const slider = screen.getByLabelText('Match Minute Timeline');
    fireEvent.change(slider, { target: { value: '22' } });
    expect(screen.getByText('22:00')).toBeInTheDocument();

    const visionToggle = screen.getByRole('button', { name: /Vision Zones/i });
    fireEvent.click(visionToggle);
    expect(visionToggle).not.toHaveClass('active');
  });

  it('jumps from Scouting Game Citation straight to Rift Macro Replay', () => {
    render(<App />);
    fireEvent.click(
      screen.getByRole('button', { name: /Scouting & Draft Book/i })
    );

    const citation = screen.getByRole('button', { name: 'C9-FLY G1' });
    fireEvent.click(citation);

    expect(
      screen.getByRole('img', { name: /Summoner's Rift 2D Tactical Map/i })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Summoner's Rift Macro Replay — Game 1/i)
    ).toBeInTheDocument();
  });

  it('loads sample Scrim CSV and imports it into series selector', () => {
    render(<App />);
    fireEvent.click(
      screen.getByRole('button', { name: /Scouting & Draft Book/i })
    );
    fireEvent.click(screen.getByRole('button', { name: /Load Sample Scrim CSV/i }));
    fireEvent.click(screen.getByRole('button', { name: /Validate & Import/i }));
    expect(screen.getByText(/Validated Scrim CSV/i)).toBeInTheDocument();
  });

  it('runs Verify Digest and reports valid SHA-256 checksum', () => {
    render(<App />);
    fireEvent.click(
      screen.getByRole('button', { name: /Scouting & Draft Book/i })
    );
    fireEvent.click(screen.getByRole('button', { name: /Verify Digest/i }));
    expect(screen.getByText(/SHA-256 verified cleanly/i)).toBeInTheDocument();
  });

  it('applies a Coach Recommender card on click when draft is active', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Reset Game/i }));
    const recCards = document.querySelectorAll('.rec-card');
    expect(recCards.length).toBeGreaterThan(0);
    fireEvent.click(recCards[0]);
    expect(screen.getByText(/Step 2\/20/i)).toBeInTheDocument();
  });
});
