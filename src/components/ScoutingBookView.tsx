import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  FileCheck2,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import {
  FearlessDraftState,
  evaluateCompProfiles,
  getSideSlots,
} from '../engine/fearlessDraft';
import {
  buildSignedDraftBookJson,
  verifyDraftBookDigest,
} from '../engine/integrity';
import { computeFearlessPinch } from '../engine/statistics';
import {
  SAMPLE_GRID_JSON,
  SAMPLE_SCRIM_CSV,
  validateAndParseLoLTelemetry,
} from '../engine/telemetryImporter';
import { MatchSeries, Role, TelemetryParseResult } from '../types/lol';

interface ScoutingBookViewProps {
  allSeries: MatchSeries[];
  activeSeries: MatchSeries;
  draftState: FearlessDraftState;
  onJumpToGame: (seriesId: string, gameNumber: number) => void;
  onImportSeries: (series: MatchSeries) => void;
}

const ROLES: Role[] = ['TOP', 'JGL', 'MID', 'BOT', 'SUP'];

export function ScoutingBookView({
  allSeries,
  activeSeries,
  draftState,
  onJumpToGame,
  onImportSeries,
}: ScoutingBookViewProps) {
  const opponentTeam =
    activeSeries.blueTeamCode === 'C9'
      ? activeSeries.redTeamCode
      : activeSeries.blueTeamCode;

  const [selectedTeam, setSelectedTeam] = useState<string>(opponentTeam);
  const [selectedRole, setSelectedRole] = useState<Role>('JGL');
  const [targetBanIds, setTargetBanIds] = useState<string[]>([]);

  const [telemetryText, setTelemetryText] = useState<string>(SAMPLE_GRID_JSON);
  const [parseResult, setParseResult] = useState<TelemetryParseResult | null>(null);
  const [copyStatus, setCopyStatus] = useState<string | null>(null);
  const [tamperCheckMessage, setTamperCheckMessage] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const availableTeams = useMemo(() => {
    const set = new Set<string>();
    for (const s of allSeries) {
      set.add(s.blueTeamCode);
      set.add(s.redTeamCode);
    }
    return Array.from(set);
  }, [allSeries]);

  const pinchReport = useMemo(
    () =>
      computeFearlessPinch({
        allSeries,
        teamCode: selectedTeam,
        role: selectedRole,
        fearlessLockedIds: draftState.fearlessLockedIds,
        targetBanIds,
      }),
    [allSeries, selectedTeam, selectedRole, draftState.fearlessLockedIds, targetBanIds]
  );

  const bluePickIds = getSideSlots(draftState, 'BLUE', 'PICK')
    .map((s) => s.championId)
    .filter((id): id is string => Boolean(id));
  const redPickIds = getSideSlots(draftState, 'RED', 'PICK')
    .map((s) => s.championId)
    .filter((id): id is string => Boolean(id));

  const compProfiles = useMemo(
    () => evaluateCompProfiles(bluePickIds, redPickIds),
    [bluePickIds, redPickIds]
  );

  const signedBook = useMemo(
    () =>
      buildSignedDraftBookJson({
        seriesTitle: activeSeries.title,
        draftState,
        blueComp: compProfiles.blue,
        redComp: compProfiles.red,
        pinchReport,
      }),
    [activeSeries.title, draftState, compProfiles, pinchReport]
  );

  const toggleTargetBan = (champId: string) => {
    setTargetBanIds((prev) => {
      if (prev.includes(champId)) return prev.filter((id) => id !== champId);
      if (prev.length >= 3) return [...prev.slice(1), champId];
      return [...prev, champId];
    });
  };

  const handleValidateImport = () => {
    const res = validateAndParseLoLTelemetry(telemetryText);
    setParseResult(res);
    if (res.ok && res.series) {
      onImportSeries(res.series);
    }
  };

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard?.writeText(signedBook.markdown);
      setCopyStatus('Copied Coach Draft Book Markdown to clipboard.');
    } catch {
      setCopyStatus('Draft Book ready (clipboard unavailable in headless mode).');
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(signedBook, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${draftState.seriesId}-g${draftState.gameNumber}-draft-book.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleVerifyDigest = () => {
    const check = verifyDraftBookDigest(signedBook);
    setTamperCheckMessage({
      ok: check.valid,
      text: check.valid
        ? `SHA-256 verified cleanly (${check.actualSha256.slice(0, 16)}...).`
        : 'Digest mismatch detected.',
    });
  };

  const handleTamperDrill = () => {
    const tampered = {
      ...signedBook,
      markdown: `${signedBook.markdown}\n<!-- unauthorized edit -->`,
    };
    const check = verifyDraftBookDigest(tampered);
    setTamperCheckMessage({
      ok: false,
      text: `Tamper drill caught payload modification: expected ${check.expectedSha256.slice(0, 12)}..., computed ${check.actualSha256.slice(0, 12)}... (valid=${String(check.valid)}).`,
    });
  };

  return (
    <div className="scouting-grid">
      {/* Left: Opponent Champion Pool & Fearless Pinch Simulator */}
      <section className="panel">
        <div className="panel-header">
          <h2 className="panel-title">Opponent Pool &amp; Fearless Pinch Simulator</h2>
          <span className="panel-meta tabular-nums">
            {draftState.fearlessLockedIds.length} Fearless Locks Active
          </span>
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            marginBottom: 14,
          }}
        >
          <div className="control-group">
            <label className="control-label" htmlFor="scout-team-select">
              Target Team
            </label>
            <select
              id="scout-team-select"
              className="select-control"
              value={selectedTeam}
              onChange={(e) => {
                setSelectedTeam(e.target.value);
                setTargetBanIds([]);
              }}
            >
              {availableTeams.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </div>

          <div className="role-filters" role="group" aria-label="Scout Role">
            {ROLES.map((r) => (
              <button
                key={r}
                type="button"
                className={`role-chip ${selectedRole === r ? 'active' : ''}`}
                onClick={() => {
                  setSelectedRole(r);
                  setTargetBanIds([]);
                }}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        {/* Summary KPIs */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            gap: 10,
            marginBottom: 14,
          }}
        >
          <div className="card">
            <div className="panel-meta">Player</div>
            <div style={{ fontWeight: 600, fontSize: 15 }}>{pinchReport.player}</div>
            <div className="panel-meta tabular-nums">{pinchReport.role}</div>
          </div>

          <div className="card">
            <div className="panel-meta">Pool Collapse</div>
            <div
              className="tabular-nums"
              style={{ fontWeight: 600, fontSize: 15, color: 'var(--accent-gold)' }}
            >
              {pinchReport.poolCollapsePct.toFixed(1)}%
            </div>
            <div className="panel-meta tabular-nums">
              {pinchReport.availablePoolCount}/{pinchReport.totalPoolCount} left
            </div>
          </div>

          <div className="card">
            <div className="panel-meta">Projected WR</div>
            <div className="tabular-nums" style={{ fontWeight: 600, fontSize: 15 }}>
              {(pinchReport.projectedWinRate.rate * 100).toFixed(1)}%
            </div>
            <div className="panel-meta tabular-nums" style={{ whiteSpace: 'nowrap' }}>
              [{(pinchReport.projectedWinRate.lower * 100).toFixed(0)}%–
              {(pinchReport.projectedWinRate.upper * 100).toFixed(0)}%]
            </div>
          </div>

          <div className="card">
            <div className="panel-meta">Pinch Index</div>
            <div
              className="tabular-nums"
              style={{ fontWeight: 600, fontSize: 15, color: '#66d4ff', whiteSpace: 'nowrap' }}
            >
              {pinchReport.pinchIndex}/100
            </div>
            <div className="panel-meta tabular-nums" style={{ whiteSpace: 'nowrap' }}>
              H = {pinchReport.flexEntropyBits.toFixed(2)}b
            </div>
          </div>
        </div>

        <div className="panel-meta" style={{ marginBottom: 8 }}>
          Select up to 3 Phase-1 target bans ({targetBanIds.length}/3 selected) to simulate
          Game {draftState.gameNumber} pool collapse:
        </div>

        <table className="pinch-table">
          <thead>
            <tr>
              <th>Ban</th>
              <th>Champion</th>
              <th>W-L</th>
              <th>95% Wilson CI</th>
              <th>Status</th>
              <th>Citations</th>
            </tr>
          </thead>
          <tbody>
            {pinchReport.champions.map((c) => (
              <tr key={c.championId}>
                <td>
                  <input
                    type="checkbox"
                    aria-label={`Target ban ${c.championName}`}
                    checked={targetBanIds.includes(c.championId)}
                    disabled={c.fearlessLocked}
                    onChange={() => toggleTargetBan(c.championId)}
                  />
                </td>
                <td style={{ fontWeight: 600 }}>{c.championName}</td>
                <td className="tabular-nums">
                  {c.wins}-{c.gamesPlayed - c.wins}
                </td>
                <td className="tabular-nums">
                  {(c.wilson.rate * 100).toFixed(0)}% [{(c.wilson.lower * 100).toFixed(0)}–
                  {(c.wilson.upper * 100).toFixed(0)}%]
                </td>
                <td>
                  {c.fearlessLocked ? (
                    <span style={{ color: 'var(--accent-gold)', fontSize: 12 }}>
                      Fearless Locked
                    </span>
                  ) : c.targetBanned ? (
                    <span style={{ color: '#f38a97', fontSize: 12 }}>Target Banned</span>
                  ) : (
                    <span style={{ color: '#5ee08c', fontSize: 12 }}>Available</span>
                  )}
                </td>
                <td>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                    {c.gameCitations.map((cit) => (
                      <button
                        key={`${cit.seriesId}-${cit.gameNumber}`}
                        type="button"
                        className="citation-link"
                        onClick={() => onJumpToGame(cit.seriesId, cit.gameNumber)}
                      >
                        {cit.label}
                      </button>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Right Column: GRID / CSV Telemetry Importer + SHA-256 Draft Book */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">
              <Upload size={15} strokeWidth={1.6} />
              <span>GRID / CSV Telemetry Importer</span>
            </h2>
            <span className="panel-meta">Strict schema + Fearless validator</span>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setTelemetryText(SAMPLE_GRID_JSON);
                setParseResult(null);
              }}
            >
              Load Sample GRID JSON
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setTelemetryText(SAMPLE_SCRIM_CSV);
                setParseResult(null);
              }}
            >
              Load Sample Scrim CSV
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleValidateImport}
            >
              Validate &amp; Import
            </button>
          </div>

          <textarea
            className="textarea-code"
            aria-label="GRID JSON or Scrim CSV Telemetry Input"
            value={telemetryText}
            onChange={(e) => setTelemetryText(e.target.value)}
          />

          {parseResult && (
            <div
              className={`alert-box ${parseResult.ok ? 'ok' : 'error'}`}
              style={{ marginTop: 10, flexDirection: 'column' }}
              role="status"
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                {parseResult.ok ? (
                  <CheckCircle2 size={15} strokeWidth={1.6} />
                ) : (
                  <AlertTriangle size={15} strokeWidth={1.6} />
                )}
                <span>{parseResult.summary}</span>
              </div>
              {parseResult.diagnostics.length > 0 && (
                <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
                  {parseResult.diagnostics.map((d, idx) => (
                    <li key={idx} className="tabular-nums">
                      {d.line ? `Line ${d.line}` : d.field ?? 'Diagnostic'}: {d.message}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>

        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">
              <FileCheck2 size={15} strokeWidth={1.6} />
              <span>SHA-256 Coach Draft Book &amp; Integrity Verifier</span>
            </h2>
            <span className="panel-meta">FIPS 180-4</span>
          </div>

          <div className="digest-box" style={{ marginBottom: 10 }}>
            SHA-256: {signedBook.sha256}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
            <button type="button" className="btn" onClick={handleCopyMarkdown}>
              <Copy size={14} strokeWidth={1.6} />
              <span>Copy Markdown</span>
            </button>
            <button type="button" className="btn btn-primary" onClick={handleDownloadJson}>
              <Download size={14} strokeWidth={1.6} />
              <span>Download Signed JSON</span>
            </button>
            <button type="button" className="btn" onClick={handleVerifyDigest}>
              <CheckCircle2 size={14} strokeWidth={1.6} />
              <span>Verify Digest</span>
            </button>
            <button type="button" className="btn btn-danger" onClick={handleTamperDrill}>
              <ShieldAlert size={14} strokeWidth={1.6} />
              <span>Live Tamper Check</span>
            </button>
          </div>

          {copyStatus && (
            <div className="panel-meta" style={{ marginBottom: 8 }}>
              {copyStatus}
            </div>
          )}

          {tamperCheckMessage && (
            <div
              className={`alert-box ${tamperCheckMessage.ok ? 'ok' : 'warn'}`}
              style={{ marginBottom: 10 }}
              role="status"
            >
              <span>{tamperCheckMessage.text}</span>
            </div>
          )}

          <pre
            className="textarea-code"
            style={{ margin: 0, overflow: 'auto', maxHeight: 190 }}
          >
            {signedBook.markdown}
          </pre>
        </section>
      </div>
    </div>
  );
}
