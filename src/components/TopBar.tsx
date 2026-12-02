import { Lock, Map, Shield, Target } from 'lucide-react';
import { MatchSeries } from '../types/lol';

export type ActiveViewTab = 'draft' | 'macro' | 'scouting';

interface TopBarProps {
  seriesList: MatchSeries[];
  selectedSeriesId: string;
  onSelectSeries: (seriesId: string) => void;
  activeGameNumber: number;
  onSelectGame: (gameNumber: number) => void;
  fearlessLockCount: number;
  activeTab: ActiveViewTab;
  onSelectTab: (tab: ActiveViewTab) => void;
}

export function TopBar({
  seriesList,
  selectedSeriesId,
  onSelectSeries,
  activeGameNumber,
  onSelectGame,
  fearlessLockCount,
  activeTab,
  onSelectTab,
}: TopBarProps) {
  return (
    <header className="topbar">
      <div className="brand-group">
        <div className="brand-mark" aria-hidden="true">
          <Shield size={18} strokeWidth={1.6} />
        </div>
        <div>
          <h1 className="brand-title">RiftDraft Pro</h1>
          <p className="brand-subtitle">
            Cloud9 LoL Fearless Draft &amp; Macro Telemetry Room
          </p>
        </div>
      </div>

      <div className="topbar-controls">
        <div className="control-group">
          <label className="control-label" htmlFor="series-select">
            Series
          </label>
          <select
            id="series-select"
            className="select-control"
            value={selectedSeriesId}
            onChange={(e) => onSelectSeries(e.target.value)}
          >
            {seriesList.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title} ({s.finalScore})
              </option>
            ))}
          </select>
        </div>

        <div className="control-group">
          <span className="control-label">Game</span>
          <div className="game-pills" role="group" aria-label="Bo5 Game Selector">
            {[1, 2, 3, 4, 5].map((num) => (
              <button
                key={num}
                type="button"
                className={`game-pill ${activeGameNumber === num ? 'active' : ''}`}
                onClick={() => onSelectGame(num)}
              >
                G{num}
              </button>
            ))}
          </div>
        </div>

        <div
          className="lock-badge tabular-nums"
          title="Cumulative Fearless Draft locked champions from prior games"
        >
          <Lock size={14} strokeWidth={1.6} />
          <span>{fearlessLockCount} LOCKED</span>
        </div>

        <nav className="nav-tabs" aria-label="Primary Views">
          <button
            type="button"
            className={`nav-tab ${activeTab === 'draft' ? 'active' : ''}`}
            onClick={() => onSelectTab('draft')}
          >
            <Shield size={15} strokeWidth={1.6} />
            <span>Fearless Draft Room</span>
          </button>
          <button
            type="button"
            className={`nav-tab ${activeTab === 'macro' ? 'active' : ''}`}
            onClick={() => onSelectTab('macro')}
          >
            <Map size={15} strokeWidth={1.6} />
            <span>Rift Macro Replay</span>
          </button>
          <button
            type="button"
            className={`nav-tab ${activeTab === 'scouting' ? 'active' : ''}`}
            onClick={() => onSelectTab('scouting')}
          >
            <Target size={15} strokeWidth={1.6} />
            <span>Scouting &amp; Draft Book</span>
          </button>
        </nav>
      </div>
    </header>
  );
}
