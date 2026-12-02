import { useMemo, useState } from 'react';
import { MATCH_SERIES } from './data/series';
import {
  FearlessDraftState,
  advanceToNextGame,
  applyDraftAction,
  loadHistoricalDraftState,
  recommendDraftOptions,
  resetDraftState,
  undoDraftAction,
} from './engine/fearlessDraft';
import { ActiveViewTab, TopBar } from './components/TopBar';
import { FearlessDraftView } from './components/FearlessDraftView';
import { RiftMacroView } from './components/RiftMacroView';
import { ScoutingBookView } from './components/ScoutingBookView';
import { MatchSeries } from './types/lol';

export function App() {
  const [seriesList, setSeriesList] = useState<MatchSeries[]>(MATCH_SERIES);
  const [selectedSeriesId, setSelectedSeriesId] = useState<string>(MATCH_SERIES[0].id);
  const [activeTab, setActiveTab] = useState<ActiveViewTab>('draft');
  const [draftState, setDraftState] = useState<FearlessDraftState>(() =>
    loadHistoricalDraftState(MATCH_SERIES[0], 1)
  );
  const [actionError, setActionError] = useState<string | null>(null);

  const activeSeries = useMemo(
    () => seriesList.find((s) => s.id === selectedSeriesId) ?? seriesList[0],
    [seriesList, selectedSeriesId]
  );

  const activeGame = useMemo(
    () =>
      activeSeries.games.find((g) => g.gameNumber === draftState.gameNumber) ??
      activeSeries.games[0],
    [activeSeries, draftState.gameNumber]
  );

  const opponentPoolIds = useMemo(() => {
    const oppCode =
      activeSeries.blueTeamCode === 'C9'
        ? activeSeries.redTeamCode
        : activeSeries.blueTeamCode;
    const ids = new Set<string>();
    for (const s of seriesList) {
      for (const g of s.games) {
        if (g.blueTeam === oppCode) g.bluePicks.forEach((p) => ids.add(p.championId));
        if (g.redTeam === oppCode) g.redPicks.forEach((p) => ids.add(p.championId));
      }
    }
    return Array.from(ids);
  }, [seriesList, activeSeries]);

  const handleSelectSeries = (seriesId: string) => {
    const target = seriesList.find((s) => s.id === seriesId);
    if (!target) return;
    setSelectedSeriesId(seriesId);
    setDraftState(loadHistoricalDraftState(target, 1));
    setActionError(null);
  };

  const handleSelectGame = (gameNumber: number) => {
    setDraftState(loadHistoricalDraftState(activeSeries, gameNumber));
    setActionError(null);
  };

  const handleApplyChampion = (championId: string) => {
    const result = applyDraftAction(draftState, championId);
    if (!result.ok) {
      setActionError(result.error ?? 'Illegal draft action.');
      return;
    }
    setDraftState(result.state);
    setActionError(null);
  };

  const handleUndo = () => {
    setDraftState((prev) => undoDraftAction(prev));
    setActionError(null);
  };

  const handleReset = () => {
    setDraftState((prev) => resetDraftState(prev));
    setActionError(null);
  };

  const handleLoadHistorical = () => {
    setDraftState(loadHistoricalDraftState(activeSeries, draftState.gameNumber));
    setActionError(null);
  };

  const handleAutoStep = () => {
    const recs = recommendDraftOptions(draftState, opponentPoolIds, 1);
    if (recs.length === 0) return;
    handleApplyChampion(recs[0].championId);
  };

  const handleAdvanceNextGame = () => {
    setDraftState((prev) => advanceToNextGame(activeSeries, prev));
    setActionError(null);
  };

  const handleJumpToGame = (seriesId: string, gameNumber: number) => {
    const target = seriesList.find((s) => s.id === seriesId);
    if (!target) return;
    setSelectedSeriesId(seriesId);
    setDraftState(loadHistoricalDraftState(target, gameNumber));
    setActiveTab('macro');
    setActionError(null);
  };

  const handleImportSeries = (imported: MatchSeries) => {
    setSeriesList((prev) => {
      const exists = prev.some((s) => s.id === imported.id);
      if (exists) {
        return prev.map((s) => (s.id === imported.id ? imported : s));
      }
      return [...prev, imported];
    });
    setSelectedSeriesId(imported.id);
    setDraftState(loadHistoricalDraftState(imported, 1));
    setActionError(null);
  };

  return (
    <div className="app-shell">
      <TopBar
        seriesList={seriesList}
        selectedSeriesId={activeSeries.id}
        onSelectSeries={handleSelectSeries}
        activeGameNumber={draftState.gameNumber}
        onSelectGame={handleSelectGame}
        fearlessLockCount={draftState.fearlessLockedIds.length}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
      />

      <main>
        {activeTab === 'draft' && (
          <FearlessDraftView
            draftState={draftState}
            opponentPoolIds={opponentPoolIds}
            hasHistoricalGame={Boolean(
              activeSeries.games.find((g) => g.gameNumber === draftState.gameNumber)
            )}
            actionError={actionError}
            onApplyChampion={handleApplyChampion}
            onUndo={handleUndo}
            onAutoStep={handleAutoStep}
            onReset={handleReset}
            onLoadHistorical={handleLoadHistorical}
            onAdvanceNextGame={handleAdvanceNextGame}
          />
        )}

        {activeTab === 'macro' && (
          <RiftMacroView game={activeGame} seriesTitle={activeSeries.title} />
        )}

        {activeTab === 'scouting' && (
          <ScoutingBookView
            allSeries={seriesList}
            activeSeries={activeSeries}
            draftState={draftState}
            onJumpToGame={handleJumpToGame}
            onImportSeries={handleImportSeries}
          />
        )}
      </main>
    </div>
  );
}

export default App;
