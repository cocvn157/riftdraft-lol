import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  History,
  Lock,
  RotateCcw,
  Sparkles,
  StepForward,
  Undo2,
} from 'lucide-react';
import { CHAMPIONS, getChampionById } from '../data/champions';
import {
  DRAFT_STEPS,
  FearlessDraftState,
  evaluateCompProfiles,
  getSideSlots,
  getUsedChampionIds,
  recommendDraftOptions,
} from '../engine/fearlessDraft';
import { Role } from '../types/lol';

interface FearlessDraftViewProps {
  draftState: FearlessDraftState;
  opponentPoolIds: string[];
  hasHistoricalGame: boolean;
  actionError: string | null;
  onApplyChampion: (championId: string) => void;
  onUndo: () => void;
  onAutoStep: () => void;
  onReset: () => void;
  onLoadHistorical: () => void;
  onAdvanceNextGame: () => void;
}

const ROLE_FILTERS: ('ALL' | Role)[] = ['ALL', 'TOP', 'JGL', 'MID', 'BOT', 'SUP'];

export function FearlessDraftView({
  draftState,
  opponentPoolIds,
  hasHistoricalGame,
  actionError,
  onApplyChampion,
  onUndo,
  onAutoStep,
  onReset,
  onLoadHistorical,
  onAdvanceNextGame,
}: FearlessDraftViewProps) {
  const [roleFilter, setRoleFilter] = useState<'ALL' | Role>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [showLocked, setShowLocked] = useState(true);

  const isComplete = draftState.cursor >= DRAFT_STEPS.length;
  const activeStep = isComplete ? null : DRAFT_STEPS[draftState.cursor];

  const blueBans = getSideSlots(draftState, 'BLUE', 'BAN');
  const redBans = getSideSlots(draftState, 'RED', 'BAN');
  const bluePicks = getSideSlots(draftState, 'BLUE', 'PICK');
  const redPicks = getSideSlots(draftState, 'RED', 'PICK');

  const usedSet = useMemo(() => getUsedChampionIds(draftState), [draftState]);
  const lockSet = useMemo(
    () => new Set(draftState.fearlessLockedIds),
    [draftState.fearlessLockedIds]
  );

  const recommendations = useMemo(
    () => recommendDraftOptions(draftState, opponentPoolIds, 4),
    [draftState, opponentPoolIds]
  );

  const bluePickIds = bluePicks
    .map((s) => s.championId)
    .filter((id): id is string => Boolean(id));
  const redPickIds = redPicks
    .map((s) => s.championId)
    .filter((id): id is string => Boolean(id));

  const compProfiles = useMemo(
    () => evaluateCompProfiles(bluePickIds, redPickIds),
    [bluePickIds, redPickIds]
  );

  const filteredChampions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return CHAMPIONS.filter((c) => {
      if (roleFilter !== 'ALL' && !c.roles.includes(roleFilter)) return false;
      if (!showLocked && lockSet.has(c.id)) return false;
      if (q && !c.name.toLowerCase().includes(q) && !c.id.includes(q)) return false;
      return true;
    });
  }, [roleFilter, showLocked, searchQuery, lockSet]);

  const turnClass = isComplete
    ? 'done'
    : activeStep?.side === 'BLUE'
      ? 'blue'
      : 'red';

  // Power spike SVG chart coordinates (480x170)
  const spikePoints = (early: number, mid: number, late: number) => {
    const xCoords = [80, 240, 400];
    const values = [early, mid, late];
    return xCoords
      .map((x, i) => {
        const y = 136 - ((values[i] || 0) / 10) * 102;
        return `${x},${y.toFixed(1)}`;
      })
      .join(' ');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Draft Status & Action Controls */}
      <section className="draft-status-strip">
        <div className="turn-indicator">
          <span className={`turn-badge ${turnClass}`}>
            {isComplete
              ? 'Draft Complete (20/20)'
              : `${activeStep?.label} — ${activeStep?.side === 'BLUE' ? draftState.blueTeam : draftState.redTeam}`}
          </span>
          <span className="panel-meta tabular-nums">
            Step {Math.min(draftState.cursor + 1, 20)}/20 · Game {draftState.gameNumber} of{' '}
            {draftState.maxGames}
          </span>
        </div>

        <div className="draft-actions">
          <button
            type="button"
            className="btn"
            onClick={onUndo}
            disabled={draftState.cursor === 0}
          >
            <Undo2 size={14} strokeWidth={1.6} />
            <span>Undo</span>
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={onAutoStep}
            disabled={isComplete || recommendations.length === 0}
          >
            <StepForward size={14} strokeWidth={1.6} />
            <span>Auto-Step</span>
          </button>
          {hasHistoricalGame && (
            <button type="button" className="btn" onClick={onLoadHistorical}>
              <History size={14} strokeWidth={1.6} />
              <span>Load G{draftState.gameNumber} Pro Draft</span>
            </button>
          )}
          <button type="button" className="btn" onClick={onReset}>
            <RotateCcw size={14} strokeWidth={1.6} />
            <span>Reset Game</span>
          </button>
          <button
            type="button"
            className="btn btn-gold"
            onClick={onAdvanceNextGame}
            disabled={draftState.gameNumber >= draftState.maxGames}
          >
            <span>Next Game (Carry Over Locks)</span>
            <ArrowRight size={14} strokeWidth={1.6} />
          </button>
        </div>
      </section>

      {actionError && (
        <div className="alert-box error" role="alert">
          <AlertCircle size={15} strokeWidth={1.6} />
          <span>{actionError}</span>
        </div>
      )}

      {/* Main 3-Column Draft Board */}
      <section className="draft-board-grid">
        {/* Blue Side Column */}
        <div className="panel team-column" aria-label="Blue Side Draft">
          <div className="team-header">
            <div className="team-name">
              <span className="side-dot blue" />
              <span>{draftState.blueTeam} (Blue)</span>
            </div>
            <span className="panel-meta tabular-nums">{bluePickIds.length}/5 Picks</span>
          </div>

          <div className="bans-row" aria-label="Blue Bans">
            {blueBans.map((slot) => {
              const champ = slot.championId ? getChampionById(slot.championId) : null;
              const isActive = activeStep?.stepIndex === slot.stepIndex;
              return (
                <div
                  key={slot.stepIndex}
                  className={`ban-slot ${champ ? 'filled' : ''} ${isActive ? 'active-blue' : ''}`}
                  title={champ ? `Banned: ${champ.name}` : `Blue Ban ${slot.slotOrder}`}
                >
                  <span>{champ ? champ.name : `B${slot.slotOrder}`}</span>
                </div>
              );
            })}
          </div>

          <div className="picks-list" aria-label="Blue Picks">
            {bluePicks.map((slot) => {
              const champ = slot.championId ? getChampionById(slot.championId) : null;
              const isActive = activeStep?.stepIndex === slot.stepIndex;
              return (
                <div
                  key={slot.stepIndex}
                  className={`pick-slot ${isActive ? 'active-blue' : ''}`}
                >
                  <div>
                    <div className="pick-champ-name">
                      {champ ? champ.name : `Blue Pick ${slot.slotOrder}`}
                    </div>
                    <div className="pick-meta">
                      {champ ? `${champ.damageType} · ${champ.roles.join('/')}` : 'Open slot'}
                    </div>
                  </div>
                  <span className="role-tag">
                    {champ ? champ.primaryRole : `B${slot.slotOrder}`}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Center Champion Pool & Coach Recommender */}
        <div className="panel draft-center">
          {/* Fearless Carryover Lock Tray */}
          <div className="fearless-tray">
            <div className="panel-header" style={{ marginBottom: 0 }}>
              <span className="panel-title" style={{ fontSize: 13 }}>
                <Lock size={14} strokeWidth={1.6} />
                <span>
                  Fearless Carryover Locks ({draftState.fearlessLockedIds.length})
                </span>
              </span>
              <span className="panel-meta">
                Picked champions from prior games cannot be drafted again
              </span>
            </div>
            {draftState.fearlessLockedIds.length === 0 ? (
              <span className="panel-meta">
                Game 1 clean slate — 0 champions locked yet.
              </span>
            ) : (
              <div className="fearless-chips">
                {draftState.fearlessLockedIds.map((id) => {
                  const c = getChampionById(id);
                  return (
                    <span key={id} className="fearless-chip">
                      <Lock size={10} strokeWidth={1.8} />
                      <span>{c?.name ?? id}</span>
                    </span>
                  );
                })}
              </div>
            )}
          </div>

          {/* Filter Bar */}
          <div className="filter-bar">
            <div className="role-filters" role="group" aria-label="Role Filter">
              {ROLE_FILTERS.map((role) => (
                <button
                  key={role}
                  type="button"
                  className={`role-chip ${roleFilter === role ? 'active' : ''}`}
                  onClick={() => setRoleFilter(role)}
                >
                  {role}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={showLocked}
                  onChange={(e) => setShowLocked(e.target.checked)}
                />
                <span>Show locked</span>
              </label>
              <input
                type="search"
                className="search-input"
                placeholder="Search champion"
                aria-label="Search champion"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          {/* Champion Selection Grid */}
          <div className="champ-grid" role="list" aria-label="Champion Pool">
            {filteredChampions.map((champ) => {
              const isLocked = lockSet.has(champ.id);
              const isUsed = usedSet.has(champ.id);
              const disabled = isComplete || isLocked || isUsed;
              return (
                <button
                  key={champ.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => onApplyChampion(champ.id)}
                  className={`champ-card ${isLocked ? 'fearless-locked' : ''}`}
                  title={
                    isLocked
                      ? `${champ.name} is Fearless-locked`
                      : isUsed
                        ? `${champ.name} already used in Game ${draftState.gameNumber}`
                        : `Select ${champ.name}`
                  }
                >
                  <div className="champ-card-top">
                    <span className="champ-card-name">{champ.name}</span>
                    <span className="role-tag">{champ.primaryRole}</span>
                  </div>
                  <div className="champ-card-sub">
                    <span>{isLocked ? 'Locked' : isUsed ? 'Drafted' : champ.damageType}</span>
                    <span className="tabular-nums">
                      {(champ.baseWinRate * 100).toFixed(1)}%
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Coach Recommender */}
          <div>
            <div className="panel-header" style={{ marginBottom: 8 }}>
              <span className="panel-title" style={{ fontSize: 13 }}>
                <Sparkles size={14} strokeWidth={1.6} />
                <span>Coach Draft Recommender</span>
              </span>
              <span className="panel-meta">
                Click any recommendation to apply immediately
              </span>
            </div>

            {isComplete ? (
              <div className="alert-box ok">
                <span>
                  Game {draftState.gameNumber} draft complete. Review Comp Power-Spike chart
                  below or click Next Game to carry locks forward.
                </span>
              </div>
            ) : (
              <div className="rec-grid">
                {recommendations.map((rec) => (
                  <button
                    key={rec.championId}
                    type="button"
                    className="rec-card"
                    onClick={() => onApplyChampion(rec.championId)}
                  >
                    <div className="rec-card-head">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span className="role-tag">{rec.primaryRole}</span>
                        <span style={{ fontWeight: 600, fontSize: 13 }}>{rec.name}</span>
                      </div>
                      <span className="rec-delta tabular-nums">
                        +{rec.winDeltaPct.toFixed(1)}% WR
                      </span>
                    </div>
                    <p className="rec-reason">{rec.rationale}</p>
                    <div
                      className="panel-meta tabular-nums"
                      style={{ display: 'flex', gap: 10 }}
                    >
                      <span>Flex +{rec.flexBonus.toFixed(1)}</span>
                      <span>Pinch +{rec.pinchImpact.toFixed(1)}</span>
                      <span>Syn +{rec.synergyDelta.toFixed(1)}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Red Side Column */}
        <div className="panel team-column" aria-label="Red Side Draft">
          <div className="team-header">
            <div className="team-name">
              <span className="side-dot red" />
              <span>{draftState.redTeam} (Red)</span>
            </div>
            <span className="panel-meta tabular-nums">{redPickIds.length}/5 Picks</span>
          </div>

          <div className="bans-row" aria-label="Red Bans">
            {redBans.map((slot) => {
              const champ = slot.championId ? getChampionById(slot.championId) : null;
              const isActive = activeStep?.stepIndex === slot.stepIndex;
              return (
                <div
                  key={slot.stepIndex}
                  className={`ban-slot ${champ ? 'filled' : ''} ${isActive ? 'active-red' : ''}`}
                  title={champ ? `Banned: ${champ.name}` : `Red Ban ${slot.slotOrder}`}
                >
                  <span>{champ ? champ.name : `R${slot.slotOrder}`}</span>
                </div>
              );
            })}
          </div>

          <div className="picks-list" aria-label="Red Picks">
            {redPicks.map((slot) => {
              const champ = slot.championId ? getChampionById(slot.championId) : null;
              const isActive = activeStep?.stepIndex === slot.stepIndex;
              return (
                <div
                  key={slot.stepIndex}
                  className={`pick-slot ${isActive ? 'active-red' : ''}`}
                >
                  <div>
                    <div className="pick-champ-name">
                      {champ ? champ.name : `Red Pick ${slot.slotOrder}`}
                    </div>
                    <div className="pick-meta">
                      {champ ? `${champ.damageType} · ${champ.roles.join('/')}` : 'Open slot'}
                    </div>
                  </div>
                  <span className="role-tag">
                    {champ ? champ.primaryRole : `R${slot.slotOrder}`}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Bottom Composition Metrics & Power-Spike Chart */}
      <section className="comp-strip">
        <div className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Composition Profile Comparison</h2>
            <span className="panel-meta tabular-nums">
              Blue {draftState.blueTeam} vs Red {draftState.redTeam}
            </span>
          </div>

          {[
            {
              label: 'Engage',
              blue: compProfiles.blue.engage,
              red: compProfiles.red.engage,
            },
            {
              label: 'Frontline',
              blue: compProfiles.blue.frontline,
              red: compProfiles.red.frontline,
            },
            {
              label: 'Poke & Siege',
              blue: compProfiles.blue.poke,
              red: compProfiles.red.poke,
            },
            {
              label: 'Objective Burn',
              blue: compProfiles.blue.objectiveBurn,
              red: compProfiles.red.objectiveBurn,
            },
            {
              label: 'AP / AD Balance',
              blue: compProfiles.blue.damageBalanceScore,
              red: compProfiles.red.damageBalanceScore,
            },
          ].map((row) => (
            <div key={row.label} className="metric-row">
              <span style={{ width: 118, fontSize: 12, color: 'var(--text-secondary)' }}>
                {row.label}
              </span>
              <span
                className="tabular-nums"
                style={{ width: 34, textAlign: 'right', color: '#66d4ff', fontSize: 12 }}
              >
                {row.blue.toFixed(1)}
              </span>
              <div className="dual-bar" aria-hidden="true">
                <div
                  style={{
                    width: `${Math.min(100, row.blue * 10) / 2}%`,
                    backgroundColor: 'var(--accent-blue)',
                  }}
                />
                <div
                  style={{
                    width: `${Math.min(100, row.red * 10) / 2}%`,
                    backgroundColor: 'var(--accent-red)',
                  }}
                />
              </div>
              <span
                className="tabular-nums"
                style={{ width: 34, color: '#f38a97', fontSize: 12 }}
              >
                {row.red.toFixed(1)}
              </span>
            </div>
          ))}
        </div>

        <div className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Early / Mid / Late Power-Spike Curve</h2>
            <span className="panel-meta">Scale 0–10 average across drafted picks</span>
          </div>
          <svg
            width="480"
            height="170"
            viewBox="0 0 480 170"
            role="img"
            aria-label="Early Mid Late Power Spike Chart"
            style={{ maxWidth: '100%', display: 'block' }}
          >
            {[0, 5, 10].map((val) => {
              const y = 136 - (val / 10) * 102;
              return (
                <g key={val}>
                  <line
                    x1="44"
                    y1={y}
                    x2="440"
                    y2={y}
                    stroke="#223047"
                    strokeDasharray="3 3"
                  />
                  <text
                    x="36"
                    y={y + 4}
                    textAnchor="end"
                    fill="#6c7f99"
                    fontSize="11"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {val}
                  </text>
                </g>
              );
            })}

            {[
              { x: 80, label: 'Early (0-14m)' },
              { x: 240, label: 'Mid (14-24m)' },
              { x: 400, label: 'Late (25m+)' },
            ].map((tick) => (
              <text
                key={tick.label}
                x={tick.x}
                y="156"
                textAnchor="middle"
                fill="#9fb0c7"
                fontSize="11"
              >
                {tick.label}
              </text>
            ))}

            {bluePickIds.length > 0 && (
              <polyline
                fill="none"
                stroke="#00aeef"
                strokeWidth="2.5"
                points={spikePoints(
                  compProfiles.blue.earlyPower,
                  compProfiles.blue.midPower,
                  compProfiles.blue.latePower
                )}
              />
            )}

            {redPickIds.length > 0 && (
              <polyline
                fill="none"
                stroke="#e05263"
                strokeWidth="2.5"
                points={spikePoints(
                  compProfiles.red.earlyPower,
                  compProfiles.red.midPower,
                  compProfiles.red.latePower
                )}
              />
            )}

            <g transform="translate(270, 14)">
              <rect x="0" y="0" width="10" height="10" rx="2" fill="#00aeef" />
              <text x="16" y="9" fill="#eef3fa" fontSize="11">
                {draftState.blueTeam} Blue
              </text>
              <rect x="100" y="0" width="10" height="10" rx="2" fill="#e05263" />
              <text x="116" y="9" fill="#eef3fa" fontSize="11">
                {draftState.redTeam} Red
              </text>
            </g>
          </svg>
        </div>
      </section>
    </div>
  );
}
