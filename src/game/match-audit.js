export const matchAuditSnapshot = state => ({
  matchId:String(state.matchStats?.matchId||state.ranked?.matchId||'').slice(0,120),
  phase:state.phase,result:state.result||'',endReason:state.ranked?.endReason||'',
  serverStatus:state.ranked?.serverStatus||'',economyStatus:state.ranked?.economy?.status||'',
  submitStatus:state.ranked?.submitStatus||'',
  myLayoutOk:state.fairPlay?.myLayoutOk??null,enemyLayoutOk:state.fairPlay?.enemyLayoutOk??null,
  enemyCommitOk:state.fairPlay?.enemyCommitOk??null,enemyTranscriptOk:state.fairPlay?.enemyTranscriptOk??null,
  awaitingReveal:!!state.network?.awaitingReveal,turnOk:state.networkTurn?.ok!==false,
  rejectedEvents:Math.min(100000,Number(state.networkTurn?.violations?.length)||0),
  synchronizationWarnings:Math.min(100000,Number(state.networkTurn?.synchronizationWarnings?.length)||0),
  lastSynchronizationWarning:String(state.networkTurn?.synchronizationWarnings?.at(-1)?.reason||'').slice(0,80),
  lastViolation:String(state.networkTurn?.violations?.at(-1)?.code||state.networkTurn?.violations?.at(-1)?.reason||'').slice(0,80),
  connected:!!state.network?.connected,recoveryAttempts:Number(state.connectionRecovery?.attempts)||0,
  wakeLock:state.screenWakeStatus||'unknown',
  playerShots:Number(state.matchStats?.playerShots)||0,opponentShots:Number(state.matchStats?.opponentShots)||0
});
export const createMatchAudit = ({state,postToHost}) => {
 let last='',timer=0;
 const flush=()=>{clearTimeout(timer);timer=0;const row=matchAuditSnapshot(state);if(!row.matchId)return;const text=JSON.stringify(row);if(text===last)return;last=text;postToHost('GC_MATCH_AUDIT',row);};
 const update=()=>{if(!timer)timer=setTimeout(flush,250);};
 window.addEventListener('pagehide',flush);
 return {update,flush};
};
