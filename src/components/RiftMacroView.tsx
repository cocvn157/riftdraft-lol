import { useEffect, useMemo, useState } from 'react';
import { Eye, Layers, Pause, Play, RotateCcw, Route } from 'lucide-react';
import { getChampionById } from '../data/champions';
import { MatchGame, ObjectiveEvent } from '../types/lol';

interface RiftMacroViewProps {
  game: MatchGame;
  seriesTitle: string;
}

export function RiftMacroView({ game, seriesTitle }: RiftMacroViewProps) {
  const [minute, setMinute] = useState<number>(14);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [showJungle, setShowJungle] = useState(true);
  const [showVision, setShowVision] = useState(true);
  const [showObjectives, setShowObjectives] = useState(true);
  const [selectedObjectiveId, setSelectedObjectiveId] = useState<string | null>(null);

  useEffect(() => {
    setMinute(Math.min(14, game.durationMinutes));
    setIsPlaying(false);
    setSelectedObjectiveId(game.objectives[0]?.id ?? null);
  }, [game]);

  useEffect(() => {
    if (!isPlaying) return;
    const intervalMs = speed === 2 ? 420 : 850;
    const timer = window.setInterval(() => {
      setMinute((prev) => {
        if (prev >= game.durationMinutes) {
          setIsPlaying(false);
          return game.durationMinutes;
        }
        return prev + 1;
      });
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, speed, game.durationMinutes]);

  const activeBlueJungle = useMemo(() => {
    const pts = game.junglePath.filter((p) => p.side === 'BLUE' && p.minute <= minute);
    return pts;
  }, [game.junglePath, minute]);

  const activeRedJungle = useMemo(() => {
    const pts = game.junglePath.filter((p) => p.side === 'RED' && p.minute <= minute);
    return pts;
  }, [game.junglePath, minute]);

  const activeWards = useMemo(
    () => game.wards.filter((w) => minute >= w.minuteStart && minute <= w.minuteEnd),
    [game.wards, minute]
  );

  const activeObjectives = useMemo(
    () => game.objectives.filter((o) => o.minute <= minute),
    [game.objectives, minute]
  );

  const currentGoldDiff = useMemo(() => {
    const pts = game.goldTimeline;
    if (pts.length === 0) return 0;
    let chosen = pts[0];
    for (const p of pts) {
      if (p.minute <= minute) chosen = p;
    }
    return chosen.blueGoldDiff;
  }, [game.goldTimeline, minute]);

  const selectedObjective: ObjectiveEvent | undefined =
    game.objectives.find((o) => o.id === selectedObjectiveId) ??
    activeObjectives[activeObjectives.length - 1];

  const toMapCoord = (val: number) => val * 6; // 0..100 -> 0..600

  // Gold diff SVG chart (520 x 220)
  const maxAbsGold = Math.max(
    4000,
    ...game.goldTimeline.map((p) => Math.abs(p.blueGoldDiff))
  );
  const goldPolyline = game.goldTimeline
    .map((p) => {
      const x = 48 + (p.minute / game.durationMinutes) * 448;
      const y = 108 - (p.blueGoldDiff / maxAbsGold) * 80;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const scrubberX = 48 + (minute / game.durationMinutes) * 448;

  return (
    <div className="macro-grid">
      {/* Left: Interactive Summoner's Rift 2D SVG Map */}
      <section className="panel">
        <div className="panel-header">
          <h2 className="panel-title">
            Summoner&apos;s Rift Macro Replay — Game {game.gameNumber}
          </h2>
          <span className="panel-meta tabular-nums">
            {game.blueTeam} (Blue) vs {game.redTeam} (Red) · {game.durationMinutes}:00
          </span>
        </div>

        <div className="map-frame">
          <svg
            viewBox="0 0 600 600"
            width="540"
            height="540"
            role="img"
            aria-label="Summoner's Rift 2D Tactical Map"
            style={{ maxWidth: '100%', display: 'block' }}
          >
            {/* Obsidian Jungle Floor */}
            <rect x="0" y="0" width="600" height="600" rx="14" fill="#0b121c" />
            <rect
              x="16"
              y="16"
              width="568"
              height="568"
              rx="10"
              fill="#0e1724"
              stroke="#223047"
              strokeWidth="1.5"
            />

            {/* Lanes */}
            {/* Top & Left Lane */}
            <polyline
              points="70,530 70,70 530,70"
              fill="none"
              stroke="#1f2d42"
              strokeWidth="22"
              strokeLinejoin="round"
            />
            {/* Bot & Right Lane */}
            <polyline
              points="70,530 530,530 530,70"
              fill="none"
              stroke="#1f2d42"
              strokeWidth="22"
              strokeLinejoin="round"
            />
            {/* Mid Lane */}
            <line
              x1="70"
              y1="530"
              x2="530"
              y2="70"
              stroke="#1f2d42"
              strokeWidth="22"
            />

            {/* River Diagonal */}
            <line
              x1="90"
              y1="90"
              x2="510"
              y2="510"
              stroke="#13293f"
              strokeWidth="36"
              strokeLinecap="round"
            />

            {/* Baron / Voidgrub Pit (Top-left river) */}
            <circle
              cx="204"
              cy="204"
              r="26"
              fill="#111e30"
              stroke="#e5b85b"
              strokeWidth="1.5"
            />
            <text
              x="204"
              y="246"
              textAnchor="middle"
              fill="#9fb0c7"
              fontSize="11"
            >
              Baron / Grubs
            </text>

            {/* Dragon / Atakhan Pit (Bot-right river) */}
            <circle
              cx="396"
              cy="396"
              r="26"
              fill="#111e30"
              stroke="#e5b85b"
              strokeWidth="1.5"
            />
            <text
              x="396"
              y="438"
              textAnchor="middle"
              fill="#9fb0c7"
              fontSize="11"
            >
              Dragon / Atakhan
            </text>

            {/* Blue & Red Nexus Bases */}
            <circle
              cx="68"
              cy="532"
              r="24"
              fill="rgba(0, 174, 239, 0.22)"
              stroke="#00aeef"
              strokeWidth="2"
            />
            <text
              x="68"
              y="536"
              textAnchor="middle"
              fill="#eef3fa"
              fontSize="11"
              fontWeight="600"
            >
              {game.blueTeam}
            </text>

            <circle
              cx="532"
              cy="68"
              r="24"
              fill="rgba(224, 82, 99, 0.22)"
              stroke="#e05263"
              strokeWidth="2"
            />
            <text
              x="532"
              y="72"
              textAnchor="middle"
              fill="#eef3fa"
              fontSize="11"
              fontWeight="600"
            >
              {game.redTeam}
            </text>

            {/* Ward Vision Zones */}
            {showVision &&
              activeWards.map((ward) => {
                const cx = toMapCoord(ward.x);
                const cy = toMapCoord(ward.y);
                const r = ward.radius * 5.2;
                const stroke = ward.side === 'BLUE' ? '#00aeef' : '#e05263';
                const fill =
                  ward.side === 'BLUE'
                    ? 'rgba(0, 174, 239, 0.14)'
                    : 'rgba(224, 82, 99, 0.14)';
                return (
                  <g key={ward.id}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={r}
                      fill={fill}
                      stroke={stroke}
                      strokeDasharray="4 3"
                      strokeWidth="1.4"
                    />
                    <circle cx={cx} cy={cy} r="4" fill={stroke} />
                  </g>
                );
              })}

            {/* Jungle Pathing Trails */}
            {showJungle && activeBlueJungle.length > 0 && (
              <g>
                <polyline
                  fill="none"
                  stroke="#00aeef"
                  strokeWidth="2.5"
                  strokeDasharray="5 4"
                  points={activeBlueJungle
                    .map((p) => `${toMapCoord(p.x)},${toMapCoord(p.y)}`)
                    .join(' ')}
                />
                {(() => {
                  const last = activeBlueJungle[activeBlueJungle.length - 1];
                  return (
                    <g>
                      <circle
                        cx={toMapCoord(last.x)}
                        cy={toMapCoord(last.y)}
                        r="8"
                        fill="#00aeef"
                        stroke="#090d14"
                        strokeWidth="2"
                      />
                      <text
                        x={toMapCoord(last.x)}
                        y={toMapCoord(last.y) - 12}
                        textAnchor="middle"
                        fill="#66d4ff"
                        fontSize="11"
                      >
                        {game.blueTeam} JGL
                      </text>
                    </g>
                  );
                })()}
              </g>
            )}

            {showJungle && activeRedJungle.length > 0 && (
              <g>
                <polyline
                  fill="none"
                  stroke="#e05263"
                  strokeWidth="2.5"
                  strokeDasharray="5 4"
                  points={activeRedJungle
                    .map((p) => `${toMapCoord(p.x)},${toMapCoord(p.y)}`)
                    .join(' ')}
                />
                {(() => {
                  const last = activeRedJungle[activeRedJungle.length - 1];
                  return (
                    <g>
                      <circle
                        cx={toMapCoord(last.x)}
                        cy={toMapCoord(last.y)}
                        r="8"
                        fill="#e05263"
                        stroke="#090d14"
                        strokeWidth="2"
                      />
                      <text
                        x={toMapCoord(last.x)}
                        y={toMapCoord(last.y) - 12}
                        textAnchor="middle"
                        fill="#f38a97"
                        fontSize="11"
                      >
                        {game.redTeam} JGL
                      </text>
                    </g>
                  );
                })()}
              </g>
            )}

            {/* Objective Markers */}
            {showObjectives &&
              activeObjectives.map((obj) => {
                const cx = toMapCoord(obj.x);
                const cy = toMapCoord(obj.y);
                const isSelected = obj.id === selectedObjective?.id;
                const fill = obj.side === 'BLUE' ? '#00aeef' : '#e05263';
                return (
                  <g
                    key={obj.id}
                    onClick={() => {
                      setMinute(obj.minute);
                      setSelectedObjectiveId(obj.id);
                    }}
                    style={{ cursor: 'pointer' }}
                  >
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isSelected ? 11 : 8}
                      fill={fill}
                      stroke="#e5b85b"
                      strokeWidth={isSelected ? 2.5 : 1.5}
                    />
                    <text
                      x={cx}
                      y={cy + 3}
                      textAnchor="middle"
                      fill="#090d14"
                      fontSize="9"
                      fontWeight="700"
                    >
                      {obj.kind[0]}
                    </text>
                  </g>
                );
              })}
          </svg>

          {/* Timeline Scrubber & Layer Toggles */}
          <div className="timeline-controls">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setIsPlaying((p) => !p)}
              >
                {isPlaying ? (
                  <>
                    <Pause size={14} strokeWidth={1.6} />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play size={14} strokeWidth={1.6} />
                    <span>Play</span>
                  </>
                )}
              </button>
              <button
                type="button"
                className="btn tabular-nums"
                onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))}
              >
                {speed}x
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setIsPlaying(false);
                  setMinute(0);
                }}
                aria-label="Reset replay clock"
              >
                <RotateCcw size={14} strokeWidth={1.6} />
              </button>
            </div>

            <input
              type="range"
              className="timeline-slider"
              min={0}
              max={game.durationMinutes}
              value={minute}
              aria-label="Match Minute Timeline"
              onChange={(e) => {
                setIsPlaying(false);
                setMinute(Number(e.target.value));
              }}
            />

            <span className="tabular-nums" style={{ fontSize: 13, fontWeight: 600 }}>
              {String(minute).padStart(2, '0')}:00
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 8,
              width: '100%',
              justifyContent: 'space-between',
            }}
          >
            <button
              type="button"
              className={`role-chip ${showJungle ? 'active' : ''}`}
              onClick={() => setShowJungle((v) => !v)}
            >
              <Route size={12} strokeWidth={1.6} style={{ marginRight: 4 }} />
              Jungle Pathing
            </button>
            <button
              type="button"
              className={`role-chip ${showVision ? 'active' : ''}`}
              onClick={() => setShowVision((v) => !v)}
            >
              <Eye size={12} strokeWidth={1.6} style={{ marginRight: 4 }} />
              Vision Zones
            </button>
            <button
              type="button"
              className={`role-chip ${showObjectives ? 'active' : ''}`}
              onClick={() => setShowObjectives((v) => !v)}
            >
              <Layers size={12} strokeWidth={1.6} style={{ marginRight: 4 }} />
              Objective Timings
            </button>
          </div>
        </div>
      </section>

      {/* Right: Gold-Diff Curve & Objective Breakdown */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Gold Differential Timeline</h2>
            <span
              className="tabular-nums"
              style={{
                fontWeight: 600,
                fontSize: 13,
                color: currentGoldDiff >= 0 ? '#66d4ff' : '#f38a97',
              }}
            >
              @{minute}:00: {currentGoldDiff >= 0 ? '+' : ''}
              {currentGoldDiff}g ({currentGoldDiff >= 0 ? game.blueTeam : game.redTeam})
            </span>
          </div>

          <svg
            width="520"
            height="220"
            viewBox="0 0 520 220"
            role="img"
            aria-label="Gold Differential Chart"
            style={{ maxWidth: '100%', display: 'block' }}
          >
            {/* Zero axis */}
            <line x1="48" y1="108" x2="496" y2="108" stroke="#2f4363" strokeWidth="1.5" />
            <text
              x="40"
              y="112"
              textAnchor="end"
              fill="#9fb0c7"
              fontSize="11"
              fontFamily="JetBrains Mono, monospace"
            >
              0
            </text>
            <text
              x="40"
              y="32"
              textAnchor="end"
              fill="#66d4ff"
              fontSize="11"
              fontFamily="JetBrains Mono, monospace"
            >
              +{(maxAbsGold / 1000).toFixed(1)}k
            </text>
            <text
              x="40"
              y="190"
              textAnchor="end"
              fill="#f38a97"
              fontSize="11"
              fontFamily="JetBrains Mono, monospace"
            >
              -{(maxAbsGold / 1000).toFixed(1)}k
            </text>

            {/* Scrubber vertical marker */}
            <line
              x1={scrubberX}
              y1="20"
              x2={scrubberX}
              y2="194"
              stroke="#e5b85b"
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />

            <polyline
              fill="none"
              stroke="#00aeef"
              strokeWidth="2.5"
              points={goldPolyline}
            />

            {game.goldTimeline.map((pt) => {
              const cx = 48 + (pt.minute / game.durationMinutes) * 448;
              const cy = 108 - (pt.blueGoldDiff / maxAbsGold) * 80;
              return (
                <circle
                  key={pt.minute}
                  cx={cx}
                  cy={cy}
                  r="3.5"
                  fill={pt.blueGoldDiff >= 0 ? '#00aeef' : '#e05263'}
                />
              );
            })}

            <text x="52" y="210" fill="#6c7f99" fontSize="11">
              0m
            </text>
            <text x="272" y="210" textAnchor="middle" fill="#6c7f99" fontSize="11">
              {Math.round(game.durationMinutes / 2)}m
            </text>
            <text x="494" y="210" textAnchor="end" fill="#6c7f99" fontSize="11">
              {game.durationMinutes}m
            </text>
          </svg>
        </div>

        <div className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Objective Events &amp; Macro Notes</h2>
            <span className="panel-meta">{seriesTitle}</span>
          </div>

          <div className="obj-pills" style={{ marginBottom: 12 }}>
            {game.objectives.map((obj) => (
              <button
                key={obj.id}
                type="button"
                className={`obj-pill ${selectedObjective?.id === obj.id ? 'active' : ''}`}
                onClick={() => {
                  setIsPlaying(false);
                  setMinute(obj.minute);
                  setSelectedObjectiveId(obj.id);
                }}
              >
                <span className={`side-dot ${obj.side === 'BLUE' ? 'blue' : 'red'}`} />
                <span className="tabular-nums">{obj.timeLabel}</span>
                <span>{obj.name}</span>
              </button>
            ))}
          </div>

          {selectedObjective && (
            <div className="card" style={{ marginBottom: 12 }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginBottom: 4,
                }}
              >
                <strong>
                  {selectedObjective.name} ({selectedObjective.timeLabel})
                </strong>
                <span className="tabular-nums" style={{ color: 'var(--accent-gold)' }}>
                  {selectedObjective.goldSwing >= 0 ? '+' : ''}
                  {selectedObjective.goldSwing}g swing
                </span>
              </div>
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 13 }}>
                {selectedObjective.note}
              </p>
            </div>
          )}

          <div className="card">
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6 }}>
              Game {game.gameNumber} Coaching Summary ({game.winner === 'BLUE' ? game.blueTeam : game.redTeam} Win)
            </div>
            <p style={{ margin: '0 0 10px', fontSize: 13 }}>{game.coachNote}</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {game.bluePicks.map((p) => (
                <span key={`b-${p.role}`} className="role-tag" style={{ color: '#66d4ff' }}>
                  {p.role}: {getChampionById(p.championId)?.name ?? p.championId}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
