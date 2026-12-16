import {
  isRankedEconomyFinal,
  isRankedTerminal
} from './ranked-v2.js';

export const createMatchPersistence = ({
  state,
  gameId,
  postToHost,
  createMatchStats,
  render,
  openTurnDuel,
  scheduleComputerTurn,
  saveCloudDraft = () => {},
  getTransport = () => null,
  onFinalized = () => {},
  onDiscardFinalized = () => {}
}) => {
  let saveDraftTimer = 0;
  let draftRestored = false;
  let suspended = false;

  const packBoard = board => board.map(row => row.map(cell => ({
    h: !!cell.ship,
    s: cell.status || ''
  })));

  const unpackBoard = packed => Array.isArray(packed)
    ? packed.map(row => Array.isArray(row)
      ? row.map(cell => ({ ship: !!cell?.h, status: String(cell?.s || '') }))
      : [])
    : [];

  const getSavedGameData = key => {
    const data = state.snapshot?.gameData || {};
    return data[`${gameId}_${key}`] || data[key] || null;
  };

  const makeMatchDraft = () => ({
    v: 1,
    gameId,
    transport: getTransport(),
    savedAt: Date.now(),
    screen: state.screen,
    phase: state.phase,
    result: state.result,
    opponent: state.opponent,
    selectedTarget: state.selectedTarget,
    autoBattle: { player: false },
    fairPlay: state.fairPlay,
    network: state.network,
    networkRps: state.networkRps,
    networkShots: state.networkShots,
    networkTurn: state.networkTurn,
    networkWatchdog: state.networkWatchdog,
    ranked: state.ranked,
    matchStats: state.matchStats,
    fleet: state.fleet,
    myBoard: packBoard(state.myBoard),
    enemyBoard: packBoard(state.enemyBoard),
    chat: state.chat.slice(-500)
  });

  const readMatchHistory = () => {
    const saved = getSavedGameData('matchHistory');
    return Array.isArray(saved) ? saved : [];
  };

  const makeHistoryItem = () => {
    const s = state.matchStats || {};
    const playerSunk = Number(s.playerSunk || 0);
    const opponentSunk = Number(s.opponentSunk || 0);
    const playerShots = Number(s.playerShots || 0);
    const playerHits = Number(s.playerHits || 0);
    const accuracy = playerShots ? Math.round((playerHits / playerShots) * 100) : 0;
    const opponentType = state.opponent?.type || 'computer';
    const startedAt = Number(s.startedAt || 0);
    const finishedAt = Number(s.finishedAt || Date.now());
    const durationMs = startedAt > 0
      ? Math.max(0, finishedAt - startedAt)
      : 0;
    const ranked = opponentType === 'network' &&
      state.network?.ranked === true;
    const settlement = state.ranked?.settlement || null;

    return {
      matchId: String(s.matchId || ''),
      gameId,
      finishedAt,
      startedAt,
      durationMs,
      ranked,
      training: opponentType === 'computer',
      stakeEach: ranked ? Number(state.ranked?.economy?.stakeEach || 100) : 0,
      serverStatus: ranked ? String(state.ranked?.serverStatus || '') : 'training',
      ratingDelta: ranked
        ? Number(
            state.result === 'win'
              ? settlement?.winnerDelta
              : settlement?.loserDelta
          ) || 0
        : 0,
      opponentId: String(state.opponent?.id || ''),
      opponentName: String(state.opponent?.name || (opponentType === 'computer' ? 'Компьютер' : 'Соперник')),
      opponentType,
      opponentIcon: opponentType === 'computer' ? '🤖' : opponentType === 'network' ? '🌐' : '👤',
      result: state.result || 'unknown',
      resultIcon: state.result === 'win' ? '🏆' : '💔',
      playerSunk,
      opponentSunk,
      balance: playerSunk - opponentSunk,
      accuracy,
      playerShots,
      playerHits,
      playerMisses: Number(s.playerMisses || 0),
      opponentShots: Number(s.opponentShots || 0),
      opponentHits: Number(s.opponentHits || 0),
      opponentMisses: Number(s.opponentMisses || 0),
      playerBestHitStreak: Number(s.playerBestHitStreak || 0),
      opponentBestHitStreak: Number(s.opponentBestHitStreak || 0),
      playerBestSunkStreak: Number(s.playerBestSunkStreak || 0),
      opponentBestSunkStreak: Number(s.opponentBestSunkStreak || 0),
      fairPlay: {
        myLayoutOk: state.fairPlay?.myLayoutOk,
        enemyLayoutOk: state.fairPlay?.enemyLayoutOk,
        enemyCommitOk: state.fairPlay?.enemyCommitOk,
        enemyTranscriptOk: state.fairPlay?.enemyTranscriptOk,
        revealed: !!state.fairPlay?.revealed,
        note: String(state.fairPlay?.note || '')
      }
    };
  };

  const saveMatchStats = () => {
    if (!state.matchStats?.matchId) return;

    const isNetwork =
      state.opponent?.type === 'network';

    const isCasualNetwork =
      isNetwork &&
      state.network?.ranked !== true;

    const rankedTerminal = isRankedTerminal(
      state.ranked?.serverStatus
    );
    const economyFinal = isRankedEconomyFinal(
      state.ranked?.economy?.status
    );

    const isUnsettledRanked =
      isNetwork &&
      state.network?.ranked === true &&
      (!rankedTerminal || !economyFinal);

    if (isCasualNetwork || isUnsettledRanked) return;

    const item = makeHistoryItem();
    const history = readMatchHistory()
      .filter(row => row?.matchId && row.matchId !== item.matchId);

    const nextHistory = [item, ...history]
      .sort((a, b) => Number(b.finishedAt || 0) - Number(a.finishedAt || 0))
      .slice(0, 50);

    postToHost('GC_SAVE_DATA', {
      key: 'matchHistory',
      data: nextHistory
    });
  };

  const saveMatchDraftNow = () => {
    clearTimeout(saveDraftTimer);
    if (suspended) return;
    if (state.phase === 'finished' && state.opponent?.type === 'computer') { saveMatchStats(); postToHost('GC_SAVE_DATA',{key:'matchDraft',data:null}); return; }

    const active = ['setup', 'rps', 'player', 'computer', 'finished'].includes(state.phase);
    if (!active || !state.matchStats?.matchId) return;

    const draft = makeMatchDraft();
    saveCloudDraft(draft);

    postToHost('GC_SAVE_DATA', {
      key: 'matchDraft',
      data: draft
    });

    if (state.phase === 'finished') saveMatchStats();
    if (state.network?.ranked === true && isRankedTerminal(state.ranked?.serverStatus) && isRankedEconomyFinal(state.ranked?.economy?.status)) {
      clearTimeout(saveDraftTimer);
      postToHost('GC_SAVE_DATA', { key: 'matchDraft', data: null });
      onFinalized();
    }
  };

  const scheduleSaveMatchDraft = () => {
    if (suspended) return;
    clearTimeout(saveDraftTimer);
    saveDraftTimer = setTimeout(saveMatchDraftNow, 350);
  };

  const restoreMatchDraft = () => {
    if (draftRestored || suspended || !state.cloudDraftLoaded) return false;
    if (['privateInvite','join','inviteFriend'].some(key => new URLSearchParams(window.location.search).has(key))) return false;

    // Snapshot delivery must never replace a running transport or a new match.
    if (state.network?.connected || state.network?.sessionRoomId) { draftRestored = true; return false; }
    // A blank initial snapshot may arrive before game_draft; do not consume restoration yet.
    const draft = getSavedGameData('matchDraft');

    if (!draft || draft.gameId !== gameId || !draft.matchStats?.matchId) return false;
    if (!['setup', 'rps', 'player', 'computer', 'finished'].includes(draft.phase)) return false;
    if (Date.now() - Number(draft.savedAt || 0) > 24 * 60 * 60 * 1000) return false;

    draftRestored = true;
    if (draft.network?.ranked === true && isRankedTerminal(draft.ranked?.serverStatus) && isRankedEconomyFinal(draft.ranked?.economy?.status)) {
      postToHost('GC_SAVE_DATA', { key: 'matchDraft', data: null });
      onDiscardFinalized(draft);
      return false;
    }
    state.savedTransport = draft.transport || null;
    state.restoredDraft = true;
    state.screen = draft.screen || 'battle';
    state.phase = draft.phase;
    state.result = draft.result || '';
    state.opponent = draft.opponent || state.opponent;
    state.selectedTarget = draft.selectedTarget || null;
    state.autoBattle = { player: false };
    state.fairPlay = {
      ...state.fairPlay,
      ...(draft.fairPlay || {}),
      revealed: !!draft.fairPlay?.revealed
    };
    state.network = {
      ...state.network,
      ...(draft.network || {}),
      active: draft.opponent?.type === 'network' || !!draft.network?.active,
      sessionRoomId: '',
      connected: false, // transport readiness is never restored from disk
      myReady: false,
      peerReady: false,
      rpsStarted: false,
      status: 'offline',
      text: 'Незаконченный бой. Нажмите «Продолжить» для проверки состояния и подключения.'
    };
    state.networkRps = {
      ...state.networkRps,
      ...(draft.networkRps || {})
    };
    state.networkShots = {
      ...state.networkShots,
      ...(draft.networkShots || {}),
      mine: Array.isArray(draft.networkShots?.mine) ? draft.networkShots.mine : [],
      peer: Array.isArray(draft.networkShots?.peer) ? draft.networkShots.peer : []
    };
    state.networkTurn = {
      ...state.networkTurn,
      ...(draft.networkTurn || {}),
      sentShotIds: Array.isArray(draft.networkTurn?.sentShotIds) ? draft.networkTurn.sentShotIds : [],
      receivedShotIds: Array.isArray(draft.networkTurn?.receivedShotIds) ? draft.networkTurn.receivedShotIds : [],
      resolvedShotIds: Array.isArray(draft.networkTurn?.resolvedShotIds) ? draft.networkTurn.resolvedShotIds : [],
      violations: Array.isArray(draft.networkTurn?.violations) ? draft.networkTurn.violations : []
    };
    state.networkWatchdog = {
      ...state.networkWatchdog,
      ...(draft.networkWatchdog || {}),
      warning: false,
      note: ''
    };
    state.ranked = {
      ...state.ranked,
      ...(draft.ranked || {}),
      transcript: Array.isArray(draft.ranked?.transcript)
        ? draft.ranked.transcript
        : []
    };
    state.matchStats = {
      ...createMatchStats(),
      ...(draft.matchStats || {})
    };
    state.fleet = Array.isArray(draft.fleet) ? draft.fleet : state.fleet;
    state.myBoard = unpackBoard(draft.myBoard);
    state.enemyBoard = unpackBoard(draft.enemyBoard);
    state.chat = Array.isArray(draft.chat) && draft.chat.length ? draft.chat : state.chat;

    document.body.dataset.screen = state.screen;

    if (state.phase === 'computer' && state.opponent?.type !== 'network' && state.screen === 'battle' && !document.hidden) {
      scheduleComputerTurn();
    }

    if (state.phase === 'rps' && state.screen === 'battle' && state.opponent?.type !== 'network') {
      setTimeout(openTurnDuel, 120);
    }

    render();
    return true;
  };

  const clearMatchDraft = () => {
    clearTimeout(saveDraftTimer);

    postToHost('GC_SAVE_DATA', {
      key: 'matchDraft',
      data: null
    });
  };

  return {
    suspendDraft: () => { suspended = true; clearTimeout(saveDraftTimer); },
    resumeDraft: () => { suspended = false; },
    makeMatchDraft,
    saveMatchStats,
    saveMatchDraftNow,
    scheduleSaveMatchDraft,
    restoreMatchDraft,
    clearMatchDraft
  };
};
